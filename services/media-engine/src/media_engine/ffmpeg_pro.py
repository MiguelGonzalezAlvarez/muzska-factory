"""Pro FFmpeg filtergraph helpers (LGPL-2.1+):
- `libass` Impact-style white black-stroked commentary/translation text (NOT Spanish VO captions)
- Sub-pixel jitter-free `zoompan` using upscaled canvas (`scale=min(iw*4,7680):-2`)
- Real two-pass FFmpeg `loudnorm` measurement + linear pass-2 filter builder
"""

from __future__ import annotations

import json
import subprocess
from pathlib import Path

from media_engine.captions import format_ass_timestamp
from media_engine.models import Resolution


def _extract_loudnorm_json(stderr: str) -> str | None:
    """Locate the FFmpeg `loudnorm` JSON object without regex backtracking."""
    marker = stderr.find('"input_i"')
    if marker == -1:
        return None
    start = stderr.rfind("{", 0, marker)
    end = stderr.find("}", marker)
    if start == -1 or end == -1 or end <= start:
        return None
    return stderr[start : end + 1]


def build_impact_ass_document(
    entries: list[tuple[float, float, str]],
    *,
    resolution: Resolution = Resolution.HD_1080P,
    font_name: str = "Impact",
    font_size: int = 76,
) -> str:
    """Build a crisp `libass` document for selective non-VO commentary/translation slams.

    White uppercase bold Impact text with thick black outline (`Outline=5`) and hard drop
    shadow (`Shadow=3`) — strictly for selective editorial notes / English clip translations,
    NEVER for Spanish VO subtitles.
    """
    width, height = resolution.dimensions
    scaled_font = font_size if resolution is Resolution.HD_1080P else font_size * 2
    margin_v = 56 if resolution is Resolution.HD_1080P else 112

    header = (
        "[Script Info]\n"
        "Title: Muzska89 Selective Impact Commentary\n"
        "ScriptType: v4.00+\n"
        f"PlayResX: {width}\n"
        f"PlayResY: {height}\n"
        "WrapStyle: 0\n\n"
        "[V4+ Styles]\n"
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, "
        "BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, "
        "BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n"
        f"Style: ImpactMeme,{font_name},{scaled_font},&H00FFFFFF,&H000000FF,&H00000000,"
        f"&H90000000,-1,0,0,0,100,100,0,0,1,5,3,2,40,40,{margin_v},1\n\n"
        "[Events]\n"
        "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n"
    )
    lines: list[str] = []
    for start, end, text in entries:
        clean = text.strip().upper().replace("{", "\\{").replace("}", "\\}")
        if not clean:
            continue
        s_ts = format_ass_timestamp(max(0.0, start))
        e_ts = format_ass_timestamp(max(start + 0.1, end))
        lines.append(f"Dialogue: 0,{s_ts},{e_ts},ImpactMeme,,0,0,0,,{clean}")
    return header + "\n".join(lines) + "\n"


def build_smooth_zoompan_filter(
    width: int,
    height: int,
    duration_seconds: float,
    *,
    fps: int = 30,
    zoom_end: float = 1.22,
) -> str:
    """Build a sub-pixel jitter-free FFmpeg `zoompan` filter via 4x upscaled canvas."""
    total_frames = max(1, int(round(max(0.5, duration_seconds) * fps)))
    delta = max(0.02, zoom_end - 1.0)
    step = delta / total_frames
    return (
        f"scale=min(iw*4\\,7680):-2,"
        f"zoompan=z='min(zoom+{step:.6f}\\,{zoom_end:.3f})':"
        f"x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':"
        f"d={total_frames}:s={width}x{height}:fps={fps},"
        f"scale={width}:{height},format=yuv420p"
    )


def measure_two_pass_loudnorm_filter(
    input_wav: Path,
    *,
    target_i: float = -12.0,
    target_tp: float = -1.0,
    target_lra: float = 11.0,
    ffmpeg_bin: str = "ffmpeg",
) -> str:
    """Run Pass-1 FFmpeg `loudnorm` measurement and return linear Pass-2 filter string.

    Cleanly falls back to single-pass `loudnorm` if measurement fails or input is silent.
    """
    fallback = f"loudnorm=I={target_i:.1f}:TP={target_tp:.1f}:LRA={target_lra:.1f}"
    if not input_wav.is_file():
        return fallback

    cmd = [
        ffmpeg_bin,
        "-hide_banner",
        "-i",
        str(input_wav),
        "-af",
        f"{fallback}:print_format=json",
        "-f",
        "null",
        "-",
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=90)
    raw_json = _extract_loudnorm_json(res.stderr)
    if not raw_json:
        return fallback
    try:
        stats = json.loads(raw_json)
        measured_i = float(stats["input_i"])
        measured_tp = float(stats["input_tp"])
        measured_lra = float(stats["input_lra"])
        measured_thresh = float(stats["input_thresh"])
        offset = float(stats["target_offset"])
        if any(
            val != val or val in (float("inf"), float("-inf"))
            for val in (measured_i, measured_tp, measured_lra, measured_thresh, offset)
        ):
            return fallback
        return (
            f"loudnorm=I={target_i:.1f}:TP={target_tp:.1f}:LRA={target_lra:.1f}:"
            f"measured_I={measured_i:.2f}:measured_TP={measured_tp:.2f}:"
            f"measured_LRA={measured_lra:.2f}:measured_thresh={measured_thresh:.2f}:"
            f"offset={offset:.2f}:linear=true"
        )
    except Exception:
        return fallback
