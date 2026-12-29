"""HyperFrames-inspired motion graphics & title card generator.

Generates crisp RGBA PNG overlays (plus matching kind-aware SVG descriptors) in
bold *Poniendo a Parir* YouTube video-essay style:
- "Poniendo a Parir" intro title cards
- Chapter titles with act accents
- Muzska89-style sarcastic popups (varied screen positions, thick outlines)
- Dynamic scorecards (supports non-numeric Muzska troll scores; zero hardcoded fake scores)
- Safe-zone meme callouts (`lower_third` positioned cleanly above ASS captions, y2 <= 860 on 1080p)
- Real FFmpeg zoom/punch/shake/slide filtergraphs
"""

from __future__ import annotations

import hashlib
import html
import math
import re
from dataclasses import dataclass
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from media_engine.models import HyperFrameOverlaySpec, KeyframeMotion, OverlayKind, Resolution

SCORE_TOKEN_RE = re.compile(r"(\d+(?:[.,]\d+)?\s*/\s*10)")


@dataclass(frozen=True)
class RenderedOverlay:
    """Generated HyperFrames overlay assets and timing metadata."""

    png_path: Path
    svg_path: Path
    spec: HyperFrameOverlaySpec
    width: int
    height: int


def _hex_to_rgba(hex_color: str, alpha: int = 255) -> tuple[int, int, int, int]:
    cleaned = hex_color.lstrip("#")
    r = int(cleaned[0:2], 16)
    g = int(cleaned[2:4], 16)
    b = int(cleaned[4:6], 16)
    return (r, g, b, alpha)


def _load_font(size: int, *, bold: bool = True) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = (
        [
            "/usr/share/fonts/TTF/DejaVuSans-Bold.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
            "/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf",
        ]
        if bold
        else [
            "/usr/share/fonts/TTF/DejaVuSans.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
            "/usr/share/fonts/dejavu/DejaVuSans.ttf",
        ]
    )
    for path in candidates:
        if Path(path).exists():
            return ImageFont.truetype(path, size=max(12, size))
    return ImageFont.load_default()


def _wrap_text_to_width(
    draw: ImageDraw.ImageDraw,
    text: str,
    font: ImageFont.FreeTypeFont | ImageFont.ImageFont,
    max_width: int,
    *,
    max_lines: int = 3,
    stroke_width: int = 0,
) -> list[str]:
    """Wrap text accurately using pixel widths (`textbbox`) so nothing clips or overflows."""
    words = text.split()
    if not words:
        return []
    lines: list[str] = []
    current = words[0]
    for word in words[1:]:
        candidate = f"{current} {word}"
        bbox = draw.textbbox((0, 0), candidate, font=font, stroke_width=stroke_width)
        if (bbox[2] - bbox[0]) <= max_width:
            current = candidate
        else:
            lines.append(current)
            current = word
            if len(lines) >= max_lines - 1:
                break
    remaining_idx = sum(len(ln.split()) for ln in lines) + len(current.split())
    if remaining_idx < len(words):
        tail = " ".join([current, *words[remaining_idx:]])
        # Trim with ellipsis if it still exceeds max_width on the final line.
        while tail:
            bbox = draw.textbbox((0, 0), tail, font=font, stroke_width=stroke_width)
            if (bbox[2] - bbox[0]) <= max_width:
                break
            if " " in tail:
                tail = tail.rsplit(" ", 1)[0] + "…"
            else:
                tail = tail[:-2] + "…" if len(tail) > 2 else tail
                break
        lines.append(tail)
    else:
        lines.append(current)
    return lines[:max_lines]


def build_keyframe_overlay_expr(
    motion: KeyframeMotion,
    start: float,
    end: float,
) -> tuple[str, str]:
    """Return FFmpeg overlay `(x, y)` expressions implementing shake/slide/center keyframes."""
    if motion is KeyframeMotion.SHAKE:
        x_expr = f"if(between(t,{start:.3f},{end:.3f}),14*sin(50*t),0)"
        y_expr = f"if(between(t,{start:.3f},{end:.3f}),8*cos(58*t),0)"
        return (x_expr, y_expr)
    if motion is KeyframeMotion.SLIDE_UP:
        y_expr = f"if(lt(t,{start + 0.30:.3f}),(1-(t-{start:.3f})/0.30)*120,0)"
        return ("0", y_expr)
    if motion in {KeyframeMotion.PUNCH_ZOOM, KeyframeMotion.ZOOM_IN}:
        return ("(W-w)/2", "(H-h)/2")
    return ("0", "0")


def build_overlay_filter_complex(
    motion: KeyframeMotion,
    start: float,
    end: float,
    *,
    width: int,
    height: int,
    fps: int = 30,
) -> str:
    """Build an FFmpeg filter_complex string with real zoom/punch scaling or shake/slide."""
    if motion is KeyframeMotion.PUNCH_ZOOM:
        # Real punch-in scale burst: 1.09x -> 1.00x over first 0.22s, centered cleanly.
        dur = 0.22
        scale_expr = f"1+0.09*max(0,1-(t-{start:.3f})/{dur:.2f})"
        return (
            f"[1:v]format=rgba,loop=loop=-1:size=1:start=0,fps={fps},"
            f"scale=w='trunc({width}*({scale_expr})/2)*2':"
            f"h='trunc({height}*({scale_expr})/2)*2':eval=frame[ov];"
            f"[0:v][ov]overlay=x='(W-w)/2':y='(H-h)/2':"
            f"enable='between(t,{start:.3f},{end:.3f})':shortest=1[vout]"
        )
    if motion is KeyframeMotion.ZOOM_IN:
        span = max(0.5, end - start)
        scale_expr = f"1+0.06*min(1,max(0,(t-{start:.3f})/{span:.3f}))"
        return (
            f"[1:v]format=rgba,loop=loop=-1:size=1:start=0,fps={fps},"
            f"scale=w='trunc({width}*({scale_expr})/2)*2':"
            f"h='trunc({height}*({scale_expr})/2)*2':eval=frame[ov];"
            f"[0:v][ov]overlay=x='(W-w)/2':y='(H-h)/2':"
            f"enable='between(t,{start:.3f},{end:.3f})':shortest=1[vout]"
        )
    x_expr, y_expr = build_keyframe_overlay_expr(motion, start, end)
    return (
        f"[0:v][1:v]overlay=x='{x_expr}':y='{y_expr}':"
        f"enable='between(t,{start:.3f},{end:.3f})'[vout]"
    )


class HyperFramesGenerator:
    """Generates HyperFrames PNG overlays and kind-aware SVG descriptors."""

    def __init__(self, output_dir: Path) -> None:
        self.output_dir = output_dir.resolve()
        self.output_dir.mkdir(parents=True, exist_ok=True)

    def render_overlay(
        self,
        spec: HyperFrameOverlaySpec,
        *,
        name: str,
        resolution: Resolution = Resolution.HD_1080P,
    ) -> RenderedOverlay:
        """Render a HyperFrames overlay spec to transparent RGBA PNG + SVG."""
        width, height = resolution.dimensions
        png_path = self.output_dir / f"{name}.png"
        svg_path = self.output_dir / f"{name}.svg"

        img = Image.new("RGBA", (width, height), (0, 0, 0, 0))
        draw = ImageDraw.Draw(img)
        scale = width / 1920.0
        accent = _hex_to_rgba(spec.accent_color, 255)

        if spec.kind is OverlayKind.INTRO_CARD:
            self._draw_intro_card(draw, width, height, scale, spec, accent)
        elif spec.kind is OverlayKind.CHAPTER_TITLE:
            self._draw_chapter_title(draw, width, height, scale, spec, accent)
        elif spec.kind is OverlayKind.SCORECARD:
            self._draw_scorecard(draw, width, height, scale, spec, accent)
        elif spec.kind is OverlayKind.LOWER_THIRD:
            self._draw_lower_third(draw, width, height, scale, spec, accent)
        else:
            self._draw_sarcastic_popup(draw, width, height, scale, spec, accent)

        img.save(png_path, format="PNG")
        svg_path.write_text(self._build_svg(spec, width, height), encoding="utf-8")
        return RenderedOverlay(
            png_path=png_path,
            svg_path=svg_path,
            spec=spec,
            width=width,
            height=height,
        )

    def _draw_intro_card(
        self,
        draw: ImageDraw.ImageDraw,
        w: int,
        h: int,
        scale: float,
        spec: HyperFrameOverlaySpec,
        accent: tuple[int, int, int, int],
    ) -> None:
        pad_x = int(110 * scale)
        pad_y = int(190 * scale)
        inner_w = (w - 2 * pad_x) - int(120 * scale)
        stroke = max(3, int(4 * scale))

        # Bold offset drop shadow + cinema card
        draw.rounded_rectangle(
            [
                pad_x + int(16 * scale),
                pad_y + int(16 * scale),
                w - pad_x + int(16 * scale),
                h - pad_y + int(16 * scale),
            ],
            radius=int(20 * scale),
            fill=(0, 0, 0, 185),
        )
        radius = int(20 * scale)
        border_w = max(5, int(10 * scale))
        draw.rounded_rectangle(
            [pad_x, pad_y, w - pad_x, h - pad_y],
            radius=radius,
            fill=(16, 12, 20, 218),
            outline=accent,
            width=border_w,
        )
        # Inset top gold accent bar cleanly inside the rounded border (zero square corner bleed).
        stripe_inset = radius + border_w
        stripe_y1 = pad_y + border_w + int(6 * scale)
        stripe_y2 = stripe_y1 + int(12 * scale)
        draw.rounded_rectangle(
            [pad_x + stripe_inset, stripe_y1, w - pad_x - stripe_inset, stripe_y2],
            radius=max(3, int(6 * scale)),
            fill=(255, 209, 102, 255),
        )

        badge_text = (spec.badge or "PONIENDO A PARIR").upper()
        badge_font = _load_font(int(40 * scale), bold=True)
        title_font = _load_font(int(84 * scale), bold=True)
        sub_font = _load_font(int(38 * scale), bold=True)

        badge_bbox = draw.textbbox((0, 0), badge_text, font=badge_font)
        badge_w = (badge_bbox[2] - badge_bbox[0]) + int(56 * scale)
        bx1 = pad_x + int(60 * scale)
        by1 = pad_y + int(52 * scale)
        draw.rounded_rectangle(
            [bx1, by1, bx1 + badge_w, by1 + int(74 * scale)],
            radius=int(10 * scale),
            fill=accent,
        )
        draw.text(
            (bx1 + int(28 * scale), by1 + int(14 * scale)),
            badge_text,
            font=badge_font,
            fill=(255, 255, 255, 255),
            stroke_width=max(2, int(2 * scale)),
            stroke_fill=(0, 0, 0, 255),
        )

        title_lines = _wrap_text_to_width(
            draw, spec.title.upper(), title_font, inner_w, max_lines=3, stroke_width=stroke
        )
        y_cursor = by1 + int(112 * scale)
        for line in title_lines:
            draw.text(
                (bx1, y_cursor),
                line,
                font=title_font,
                fill=(255, 255, 255, 255),
                stroke_width=stroke,
                stroke_fill=(0, 0, 0, 255),
            )
            y_cursor += int(102 * scale)

        if spec.subtitle:
            sub_lines = _wrap_text_to_width(draw, spec.subtitle, sub_font, inner_w, max_lines=2)
            sub_y = h - pad_y - int(128 * scale)
            for line in sub_lines:
                draw.text(
                    (bx1, sub_y),
                    line,
                    font=sub_font,
                    fill=(255, 209, 102, 255),
                    stroke_width=max(2, int(2 * scale)),
                    stroke_fill=(0, 0, 0, 255),
                )
                sub_y += int(50 * scale)

    def _draw_chapter_title(
        self,
        draw: ImageDraw.ImageDraw,
        w: int,
        h: int,
        scale: float,
        spec: HyperFrameOverlaySpec,
        accent: tuple[int, int, int, int],
    ) -> None:
        bar_y1 = int(h * 0.28)
        bar_y2 = int(h * 0.62)
        stroke = max(3, int(4 * scale))

        draw.rectangle([0, bar_y1, w, bar_y2], fill=(12, 10, 18, 228))
        draw.rectangle([0, bar_y1, int(30 * scale), bar_y2], fill=accent)
        draw.rectangle([0, bar_y1, w, bar_y1 + int(6 * scale)], fill=(255, 209, 102, 255))
        draw.rectangle([0, bar_y2 - int(6 * scale), w, bar_y2], fill=accent)

        badge_font = _load_font(int(30 * scale), bold=True)
        title_font = _load_font(int(68 * scale), bold=True)
        sub_font = _load_font(int(34 * scale), bold=False)

        x_left = int(96 * scale)
        max_w = w - int(192 * scale)
        badge_text = (spec.badge or "CAPÍTULO").upper()
        draw.text(
            (x_left, bar_y1 + int(32 * scale)),
            badge_text,
            font=badge_font,
            fill=(255, 209, 102, 255),
        )

        title_lines = _wrap_text_to_width(
            draw, spec.title.upper(), title_font, max_w, max_lines=2, stroke_width=stroke
        )
        y_cursor = bar_y1 + int(82 * scale)
        for line in title_lines:
            draw.text(
                (x_left, y_cursor),
                line,
                font=title_font,
                fill=(255, 255, 255, 255),
                stroke_width=stroke,
                stroke_fill=(0, 0, 0, 255),
            )
            y_cursor += int(84 * scale)

        if spec.subtitle:
            sub_lines = _wrap_text_to_width(draw, spec.subtitle, sub_font, max_w, max_lines=2)
            sub_y = min(y_cursor + int(12 * scale), bar_y2 - int(96 * scale))
            for line in sub_lines:
                draw.text(
                    (x_left, sub_y),
                    line,
                    font=sub_font,
                    fill=(228, 232, 240, 255),
                )
                sub_y += int(42 * scale)

    def _draw_sarcastic_popup(
        self,
        draw: ImageDraw.ImageDraw,
        w: int,
        h: int,
        scale: float,
        spec: HyperFrameOverlaySpec,
        accent: tuple[int, int, int, int],
    ) -> None:
        # Vary popup position across scenes (top-right / top-left / top-center) for dynamic feel.
        slot = int(hashlib.sha256(spec.title.encode()).hexdigest()[:2], 16) % 3
        box_w = int(860 * scale)
        box_h = int(240 * scale)
        if slot == 0:
            x1 = w - box_w - int(56 * scale)
            y1 = int(56 * scale)
        elif slot == 1:
            x1 = int(56 * scale)
            y1 = int(56 * scale)
        else:
            x1 = (w - box_w) // 2
            y1 = int(48 * scale)
        x2 = x1 + box_w
        y2 = y1 + box_h
        stroke = max(2, int(3 * scale))

        # Punchy comic-style offset shadow
        draw.rounded_rectangle(
            [
                x1 + int(12 * scale),
                y1 + int(12 * scale),
                x2 + int(12 * scale),
                y2 + int(12 * scale),
            ],
            radius=int(14 * scale),
            fill=(0, 0, 0, 210),
        )
        draw.rounded_rectangle(
            [x1, y1, x2, y2],
            radius=int(14 * scale),
            fill=(20, 16, 26, 242),
            outline=(255, 209, 102, 255),
            width=max(4, int(7 * scale)),
        )
        # Left crimson slash bar
        draw.rectangle(
            [x1, y1 + int(10 * scale), x1 + int(16 * scale), y2 - int(10 * scale)], fill=accent
        )

        badge_font = _load_font(int(26 * scale), bold=True)
        title_font = _load_font(int(42 * scale), bold=True)
        sub_font = _load_font(int(28 * scale), bold=False)

        inner_x = x1 + int(38 * scale)
        inner_w = box_w - int(66 * scale)
        badge = (spec.badge or "NOTA DEL EDITOR").upper()
        draw.text(
            (inner_x, y1 + int(18 * scale)),
            badge,
            font=badge_font,
            fill=(255, 209, 102, 255),
        )

        title_lines = _wrap_text_to_width(
            draw, spec.title.upper(), title_font, inner_w, max_lines=2, stroke_width=stroke
        )
        y_cursor = y1 + int(58 * scale)
        for line in title_lines:
            draw.text(
                (inner_x, y_cursor),
                line,
                font=title_font,
                fill=(255, 255, 255, 255),
                stroke_width=stroke,
                stroke_fill=(0, 0, 0, 255),
            )
            y_cursor += int(52 * scale)

        if spec.subtitle:
            sub_lines = _wrap_text_to_width(draw, spec.subtitle, sub_font, inner_w, max_lines=2)
            sub_y = min(y_cursor + int(8 * scale), y2 - int(48 * scale))
            draw.text(
                (inner_x, sub_y),
                sub_lines[0],
                font=sub_font,
                fill=(215, 222, 234, 255),
            )

    def _draw_scorecard(
        self,
        draw: ImageDraw.ImageDraw,
        w: int,
        h: int,
        scale: float,
        spec: HyperFrameOverlaySpec,
        accent: tuple[int, int, int, int],
    ) -> None:
        box_w = int(1160 * scale)
        box_h = int(470 * scale)
        x1 = (w - box_w) // 2
        y1 = int(h * 0.16)
        x2 = x1 + box_w
        y2 = y1 + box_h
        stroke = max(3, int(4 * scale))

        draw.rounded_rectangle(
            [
                x1 + int(14 * scale),
                y1 + int(14 * scale),
                x2 + int(14 * scale),
                y2 + int(14 * scale),
            ],
            radius=int(22 * scale),
            fill=(0, 0, 0, 200),
        )
        draw.rounded_rectangle(
            [x1, y1, x2, y2],
            radius=int(22 * scale),
            fill=(16, 14, 24, 244),
            outline=accent,
            width=max(5, int(9 * scale)),
        )

        inner_x = x1 + int(56 * scale)
        inner_w = box_w - int(112 * scale)

        # Resolve score from spec.score or parsed token in spec.title (never hardcode 3.5/10).
        resolved_score = (spec.score or "").strip()
        display_title = spec.title.strip()
        if not resolved_score:
            match = SCORE_TOKEN_RE.search(display_title)
            if match:
                resolved_score = match.group(1)

        badge_text = (spec.badge or "VEREDICTO").upper()
        badge_font = _load_font(int(30 * scale), bold=True)
        title_font = _load_font(int(48 * scale), bold=True)
        sub_font = _load_font(int(32 * scale), bold=False)

        draw.text(
            (inner_x, y1 + int(32 * scale)),
            badge_text,
            font=badge_font,
            fill=(255, 209, 102, 255),
        )

        title_lines = _wrap_text_to_width(
            draw, display_title.upper(), title_font, inner_w, max_lines=2, stroke_width=stroke
        )
        y_cursor = y1 + int(76 * scale)
        for line in title_lines:
            draw.text(
                (inner_x, y_cursor),
                line,
                font=title_font,
                fill=(255, 255, 255, 255),
                stroke_width=stroke,
                stroke_fill=(0, 0, 0, 255),
            )
            y_cursor += int(60 * scale)

        if resolved_score:
            # Dynamically scale font down for long absurd Muzska non-numeric troll scores.
            score_size = int(96 * scale) if len(resolved_score) <= 14 else int(54 * scale)
            score_font = _load_font(score_size, bold=True)
            score_lines = _wrap_text_to_width(
                draw, resolved_score, score_font, inner_w, max_lines=2, stroke_width=stroke
            )
            score_y = y_cursor + int(16 * scale)
            for line in score_lines:
                draw.text(
                    (inner_x, score_y),
                    line,
                    font=score_font,
                    fill=(255, 209, 102, 255),
                    stroke_width=stroke,
                    stroke_fill=(0, 0, 0, 255),
                )
                score_y += int(score_size + 14)

        if spec.subtitle:
            sub_lines = _wrap_text_to_width(draw, spec.subtitle, sub_font, inner_w, max_lines=2)
            sub_y = y2 - int(96 * scale)
            for line in sub_lines:
                draw.text(
                    (inner_x, sub_y),
                    line,
                    font=sub_font,
                    fill=(220, 224, 232, 255),
                )
                sub_y += int(40 * scale)

    def _draw_lower_third(
        self,
        draw: ImageDraw.ImageDraw,
        w: int,
        h: int,
        scale: float,
        spec: HyperFrameOverlaySpec,
        accent: tuple[int, int, int, int],
    ) -> None:
        # Positioned cleanly above the ASS caption safe zone (y2 <= 835 on 1080p).
        x1 = int(72 * scale)
        x2 = int(1040 * scale)
        y1 = int(h * 0.62)  # 669 on 1080p
        y2 = int(h * 0.77)  # 831 on 1080p (strictly <= 860!)
        stroke = max(2, int(3 * scale))

        draw.rounded_rectangle(
            [x1 + int(8 * scale), y1 + int(8 * scale), x2 + int(8 * scale), y2 + int(8 * scale)],
            radius=int(14 * scale),
            fill=(0, 0, 0, 195),
        )
        draw.rounded_rectangle(
            [x1, y1, x2, y2],
            radius=int(14 * scale),
            fill=(20, 16, 28, 238),
            outline=accent,
            width=max(3, int(5 * scale)),
        )
        draw.rectangle([x1, y1, x1 + int(18 * scale), y2], fill=(255, 209, 102, 255))

        inner_x = x1 + int(38 * scale)
        inner_w = (x2 - x1) - int(64 * scale)
        title_font = _load_font(int(40 * scale), bold=True)
        sub_font = _load_font(int(26 * scale), bold=False)

        title_lines = _wrap_text_to_width(
            draw, spec.title.upper(), title_font, inner_w, max_lines=2, stroke_width=stroke
        )
        y_cursor = y1 + int(20 * scale)
        for line in title_lines:
            draw.text(
                (inner_x, y_cursor),
                line,
                font=title_font,
                fill=(255, 255, 255, 255),
                stroke_width=stroke,
                stroke_fill=(0, 0, 0, 255),
            )
            y_cursor += int(48 * scale)

        if spec.subtitle:
            sub_lines = _wrap_text_to_width(draw, spec.subtitle, sub_font, inner_w, max_lines=1)
            if sub_lines:
                draw.text(
                    (inner_x, min(y_cursor + int(6 * scale), y2 - int(40 * scale))),
                    sub_lines[0],
                    font=sub_font,
                    fill=(255, 209, 102, 255),
                )

    @staticmethod
    def _build_svg(spec: HyperFrameOverlaySpec, width: int, height: int) -> str:
        safe_title = html.escape(spec.title)
        safe_sub = html.escape(spec.subtitle or "")
        safe_badge = html.escape(spec.badge or spec.kind.value.upper())
        safe_score = html.escape(spec.score or "")

        if spec.kind is OverlayKind.INTRO_CARD:
            rect = (
                f'<rect x="110" y="190" width="{width - 220}" height="{height - 380}" '
                f'rx="20" fill="#100C14" fill-opacity="0.93" stroke="{spec.accent_color}" '
                f'stroke-width="10"/>'
            )
            tx, ty = 170, 340
        elif spec.kind is OverlayKind.CHAPTER_TITLE:
            rect = (
                f'<rect x="0" y="{int(height * 0.28)}" width="{width}" '
                f'height="{int(height * 0.34)}" fill="#0C0A12" fill-opacity="0.90" '
                f'stroke="{spec.accent_color}" stroke-width="6"/>'
            )
            tx, ty = 96, int(height * 0.28) + 120
        elif spec.kind is OverlayKind.SCORECARD:
            rect = (
                f'<rect x="{(width - 1160) // 2}" y="{int(height * 0.16)}" width="1160" '
                f'height="470" rx="22" fill="#100E18" fill-opacity="0.95" '
                f'stroke="{spec.accent_color}" stroke-width="9"/>'
            )
            tx, ty = (width - 1160) // 2 + 56, int(height * 0.16) + 120
        elif spec.kind is OverlayKind.LOWER_THIRD:
            rect = (
                f'<rect x="72" y="{int(height * 0.62)}" width="968" '
                f'height="{int(height * 0.15)}" rx="14" fill="#14101C" fill-opacity="0.93" '
                f'stroke="{spec.accent_color}" stroke-width="5"/>'
            )
            tx, ty = 110, int(height * 0.62) + 64
        else:
            rect = (
                f'<rect x="{width - 916}" y="56" width="860" height="240" rx="14" '
                f'fill="#14101A" fill-opacity="0.95" stroke="#FFD166" stroke-width="7"/>'
            )
            tx, ty = width - 878, 138

        score_el = (
            f'    <text x="{tx}" y="{ty + 78}" fill="#FFD166" font-family="DejaVu Sans" '
            f'font-size="56" font-weight="bold">{safe_score}</text>\n'
            if safe_score
            else ""
        )
        return (
            f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" '
            f'viewBox="0 0 {width} {height}">\n'
            f'  <g data-hyperframes-kind="{spec.kind.value}" data-motion="{spec.motion.value}">\n'
            f"    {rect}\n"
            f'    <text x="{tx}" y="{ty - 42}" fill="#FFD166" font-family="DejaVu Sans" '
            f'font-size="26" font-weight="bold">{safe_badge}</text>\n'
            f'    <text x="{tx}" y="{ty}" fill="#FFFFFF" font-family="DejaVu Sans" '
            f'font-size="42" font-weight="bold">{safe_title}</text>\n'
            f"{score_el}"
            f'    <text x="{tx}" y="{ty + (128 if safe_score else 54)}" fill="#CBD5E1" '
            f'font-family="DejaVu Sans" font-size="26">{safe_sub}</text>\n'
            f"  </g>\n"
            f"</svg>\n"
        )

    def render_explosion_flash(
        self,
        *,
        name: str = "explosion_flash",
        resolution: Resolution = Resolution.HD_1080P,
    ) -> Path:
        """Render a radial orange/yellow/white explosion-flash RGBA PNG overlay."""
        width, height = resolution.dimensions
        png_path = self.output_dir / f"{name}.png"
        img = Image.new("RGBA", (width, height), (0, 0, 0, 0))
        draw = ImageDraw.Draw(img)

        cx, cy = width // 2, height // 2
        max_r = int(min(width, height) * 0.62)

        # Layered concentric burst rings (outer fiery orange -> golden yellow -> white-hot core).
        layers: list[tuple[float, tuple[int, int, int, int]]] = [
            (1.00, (255, 84, 0, 55)),
            (0.82, (255, 118, 0, 105)),
            (0.64, (255, 168, 24, 155)),
            (0.46, (255, 224, 82, 200)),
            (0.28, (255, 248, 196, 232)),
            (0.15, (255, 255, 255, 248)),
        ]
        for ratio, color in layers:
            r = int(max_r * ratio)
            draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=color)

        # Sharp comic impact rays radiating from center.
        ray_count = 16
        for i in range(ray_count):
            angle = (2.0 * math.pi * i) / ray_count
            spread = 0.055 if i % 2 == 0 else 0.035
            outer_r = int(max_r * (1.28 if i % 2 == 0 else 0.96))
            inner_r = int(max_r * 0.14)
            p1 = (
                cx + int(inner_r * math.cos(angle - spread)),
                cy + int(inner_r * math.sin(angle - spread)),
            )
            p2 = (cx + int(outer_r * math.cos(angle)), cy + int(outer_r * math.sin(angle)))
            p3 = (
                cx + int(inner_r * math.cos(angle + spread)),
                cy + int(inner_r * math.sin(angle + spread)),
            )
            ray_color = (255, 238, 140, 195) if i % 2 == 0 else (255, 130, 20, 150)
            draw.polygon([p1, p2, p3], fill=ray_color)

        img.save(png_path, format="PNG")
        return png_path
