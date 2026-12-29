"""FFmpeg final compositor & exporter for the Muzska89 Media Engine.

Assembles in parallel per-scene workers (`ThreadPoolExecutor`):
1. Act-varied TTS voiceover + `auto-editor` / FFmpeg pause removal
2. Procedural SFX stinger mixing (`sfxCue`)
3. `yt-dlp` cached B-roll ingestion (non-smoke) + `video-use` scene cutting / animated backdrops
4. HyperFrames transparent PNG overlays with real zoom/punch/shake/slide keyframes
5. Procedural or custom background music with FFmpeg `sidechaincompress` ducking
6. WhisperX / TTS-timing `.ass` / `.srt` non-overlapping karaoke captions
7. FFmpeg `loudnorm` mastering (`-14 LUFS`) + H.264/AAC 1080p/4K MP4 export & verification
"""

from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import tempfile
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from pathlib import Path

from media_engine.captions import CaptionGenerator
from media_engine.clip_editor import ClipEditor
from media_engine.hyperframes import HyperFramesGenerator, build_overlay_filter_complex
from media_engine.ingestor import MediaIngestor
from media_engine.models import (
    KeyframeMotion,
    MediaPipelineManifest,
    RenderReport,
    SceneSpec,
    WordTimestamp,
)
from media_engine.pause_remover import PauseRemover
from media_engine.sfx import generate_background_music, normalize_sfx_name, synthesize_sfx_cue
from media_engine.tts import (
    SynthesisResult,
    VoiceoverSynthesizer,
    apply_act_prosody,
    probe_audio_duration,
)

EXPLOSIVE_SFX_CUES = {"explosion", "flash-boom", "bass-drop"}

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


@dataclass(frozen=True)
class _RenderedScene:
    index: int
    video_path: Path
    audio_path: Path
    duration_seconds: float
    word_timings: list[WordTimestamp]
    tts_backend: str
    pause_backend: str


class VideoRenderer:
    """End-to-end FFmpeg video compositor for a `MediaPipelineManifest`."""

    def __init__(
        self,
        *,
        ffmpeg_bin: str | None = None,
        offline_tts: bool = False,
        footage_pool: list[Path] | None = None,
        max_workers: int = 4,
        fetch_broll: bool = True,
        broll_cache_dir: Path | None = None,
    ) -> None:
        self.ffmpeg_bin = ffmpeg_bin or shutil.which("ffmpeg") or "ffmpeg"
        self.tts = VoiceoverSynthesizer(offline_only=offline_tts)
        self.pause_remover = PauseRemover(ffmpeg_bin=self.ffmpeg_bin)
        self.captions = CaptionGenerator()
        self.footage_pool = list(footage_pool or [])
        self.max_workers = max(1, min(max_workers, os.cpu_count() or 4))
        self.fetch_broll = fetch_broll
        self.broll_cache_dir = broll_cache_dir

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

    def _resolve_broll_pool(
        self,
        scenes: list[SceneSpec],
        work_dir: Path,
        *,
        smoke: bool,
    ) -> list[Path]:
        if self.footage_pool:
            return [p for p in self.footage_pool if p.exists()]
        if smoke or not self.fetch_broll:
            return []

        queries = [s.b_roll_query for s in scenes if s.b_roll_query.strip()]
        if not queries:
            return []

        cache_dir = self.broll_cache_dir
        if cache_dir is None:
            env_cache = os.environ.get("MUZSKA_BROLL_CACHE_DIR")
            cache_dir = (
                Path(env_cache).expanduser()
                if env_cache
                else Path.home() / ".cache" / "muzska-factory" / "broll"
            )
        cache_dir.mkdir(parents=True, exist_ok=True)
        ingestor = MediaIngestor(cache_dir, rate_limit_seconds=0.2)
        return ingestor.search_broll_batch(queries, max_unique_queries=5, per_query_timeout=40)

    def _render_single_scene(
        self,
        idx: int,
        scene: SceneSpec,
        manifest: MediaPipelineManifest,
        work_dir: Path,
        clip_editor: ClipEditor,
        hyperframes: HyperFramesGenerator,
        *,
        smoke: bool,
        presynthesized: SynthesisResult | None = None,
        trailing_breath_seconds: float = 0.0,
    ) -> _RenderedScene:
        raw_wav = work_dir / f"vo_raw_{idx:03d}_{scene.scene_id}.wav"
        target_dur = min(scene.estimated_seconds, 2.0) if smoke else None
        vo_cfg = apply_act_prosody(manifest.voiceover, scene.act_number)
        if smoke:
            vo_cfg = vo_cfg.model_copy(update={"provider": "offline"})

        tts_text = (scene.tts_narration or scene.narration).strip()
        if presynthesized is not None:
            synth = presynthesized
        else:
            synth = self.tts.synthesize(
                tts_text,
                raw_wav,
                vo_cfg,
                target_duration=target_dur,
            )
        tts_backend = synth.backend

        final_wav = raw_wav
        scene_dur = synth.duration_seconds
        pause_backend = "disabled"
        should_remove_pauses = manifest.audio_mix.remove_pauses and manifest.voiceover.remove_pauses
        if should_remove_pauses:
            tight_wav = work_dir / f"vo_tight_{idx:03d}_{scene.scene_id}.wav"
            pause_margin = max(0.22, manifest.audio_mix.pause_margin_seconds)
            pause_res = self.pause_remover.tighten(
                raw_wav,
                tight_wav,
                margin_seconds=pause_margin,
                silence_threshold=manifest.audio_mix.silence_threshold,
                max_pause_ms=manifest.voiceover.max_pause_ms,
                prefer_ffmpeg=smoke,
            )
            final_wav = pause_res.output_path
            scene_dur = max(0.5, pause_res.edited_duration)
            pause_backend = pause_res.backend

        # Mix procedural SFX stinger if scene defines sfx_cue.
        if scene.sfx_cue and scene.sfx_cue.strip().lower() not in {"none", ""}:
            sfx_wav = work_dir / f"sfx_{idx:03d}_{scene.scene_id}.wav"
            synthesize_sfx_cue(scene.sfx_cue, sfx_wav)
            mixed_wav = work_dir / f"vo_sfx_{idx:03d}_{scene.scene_id}.wav"
            final_wav = self._mix_scene_sfx(final_wav, sfx_wav, mixed_wav)

        # Add intentional inter-scene breathing room (audio silence + matching video duration).
        breath_pad = max(0.0, trailing_breath_seconds)
        if breath_pad > 0.0:
            padded_wav = work_dir / f"vo_breath_{idx:03d}_{scene.scene_id}.wav"
            final_wav = self._pad_audio_breath(final_wav, padded_wav, breath_pad)
        total_scene_dur = scene_dur + breath_pad

        # Scale word timings to the post-pause-removal speech duration (before trailing breath).
        scale_factor = scene_dur / synth.duration_seconds if synth.duration_seconds > 0 else 1.0
        scaled_words = [
            WordTimestamp(
                word=w.word,
                start=round(w.start * scale_factor, 3),
                end=round(w.end * scale_factor, 3),
                confidence=w.confidence,
            )
            for w in synth.word_timings
        ]

        segment = clip_editor.select_and_cut(
            scene,
            target_duration=total_scene_dur,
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
            composited_scene = work_dir / f"scene_comp_{idx:03d}_{scene.scene_id}.mp4"
            self._apply_overlay(
                segment.clip_path,
                rendered_overlay.png_path,
                composited_scene,
                spec=scene.hyper_frame_overlay,
                scene_duration=total_scene_dur,
                resolution=manifest.resolution,
                fps=manifest.fps,
            )

        # Apply brief (~0.35s) explosive flash + micro camera-shake punch on high-impact scenes.
        raw_sfx = (scene.sfx_cue or "").strip().lower().replace("_", "-")
        is_explosive = (
            raw_sfx in EXPLOSIVE_SFX_CUES
            or normalize_sfx_name(raw_sfx) in {"explosion", "flash-boom"}
            or (
                scene.hyper_frame_overlay is not None
                and scene.hyper_frame_overlay.motion is KeyframeMotion.SHAKE
            )
        )
        if is_explosive:
            flash_png = hyperframes.render_explosion_flash(
                name=f"flash_{idx:03d}_{scene.scene_id}",
                resolution=manifest.resolution,
            )
            impact_scene = work_dir / f"scene_impact_{idx:03d}_{scene.scene_id}.mp4"
            self._apply_explosive_impact(
                composited_scene,
                flash_png,
                impact_scene,
                resolution=manifest.resolution,
                impact_duration=0.35,
            )
            composited_scene = impact_scene

        return _RenderedScene(
            index=idx,
            video_path=composited_scene,
            audio_path=final_wav,
            duration_seconds=total_scene_dur,
            word_timings=scaled_words,
            tts_backend=tts_backend,
            pause_backend=pause_backend,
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
        scenes = manifest.scenes[:3] if smoke else manifest.scenes
        broll_pool = self._resolve_broll_pool(scenes, work_dir, smoke=smoke)

        clip_editor = ClipEditor(
            work_dir / "clips",
            footage_pool=broll_pool,
            ffmpeg_bin=self.ffmpeg_bin,
        )
        hyperframes = HyperFramesGenerator(work_dir / "overlays")

        # For f5-spanish / local-clone / xtts, load model once per batch to keep RAM low & fast.
        presynth_map: dict[int, SynthesisResult] = {}
        eff_provider = self.tts._effective_provider(manifest.voiceover)
        if not smoke and not self.tts.offline_only:
            batch_items = [
                (
                    f"s{idx:03d}",
                    (scene.tts_narration or scene.narration).strip(),
                    work_dir / f"vo_raw_{idx:03d}_{scene.scene_id}.wav",
                )
                for idx, scene in enumerate(scenes)
            ]
            batch_res: dict[str, SynthesisResult] = {}
            if eff_provider == "f5-spanish" and self.tts.f5_spanish_backend.is_available(
                manifest.voiceover.voice_ref, manifest.voiceover.voice_ref_text
            ):
                batch_res = self.tts.f5_spanish_backend.synthesize_batch(
                    batch_items, manifest.voiceover
                )
            elif eff_provider in {"local-clone", "xtts"} and (
                self.tts.local_clone_backend.is_available(manifest.voiceover.voice_ref)
            ):
                batch_res = self.tts.local_clone_backend.synthesize_batch(
                    batch_items, manifest.voiceover
                )
            for idx in range(len(scenes)):
                key = f"s{idx:03d}"
                if key in batch_res:
                    presynth_map[idx] = batch_res[key]

        # Compute intentional inter-scene breathing gaps: 0.35s normal, 0.65s before a new act.
        breath_gaps: list[float] = []
        for idx, scene in enumerate(scenes):
            if idx + 1 >= len(scenes):
                breath_gaps.append(0.0)
            else:
                next_scene = scenes[idx + 1]
                act_changed = (
                    scene.act_number is not None
                    and next_scene.act_number is not None
                    and next_scene.act_number != scene.act_number
                )
                breath_gaps.append(0.65 if act_changed else 0.35)

        worker_count = min(self.max_workers, len(scenes))
        if worker_count > 1:
            with ThreadPoolExecutor(max_workers=worker_count) as pool:
                futures = [
                    pool.submit(
                        self._render_single_scene,
                        idx,
                        scene,
                        manifest,
                        work_dir,
                        clip_editor,
                        hyperframes,
                        smoke=smoke,
                        presynthesized=presynth_map.get(idx),
                        trailing_breath_seconds=breath_gaps[idx],
                    )
                    for idx, scene in enumerate(scenes)
                ]
                rendered_scenes = [f.result() for f in futures]
        else:
            rendered_scenes = [
                self._render_single_scene(
                    idx,
                    scene,
                    manifest,
                    work_dir,
                    clip_editor,
                    hyperframes,
                    smoke=smoke,
                    presynthesized=presynth_map.get(idx),
                    trailing_breath_seconds=breath_gaps[idx],
                )
                for idx, scene in enumerate(scenes)
            ]

        # Ensure strict original scene order before concatenation & timeline assembly.
        rendered_scenes.sort(key=lambda rs: rs.index)
        scene_videos = [rs.video_path for rs in rendered_scenes]
        scene_audios = [rs.audio_path for rs in rendered_scenes]
        tts_backend = rendered_scenes[-1].tts_backend if rendered_scenes else "unknown"
        pause_backend = rendered_scenes[-1].pause_backend if rendered_scenes else "disabled"

        timeline_words: list[WordTimestamp] = []
        cursor = 0.0
        for rs in rendered_scenes:
            for w in rs.word_timings:
                timeline_words.append(
                    WordTimestamp(
                        word=w.word,
                        start=round(cursor + w.start, 3),
                        end=round(cursor + w.end, 3),
                        confidence=w.confidence,
                    )
                )
            cursor += rs.duration_seconds

        concat_video = work_dir / "concat_video.mp4"
        concat_audio = work_dir / "concat_vo.wav"
        self._concat_media(scene_videos, concat_video, is_audio=False)
        self._concat_media(scene_audios, concat_audio, is_audio=True)

        # Mix background music with sidechain ducking (procedural bed if none provided).
        master_audio = concat_audio
        bg_music_path: Path | None = None
        if manifest.audio_mix.background_music_path:
            candidate = Path(manifest.audio_mix.background_music_path)
            if candidate.exists():
                bg_music_path = candidate
        if bg_music_path is None:
            bg_music_path = generate_background_music(
                work_dir / "procedural_bgm.wav",
                duration_seconds=8.0 if smoke else 16.0,
                seed=manifest.title,
            )

        if bg_music_path.exists():
            master_audio = work_dir / "master_audio.wav"
            self._mix_background_music(
                concat_audio,
                bg_music_path,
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

        # Final H.264 / AAC mux + loudnorm (-14 LUFS) + optional burned-in captions.
        self._mux_final(
            concat_video,
            master_audio,
            output_path,
            captions_path=captions_path,
            burn_in=manifest.captions.burn_in,
            target_lufs=manifest.audio_mix.target_lufs,
        )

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

    def _pad_audio_breath(self, voice_wav: Path, output_wav: Path, pad_seconds: float) -> Path:
        """Append clean silence to the end of a scene WAV for natural breathing room."""
        cmd = [
            self.ffmpeg_bin,
            "-y",
            "-i",
            str(voice_wav),
            "-af",
            f"apad=pad_dur={pad_seconds:.3f}",
            "-ar",
            "44100",
            "-ac",
            "2",
            "-c:a",
            "pcm_s16le",
            str(output_wav),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=60)
        if res.returncode != 0 or not output_wav.exists():
            return voice_wav
        return output_wav

    def _apply_explosive_impact(
        self,
        clip_path: Path,
        flash_png: Path,
        output_path: Path,
        *,
        resolution,
        impact_duration: float = 0.35,
    ) -> None:
        """Composite a brief explosive radial flash + micro camera-shake punch at scene start."""
        width, height = resolution.dimensions
        # Overscale by ~4% during the first `impact_duration` seconds so sinusoidal crop shake
        # never exposes black edges, then overlay the radial flash PNG for `impact_duration`.
        pad_w = width + 48
        pad_h = height + 28
        shake_x = f"if(lt(t,{impact_duration:.2f}),24+16*sin(65*t),24)"
        shake_y = f"if(lt(t,{impact_duration:.2f}),14+10*cos(72*t),14)"
        filter_complex = (
            f"[0:v]scale={pad_w}:{pad_h},crop={width}:{height}:x='{shake_x}':y='{shake_y}'[shaken];"
            f"[shaken][1:v]overlay=0:0:enable='between(t,0,{impact_duration:.2f})'[vout]"
        )
        cmd = [
            self.ffmpeg_bin,
            "-y",
            "-i",
            str(clip_path),
            "-i",
            str(flash_png),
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
            shutil.copy2(clip_path, output_path)

    def _mix_scene_sfx(self, voice_wav: Path, sfx_wav: Path, output_wav: Path) -> Path:
        """Blend a procedural SFX stinger at scene entry (-7 dB relative to narration)."""
        filter_complex = (
            "[1:a]volume=-7dB[sfx];[0:a][sfx]amix=inputs=2:duration=first:normalize=0[aout]"
        )
        cmd = [
            self.ffmpeg_bin,
            "-y",
            "-i",
            str(voice_wav),
            "-i",
            str(sfx_wav),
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
        res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=60)
        if res.returncode != 0 or not output_wav.exists():
            return voice_wav
        return output_wav

    def _apply_overlay(
        self,
        clip_path: Path,
        overlay_png: Path,
        output_path: Path,
        *,
        spec,
        scene_duration: float,
        resolution,
        fps: int,
    ) -> None:
        width, height = resolution.dimensions
        start = min(spec.start_offset_seconds, max(0.0, scene_duration - 0.1))
        max_dur = max(0.8, scene_duration - 0.5)
        end = min(scene_duration, start + min(spec.duration_seconds, max_dur))
        filter_complex = build_overlay_filter_complex(
            spec.motion,
            start,
            end,
            width=width,
            height=height,
            fps=fps,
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
            f"[vo_main][ducked]amix=inputs=2:duration=first:dropout_transition=2:normalize=0[aout]"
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
        target_lufs: float = -14.0,
    ) -> None:
        af_loudnorm = f"loudnorm=I={target_lufs:.1f}:TP=-1.5:LRA=11"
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
                    "-af",
                    af_loudnorm,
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
                    "-ar",
                    "48000",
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
                    "-af",
                    af_loudnorm,
                    "-map",
                    "0:v:0",
                    "-map",
                    "1:a:0",
                    "-c:v",
                    "copy",
                    "-c:a",
                    "aac",
                    "-ar",
                    "48000",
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
            if captions_path and burn_in:
                self._mux_final(
                    video_path,
                    audio_path,
                    output_path,
                    captions_path=captions_path,
                    burn_in=False,
                    target_lufs=target_lufs,
                )
                return
            raise RuntimeError(f"Final FFmpeg mux failed: {res.stderr.strip()}")
