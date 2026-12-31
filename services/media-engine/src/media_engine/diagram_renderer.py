"""Optional Manim Community (MIT) Cairo CPU chart renderer with fast Pillow fallback.

Strictly gated by `MUZSKA_ENABLE_MANIM=1` AND `manim` installed (Cairo CPU renderer
`--renderer=cairo`, never OpenGL/GPU). When disabled or absent, emits a crisp 1920x1080
RGBA data-chart PNG via Pillow carrying the verified `source_url` citation.
"""

from __future__ import annotations

import os
import shutil
import subprocess
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from media_engine.models import DiagramSpec, Resolution


def _load_font(size: int, *, bold: bool = True) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = (
        [
            "/usr/share/fonts/TTF/DejaVuSans-Bold.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        ]
        if bold
        else [
            "/usr/share/fonts/TTF/DejaVuSans.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        ]
    )
    for path in candidates:
        if Path(path).exists():
            return ImageFont.truetype(path, size=max(12, size))
    return ImageFont.load_default()


class DiagramRenderer:
    """Renders grounded essay-mode data charts via optional Manim Cairo or Pillow fallback."""

    def __init__(self, *, manim_bin: str | None = None) -> None:
        self.manim_bin = manim_bin or shutil.which("manim")

    def is_manim_enabled(self) -> bool:
        flag = os.environ.get("MUZSKA_ENABLE_MANIM", "").strip().lower()
        return flag in {"1", "true", "yes"} and bool(
            self.manim_bin and shutil.which(self.manim_bin)
        )

    def render(
        self,
        spec: DiagramSpec,
        output_png: Path,
        *,
        resolution: Resolution = Resolution.HD_1080P,
    ) -> tuple[Path, str]:
        """Render `DiagramSpec` to PNG, returning `(png_path, backend_name)`."""
        if len(spec.labels) != len(spec.values):
            raise ValueError("DiagramSpec labels and values must have the same length")
        output_png = Path(output_png).resolve()
        output_png.parent.mkdir(parents=True, exist_ok=True)

        if self.is_manim_enabled() and self.manim_bin:
            rendered = self._try_manim_cairo(spec, output_png, resolution=resolution)
            if rendered is not None:
                return (rendered, "manim-cairo")

        self._render_pillow_fallback(spec, output_png, resolution=resolution)
        return (output_png, "pillow-fallback")

    def _try_manim_cairo(
        self,
        spec: DiagramSpec,
        output_png: Path,
        *,
        resolution: Resolution,
    ) -> Path | None:
        assert self.manim_bin is not None
        with tempfile.TemporaryDirectory(prefix="muzska_manim_") as tmp:
            scene_py = Path(tmp) / "chart_scene.py"
            safe_title = spec.title.replace('"', "'")
            safe_src = spec.source_url.replace('"', "'")
            scene_py.write_text(
                "from manim import *\n"
                "class MuzskaChart(Scene):\n"
                "    def construct(self):\n"
                f'        t = Text("{safe_title}", font_size=40).to_edge(UP)\n'
                f"        chart = BarChart(values={spec.values!r}, bar_names={spec.labels!r})\n"
                f'        src = Text("Fuente: {safe_src}", font_size=18).to_edge(DOWN)\n'
                "        self.add(t, chart, src)\n",
                encoding="utf-8",
            )
            quality = "-qh" if resolution is Resolution.HD_1080P else "-qk"
            res = subprocess.run(
                [
                    self.manim_bin,
                    "--renderer=cairo",
                    "-s",
                    quality,
                    "--media_dir",
                    tmp,
                    str(scene_py),
                    "MuzskaChart",
                ],
                capture_output=True,
                text=True,
                check=False,
                timeout=90,
            )
            if res.returncode == 0:
                pngs = sorted(Path(tmp).rglob("*.png"))
                if pngs:
                    shutil.copy2(pngs[-1], output_png)
                    return output_png
        return None

    def _render_pillow_fallback(
        self,
        spec: DiagramSpec,
        output_png: Path,
        *,
        resolution: Resolution,
    ) -> None:
        w, h = resolution.dimensions
        scale = w / 1920.0
        img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        draw = ImageDraw.Draw(img)

        pad_x, pad_y = int(180 * scale), int(140 * scale)
        x1, y1, x2, y2 = pad_x, pad_y, w - pad_x, h - pad_y
        draw.rectangle(
            [x1, y1, x2, y2],
            fill=(14, 16, 24, 238),
            outline=(240, 242, 248, 255),
            width=max(2, int(3 * scale)),
        )

        title_font = _load_font(int(48 * scale), bold=True)
        label_font = _load_font(int(30 * scale), bold=True)
        src_font = _load_font(int(22 * scale), bold=False)

        draw.text(
            (x1 + int(48 * scale), y1 + int(36 * scale)),
            spec.title.upper()[:72],
            font=title_font,
            fill=(255, 255, 255, 255),
        )

        max_val = max((abs(v) for v in spec.values), default=1.0) or 1.0
        chart_left = x1 + int(64 * scale)
        chart_right = x2 - int(64 * scale)
        chart_top = y1 + int(130 * scale)
        chart_bottom = y2 - int(110 * scale)
        chart_w = max(100, chart_right - chart_left)
        chart_h = max(100, chart_bottom - chart_top)

        if spec.kind == "comparison-bar":
            row_h = chart_h // max(1, len(spec.labels))
            for idx, (label, val) in enumerate(zip(spec.labels, spec.values, strict=True)):
                ry = chart_top + idx * row_h + int(14 * scale)
                bar_max_w = int(chart_w * 0.56)
                bar_w = max(8, int(bar_max_w * (abs(val) / max_val)))
                bar_col = (230, 57, 70, 255) if idx == 0 else (56, 189, 248, 255)
                draw.text(
                    (chart_left, ry + int(8 * scale)),
                    label[:22],
                    font=label_font,
                    fill=(235, 240, 248, 255),
                )
                bx = chart_left + int(chart_w * 0.34)
                draw.rectangle([bx, ry, bx + bar_w, ry + int(44 * scale)], fill=bar_col)
                draw.text(
                    (bx + bar_w + int(16 * scale), ry + int(8 * scale)),
                    f"{val:g}",
                    font=label_font,
                    fill=(255, 209, 102, 255),
                )
        else:
            # Timeline or pacing-curve polyline
            pts: list[tuple[int, int]] = []
            step_x = chart_w // max(1, len(spec.values) - 1)
            for idx, (label, val) in enumerate(zip(spec.labels, spec.values, strict=True)):
                px = chart_left + idx * step_x
                py = (
                    chart_bottom
                    - int((abs(val) / max_val) * (chart_h - int(60 * scale)))
                    - int(30 * scale)
                )
                pts.append((px, py))
                draw.ellipse([px - 10, py - 10, px + 10, py + 10], fill=(255, 209, 102, 255))
                draw.text(
                    (px - 28, chart_bottom - int(22 * scale)),
                    label[:12],
                    font=src_font,
                    fill=(215, 222, 232, 255),
                )
            if len(pts) >= 2:
                draw.line(pts, fill=(56, 189, 248, 255), width=max(4, int(6 * scale)))

        draw.text(
            (x1 + int(48 * scale), y2 - int(52 * scale)),
            f"Fuente verificada: {spec.source_url[:96]}",
            font=src_font,
            fill=(160, 174, 192, 255),
        )
        img.save(output_png, format="PNG")
