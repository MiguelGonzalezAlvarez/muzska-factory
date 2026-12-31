"""Apache-2.0 wrapper for real `heygen-com/hyperframes` CLI hero overlays.

Renders crisp HTML+CSS/SVG motion overlays via Node 26 + Chrome ONLY for tagged hero
overlays (`templateId` set or `engine == "hyperframes"`), strictly capped by
`OverlayRenderPolicy.max_hero_overlays` (default 8) for CPU safety. Automatically
returns `None` when the CLI or Chrome is unavailable so callers fall back cleanly
to the fast Pillow `HyperFramesGenerator`.
"""

from __future__ import annotations

import html
import os
import shutil
import subprocess
from pathlib import Path

from media_engine.models import HyperFrameOverlaySpec, OverlayRenderPolicy, Resolution

TEMPLATES_DIR = Path(__file__).resolve().parent / "templates"

SUPPORTED_TEMPLATES: tuple[str, ...] = (
    "receipt-reveal",
    "scorecard-stamp",
    "callout-arrow",
    "essay-timeline",
    "ps2-gag",
)


def render_template_html(
    template_id: str,
    spec: HyperFrameOverlaySpec,
    output_html: Path,
) -> Path:
    """Populate one of the 5 clean 16:9 HTML/CSS/SVG templates with escaped overlay fields."""
    if template_id not in SUPPORTED_TEMPLATES:
        raise ValueError(f"Unsupported HyperFrames template: {template_id!r}")
    tpl_path = TEMPLATES_DIR / f"{template_id}.html"
    if not tpl_path.is_file():
        raise FileNotFoundError(f"HyperFrames template file missing: {tpl_path}")

    raw = tpl_path.read_text(encoding="utf-8")
    replacements = {
        "{{TITLE}}": html.escape(spec.title or ""),
        "{{SUBTITLE}}": html.escape(spec.subtitle or ""),
        "{{BADGE}}": html.escape((spec.badge or template_id.replace("-", " ")).upper()),
        "{{SCORE}}": html.escape(spec.score or ""),
        "{{ACCENT}}": html.escape(spec.accent_color or "#E63946"),
    }
    for token, value in replacements.items():
        raw = raw.replace(token, value)

    output_html.parent.mkdir(parents=True, exist_ok=True)
    output_html.write_text(raw, encoding="utf-8")
    return output_html


def should_use_hyperframes_cli(
    spec: HyperFrameOverlaySpec,
    policy: OverlayRenderPolicy,
    *,
    rendered_hero_count: int,
) -> bool:
    """Decide whether a scene overlay qualifies for HyperFrames CLI under CPU budget policy."""
    if rendered_hero_count >= policy.max_hero_overlays:
        return False
    effective_engine = spec.engine or policy.engine
    if effective_engine == "pillow":
        return False
    if effective_engine == "hyperframes":
        return True
    # Under "auto", use HyperFrames CLI ONLY when a hero `template_id` is explicitly tagged.
    return spec.template_id is not None


class HyperFramesCliRenderer:
    """Wrapper around `heygen-com/hyperframes` CLI with clean Pillow fallback."""

    def __init__(self, *, cli_bin: str | None = None) -> None:
        env_bin = os.environ.get("HYPERFRAMES_BIN", "").strip()
        self.cli_bin = cli_bin or (env_bin if env_bin else shutil.which("hyperframes"))

    def is_available(self) -> bool:
        return bool(self.cli_bin and shutil.which(self.cli_bin))

    def render_hero_overlay(
        self,
        spec: HyperFrameOverlaySpec,
        output_png: Path,
        *,
        work_dir: Path,
        resolution: Resolution = Resolution.HD_1080P,
        timeout_seconds: int = 45,
    ) -> Path | None:
        """Render a hero overlay PNG via `hyperframes` CLI, or return `None` for Pillow fallback."""
        if not self.is_available() or not self.cli_bin:
            return None

        template_id = spec.template_id or "receipt-reveal"
        html_path = work_dir / f"{output_png.stem}.html"
        render_template_html(template_id, spec, html_path)
        width, height = resolution.dimensions
        output_png.parent.mkdir(parents=True, exist_ok=True)

        cmd = [
            self.cli_bin,
            "render",
            str(html_path),
            "--output",
            str(output_png),
            "--width",
            str(width),
            "--height",
            str(height),
            "--transparent",
        ]
        try:
            res = subprocess.run(
                cmd,
                capture_output=True,
                text=True,
                check=False,
                timeout=timeout_seconds,
            )
            if res.returncode == 0 and output_png.is_file() and output_png.stat().st_size > 100:
                return output_png
        except Exception:
            return None
        return None
