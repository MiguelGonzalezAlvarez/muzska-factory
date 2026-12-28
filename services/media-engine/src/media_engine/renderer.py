"""FFmpeg final compositor & exporter for the Muzska89 Media Engine.

Assembles:
1. Per-scene TTS voiceover (auto-edited to tighten dead pauses)
2. video-use matched B-roll clips (or stylized arcade backdrops)
3. HyperFrames transparent PNG overlays with zoom/shake keyframes
4. Optional background music with FFmpeg `sidechaincompress` ducking
5. WhisperX `.ass` / `.srt` karaoke captions (burned-in or soft subtitle track)
6. H.264 + AAC 1080p/4K MP4 export with ffprobe duration & volumedetect loudness verification
"""

from __future__ import annotations

import json
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

from media_engine.captions import CaptionGenerator
from media_engine.clip_editor import ClipEditor
from media_engine.hyperframes import HyperFramesGenerator, build_keyframe_overlay_expr
from media_engine.models import (
    MediaPipelineManifest,
    RenderReport,
    WordTimestamp,
)
from media_engine.pause_remover import PauseRemover
from media_engine.tts import VoiceoverSynthesizer, probe_audio_duration

MEAN_VOL_RE = re.compile(r"mean_volume:\s*(-?\d+(?:\.\d+)?)\s*dB")
MAX_VOL_RE = re.compile(r"max_volume:\s*(-?\d+(?:\.\d+)?)\s*dB")


def _escape_ffmpeg_filter_path(path: Path) -> str:
    """Escape a filesystem path for use inside FFmpeg filter arguments."""
    return str(path).replace("\\", "/").replace(":", "\\:").replace("'", "\\'")


def probe_video_stream(video_path: Path) -> tuple[int, int, float]:
    """Return `(width, height, duration_seconds)` of a rendered MP4 via ffprobe."""
    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-select_streams",
        "v:0",
        "-show_entries",
        "stream=width,height:format=duration",
        "-of",
        "json",
        str(video_path),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=30)
    if res.returncode != 0:
        raise RuntimeError(f"ffprobe failed for {video_path}: {res.stderr.strip()}")
    payload = json.loads(res.stdout)
    streams = payload.get("streams") or []
    width = int(streams[0].get("width", 0)) if streams else 0
    height = int(streams[0].get("height", 0)) if streams else 0
    duration = float((payload.get("format") or {}).get("duration") or 0.0)
    return (width, height, duration)


def measure_audio_loudness(
    media_path: Path, *, ffmpeg_bin: str = "ffmpeg"
) -> tuple[float | None, float | None]:
    """Measure `(mean_volume_db, max_volume_db)` using FFmpeg `volumedetect`."""
    cmd = [
        ffmpeg_bin,
        "-i",
        str(media_path),
        "-af",
        "volumedetect",
        "-f",
        "null",
        "-",
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=60)
    mean_match = MEAN_VOL_RE.search(res.stderr)
    max_match = MAX_VOL_RE.search(res.stderr)
    mean_db = float(mean_match.group(1)) if mean_match else None
    max_db = float(max_match.group(1)) if max_match else None
    return (mean_db, max_db)


class VideoRenderer:
    """End-to-end FFmpeg video compositor for a `MediaPipelineManifest`."""

    def __init__(
        self,
        *,
        ffmpeg_bin: str | None = None,
        offline_tts: bool = False,
        footage_pool: list[Path] | None = None,
    ) -> None:
        self.ffmpeg_bin = ffmpeg_bin or shutil.which("ffmpeg") or "ffmpeg"
        self.tts = VoiceoverSynthesizer(offline_only=offline_tts)
        self.pause_remover = PauseRemover(ffmpeg_bin=self.ffmpeg_bin)
        self.captions = CaptionGenerator()
        self.footage_pool = footage_pool or []

    def render(
        self,
        manifest: MediaPipelineManifest,
        output_path: Path,
        *,
        smoke: bool = False,
        work_dir: Path | None = None,
    ) -> RenderReport:
        """Render a complete MP4 video from a manifest and verify output quality."""
        output_path = output_path.resolve()
        output_path.parent.mkdir(parents=True, exist_ok=True)
        warnings: list[str] = []

        if work_dir is not None:
            work_dir = work_dir.resolve()
            work_dir.mkdir(parents=True, exist_ok=True)
            return self._render_in_dir(
                manifest, output_path, work_dir, smoke=smoke, warnings=warnings
            )

        with tempfile.TemporaryDirectory(prefix="muzska_render_") as tmp:
            return self._render_in_dir(
                manifest, output_path, Path(tmp), smoke=smoke, warnings=warnings
            )

    def _render_in_dir(
        self,
        manifest: MediaPipelineManifest,
        output_path: Path,
        work_dir: Path,
        *,
        smoke: bool,
        warnings: list[str],
    ) -> RenderReport:
        clip_editor = ClipEditor(
            work_dir / "clips",
            footage_pool=self.footage_pool,
            ffmpeg_bin=self.ffmpeg_bin,
        )
        hyperframes = HyperFramesGenerator(work_dir / "overlays")

        scene_videos: list[Path] = []
        scene_audios: list[Path] = []
        timeline_words: list[WordTimestamp] = []
        cursor = 0.0
        tts_backend = "unknown"
        pause_backend = "disabled"

        scenes = manifest.scenes[:3] if smoke else manifest.scenes

        for idx, scene in enumerate(scenes):
            raw_wav = work_dir / f"vo_raw_{idx:03d}.wav"
            target_dur = min(scene.estimated_seconds, 2.0) if smoke else None
            vo_cfg = manifest.voiceover
            if smoke:
                vo_cfg = vo_cfg.model_copy(update={"provider": "offline"})

            synth = self.tts.synthesize(
                scene.narration,
                raw_wav,
                vo_cfg,
                target_duration=target_dur,
            )
            tts_backend = synth.backend

            final_wav = raw_wav
            scene_dur = synth.duration_seconds
            should_remove_pauses = (
                manifest.audio_mix.remove_pauses and manifest.voiceover.remove_pauses
            )
            if should_remove_pauses:
                tight_wav = work_dir / f"vo_tight_{idx:03d}.wav"
                pause_margin = min(
                    manifest.audio_mix.pause_margin_seconds,
                    manifest.voiceover.max_pause_ms / 1000.0,
                )
                pause_res = self.pause_remover.tighten(
                    raw_wav,
                    tight_wav,
                    margin_seconds=pause_margin,
                    silence_threshold=manifest.audio_mix.silence_threshold,
                    prefer_ffmpeg=smoke,
                )
                final_wav = pause_res.output_path
                scene_dur = max(0.5, pause_res.edited_duration)
                pause_backend = pause_res.backend

            # Scale word timings to the post-pause-removal scene duration.
            scale_factor = scene_dur / synth.duration_seconds if synth.duration_seconds > 0 else 1.0
            for w in synth.word_timings:
                timeline_words.append(
                    WordTimestamp(
                        word=w.word,
                        start=round(cursor + w.start * scale_factor, 3),
                        end=round(cursor + w.end * scale_factor, 3),
                        confidence=w.confidence,
                    )
                )

            segment = clip_editor.select_and_cut(
                scene,
                target_duration=scene_dur,
                resolution=manifest.resolution,
                fps=manifest.fps,
            )

            composited_scene = segment.clip_path
            if scene.hyper_frame_overlay is not None and scene.hyper_frame_overlay.is_visible:
                rendered_overlay = hyperframes.render_overlay(
                    scene.hyper_frame_overlay,
                    name=f"overlay_{idx:03d}_{scene.scene_id}",
                    resolution=manifest.resolution,
                )
                composited_scene = work_dir / f"scene_comp_{idx:03d}.mp4"
                self._apply_overlay(
                    segment.clip_path,
                    rendered_overlay.png_path,
                    composited_scene,
                    spec=scene.hyper_frame_overlay,
                    scene_duration=scene_dur,
                )

            scene_videos.append(composited_scene)
            scene_audios.append(final_wav)
            cursor += scene_dur

        # Concatenate all scene videos & voiceover tracks cleanly.
        concat_video = work_dir / "concat_video.mp4"
        concat_audio = work_dir / "concat_vo.wav"
        self._concat_media(scene_videos, concat_video, is_audio=False)
        self._concat_media(scene_audios, concat_audio, is_audio=True)

        # Mix optional background music with sidechain ducking.
        master_audio = concat_audio
        bg_music = manifest.audio_mix.background_music_path
        if bg_music and Path(bg_music).exists():
            master_audio = work_dir / "master_audio.wav"
            self._mix_background_music(
                concat_audio,
                Path(bg_music),
                master_audio,
                music_volume_db=manifest.audio_mix.music_volume_db,
                ducking_ratio=manifest.audio_mix.ducking_ratio,
            )

        # Generate WhisperX / fallback word-synced captions.
        captions_path: Path | None = None
        captions_backend = "disabled"
        if manifest.captions.enabled and timeline_words:
            cap_artifact = self.captions.generate(
                audio_path=concat_audio,
                fallback_words=timeline_words,
                output_dir=work_dir / "captions",
                config=manifest.captions,
                resolution=manifest.resolution,
                language=manifest.voiceover.language.split("-")[0],
                prefer_fallback=smoke or manifest.captions.engine == "fallback",
            )
            captions_path = (
                cap_artifact.ass_path
                if manifest.captions.format == "ass"
                else cap_artifact.srt_path
            )
            captions_backend = cap_artifact.backend

        # Final H.264 / AAC mux + optional burned-in or soft captions.
        self._mux_final(
            concat_video,
            master_audio,
            output_path,
            captions_path=captions_path,
            burn_in=manifest.captions.burn_in,
        )

        # Copy sidecar subtitles next to the output MP4 for convenience.
        final_captions_out: str | None = None
        if captions_path and captions_path.exists():
            sidecar = output_path.with_suffix(captions_path.suffix)
            shutil.copy2(captions_path, sidecar)
            final_captions_out = str(sidecar)

        width, height, actual_duration = probe_video_stream(output_path)
        mean_db, max_db = measure_audio_loudness(output_path, ffmpeg_bin=self.ffmpeg_bin)

        if not smoke and actual_duration < manifest.min_duration_seconds:
            warnings.append(
                f"Rendered duration ({actual_duration:.1f}s) is below target "
                f"min_duration_seconds ({manifest.min_duration_seconds:.1f}s)"
            )

        return RenderReport(
            job_id=manifest.job_id,
            output_path=str(output_path),
            resolution=manifest.resolution,
            width=width,
            height=height,
            duration_seconds=round(actual_duration, 3),
            scene_count=len(scenes),
            captions_path=final_captions_out,
            tts_backend=tts_backend,
            pause_remover_backend=pause_backend,
            captions_backend=captions_backend,
            mean_volume_db=mean_db,
            max_volume_db=max_db,
            smoke_mode=smoke,
            warnings=warnings,
        )

    def _apply_overlay(
        self,
        clip_path: Path,
        overlay_png: Path,
        output_path: Path,
        *,
        spec,
        scene_duration: float,
    ) -> None:
        start = min(spec.start_offset_seconds, max(0.0, scene_duration - 0.1))
        end = min(scene_duration, start + spec.duration_seconds)
        x_expr, y_expr = build_keyframe_overlay_expr(spec.motion, start, end)
        filter_complex = (
            f"[0:v][1:v]overlay=x='{x_expr}':y='{y_expr}':"
            f"enable='between(t,{start:.3f},{end:.3f})'[vout]"
        )
        cmd = [
            self.ffmpeg_bin,
            "-y",
            "-i",
            str(clip_path),
            "-i",
            str(overlay_png),
            "-filter_complex",
            filter_complex,
            "-map",
            "[vout]",
            "-an",
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "23",
            "-pix_fmt",
            "yuv420p",
            str(output_path),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=180)
        if res.returncode != 0:
            raise RuntimeError(f"HyperFrames overlay compositing failed: {res.stderr.strip()}")

    def _concat_media(self, paths: list[Path], output_path: Path, *, is_audio: bool) -> None:
        if len(paths) == 1:
            shutil.copy2(paths[0], output_path)
            return
        concat_list = output_path.with_suffix(".concat.txt")
        lines = [
            f"file '{str(p).replace(chr(39), chr(39) + chr(92) + chr(39) + chr(39))}'"
            for p in paths
        ]
        concat_list.write_text("\n".join(lines) + "\n", encoding="utf-8")
        cmd = [
            self.ffmpeg_bin,
            "-y",
            "-f",
            "concat",
            "-safe",
            "0",
            "-i",
            str(concat_list),
        ]
        if is_audio:
            cmd.extend(["-ar", "44100", "-ac", "2", "-c:a", "pcm_s16le"])
        else:
            cmd.extend(["-c", "copy"])
        cmd.append(str(output_path))
        res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=180)
        if res.returncode != 0:
            raise RuntimeError(f"FFmpeg concat failed: {res.stderr.strip()}")

    def _mix_background_music(
        self,
        voice_wav: Path,
        music_path: Path,
        output_wav: Path,
        *,
        music_volume_db: float,
        ducking_ratio: float,
    ) -> None:
        vo_dur = probe_audio_duration(voice_wav)
        filter_complex = (
            f"[1:a]volume={music_volume_db:.1f}dB,aloop=loop=-1:size=2e+09,atrim=0:{vo_dur:.3f}[bg];"
            f"[0:a]asplit=2[vo_main][vo_sc];"
            f"[bg][vo_sc]sidechaincompress=threshold=0.03:ratio={ducking_ratio:.1f}:"
            f"attack=25:release=250[ducked];"
            f"[vo_main][ducked]amix=inputs=2:duration=first:dropout_transition=2[aout]"
        )
        cmd = [
            self.ffmpeg_bin,
            "-y",
            "-i",
            str(voice_wav),
            "-i",
            str(music_path),
            "-filter_complex",
            filter_complex,
            "-map",
            "[aout]",
            "-ar",
            "44100",
            "-ac",
            "2",
            "-c:a",
            "pcm_s16le",
            str(output_wav),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=180)
        if res.returncode != 0:
            shutil.copy2(voice_wav, output_wav)

    def _mux_final(
        self,
        video_path: Path,
        audio_path: Path,
        output_path: Path,
        *,
        captions_path: Path | None,
        burn_in: bool,
    ) -> None:
        cmd = [
            self.ffmpeg_bin,
            "-y",
            "-i",
            str(video_path),
            "-i",
            str(audio_path),
        ]
        if captions_path and captions_path.exists() and burn_in:
            escaped = _escape_ffmpeg_filter_path(captions_path)
            vf = (
                f"ass='{escaped}'"
                if captions_path.suffix.lower() == ".ass"
                else f"subtitles='{escaped}'"
            )
            cmd.extend(
                [
                    "-vf",
                    vf,
                    "-map",
                    "0:v:0",
                    "-map",
                    "1:a:0",
                    "-c:v",
                    "libx264",
                    "-preset",
                    "veryfast",
                    "-crf",
                    "21",
                    "-pix_fmt",
                    "yuv420p",
                    "-c:a",
                    "aac",
                    "-b:a",
                    "192k",
                    "-movflags",
                    "+faststart",
                    "-shortest",
                    str(output_path),
                ]
            )
        else:
            cmd.extend(
                [
                    "-map",
                    "0:v:0",
                    "-map",
                    "1:a:0",
                    "-c:v",
                    "copy",
                    "-c:a",
                    "aac",
                    "-b:a",
                    "192k",
                    "-movflags",
                    "+faststart",
                    "-shortest",
                    str(output_path),
                ]
            )

        res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=300)
        if res.returncode != 0:
            # If libass/subtitles filter isn't compiled in FFmpeg, cleanly retry without burn-in.
            if captions_path and burn_in:
                self._mux_final(
                    video_path,
                    audio_path,
                    output_path,
                    captions_path=captions_path,
                    burn_in=False,
                )
                return
            raise RuntimeError(f"Final FFmpeg mux failed: {res.stderr.strip()}")
