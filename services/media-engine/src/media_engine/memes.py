"""Meme template fetcher (Imgflip `/get_memes`) & optional `rembg` cutout helper.

- Fetches clean, watermark-free meme template URLs from Imgflip's free `/get_memes` API
  (cached locally under `~/.cache/muzska-factory/memes/`, 100% offline-safe fallback).
- Renders captions locally with Pillow so there is ZERO Imgflip watermark.
- Optional `rembg` cutout helper explicitly pinned to permissive `u2netp` / `isnet-general-use`
  (NEVER commercial-gated `bria-rmbg`).
"""

from __future__ import annotations

import importlib.util
import json
import os
import urllib.request
from dataclasses import dataclass
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

IMGFLIP_GET_MEMES_URL = "https://api.imgflip.com/get_memes"
ALLOWED_REMBG_MODELS = {"u2netp", "u2net", "isnet-general-use"}


@dataclass(frozen=True)
class MemeTemplate:
    """Metadata for a watermark-free Imgflip meme template."""

    meme_id: str
    name: str
    url: str
    width: int
    height: int


def _default_meme_cache_dir() -> Path:
    env_dir = os.environ.get("MUZSKA_MEME_CACHE_DIR")
    base = (
        Path(env_dir).expanduser()
        if env_dir
        else (Path.home() / ".cache" / "muzska-factory" / "memes")
    )
    base.mkdir(parents=True, exist_ok=True)
    return base


def fetch_imgflip_templates(
    *,
    cache_dir: Path | None = None,
    allow_network: bool = True,
) -> list[MemeTemplate]:
    """Fetch and cache Imgflip `/get_memes` templates (offline-safe)."""
    cdir = (cache_dir or _default_meme_cache_dir()).resolve()
    cdir.mkdir(parents=True, exist_ok=True)
    cache_file = cdir / "imgflip_memes.json"

    raw_memes: list[dict[str, object]] = []
    if cache_file.is_file():
        try:
            payload = json.loads(cache_file.read_text(encoding="utf-8"))
            raw_memes = list((payload.get("data") or {}).get("memes") or [])
        except Exception:
            raw_memes = []

    if not raw_memes and allow_network:
        try:
            req = urllib.request.Request(
                IMGFLIP_GET_MEMES_URL,
                headers={"User-Agent": "muzska-factory/0.7"},
            )
            with urllib.request.urlopen(req, timeout=12) as resp:
                body = resp.read().decode("utf-8", errors="replace")
            payload = json.loads(body)
            if payload.get("success"):
                cache_file.write_text(body, encoding="utf-8")
                raw_memes = list((payload.get("data") or {}).get("memes") or [])
        except Exception:
            raw_memes = []

    templates: list[MemeTemplate] = []
    for item in raw_memes:
        if not isinstance(item, dict):
            continue
        url = str(item.get("url") or "")
        name = str(item.get("name") or "")
        if url and name:
            templates.append(
                MemeTemplate(
                    meme_id=str(item.get("id") or ""),
                    name=name,
                    url=url,
                    width=int(item.get("width") or 0),
                    height=int(item.get("height") or 0),
                )
            )
    return templates


def render_local_meme_caption(
    base_image: Path,
    output_path: Path,
    *,
    top_text: str = "",
    bottom_text: str = "",
) -> Path:
    """Render Impact-style white black-stroked meme captions locally (zero watermark)."""
    output_path.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(base_image) as src:
        img = src.convert("RGBA")
    draw = ImageDraw.Draw(img)
    w, h = img.size
    font_size = max(24, int(h * 0.09))
    font: ImageFont.FreeTypeFont | ImageFont.ImageFont = ImageFont.load_default()
    for candidate in (
        "/usr/share/fonts/TTF/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ):
        if Path(candidate).exists():
            font = ImageFont.truetype(candidate, size=font_size)
            break

    stroke = max(2, font_size // 12)
    if top_text.strip():
        txt = top_text.strip().upper()
        bbox = draw.textbbox((0, 0), txt, font=font, stroke_width=stroke)
        tw = bbox[2] - bbox[0]
        draw.text(
            ((w - tw) // 2, int(h * 0.04)),
            txt,
            font=font,
            fill=(255, 255, 255, 255),
            stroke_width=stroke,
            stroke_fill=(0, 0, 0, 255),
        )
    if bottom_text.strip():
        txt = bottom_text.strip().upper()
        bbox = draw.textbbox((0, 0), txt, font=font, stroke_width=stroke)
        tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
        draw.text(
            ((w - tw) // 2, h - th - int(h * 0.06)),
            txt,
            font=font,
            fill=(255, 255, 255, 255),
            stroke_width=stroke,
            stroke_fill=(0, 0, 0, 255),
        )

    img.save(output_path, format="PNG")
    return output_path


def cutout_subject(
    input_path: Path,
    output_png: Path,
    *,
    model: str = "u2netp",
) -> tuple[Path, bool]:
    """Remove background using optional `rembg` (`u2netp` / `isnet-general-use` only).

    Returns `(output_png, used_rembg)`. Gracefully copies RGBA image if `rembg` isn't installed.
    """
    if model not in ALLOWED_REMBG_MODELS:
        raise ValueError(f"Unsupported or license-restricted rembg model: {model!r}")
    output_png.parent.mkdir(parents=True, exist_ok=True)
    if importlib.util.find_spec("rembg") is not None:
        try:
            from rembg import new_session, remove  # type: ignore[import-not-found]

            session = new_session(model)
            result_bytes = remove(input_path.read_bytes(), session=session)
            output_png.write_bytes(result_bytes)
            return (output_png, True)
        except Exception:
            pass
    with Image.open(input_path) as img:
        img.convert("RGBA").save(output_png, format="PNG")
    return (output_png, False)
