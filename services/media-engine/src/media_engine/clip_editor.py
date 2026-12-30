"""video-use inspired prompt-driven footage selector & scene cutter.

Maps each scene's `bRollQuery` and `visualCue` to timestamped video segments,
selecting the best local/ingested clip and slicing it cleanly with FFmpeg.
When offline or no B-roll is available, generates a dynamic animated arcade/essay
backdrop (gradient + retro grid + Ken Burns pan/zoom) so there is never a static black void.
"""

from __future__ import annotations

import hashlib
import shutil
import subprocess
from dataclasses import dataclass
from pathlib import Path

from PIL import Image, ImageDraw

from media_engine.models import Resolution, SceneSpec


@dataclass(frozen=True)
class SelectedSegment:
    """A timestamped video segment chosen for a script scene."""

    scene_id: str
    source_path: Path | None
    clip_path: Path
    start_seconds: float
    duration_seconds: float
    selection_reason: str
    is_synthetic: bool = False
    has_diegetic_audio: bool = False


def _probe_video_duration(video_path: Path) -> float:
    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        str(video_path),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=30)
    try:
        return max(0.0, float(res.stdout.strip()))
    except ValueError:
        return 0.0


def _score_candidate(query_tokens: set[str], candidate_path: Path) -> int:
    stem_tokens = {
        tok for tok in candidate_path.stem.lower().replace("-", "_").split("_") if len(tok) >= 2
    }
    return len(query_tokens & stem_tokens)


# Act-themed moody palettes: (top_rgb, bottom_rgb, accent_rgb)
_ACT_BACKDROP_PALETTES: list[
    tuple[tuple[int, int, int], tuple[int, int, int], tuple[int, int, int]]
] = [
    ((26, 20, 48), (12, 16, 30), (230, 57, 70)),  # Act 1: Midnight violet + crimson
    ((18, 34, 52), (10, 18, 28), (255, 209, 102)),  # Act 2: Deep steel blue + gold
    ((34, 22, 42), (16, 12, 24), (244, 162, 97)),  # Act 3: Dark plum + amber
    ((56, 16, 26), (18, 10, 16), (255, 77, 109)),  # Act 4: Rant crimson + ember
    ((16, 36, 40), (10, 20, 24), (72, 202, 228)),  # Act 5: Sincere teal + ice
    ((32, 24, 18), (14, 12, 16), (255, 183, 3)),  # Act 6: Verdict bronze + gold
]


def _render_backdrop_still(
    scene: SceneSpec,
    out_png: Path,
    *,
    width: int,
    height: int,
) -> Path:
    """Create a rich oversized still canvas for smooth FFmpeg Ken Burns motion."""
    # Oversize by 12% so FFmpeg can pan/drift cleanly without black borders.
    cw = int(width * 1.12)
    ch = int(height * 1.12)
    act_idx = ((scene.act_number or 1) - 1) % len(_ACT_BACKDROP_PALETTES)
    top_rgb, bot_rgb, accent_rgb = _ACT_BACKDROP_PALETTES[act_idx]

    # Build vertical gradient quickly using a 1px strip scaled up.
    strip = Image.new("RGB", (1, ch))
    strip_px = strip.load()
    assert strip_px is not None
    for y in range(ch):
        ratio = y / max(1, ch - 1)
        r = int(top_rgb[0] + (bot_rgb[0] - top_rgb[0]) * ratio)
        g = int(top_rgb[1] + (bot_rgb[1] - top_rgb[1]) * ratio)
        b = int(top_rgb[2] + (bot_rgb[2] - top_rgb[2]) * ratio)
        strip_px[0, y] = (r, g, b)
    canvas = strip.resize((cw, ch), Image.Resampling.BILINEAR).convert("RGBA")

    overlay = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    # Subtle diagonal retro-essay grid & scanline texture
    grid_step = max(64, int(cw / 22))
    for gx in range(0, cw, grid_step):
        draw.line([(gx, 0), (gx, ch)], fill=(*accent_rgb, 20), width=1)
    for gy in range(0, ch, grid_step):
        draw.line([(0, gy), (cw, gy)], fill=(*accent_rgb, 20), width=1)

    # Soft ambient accent glows in opposite corners
    draw.ellipse(
        [-int(cw * 0.15), -int(ch * 0.2), int(cw * 0.45), int(ch * 0.45)],
        fill=(*accent_rgb, 34),
    )
    draw.ellipse(
        [int(cw * 0.60), int(ch * 0.55), int(cw * 1.15), int(ch * 1.15)],
        fill=(*accent_rgb, 28),
    )

    # Subtle framing bar (no debug text overlays)
    draw.rectangle([0, 0, cw, max(6, int(ch * 0.008))], fill=(*accent_rgb, 140))

    final_img = Image.alpha_composite(canvas, overlay).convert("RGB")
    final_img.save(out_png, format="PNG")
    return out_png


class ClipEditor:
    """Prompt-driven footage matcher and FFmpeg scene cutter."""

    def __init__(
        self,
        work_dir: Path,
        *,
        footage_pool: list[Path] | None = None,
        ffmpeg_bin: str | None = None,
    ) -> None:
        self.work_dir = work_dir.resolve()
        self.work_dir.mkdir(parents=True, exist_ok=True)
        self.footage_pool = [p.resolve() for p in (footage_pool or []) if p.exists()]
        self.ffmpeg_bin = ffmpeg_bin or shutil.which("ffmpeg") or "ffmpeg"

    def select_and_cut(
        self,
        scene: SceneSpec,
        *,
        target_duration: float,
        resolution: Resolution = Resolution.HD_1080P,
        fps: int = 30,
    ) -> SelectedSegment:
        """Select the best matching footage for a scene and cut/render a normalized clip."""
        width, height = resolution.dimensions
        out_path = self.work_dir / f"clip_{scene.scene_id}.mp4"

        # Fast-cut multi-shot assembly when `scene.shot_beats` is populated OR when a real-footage
        # scene is > 8s (auto-split into 3.5-4.5s distinct cuts to hit Muzska89's 8-16 CPM!).
        if self.footage_pool and (
            (scene.shot_beats and len(scene.shot_beats) >= 2) or target_duration > 8.0
        ):
            assembled = self._render_shot_beats(
                scene,
                out_path,
                target_duration=target_duration,
                width=width,
                height=height,
                fps=fps,
            )
            if assembled is not None:
                return assembled

        source = self._resolve_source(scene)

        if source is not None and source.exists():
            src_dur = _probe_video_duration(source)
            start_sec = self._choose_start_offset(scene, src_dur, target_duration)
            has_aud = self._cut_source_clip(
                source,
                out_path,
                start_seconds=start_sec,
                duration_seconds=target_duration,
                width=width,
                height=height,
                fps=fps,
            )
            return SelectedSegment(
                scene_id=scene.scene_id,
                source_path=source,
                clip_path=out_path,
                start_seconds=start_sec,
                duration_seconds=target_duration,
                selection_reason=f"matched:{source.name}@{start_sec:.1f}s",
                is_synthetic=False,
                has_diegetic_audio=has_aud,
            )

        # Fallback: generate a dynamic animated moody backdrop (never a static black void).
        self._render_stylized_backdrop(
            scene,
            out_path,
            duration_seconds=target_duration,
            width=width,
            height=height,
            fps=fps,
        )
        fallback_tag = scene.b_roll_query or scene.visual_cue or "default"
        return SelectedSegment(
            scene_id=scene.scene_id,
            source_path=None,
            clip_path=out_path,
            start_seconds=0.0,
            duration_seconds=target_duration,
            selection_reason=f"synthetic-backdrop:{fallback_tag}",
            is_synthetic=True,
        )

    def _render_shot_beats(
        self,
        scene: SceneSpec,
        output_path: Path,
        *,
        target_duration: float,
        width: int,
        height: int,
        fps: int,
    ) -> SelectedSegment | None:
        """Cut and concatenate distinct 3-5s sub-shots for `scene.shot_beats` (8-16 CPM)."""
        from media_engine.models import ShotBeat

        beats = list(scene.shot_beats)
        if len(beats) < 2:
            # Auto-slice longer scenes into 3.8s distinct shots across the footage pool.
            n_cuts = max(2, min(7, int(round(target_duration / 3.8))))
            per_dur = target_duration / n_cuts
            beats = [
                ShotBeat(
                    query=scene.b_roll_query or scene.visual_cue or scene.scene_id,
                    duration_seconds=per_dur,
                    purpose=f"auto_cut_{i}",
                )
                for i in range(n_cuts)
            ]

        total_beat_dur = sum(b.duration_seconds for b in beats)
        if total_beat_dur <= 0:
            return None
        scale_ratio = target_duration / total_beat_dur
        beat_clips: list[Path] = []
        used_sources: list[str] = []
        any_audio = False
        pool_len = len(self.footage_pool)

        for b_idx, beat in enumerate(beats):
            beat_dur = max(0.8, beat.duration_seconds * scale_ratio)
            pseudo_scene = scene.model_copy(
                update={
                    "scene_id": f"{scene.scene_id}_b{b_idx:02d}",
                    "b_roll_query": beat.query,
                    "visual_cue": beat.purpose or beat.query,
                }
            )
            # Rotate across distinct pool clips on consecutive beats so every cut pops visually.
            src = self._resolve_source(pseudo_scene)
            if pool_len > 1 and src is not None:
                base_idx = self.footage_pool.index(src) if src in self.footage_pool else 0
                scene_salt = int(hashlib.sha256(scene.scene_id.encode()).hexdigest()[:4], 16)
                src = self.footage_pool[(base_idx + scene_salt + b_idx) % pool_len]
            if src is None or not src.exists():
                continue
            src_dur = _probe_video_duration(src)
            start_sec = self._choose_start_offset(pseudo_scene, src_dur, beat_dur)
            beat_out = self.work_dir / f"beat_{scene.scene_id}_{b_idx:02d}.mp4"
            has_aud = self._cut_source_clip(
                src,
                beat_out,
                start_seconds=start_sec,
                duration_seconds=beat_dur,
                width=width,
                height=height,
                fps=fps,
            )
            if beat_out.exists():
                beat_clips.append(beat_out)
                used_sources.append(f"{src.name}@{start_sec:.1f}s")
                any_audio = any_audio or has_aud

        if not beat_clips:
            return None
        if len(beat_clips) == 1:
            shutil.copy2(beat_clips[0], output_path)
        else:
            concat_txt = self.work_dir / f"beats_{scene.scene_id}.concat.txt"
            lines = [
                f"file '{str(p).replace(chr(39), chr(39) + chr(92) + chr(39) + chr(39))}'"
                for p in beat_clips
            ]
            concat_txt.write_text("\n".join(lines) + "\n", encoding="utf-8")
            res = subprocess.run(
                [
                    self.ffmpeg_bin,
                    "-y",
                    "-f",
                    "concat",
                    "-safe",
                    "0",
                    "-i",
                    str(concat_txt),
                    "-c",
                    "copy",
                    str(output_path),
                ],
                capture_output=True,
                text=True,
                check=False,
                timeout=120,
            )
            if res.returncode != 0 or not output_path.exists():
                return None

        return SelectedSegment(
            scene_id=scene.scene_id,
            source_path=self.footage_pool[0],
            clip_path=output_path,
            start_seconds=0.0,
            duration_seconds=target_duration,
            selection_reason=f"shot-beats({len(beat_clips)}):{','.join(used_sources[:3])}",
            is_synthetic=False,
            has_diegetic_audio=any_audio,
        )

    def _resolve_source(self, scene: SceneSpec) -> Path | None:
        if scene.b_roll_path:
            explicit = Path(scene.b_roll_path)
            if explicit.exists():
                return explicit.resolve()

        if not self.footage_pool:
            return None

        prompt_text = f"{scene.b_roll_query} {scene.visual_cue}".lower()
        tokens = {t for t in prompt_text.replace("-", " ").split() if len(t) >= 3}
        best: tuple[int, Path] | None = None
        for candidate in self.footage_pool:
            score = _score_candidate(tokens, candidate)
            if best is None or score > best[0]:
                best = (score, candidate)
        if best and best[0] > 0:
            return best[1]
        # Deterministic round-robin fallback across available B-roll pool clips.
        idx = int(hashlib.sha256(scene.scene_id.encode()).hexdigest()[:4], 16) % len(
            self.footage_pool
        )
        return self.footage_pool[idx]

    @staticmethod
    def _choose_start_offset(
        scene: SceneSpec, source_duration: float, target_duration: float
    ) -> float:
        if source_duration <= target_duration + 1.0:
            return 0.0
        digest = hashlib.sha256(f"{scene.scene_id}:{scene.visual_cue}".encode()).digest()
        ratio = int.from_bytes(digest[:2], "big") / 65535.0
        max_start = max(0.0, source_duration - target_duration - 0.5)
        return round(min(max_start, max_start * 0.10 + max_start * 0.80 * ratio), 2)

    def _cut_source_clip(
        self,
        source: Path,
        output_path: Path,
        *,
        start_seconds: float,
        duration_seconds: float,
        width: int,
        height: int,
        fps: int,
    ) -> bool:
        """Cut normalized video + preserve diegetic gameplay audio track when present."""
        vf = (
            f"scale={width}:{height}:force_original_aspect_ratio=increase,"
            f"crop={width}:{height},fps={fps},format=yuv420p"
        )
        # Check if source has an audio stream so concat keeps uniform streams across beats.
        probe = subprocess.run(
            [
                "ffprobe",
                "-v",
                "error",
                "-select_streams",
                "a:0",
                "-show_entries",
                "stream=codec_type",
                "-of",
                "default=noprint_wrappers=1:nokey=1",
                str(source),
            ],
            capture_output=True,
            text=True,
            check=False,
            timeout=15,
        )
        has_audio = "audio" in probe.stdout.lower()
        if has_audio:
            cmd = [
                self.ffmpeg_bin,
                "-y",
                "-ss",
                f"{start_seconds:.3f}",
                "-stream_loop",
                "-1",
                "-i",
                str(source),
                "-t",
                f"{duration_seconds:.3f}",
                "-vf",
                vf,
                "-c:v",
                "libx264",
                "-preset",
                "veryfast",
                "-crf",
                "23",
                "-video_track_timescale",
                "30000",
                "-c:a",
                "aac",
                "-ar",
                "44100",
                "-ac",
                "2",
                "-b:a",
                "128k",
                str(output_path),
            ]
        else:
            cmd = [
                self.ffmpeg_bin,
                "-y",
                "-ss",
                f"{start_seconds:.3f}",
                "-stream_loop",
                "-1",
                "-i",
                str(source),
                "-f",
                "lavfi",
                "-i",
                "anullsrc=r=44100:cl=stereo",
                "-t",
                f"{duration_seconds:.3f}",
                "-map",
                "0:v:0",
                "-map",
                "1:a:0",
                "-vf",
                vf,
                "-c:v",
                "libx264",
                "-preset",
                "veryfast",
                "-crf",
                "23",
                "-video_track_timescale",
                "30000",
                "-c:a",
                "aac",
                "-ar",
                "44100",
                "-ac",
                "2",
                "-b:a",
                "128k",
                str(output_path),
            ]
        res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=180)
        if res.returncode != 0:
            raise RuntimeError(f"Clip cutting failed for {source}: {res.stderr.strip()}")
        return has_audio

    def _render_stylized_backdrop(
        self,
        scene: SceneSpec,
        output_path: Path,
        *,
        duration_seconds: float,
        width: int,
        height: int,
        fps: int,
    ) -> None:
        still_png = self.work_dir / f"bg_{scene.scene_id}.png"
        _render_backdrop_still(scene, still_png, width=width, height=height)

        # Smooth Ken Burns horizontal+vertical pan across the 12% oversized canvas.
        dur = max(0.5, duration_seconds)
        direction = (
            1 if (int(hashlib.sha256(scene.scene_id.encode()).hexdigest()[:2], 16) % 2 == 0) else -1
        )
        if direction > 0:
            x_pan = f"(iw-{width})*min(1,t/{dur:.3f})"
        else:
            x_pan = f"(iw-{width})*(1-min(1,t/{dur:.3f}))"
        y_pan = f"(ih-{height})*(0.5+0.4*sin(2*PI*t/{max(dur, 4.0):.3f}))"
        vf = f"crop={width}:{height}:x='{x_pan}':y='{y_pan}',vignette=PI/5,format=yuv420p"

        cmd = [
            self.ffmpeg_bin,
            "-y",
            "-loop",
            "1",
            "-framerate",
            str(fps),
            "-i",
            str(still_png),
            "-t",
            f"{dur:.3f}",
            "-vf",
            vf,
            "-an",
            "-c:v",
            "libx264",
            "-preset",
            "ultrafast",
            "-crf",
            "24",
            str(output_path),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=120)
        if res.returncode != 0:
            raise RuntimeError(f"Synthetic backdrop render failed: {res.stderr.strip()}")
