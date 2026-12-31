"""Reference video shot-by-shot blueprint analyzer (`JuneYaooo/rea-video` + FFmpeg fallback).

Integrates optional `rea-video` CLI (Apache-2.0) when available on PATH or via `REA_VIDEO_BIN`,
and always provides a deterministic built-in FFmpeg/ffprobe analyzer emitting:
- `reference-blueprint.json` matching `@muzska/contracts` `ReferenceBlueprintSchema`
- `VIDEO.md` shot-by-shot pacing, loudness, and silence blueprint
"""

from __future__ import annotations

import json
import os
import re
import shutil
import statistics
import subprocess
from pathlib import Path

from media_engine.models import ReferenceBlueprint
from media_engine.renderer import probe_video_stream

_PTS_TIME_RE = re.compile(r"pts_time:(\d+(?:\.\d+)?)")
_EBUR_I_RE = re.compile(r"^\s*I:\s*(-?\d+(?:\.\d+)?)\s*LUFS", re.MULTILINE)
_EBUR_LRA_RE = re.compile(r"^\s*LRA:\s*(-?\d+(?:\.\d+)?)\s*LU", re.MULTILINE)
_SILENCE_START_RE = re.compile(r"silence_start:\s*(\d+(?:\.\d+)?)")


class ReferenceAnalyzer:
    """Analyzes a local video file into a `ReferenceBlueprint` JSON + `VIDEO.md`."""

    def __init__(
        self,
        *,
        ffmpeg_bin: str | None = None,
        rea_video_bin: str | None = None,
    ) -> None:
        self.ffmpeg_bin = ffmpeg_bin or shutil.which("ffmpeg") or "ffmpeg"
        env_rea = os.environ.get("REA_VIDEO_BIN", "").strip()
        self.rea_video_bin = rea_video_bin or (env_rea if env_rea else shutil.which("rea-video"))

    def is_rea_video_available(self) -> bool:
        return bool(self.rea_video_bin and shutil.which(self.rea_video_bin))

    def _detect_scene_cuts(self, video_path: Path, threshold: float = 0.32) -> list[float]:
        cmd = [
            self.ffmpeg_bin,
            "-hide_banner",
            "-i",
            str(video_path),
            "-vf",
            f"select='gt(scene,{threshold:.2f})',showinfo",
            "-f",
            "null",
            "-",
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=180)
        timestamps: list[float] = []
        for match in _PTS_TIME_RE.finditer(res.stderr):
            try:
                timestamps.append(float(match.group(1)))
            except ValueError:
                continue
        return sorted(timestamps)

    def _measure_ebur128(self, video_path: Path) -> tuple[float | None, float | None]:
        cmd = [
            self.ffmpeg_bin,
            "-hide_banner",
            "-i",
            str(video_path),
            "-af",
            "ebur128=framelog=quiet",
            "-f",
            "null",
            "-",
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=120)
        i_matches = _EBUR_I_RE.findall(res.stderr)
        lra_matches = _EBUR_LRA_RE.findall(res.stderr)
        lufs = float(i_matches[-1]) if i_matches else None
        lra = float(lra_matches[-1]) if lra_matches else None
        return (lufs, lra)

    def _count_silences(self, video_path: Path) -> int:
        cmd = [
            self.ffmpeg_bin,
            "-hide_banner",
            "-i",
            str(video_path),
            "-af",
            "silencedetect=noise=-32dB:d=0.4",
            "-f",
            "null",
            "-",
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=120)
        return len(_SILENCE_START_RE.findall(res.stderr))

    def _try_rea_video(self, video_path: Path, out_dir: Path) -> Path | None:
        if not self.is_rea_video_available() or not self.rea_video_bin:
            return None
        rea_out = out_dir / "VIDEO.md"
        try:
            res = subprocess.run(
                [self.rea_video_bin, str(video_path), "-o", str(rea_out)],
                capture_output=True,
                text=True,
                check=False,
                timeout=300,
            )
            if res.returncode == 0 and rea_out.is_file():
                return rea_out
        except Exception:
            pass
        return None

    def analyze(
        self,
        video_path: Path,
        *,
        output_dir: Path,
        scene_threshold: float = 0.32,
    ) -> ReferenceBlueprint:
        """Analyze `video_path` and write `reference-blueprint.json` + `VIDEO.md`."""
        video_path = Path(video_path).resolve()
        if not video_path.is_file():
            raise FileNotFoundError(f"Reference video not found: {video_path}")

        output_dir = Path(output_dir).resolve()
        output_dir.mkdir(parents=True, exist_ok=True)

        width, height, duration = probe_video_stream(video_path)
        duration = max(0.1, duration)
        cuts = self._detect_scene_cuts(video_path, threshold=scene_threshold)
        lufs, lra = self._measure_ebur128(video_path)
        silence_count = self._count_silences(video_path)

        # Compute shot intervals from cut timestamps.
        boundaries = [0.0, *[t for t in cuts if 0.0 < t < duration], duration]
        shot_lengths = [
            max(0.05, boundaries[i + 1] - boundaries[i]) for i in range(len(boundaries) - 1)
        ]
        shot_count = len(shot_lengths)
        cuts_per_minute = round((len(cuts) / duration) * 60.0, 2)
        median_shot = (
            round(statistics.median(shot_lengths), 2) if shot_lengths else round(duration, 2)
        )
        avg_shot = round(sum(shot_lengths) / max(1, len(shot_lengths)), 2)

        md_path = self._try_rea_video(video_path, output_dir)
        backend_tag = "rea-video" if md_path is not None else "ffmpeg-fallback"
        if md_path is None:
            md_path = output_dir / "VIDEO.md"
            shot_rows = "\n".join(
                f"| {idx + 1} | {boundaries[idx]:.2f}s | {boundaries[idx + 1]:.2f}s | "
                f"{shot_lengths[idx]:.2f}s |"
                for idx in range(min(len(shot_lengths), 60))
            )
            lufs_str = f"{lufs:.1f} LUFS" if lufs is not None else "N/A"
            lra_str = f"{lra:.1f} LU" if lra is not None else "N/A"
            md_content = (
                f"# Reference Video Blueprint (`{video_path.name}`)\n\n"
                f"- **Analyzer:** `{backend_tag}`\n"
                f"- **Resolution:** `{width}x{height}`\n"
                f"- **Duration:** `{duration:.2f}s`\n"
                f"- **Cuts (`scene > {scene_threshold:.2f}`):** "
                f"`{len(cuts)}` (`{cuts_per_minute:.2f} CPM`)\n"
                f"- **Shots:** `{shot_count}` "
                f"(median `{median_shot:.2f}s`, avg `{avg_shot:.2f}s`)\n"
                f"- **Loudness:** `{lufs_str}` | **LRA:** `{lra_str}` | "
                f"**Silences (`-32 dB`):** `{silence_count}`\n\n"
                f"## Shot Timeline\n\n"
                f"| Shot # | Start | End | Duration |\n"
                f"|---:|---:|---:|---:|\n"
                f"{shot_rows}\n"
            )
            md_path.write_text(md_content, encoding="utf-8")

        summary = (
            f"{backend_tag}: {duration:.1f}s, {cuts_per_minute:.2f} CPM, "
            f"{shot_count} shots (median {median_shot:.2f}s), "
            f"silences={silence_count}"
        )
        blueprint = ReferenceBlueprint(
            source_path=str(video_path),
            duration_seconds=round(duration, 3),
            cuts_per_minute=cuts_per_minute,
            median_shot_seconds=median_shot,
            lufs=lufs,
            lra=lra,
            shot_count=shot_count,
            summary=summary,
            blueprint_markdown_path=str(md_path),
        )
        json_path = output_dir / "reference-blueprint.json"
        json_path.write_text(
            json.dumps(blueprint.model_dump(by_alias=True), indent=2, ensure_ascii=False),
            encoding="utf-8",
        )
        return blueprint
