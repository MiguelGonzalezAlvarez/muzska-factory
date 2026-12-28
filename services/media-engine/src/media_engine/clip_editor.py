"""video-use inspired prompt-driven footage selector & scene cutter.

Maps each scene's `bRollQuery` and `visualCue` to timestamped video segments,
selecting the best local/ingested clip and slicing it cleanly with FFmpeg.
"""

from __future__ import annotations

import hashlib
import shutil
import subprocess
from dataclasses import dataclass
from pathlib import Path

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
        source = self._resolve_source(scene)

        if source is not None and source.exists():
            src_dur = _probe_video_duration(source)
            start_sec = self._choose_start_offset(scene, src_dur, target_duration)
            self._cut_source_clip(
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
            )

        # Fallback: generate a dynamic stylized dark-arcade backdrop matching the scene mood.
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
        return None

    @staticmethod
    def _choose_start_offset(
        scene: SceneSpec, source_duration: float, target_duration: float
    ) -> float:
        if source_duration <= target_duration + 1.0:
            return 0.0
        # Deterministic prompt-seeded offset to avoid reusing the exact same opening frame.
        digest = hashlib.sha256(f"{scene.scene_id}:{scene.visual_cue}".encode()).digest()
        ratio = int.from_bytes(digest[:2], "big") / 65535.0
        max_start = max(0.0, source_duration - target_duration - 0.5)
        return round(min(max_start, max_start * 0.15 + max_start * 0.7 * ratio), 2)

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
    ) -> None:
        vf = (
            f"scale={width}:{height}:force_original_aspect_ratio=increase,"
            f"crop={width}:{height},fps={fps},format=yuv420p"
        )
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
            "-an",
            "-vf",
            vf,
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "23",
            str(output_path),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=180)
        if res.returncode != 0:
            raise RuntimeError(f"Clip cutting failed for {source}: {res.stderr.strip()}")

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
        palette = ["#11131C", "#1A1423", "#101D24", "#1F1318", "#141B29"]
        idx = int(hashlib.sha256(scene.scene_id.encode()).hexdigest()[:4], 16) % len(palette)
        bg_color = palette[idx]
        cmd = [
            self.ffmpeg_bin,
            "-y",
            "-f",
            "lavfi",
            "-i",
            f"color=c={bg_color}:s={width}x{height}:r={fps}:d={duration_seconds:.3f}",
            "-vf",
            "vignette=PI/4,format=yuv420p",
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
