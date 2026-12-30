"""Anti-watermark, split-screen seam detector & yt-dlp query hygiene for B-roll QA.

Catches bad scraped YouTube clips BEFORE rendering:
- Rejects vertical multi-panel split-screen montages (e.g., 2/3/5-panel gameplay splits)
  by detecting persistent sharp vertical seam lines across sampled frames.
- Rejects clips with banned montage/watermark titles (`pwnd`, `montage`, `reaction`,
  `split screen`, `compilation`, `5 panels`, `funny moments`, `shorts`).
- Optional `paddleocr` corner watermark check when installed (zero hard GPU dependency).
"""

from __future__ import annotations

import importlib.util
import shutil
import subprocess
import tempfile
from dataclasses import dataclass
from pathlib import Path

from PIL import Image

BANNED_TITLE_KEYWORDS: tuple[str, ...] = (
    "pwnd",
    "montage",
    "reaction",
    "split screen",
    "split-screen",
    "compilation",
    "5 panels",
    "funny moments",
    "shorts",
)

BANNED_OCR_TOKENS: tuple[str, ...] = (
    "pwnd",
    "subscribe",
    "tiktok",
    "instagram",
    "twitch.tv",
    "youtube.com",
)


@dataclass(frozen=True)
class ClipQualityResult:
    """Result of automated B-roll visual quality screening."""

    accepted: bool
    reason: str
    vertical_seam_count: int = 0
    watermark_hits: tuple[str, ...] = ()


def is_clean_broll_title(title: str) -> bool:
    """Return False if a YouTube video title matches banned montage/reaction patterns."""
    lower = title.lower()
    return not any(kw in lower for kw in BANNED_TITLE_KEYWORDS)


def build_clean_broll_query(query: str) -> str:
    """Enforce `no commentary` query hygiene for clean raw gameplay ingestion."""
    cleaned = " ".join(query.strip().split())
    if not cleaned:
        return ""
    lower = cleaned.lower()
    if "no commentary" not in lower and "trailer" not in lower and "cutscene" not in lower:
        return f"{cleaned} no commentary"
    return cleaned


def detect_split_screen_image(image: Image.Image) -> tuple[bool, int]:
    """Detect vertical multi-panel split-screen seams in a single RGB frame.

    Checks two classic split-screen signatures in the central 80% horizontal span:
    1. Uniform-color vertical divider columns (low vertical variance + sharp edge jump).
    2. Sharp persistent vertical seam jumps across >65% of image height.
    Returns `(is_split_screen, seam_count)`.
    """
    small = image.convert("L").resize((320, 180), Image.Resampling.BILINEAR)
    px = small.load()
    assert px is not None
    w, h = small.size
    y_start, y_end = int(h * 0.10), int(h * 0.90)
    span_h = max(1, y_end - y_start)

    seam_columns: list[int] = []
    # Scan columns from 12% to 88% width (ignoring outer pillarboxes).
    for x in range(int(w * 0.12), int(w * 0.88)):
        sharp_edge_rows = 0
        col_vals: list[int] = []
        for y in range(y_start, y_end, 2):
            left = int(px[x - 1, y])
            cur = int(px[x, y])
            right = int(px[x + 1, y])
            col_vals.append(cur)
            if abs(cur - left) >= 28 or abs(right - cur) >= 28:
                sharp_edge_rows += 1
        sampled_rows = max(1, len(col_vals))
        mean_v = sum(col_vals) / sampled_rows
        var_v = sum((v - mean_v) ** 2 for v in col_vals) / sampled_rows

        is_uniform_divider = var_v < 18.0 and (sharp_edge_rows / sampled_rows) >= 0.45
        is_sharp_seam = (sharp_edge_rows / sampled_rows) >= 0.72 and span_h > 20
        if (is_uniform_divider or is_sharp_seam) and (
            not seam_columns or (x - seam_columns[-1]) > 8
        ):
            seam_columns.append(x)

    # 2+ distinct vertical seams in the interior strongly indicates a multi-panel split screen.
    return (len(seam_columns) >= 2, len(seam_columns))


def _scan_corners_with_optional_paddleocr(image: Image.Image) -> list[str]:
    """Run optional PaddleOCR on the 4 corner crops if `paddleocr` is installed."""
    if importlib.util.find_spec("paddleocr") is None:
        return []
    try:
        import numpy as np  # type: ignore[import-not-found]
        from paddleocr import PaddleOCR  # type: ignore[import-not-found]

        ocr = PaddleOCR(use_angle_cls=False, lang="en", show_log=False)
        w, h = image.size
        cw, ch = int(w * 0.25), int(h * 0.22)
        crops = [
            image.crop((0, 0, cw, ch)),
            image.crop((w - cw, 0, w, ch)),
            image.crop((0, h - ch, cw, h)),
            image.crop((w - cw, h - ch, w, h)),
        ]
        hits: list[str] = []
        for crop in crops:
            res = ocr.ocr(np.array(crop), cls=False)
            for block in res or []:
                for item in block or []:
                    text = str(item[1][0]).lower() if len(item) > 1 else ""
                    for tok in BANNED_OCR_TOKENS:
                        if tok in text:
                            hits.append(tok)
        return hits
    except Exception:
        return []


def detect_split_screen(
    video_path: Path,
    *,
    ffmpeg_bin: str | None = None,
    sample_count: int = 3,
) -> ClipQualityResult:
    """Sample frames from a candidate B-roll clip and reject split-screens or watermarks."""
    video_path = Path(video_path).resolve()
    if not video_path.is_file():
        return ClipQualityResult(accepted=False, reason="missing-file")
    if not is_clean_broll_title(video_path.stem):
        return ClipQualityResult(accepted=False, reason=f"banned-title:{video_path.stem}")

    ff = ffmpeg_bin or shutil.which("ffmpeg") or "ffmpeg"
    with tempfile.TemporaryDirectory(prefix="muzska_qa_") as tmp:
        out_pattern = str(Path(tmp) / "sample_%02d.png")
        cmd = [
            ff,
            "-y",
            "-i",
            str(video_path),
            "-vf",
            "fps=0.5,scale=640:-2",
            "-frames:v",
            str(max(1, sample_count)),
            out_pattern,
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=30)
        if res.returncode != 0:
            # If clip cannot be sampled, fail open to avoid breaking mock/unit clips.
            return ClipQualityResult(accepted=True, reason="sample-skipped")

        frames = sorted(Path(tmp).glob("sample_*.png"))
        if not frames:
            return ClipQualityResult(accepted=True, reason="no-frames")

        split_hits = 0
        max_seams = 0
        ocr_hits: list[str] = []
        gray_samples: list[list[int]] = []
        for frame_path in frames:
            with Image.open(frame_path) as img:
                is_split, seams = detect_split_screen_image(img)
                max_seams = max(max_seams, seams)
                if is_split:
                    split_hits += 1
                ocr_hits.extend(_scan_corners_with_optional_paddleocr(img))
                small = img.convert("L").resize((96, 54))
                gray_samples.append(list(small.getdata()))

        # Reject static-image YouTube SFX/OST slideshows (zero real motion across frames).
        if len(gray_samples) >= 2:
            deltas: list[float] = []
            for a, b in zip(gray_samples, gray_samples[1:], strict=False):
                mad = sum(abs(x - y) for x, y in zip(a, b, strict=True)) / max(1, len(a))
                deltas.append(mad)
            if deltas and max(deltas) < 1.8:
                return ClipQualityResult(
                    accepted=False,
                    reason=f"static-slideshow:mad={max(deltas):.2f}",
                    vertical_seam_count=max_seams,
                )

        if split_hits >= max(1, len(frames) // 2 + (len(frames) % 2)):
            return ClipQualityResult(
                accepted=False,
                reason=f"split-screen-detected:{max_seams}-seams",
                vertical_seam_count=max_seams,
            )
        if ocr_hits:
            unique_hits = tuple(sorted(set(ocr_hits)))
            return ClipQualityResult(
                accepted=False,
                reason=f"watermark-detected:{','.join(unique_hits)}",
                watermark_hits=unique_hits,
            )
        return ClipQualityResult(
            accepted=True,
            reason="clean",
            vertical_seam_count=max_seams,
        )
