"""HyperFrames-inspired motion graphics & title card generator.

Generates crisp RGBA PNG overlays (plus matching standalone SVG/HTML specs) for:
- "Poniendo a Parir" intro title cards
- Chapter titles
- Muzska89-style sarcastic popups
- Troll / final scorecards
- Lower-third callouts
- FFmpeg zoom/shake keyframe expressions for dynamic compositing
"""

from __future__ import annotations

import html
import textwrap
from dataclasses import dataclass
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from media_engine.models import HyperFrameOverlaySpec, KeyframeMotion, OverlayKind, Resolution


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
            return ImageFont.truetype(path, size=size)
    return ImageFont.load_default()


def build_keyframe_overlay_expr(
    motion: KeyframeMotion,
    start: float,
    end: float,
) -> tuple[str, str]:
    """Return FFmpeg overlay `(x, y)` expressions implementing zoom/shake/slide keyframes."""
    if motion is KeyframeMotion.SHAKE:
        x_expr = f"if(between(t,{start:.3f},{end:.3f}),10*sin(45*t),0)"
        y_expr = f"if(between(t,{start:.3f},{end:.3f}),6*cos(52*t),0)"
        return (x_expr, y_expr)
    if motion is KeyframeMotion.SLIDE_UP:
        y_expr = f"if(lt(t,{start + 0.35:.3f}),(1-(t-{start:.3f})/0.35)*140,0)"
        return ("0", y_expr)
    if motion in {KeyframeMotion.PUNCH_ZOOM, KeyframeMotion.ZOOM_IN}:
        # Subtle punch-in micro-bounce on entry.
        y_expr = f"if(lt(t,{start + 0.18:.3f}),-12*sin(PI*(t-{start:.3f})/0.18),0)"
        return ("0", y_expr)
    return ("0", "0")


class HyperFramesGenerator:
    """Generates HyperFrames PNG overlays and SVG/HTML descriptors."""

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
        # Full bold cinema banner for "PONIENDO A PARIR"
        pad_x = int(120 * scale)
        pad_y = int(240 * scale)
        draw.rounded_rectangle(
            [pad_x, pad_y, w - pad_x, h - pad_y],
            radius=int(28 * scale),
            fill=(14, 16, 24, 232),
            outline=accent,
            width=max(4, int(8 * scale)),
        )
        badge_text = (spec.badge or "PONIENDO A PARIR").upper()
        badge_font = _load_font(int(40 * scale), bold=True)
        title_font = _load_font(int(88 * scale), bold=True)
        sub_font = _load_font(int(40 * scale), bold=False)

        draw.rounded_rectangle(
            [
                pad_x + int(60 * scale),
                pad_y + int(55 * scale),
                pad_x + int(560 * scale),
                pad_y + int(130 * scale),
            ],
            radius=int(12 * scale),
            fill=accent,
        )
        draw.text(
            (pad_x + int(85 * scale), pad_y + int(70 * scale)),
            badge_text,
            font=badge_font,
            fill=(255, 255, 255, 255),
        )
        wrapped_title = "\n".join(textwrap.wrap(spec.title.upper(), width=26))
        draw.multiline_text(
            (pad_x + int(65 * scale), pad_y + int(175 * scale)),
            wrapped_title,
            font=title_font,
            fill=(248, 249, 250, 255),
            spacing=int(18 * scale),
        )
        if spec.subtitle:
            wrapped_sub = "\n".join(textwrap.wrap(spec.subtitle, width=54))
            draw.multiline_text(
                (pad_x + int(65 * scale), h - pad_y - int(145 * scale)),
                wrapped_sub,
                font=sub_font,
                fill=(210, 214, 224, 255),
                spacing=int(10 * scale),
            )

    def _draw_chapter_title(
        self,
        draw: ImageDraw.ImageDraw,
        w: int,
        h: int,
        scale: float,
        spec: HyperFrameOverlaySpec,
        accent: tuple[int, int, int, int],
    ) -> None:
        bar_y1 = int(h * 0.36)
        bar_y2 = int(h * 0.64)
        draw.rectangle([0, bar_y1, w, bar_y2], fill=(12, 14, 20, 220))
        draw.rectangle([0, bar_y1, int(24 * scale), bar_y2], fill=accent)
        title_font = _load_font(int(72 * scale), bold=True)
        sub_font = _load_font(int(36 * scale), bold=False)

        draw.text(
            (int(90 * scale), bar_y1 + int(55 * scale)),
            spec.title.upper(),
            font=title_font,
            fill=(255, 255, 255, 255),
        )
        if spec.subtitle:
            draw.text(
                (int(92 * scale), bar_y1 + int(160 * scale)),
                spec.subtitle,
                font=sub_font,
                fill=(220, 224, 232, 255),
            )

    def _draw_sarcastic_popup(
        self,
        draw: ImageDraw.ImageDraw,
        w: int,
        h: int,
        scale: float,
        spec: HyperFrameOverlaySpec,
        accent: tuple[int, int, int, int],
    ) -> None:
        # Punchy top-right sarcastic callout box (classic Muzska edit gag)
        box_w = int(760 * scale)
        box_h = int(210 * scale)
        x1 = w - box_w - int(64 * scale)
        y1 = int(64 * scale)
        x2 = x1 + box_w
        y2 = y1 + box_h

        # Drop shadow
        draw.rounded_rectangle(
            [
                x1 + int(10 * scale),
                y1 + int(10 * scale),
                x2 + int(10 * scale),
                y2 + int(10 * scale),
            ],
            radius=int(18 * scale),
            fill=(0, 0, 0, 150),
        )
        draw.rounded_rectangle(
            [x1, y1, x2, y2],
            radius=int(18 * scale),
            fill=(18, 20, 30, 235),
            outline=accent,
            width=max(3, int(6 * scale)),
        )
        badge_font = _load_font(int(26 * scale), bold=True)
        title_font = _load_font(int(42 * scale), bold=True)
        sub_font = _load_font(int(28 * scale), bold=False)

        badge = (spec.badge or "NOTA DEL EDITOR").upper()
        draw.text((x1 + int(28 * scale), y1 + int(20 * scale)), badge, font=badge_font, fill=accent)
        wrapped = "\n".join(textwrap.wrap(spec.title, width=30)[:2])
        draw.multiline_text(
            (x1 + int(28 * scale), y1 + int(60 * scale)),
            wrapped,
            font=title_font,
            fill=(255, 255, 255, 255),
            spacing=int(6 * scale),
        )
        if spec.subtitle:
            draw.text(
                (x1 + int(28 * scale), y2 - int(46 * scale)),
                spec.subtitle[:48],
                font=sub_font,
                fill=(200, 206, 218, 255),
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
        box_w = int(980 * scale)
        box_h = int(420 * scale)
        x1 = (w - box_w) // 2
        y1 = (h - box_h) // 2
        x2 = x1 + box_w
        y2 = y1 + box_h

        draw.rounded_rectangle(
            [x1, y1, x2, y2],
            radius=int(24 * scale),
            fill=(15, 17, 26, 240),
            outline=accent,
            width=max(4, int(8 * scale)),
        )
        title_font = _load_font(int(48 * scale), bold=True)
        score_font = _load_font(int(112 * scale), bold=True)
        sub_font = _load_font(int(34 * scale), bold=False)

        draw.text(
            (x1 + int(56 * scale), y1 + int(42 * scale)),
            spec.title.upper(),
            font=title_font,
            fill=(255, 255, 255, 255),
        )
        score_text = spec.score or "3.5 / 10"
        draw.text(
            (x1 + int(56 * scale), y1 + int(130 * scale)),
            score_text,
            font=score_font,
            fill=accent,
        )
        if spec.subtitle:
            draw.text(
                (x1 + int(56 * scale), y2 - int(85 * scale)),
                spec.subtitle[:60],
                font=sub_font,
                fill=(220, 224, 232, 255),
            )

    def _draw_lower_third(
        self,
        draw: ImageDraw.ImageDraw,
        w: int,
        h: int,
        scale: float,
        spec: HyperFrameOverlaySpec,
        accent: tuple[int, int, int, int],
    ) -> None:
        x1 = int(72 * scale)
        y1 = h - int(250 * scale)
        x2 = int(920 * scale)
        y2 = h - int(115 * scale)
        draw.rounded_rectangle(
            [x1, y1, x2, y2],
            radius=int(14 * scale),
            fill=(16, 18, 28, 225),
        )
        draw.rectangle([x1, y1, x1 + int(14 * scale), y2], fill=accent)
        title_font = _load_font(int(42 * scale), bold=True)
        sub_font = _load_font(int(28 * scale), bold=False)
        draw.text(
            (x1 + int(34 * scale), y1 + int(22 * scale)),
            spec.title[:44],
            font=title_font,
            fill=(255, 255, 255, 255),
        )
        if spec.subtitle:
            draw.text(
                (x1 + int(34 * scale), y1 + int(78 * scale)),
                spec.subtitle[:60],
                font=sub_font,
                fill=(206, 212, 222, 255),
            )

    @staticmethod
    def _build_svg(spec: HyperFrameOverlaySpec, width: int, height: int) -> str:
        safe_title = html.escape(spec.title)
        safe_sub = html.escape(spec.subtitle or "")
        safe_badge = html.escape(spec.badge or spec.kind.value.upper())
        return (
            f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" '
            f'viewBox="0 0 {width} {height}">\n'
            f'  <g data-hyperframes-kind="{spec.kind.value}" data-motion="{spec.motion.value}">\n'
            f'    <rect x="64" y="64" width="760" height="210" rx="18" fill="#12141E" '
            f'fill-opacity="0.92" stroke="{spec.accent_color}" stroke-width="6"/>\n'
            f'    <text x="92" y="108" fill="{spec.accent_color}" font-family="DejaVu Sans" '
            f'font-size="24" font-weight="bold">{safe_badge}</text>\n'
            f'    <text x="92" y="162" fill="#FFFFFF" font-family="DejaVu Sans" '
            f'font-size="40" font-weight="bold">{safe_title}</text>\n'
            f'    <text x="92" y="220" fill="#CBD5E1" font-family="DejaVu Sans" '
            f'font-size="26">{safe_sub}</text>\n'
            f"  </g>\n"
            f"</svg>\n"
        )
