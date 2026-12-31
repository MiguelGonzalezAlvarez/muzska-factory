"""Clean-room 9:16 vertical Shorts exporter (1080x1920, zero AGPL code).

Extracts up to `max_shorts` high-punch clips marked `shortClipCandidate: true` from a
rendered 16:9 MP4 into crisp vertical `1080x1920` Shorts MP4 files:
- Blurred atmospheric 9:16 background + sharp centered 16:9 action frame
- Preserves `48000 Hz` stereo AAC audio
- ZERO burned-in captions by default (opt-in via `burn_captions=True` only)
"""

from __future__ import annotations

import shutil
import subprocess
from dataclasses import dataclass
from pathlib import Path

from media_engine.ffmpeg_pro import build_impact_ass_document
from media_engine.models import MediaPipelineManifest, Resolution
from media_engine.renderer import probe_video_stream


@dataclass(frozen=True)
class ExportedShort:
    """Metadata for a single exported 1080x1920 vertical Short."""

    scene_id: str
    output_path: Path
    start_seconds: float
    duration_seconds: float
    width: int
    height: int


def export_shorts(
    video_path: Path,
    manifest: MediaPipelineManifest,
    output_dir: Path,
    *,
    max_shorts: int = 5,
    burn_captions: bool = False,
    ffmpeg_bin: str | None = None,
) -> list[ExportedShort]:
    """Export up to `max_shorts` vertical 1080x1920 Shorts clips from a 16:9 MP4."""
    video_path = Path(video_path).resolve()
    if not video_path.is_file():
        raise FileNotFoundError(f"Input video not found for Shorts export: {video_path}")

    output_dir = Path(output_dir).resolve()
    output_dir.mkdir(parents=True, exist_ok=True)
    ff = ffmpeg_bin or shutil.which("ffmpeg") or "ffmpeg"

    _w, _h, total_dur = probe_video_stream(video_path)
    total_dur = max(1.0, total_dur)
    est_total = sum(max(0.5, s.estimated_seconds) for s in manifest.scenes)
    scale_t = total_dur / max(0.5, est_total)

    # Map each scene to its proportional [start, dur] window in the rendered MP4.
    windows: list[tuple[int, float, float]] = []
    cursor = 0.0
    for idx, scene in enumerate(manifest.scenes):
        dur = max(0.5, scene.estimated_seconds * scale_t)
        windows.append((idx, cursor, dur))
        cursor += dur

    # Prefer scenes flagged `short_clip_candidate=True`; fallback to first scenes if none marked.
    candidates = [w for w in windows if manifest.scenes[w[0]].short_clip_candidate]
    if not candidates:
        candidates = windows[: max(1, min(max_shorts, len(windows)))]
    selected = candidates[: max(1, max_shorts)]

    exported: list[ExportedShort] = []
    for clip_num, (scene_idx, start_s, dur_s) in enumerate(selected, start=1):
        scene = manifest.scenes[scene_idx]
        clip_start = min(start_s, max(0.0, total_dur - 0.5))
        clip_dur = max(0.5, min(dur_s, total_dur - clip_start, 58.0))
        out_mp4 = output_dir / f"short_{clip_num:02d}_{scene.scene_id}.mp4"

        # Clean-room 9:16 vertical layout: blurred atmospheric background + sharp centered 16:9.
        filter_complex = (
            "[0:v]split=2[bg_in][fg_in];"
            "[bg_in]scale=1080:1920:force_original_aspect_ratio=increase,"
            "crop=1080:1920,boxblur=24:6[bg];"
            "[fg_in]scale=1080:-2[fg];"
            "[bg][fg]overlay=(W-w)/2:(H-h)/2,format=yuv420p[vbase]"
        )
        v_map = "[vbase]"
        if burn_captions and scene.narration.strip():
            ass_path = output_dir / f"short_{clip_num:02d}_{scene.scene_id}.ass"
            ass_path.write_text(
                build_impact_ass_document(
                    [(0.1, max(0.4, clip_dur - 0.1), scene.narration[:90])],
                    resolution=Resolution.HD_1080P,
                    font_size=54,
                ),
                encoding="utf-8",
            )
            esc = str(ass_path).replace("\\", "/").replace(":", "\\:").replace("'", "\\'")
            filter_complex += f";[vbase]ass='{esc}'[vout]"
            v_map = "[vout]"

        cmd = [
            ff,
            "-y",
            "-ss",
            f"{clip_start:.3f}",
            "-i",
            str(video_path),
            "-t",
            f"{clip_dur:.3f}",
            "-filter_complex",
            filter_complex,
            "-map",
            v_map,
            "-map",
            "0:a:0?",
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "22",
            "-c:a",
            "aac",
            "-ar",
            "48000",
            "-b:a",
            "192k",
            "-movflags",
            "+faststart",
            str(out_mp4),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=180)
        if res.returncode != 0 or not out_mp4.is_file():
            raise RuntimeError(f"Shorts export failed for {scene.scene_id}: {res.stderr.strip()}")

        w, h, actual_dur = probe_video_stream(out_mp4)
        exported.append(
            ExportedShort(
                scene_id=scene.scene_id,
                output_path=out_mp4,
                start_seconds=round(clip_start, 3),
                duration_seconds=round(actual_dur, 3),
                width=w,
                height=h,
            )
        )

    return exported
