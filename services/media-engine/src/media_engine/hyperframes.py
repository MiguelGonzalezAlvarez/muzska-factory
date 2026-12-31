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

from PIL import Image, ImageDraw, ImageFilter, ImageFont

from media_engine.models import HyperFrameOverlaySpec, KeyframeMotion, OverlayKind, Resolution

SCORE_TOKEN_RE = re.compile(r"(\d{1,3}(?:[.,]\d{1,2})? ?/10)")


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
    if motion is KeyframeMotion.SHAKE:
        # Overscan overlay (width+100, height+56 -> 2020x1136 on 1080p) before sinusoidal crop
        # so full-screen cards NEVER expose raw grey/video pixels along top or left edges!
        pad_w = width + 100
        pad_h = height + 56
        crop_x = f"if(between(t,{start:.3f},{end:.3f}),50+20*sin(55*t),50)"
        crop_y = f"if(between(t,{start:.3f},{end:.3f}),28+14*cos(43*t),28)"
        return (
            f"[1:v]format=rgba,loop=loop=-1:size=1:start=0,fps={fps},"
            f"scale={pad_w}:{pad_h},"
            f"crop={width}:{height}:x='{crop_x}':y='{crop_y}'[ov];"
            f"[0:v][ov]overlay=0:0:"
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
        elif spec.kind is OverlayKind.PUNCHLINE_CARD:
            self._draw_punchline_card(img, draw, width, height, scale, spec)
        elif spec.kind is OverlayKind.RECEIPT_CARD:
            self._draw_receipt_card(draw, width, height, scale, spec, accent)
        elif spec.kind is OverlayKind.VISION_SIDEBAR:
            self._draw_vision_sidebar(draw, width, height, scale, spec)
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
        """Raw YouTube Impact-style bold white black-stroked chapter text (zero SaaS boxes)."""
        stroke = max(4, int(6 * scale))
        shadow_off = max(4, int(7 * scale))
        title_font = _load_font(int(88 * scale), bold=True)
        sub_font = _load_font(int(40 * scale), bold=True)

        max_w = int(w * 0.84)
        title_lines = _wrap_text_to_width(
            draw, spec.title.upper(), title_font, max_w, max_lines=2, stroke_width=stroke
        )
        y_cursor = int(h * 0.36)
        for line in title_lines:
            bbox = draw.textbbox((0, 0), line, font=title_font, stroke_width=stroke)
            tw = bbox[2] - bbox[0]
            tx = (w - tw) // 2
            # Hard black drop shadow + crisp white black-stroked text over clean gameplay
            draw.text(
                (tx + shadow_off, y_cursor + shadow_off),
                line,
                font=title_font,
                fill=(0, 0, 0, 220),
            )
            draw.text(
                (tx, y_cursor),
                line,
                font=title_font,
                fill=(255, 255, 255, 255),
                stroke_width=stroke,
                stroke_fill=(0, 0, 0, 255),
            )
            y_cursor += int(102 * scale)

        if spec.subtitle:
            sub_lines = _wrap_text_to_width(
                draw,
                spec.subtitle.upper(),
                sub_font,
                max_w,
                max_lines=2,
                stroke_width=max(2, int(3 * scale)),
            )
            for sline in sub_lines:
                bbox = draw.textbbox(
                    (0, 0), sline, font=sub_font, stroke_width=max(2, int(3 * scale))
                )
                tw = bbox[2] - bbox[0]
                tx = (w - tw) // 2
                draw.text(
                    (tx + 4, y_cursor + 14),
                    sline,
                    font=sub_font,
                    fill=(0, 0, 0, 210),
                )
                draw.text(
                    (tx, y_cursor + 10),
                    sline,
                    font=sub_font,
                    fill=(255, 220, 100, 255),
                    stroke_width=max(2, int(3 * scale)),
                    stroke_fill=(0, 0, 0, 255),
                )
                y_cursor += int(52 * scale)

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

    def _draw_punchline_card(
        self,
        img: Image.Image,
        draw: ImageDraw.ImageDraw,
        w: int,
        h: int,
        scale: float,
        spec: HyperFrameOverlaySpec,
    ) -> None:
        """Iconic Muzska89 pure-black full-screen punchline card (zero SaaS box borders)."""
        draw.rectangle([0, 0, w, h], fill=(0, 0, 0, 255))

        title_font = _load_font(int(88 * scale), bold=True)
        sub_font = _load_font(int(36 * scale), bold=False)
        max_w = int(w * 0.82)
        lines = _wrap_text_to_width(draw, spec.title.upper(), title_font, max_w, max_lines=3)

        line_h = int(106 * scale)
        total_h = len(lines) * line_h + (int(62 * scale) if spec.subtitle else 0)
        y_start = (h - total_h) // 2

        glow = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        gdraw = ImageDraw.Draw(glow)
        y_cur = y_start
        for line in lines:
            bbox = draw.textbbox((0, 0), line, font=title_font)
            tw = bbox[2] - bbox[0]
            tx = (w - tw) // 2
            gdraw.text((tx, y_cur), line, font=title_font, fill=(255, 255, 255, 115))
            y_cur += line_h
        glow = glow.filter(ImageFilter.GaussianBlur(radius=max(3.0, 6.0 * scale)))
        blended = Image.alpha_composite(img, glow)
        img.paste(blended)

        draw2 = ImageDraw.Draw(img)
        y_cur = y_start
        for line in lines:
            bbox = draw2.textbbox((0, 0), line, font=title_font)
            tw = bbox[2] - bbox[0]
            tx = (w - tw) // 2
            draw2.text((tx, y_cur), line, font=title_font, fill=(255, 255, 255, 255))
            y_cur += line_h

        if spec.subtitle:
            sub_lines = _wrap_text_to_width(draw2, spec.subtitle, sub_font, max_w, max_lines=2)
            for sline in sub_lines:
                bbox = draw2.textbbox((0, 0), sline, font=sub_font)
                tw = bbox[2] - bbox[0]
                draw2.text(
                    ((w - tw) // 2, y_cur + int(16 * scale)),
                    sline,
                    font=sub_font,
                    fill=(185, 190, 200, 255),
                )
                y_cur += int(46 * scale)

    def _draw_receipt_card(
        self,
        draw: ImageDraw.ImageDraw,
        w: int,
        h: int,
        scale: float,
        spec: HyperFrameOverlaySpec,
        accent: tuple[int, int, int, int],
    ) -> None:
        """Sleek, tight raw evidence/quote card (zero fake red-dot avatar, zero dead whitespace)."""
        badge_font = _load_font(int(24 * scale), bold=True)
        title_font = _load_font(int(40 * scale), bold=True)
        sub_font = _load_font(int(30 * scale), bold=False)

        card_w = int(980 * scale)
        pad = int(28 * scale)
        has_score = bool(spec.score and spec.score.strip())
        tile = int(126 * scale) if has_score else 0
        text_offset = (tile + int(28 * scale)) if has_score else 0
        max_tw = card_w - (2 * pad) - text_offset

        title_lines = _wrap_text_to_width(draw, spec.title, title_font, max_tw, max_lines=2)
        sub_lines = (
            _wrap_text_to_width(draw, spec.subtitle, sub_font, max_tw, max_lines=2)
            if spec.subtitle
            else []
        )
        content_h = max(
            tile,
            len(title_lines) * int(48 * scale)
            + len(sub_lines) * int(38 * scale)
            + (int(12 * scale) if sub_lines else 0),
        )
        header_h = int(44 * scale)
        card_h = header_h + content_h + (2 * pad)

        x1 = (w - card_w) // 2
        y1 = int(h * 0.12)
        x2 = x1 + card_w
        y2 = y1 + card_h

        # Sharp screenshot drop shadow + crisp dark-slate raw evidence frame (no Bootstrap modal)
        draw.rectangle(
            [
                x1 + int(10 * scale),
                y1 + int(10 * scale),
                x2 + int(10 * scale),
                y2 + int(10 * scale),
            ],
            fill=(0, 0, 0, 200),
        )
        draw.rectangle(
            [x1, y1, x2, y2],
            fill=(16, 18, 24, 242),
            outline=(240, 240, 245, 255),
            width=max(2, int(3 * scale)),
        )
        draw.rectangle([x1, y1, x2, y1 + header_h], fill=(28, 32, 42, 255))

        source_label = (spec.badge or "EVIDENCIA VERIFICADA").upper()
        draw.text(
            (x1 + pad, y1 + int(9 * scale)),
            source_label,
            font=badge_font,
            fill=(255, 209, 102, 255),
        )

        content_y = y1 + header_h + pad
        text_x = x1 + pad + text_offset
        if has_score and spec.score:
            tx1, ty1 = x1 + pad, content_y
            score_col = (220, 38, 38, 255)
            m_num = re.search(r"(\d+(?:\.\d+)?)", spec.score)
            if m_num:
                val = float(m_num.group(1))
                if (val <= 10 and val >= 7.5) or val >= 75:
                    score_col = (34, 197, 94, 255)
                elif (val <= 10 and val >= 5.0) or val >= 50:
                    score_col = (234, 179, 8, 255)
            draw.rectangle([tx1, ty1, tx1 + tile, ty1 + tile], fill=score_col)
            score_font = _load_font(
                int(56 * scale) if len(spec.score) <= 6 else int(34 * scale), bold=True
            )
            sb = draw.textbbox((0, 0), spec.score, font=score_font)
            sw, sh = sb[2] - sb[0], sb[3] - sb[1]
            draw.text(
                (tx1 + (tile - sw) // 2, ty1 + (tile - sh) // 2 - int(4 * scale)),
                spec.score,
                font=score_font,
                fill=(255, 255, 255, 255),
            )

        y_cur = content_y
        for line in title_lines:
            draw.text((text_x, y_cur), line, font=title_font, fill=(255, 255, 255, 255))
            y_cur += int(48 * scale)

        if sub_lines:
            y_cur += int(10 * scale)
            for sline in sub_lines:
                draw.text((text_x, y_cur), sline, font=sub_font, fill=(205, 212, 224, 255))
                y_cur += int(38 * scale)

    def _draw_vision_sidebar(
        self,
        draw: ImageDraw.ImageDraw,
        w: int,
        h: int,
        scale: float,
        spec: HyperFrameOverlaySpec,
    ) -> None:
        """Retro glowing `*VISION` vertical sidebars (`RABOVISION` / `VIEJUNO VISION`) for 4:3."""
        bar_w = int(240 * scale)
        is_magenta = "rabo" in spec.title.lower() or "magenta" in spec.accent_color.lower()
        bg_col = (140, 12, 74, 245) if is_magenta else (12, 68, 148, 245)
        glow_col = (255, 64, 168, 255) if is_magenta else (56, 208, 255, 255)

        draw.rectangle([0, 0, bar_w, h], fill=bg_col)
        draw.rectangle([w - bar_w, 0, w, h], fill=bg_col)
        border_w = max(4, int(8 * scale))
        draw.rectangle([bar_w - border_w, 0, bar_w, h], fill=glow_col)
        draw.rectangle([w - bar_w, 0, w - bar_w + border_w, h], fill=glow_col)

        scan_col = (bg_col[0] // 2, bg_col[1] // 2, bg_col[2] // 2, 245)
        for y in range(0, h, 4):
            draw.line([(0, y), (bar_w - border_w, y)], fill=scan_col, width=1)
            draw.line([(w - bar_w + border_w, y), (w, y)], fill=scan_col, width=1)

        # Preserve word spacing (`VIEJUNO VISION`, never `VIEJUNOVISION`) with clear vertical gap.
        label = " ".join((spec.title or "VIEJUNO VISION").upper().split())[:16]
        chars = list(label)
        letter_font = _load_font(int(52 * scale), bold=True)
        step_y = max(int(52 * scale), int((h - 140 * scale) / max(1, len(chars))))
        start_y = int(70 * scale)
        stroke = max(2, int(3 * scale))
        for idx, ch in enumerate(chars):
            if ch == " ":
                continue
            cy = start_y + idx * step_y
            bbox = draw.textbbox((0, 0), ch, font=letter_font, stroke_width=stroke)
            cw_ch = bbox[2] - bbox[0]
            lx = (bar_w - cw_ch) // 2
            rx = (w - bar_w) + (bar_w - cw_ch) // 2
            draw.text(
                (lx, cy),
                ch,
                font=letter_font,
                fill=(255, 255, 255, 255),
                stroke_width=stroke,
                stroke_fill=(0, 0, 0, 255),
            )
            draw.text(
                (rx, cy),
                ch,
                font=letter_font,
                fill=(255, 255, 255, 255),
                stroke_width=stroke,
                stroke_fill=(0, 0, 0, 255),
            )

    def render_editorial_note(
        self,
        text: str,
        *,
        name: str = "editorial_note",
        resolution: Resolution = Resolution.HD_1080P,
    ) -> Path:
        """Render a selective non-VO editorial footnote/translation (NOT Spanish VO subtitles)."""
        w, h = resolution.dimensions
        scale = w / 1920.0
        png_path = self.output_dir / f"{name}.png"
        img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        draw = ImageDraw.Draw(img)
        font = _load_font(int(44 * scale), bold=True)
        stroke = max(3, int(4 * scale))
        lines = _wrap_text_to_width(
            draw, text.strip().upper(), font, int(w * 0.84), max_lines=2, stroke_width=stroke
        )
        y_cur = h - int(155 * scale)
        for line in lines:
            bbox = draw.textbbox((0, 0), line, font=font, stroke_width=stroke)
            tw = bbox[2] - bbox[0]
            draw.text(
                ((w - tw) // 2, y_cur),
                line,
                font=font,
                fill=(255, 255, 255, 255),
                stroke_width=stroke,
                stroke_fill=(0, 0, 0, 255),
            )
            y_cur += int(56 * scale)
        img.save(png_path, format="PNG")
        return png_path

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
        elif spec.kind is OverlayKind.PUNCHLINE_CARD:
            rect = f'<rect x="0" y="0" width="{width}" height="{height}" fill="#000000"/>'
            tx, ty = width // 4, height // 2
        elif spec.kind is OverlayKind.RECEIPT_CARD:
            rect = (
                f'<rect x="{(width - 1040) // 2}" y="{int(height * 0.14)}" width="1040" '
                f'height="320" rx="12" fill="#FAFAFC" stroke="#D2D6DC" stroke-width="3"/>'
            )
            tx, ty = (width - 1040) // 2 + 48, int(height * 0.14) + 120
        elif spec.kind is OverlayKind.VISION_SIDEBAR:
            rect = (
                f'<rect x="0" y="0" width="240" height="{height}" fill="#0C4494"/>'
                f'<rect x="{width - 240}" y="0" width="240" height="{height}" fill="#0C4494"/>'
            )
            tx, ty = 40, height // 2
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

    def render_explosion_frames(
        self,
        *,
        name: str = "explosion_seq",
        resolution: Resolution = Resolution.HD_1080P,
        num_frames: int = 22,
    ) -> Path:
        """Render a soft, volumetric, glowing fireball/smoke/ember RGBA PNG sequence.

        Uses multi-octave radial turbulence + heavy `ImageFilter.GaussianBlur` passes
        (zero hard circle edges) with crisp flying ember streaks composited on top.
        """
        full_w, full_h = resolution.dimensions
        w, h = max(640, full_w // 2), max(360, full_h // 2)
        # Render volumetric clouds on a fast 1/3 canvas and bicubic-upscale for silky softness.
        cw, ch = max(240, w // 3), max(135, h // 3)
        seq_dir = self.output_dir / name
        seq_dir.mkdir(parents=True, exist_ok=True)
        cx, cy = cw // 2, ch // 2
        base_r = min(cw, ch) * 0.44

        # Precompute normalized polar coordinates + deterministic multi-octave angular turbulence.
        grid_coords: list[tuple[int, int, float, float]] = []
        for y in range(ch):
            dy = y - cy
            for x in range(cw):
                dx = x - cx
                dist = math.hypot(dx, dy)
                ang = math.atan2(dy, dx)
                # Multi-octave organic flame turbulence (no circular/flower symmetry)
                turb = (
                    0.18 * math.sin(3.0 * ang + 0.7)
                    + 0.14 * math.cos(5.0 * ang - 1.3)
                    + 0.10 * math.sin(8.0 * ang + 2.1)
                    + 0.07 * math.cos(13.0 * ang + 0.4)
                    + 0.05 * math.sin(19.0 * ang - 2.6)
                )
                grid_coords.append((x, y, dist / max(1.0, base_r), turb))

        # Deterministic hot ember streaks (angle, speed, width)
        embers = [
            (
                (2.0 * math.pi * k) / 36.0 + ((k * 19) % 11) * 0.035,
                0.65 + ((k * 31) % 13) * 0.11,
                max(2, int((2 + (k % 3)) * (w / 960.0))),
            )
            for k in range(36)
        ]

        for f_idx in range(max(12, num_frames)):
            p = f_idx / max(1, num_frames - 1)  # 0.0 -> 1.0 lifecycle
            cloud = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
            px = cloud.load()
            assert px is not None

            # Expansion & intensity curves
            fire_radius = 0.28 + 1.18 * (1.0 - (1.0 - min(1.0, p * 1.35)) ** 2)
            fire_env = min(1.0, p / 0.10) * max(0.0, 1.0 - max(0.0, (p - 0.30) / 0.52))
            smoke_radius = 0.42 + 1.45 * min(1.0, p * 1.15)
            smoke_env = min(1.0, max(0.0, (p - 0.14) / 0.22)) * max(
                0.0, 1.0 - max(0.0, (p - 0.52) / 0.48)
            )
            flash_wash = max(0.0, 1.0 - p / 0.20) * 0.72
            core_radius = max(0.08, 0.52 * (1.0 - p * 0.72))

            for x, y, r_norm, turb in grid_coords:
                # Subtle swirling noise evolution over time
                swirl = 0.11 * math.sin(r_norm * 7.0 - p * 8.0 + turb * 9.0)
                eff_r = max(0.0, r_norm - turb * (0.45 + 0.55 * p) - swirl)

                r_col = 0.0
                g_col = 0.0
                b_col = 0.0
                alpha = 0.0

                # 1. Soft billowing dark charcoal/umber smoke halo
                if smoke_env > 0.01 and eff_r < smoke_radius * 1.25:
                    s_t = max(0.0, 1.0 - eff_r / (smoke_radius * 1.25))
                    s_a = (s_t**1.6) * smoke_env * 0.76
                    if s_a > 0.01:
                        r_col = 34.0
                        g_col = 24.0
                        b_col = 22.0
                        alpha = s_a

                # 2. Glowing fiery red/orange/gold turbulent plasma
                if fire_env > 0.01 and eff_r < fire_radius * 1.15:
                    f_t = max(0.0, 1.0 - eff_r / (fire_radius * 1.15))
                    heat = (f_t**1.45) * fire_env
                    if heat > 0.015:
                        # Map heat -> deep crimson -> bright orange -> golden yellow -> white-hot
                        fr = min(255.0, 215.0 + 40.0 * heat)
                        fg = min(255.0, 48.0 + 207.0 * (heat**0.85))
                        fb = min(255.0, 12.0 + 185.0 * (heat**2.1))
                        fa = min(1.0, heat * 1.35)
                        # Alpha-blend fire over smoke
                        inv = 1.0 - fa
                        r_col = fr * fa + r_col * alpha * inv
                        g_col = fg * fa + g_col * alpha * inv
                        b_col = fb * fa + b_col * alpha * inv
                        alpha = fa + alpha * inv

                # 3. White-yellow incandescent core
                if fire_env > 0.05 and r_norm < core_radius:
                    c_t = max(0.0, 1.0 - r_norm / core_radius)
                    c_a = (c_t**1.8) * fire_env * 0.92
                    inv = 1.0 - c_a
                    r_col = 255.0 * c_a + r_col * alpha * inv
                    g_col = 252.0 * c_a + g_col * alpha * inv
                    b_col = 215.0 * c_a + b_col * alpha * inv
                    alpha = c_a + alpha * inv

                # 4. Initial ignition bloom wash
                if flash_wash > 0.01:
                    w_falloff = max(0.0, 1.0 - r_norm * 0.55) * flash_wash
                    inv = 1.0 - w_falloff
                    r_col = 255.0 * w_falloff + r_col * alpha * inv
                    g_col = 236.0 * w_falloff + g_col * alpha * inv
                    b_col = 180.0 * w_falloff + b_col * alpha * inv
                    alpha = w_falloff + alpha * inv

                if alpha > 0.005:
                    out_a = min(255, int(alpha * 255))
                    # Un-premultiply safely
                    norm = max(0.05, alpha)
                    px[x, y] = (
                        min(255, int(r_col / norm)),
                        min(255, int(g_col / norm)),
                        min(255, int(b_col / norm)),
                        out_a,
                    )

            # Heavy Gaussian blur -> silky volumetric plasma & smoke (zero hard edges!)
            blur_rad = 3.2 + 2.8 * p
            cloud = cloud.filter(ImageFilter.GaussianBlur(radius=blur_rad))
            img = cloud.resize((w, h), Image.Resampling.BICUBIC)

            # Crisp glowing tapered flying ember streaks on top of volumetric cloud
            ember_a = int(245 * max(0.0, 1.0 - p * 1.05))
            if ember_a > 12:
                ember_layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
                edraw = ImageDraw.Draw(ember_layer)
                ecx, ecy = w // 2, h // 2
                ebase = min(w, h) * 0.46
                for ang, spd, width_px in embers:
                    d_head = ebase * (0.12 + 1.50 * p * spd)
                    d_tail = max(0.0, d_head - ebase * 0.14 * spd * (1.0 - 0.5 * p))
                    hx = ecx + int(d_head * math.cos(ang))
                    hy = ecy + int(d_head * math.sin(ang))
                    tx = ecx + int(d_tail * math.cos(ang))
                    ty = ecy + int(d_tail * math.sin(ang))
                    edraw.line(
                        [(tx, ty), (hx, hy)],
                        fill=(255, 195, 55, ember_a),
                        width=width_px,
                    )
                    edraw.ellipse(
                        [hx - width_px, hy - width_px, hx + width_px, hy + width_px],
                        fill=(255, 248, 200, ember_a),
                    )
                # Subtle bloom glow around embers
                ember_glow = ember_layer.filter(ImageFilter.GaussianBlur(radius=2.5))
                img = Image.alpha_composite(img, ember_glow)
                img = Image.alpha_composite(img, ember_layer)

            img.save(seq_dir / f"frame_{f_idx:03d}.png", format="PNG")
        return seq_dir

    def render_smpte_bars(
        self,
        *,
        name: str = "smpte_bars",
        resolution: Resolution = Resolution.HD_1080P,
    ) -> Path:
        """Render classic SMPTE TV color bars with retro scanlines for Muzska hard cuts."""
        w, h = resolution.dimensions
        out_path = self.output_dir / f"{name}.png"
        img = Image.new("RGB", (w, h), (16, 16, 16))
        draw = ImageDraw.Draw(img)

        top_h = int(h * 0.67)
        mid_h = int(h * 0.75)
        top_colors = [
            (192, 192, 192),  # Silver
            (192, 192, 0),  # Yellow
            (0, 192, 192),  # Cyan
            (0, 192, 0),  # Green
            (192, 0, 192),  # Magenta
            (192, 0, 0),  # Red
            (0, 0, 192),  # Blue
        ]
        mid_colors = [
            (0, 0, 192),
            (19, 19, 19),
            (192, 0, 192),
            (19, 19, 19),
            (0, 192, 192),
            (19, 19, 19),
            (192, 192, 192),
        ]
        bar_w = w / 7.0
        for i in range(7):
            x1 = int(round(i * bar_w))
            x2 = int(round((i + 1) * bar_w))
            draw.rectangle([x1, 0, x2, top_h], fill=top_colors[i])
            draw.rectangle([x1, top_h, x2, mid_h], fill=mid_colors[i])

        # Bottom PLUGE / retro TV blocks
        bot_blocks = [
            (0.0, 0.18, (0, 33, 76)),
            (0.18, 0.36, (255, 255, 255)),
            (0.36, 0.54, (50, 0, 106)),
            (0.54, 0.72, (19, 19, 19)),
            (0.72, 0.86, (9, 9, 9)),
            (0.86, 1.0, (29, 29, 29)),
        ]
        for r1, r2, col in bot_blocks:
            draw.rectangle([int(w * r1), mid_h, int(w * r2), h], fill=col)

        # Subtle CRT scanlines
        for y in range(0, h, 4):
            draw.line([(0, y), (w, y)], fill=(0, 0, 0), width=1)

        # Center dark retro broadcast stamp
        scale = w / 1920.0
        box_w, box_h = int(680 * scale), int(110 * scale)
        bx1, by1 = (w - box_w) // 2, (h - box_h) // 2
        draw.rectangle([bx1, by1, bx1 + box_w, by1 + box_h], fill=(10, 10, 14))
        draw.rectangle(
            [bx1, by1, bx1 + box_w, by1 + box_h],
            outline=(255, 255, 255),
            width=max(3, int(4 * scale)),
        )
        font = _load_font(int(44 * scale), bold=True)
        label = "CORTE TÉCNICO // BEEP"
        bbox = draw.textbbox((0, 0), label, font=font)
        tw = bbox[2] - bbox[0]
        th = bbox[3] - bbox[1]
        draw.text(
            (bx1 + (box_w - tw) // 2, by1 + (box_h - th) // 2 - int(4 * scale)),
            label,
            font=font,
            fill=(255, 255, 255),
        )

        img.save(out_path, format="PNG")
        return out_path

    def render_static_frames(
        self,
        *,
        name: str = "tv_static",
        resolution: Resolution = Resolution.HD_1080P,
        num_frames: int = 8,
    ) -> Path:
        """Render animated gritty TV snow static frames (`frame_000.png` ..)."""
        seq_dir = self.output_dir / name
        seq_dir.mkdir(parents=True, exist_ok=True)
        # Render coarse 240x135 snow grain and nearest-neighbor upscale for chunky TV static.
        gw, gh = 240, 135
        full_w, full_h = resolution.dimensions
        for f_idx in range(max(4, num_frames)):
            seed = (f_idx + 1) * 7919
            grain = Image.new("RGB", (gw, gh))
            px = grain.load()
            assert px is not None
            for y in range(gh):
                row_band = (y + f_idx * 11) % 29 == 0
                for x in range(gw):
                    seed = (seed * 1103515245 + 12345) & 0x7FFFFFFF
                    v = (seed >> 16) & 0xFF
                    if row_band:
                        # Subtle chromatic tear line
                        px[x, y] = (min(255, v + 50), v // 2, min(255, v + 30))
                    else:
                        px[x, y] = (v, v, v)
            upscaled = grain.resize((full_w, full_h), Image.Resampling.NEAREST)
            upscaled.save(seq_dir / f"frame_{f_idx:03d}.png", format="PNG")
        return seq_dir
