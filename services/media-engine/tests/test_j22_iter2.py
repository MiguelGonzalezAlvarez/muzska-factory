"""Tests for joyus22 Iteration 2 (Hero Overlays & Clean-Room Shorts):
- All 5 HyperFrames 16:9 HTML/CSS/SVG templates exist and render escaped valid HTML
- HyperFramesCliRenderer mocked execution + Pillow fallback + CPU budget cap (<= 8)
- Clean-room `export-shorts` produces a real 1080x1920 (9:16) vertical MP4 verified by `ffprobe`
- Zero captions burned in by default on Shorts
"""

from __future__ import annotations

import json
import subprocess
from pathlib import Path
from unittest.mock import patch

from PIL import Image

from media_engine.cli import collect_tool_status, main
from media_engine.hyperframes_cli import (
    SUPPORTED_TEMPLATES,
    TEMPLATES_DIR,
    HyperFramesCliRenderer,
    render_template_html,
    should_use_hyperframes_cli,
)
from media_engine.models import (
    HyperFrameOverlaySpec,
    MediaPipelineManifest,
    OverlayRenderPolicy,
    Resolution,
)
from media_engine.renderer import probe_video_stream
from media_engine.shorts_exporter import export_shorts


def test_j22_iter2_all_5_templates_exist_and_render_escaped_html(tmp_path: Path) -> None:
    assert len(SUPPORTED_TEMPLATES) == 5
    spec = HyperFrameOverlaySpec(
        title="Dark Souls <II> & Bugs",
        subtitle="Hitboxes de calidad premium",
        badge="METACRITIC",
        score="91",
    )
    for tpl_id in SUPPORTED_TEMPLATES:
        assert (TEMPLATES_DIR / f"{tpl_id}.html").is_file()
        out_html = render_template_html(tpl_id, spec, tmp_path / f"{tpl_id}.html")
        content = out_html.read_text(encoding="utf-8")
        assert f'data-template="{tpl_id}"' in content
        assert "Dark Souls &lt;II&gt; &amp; Bugs" in content
        assert "{{" not in content


def test_j22_iter2_hyperframes_cli_mock_fallback_and_cpu_budget(tmp_path: Path) -> None:
    policy = OverlayRenderPolicy(engine="auto", max_hero_overlays=8)
    hero_spec = HyperFrameOverlaySpec(title="Receipt", template_id="receipt-reveal")
    plain_spec = HyperFrameOverlaySpec(title="Plain popup")

    # CPU budget strictly enforced (<= 8) and plain scenes stay on fast Pillow.
    assert should_use_hyperframes_cli(hero_spec, policy, rendered_hero_count=0) is True
    assert should_use_hyperframes_cli(hero_spec, policy, rendered_hero_count=7) is True
    assert should_use_hyperframes_cli(hero_spec, policy, rendered_hero_count=8) is False
    assert should_use_hyperframes_cli(plain_spec, policy, rendered_hero_count=0) is False

    pillow_policy = OverlayRenderPolicy(engine="pillow", max_hero_overlays=8)
    assert should_use_hyperframes_cli(hero_spec, pillow_policy, rendered_hero_count=0) is False

    # Unavailable CLI cleanly returns None for Pillow fallback.
    unavailable = HyperFramesCliRenderer(cli_bin="/nonexistent/hyperframes")
    assert unavailable.is_available() is False
    assert (
        unavailable.render_hero_overlay(
            hero_spec, tmp_path / "out.png", work_dir=tmp_path, resolution=Resolution.HD_1080P
        )
        is None
    )

    # Mocked CLI success writes PNG and returns its path.
    out_png = tmp_path / "hero_ok.png"

    def fake_run(cmd, **_kwargs):
        Image.new("RGBA", (1920, 1080), (0, 0, 0, 0)).save(out_png, format="PNG")
        return subprocess.CompletedProcess(args=cmd, returncode=0, stdout="", stderr="")

    cli_renderer = HyperFramesCliRenderer(cli_bin="hyperframes")
    with (
        patch("media_engine.hyperframes_cli.shutil.which", return_value="/usr/bin/hyperframes"),
        patch("media_engine.hyperframes_cli.subprocess.run", side_effect=fake_run),
    ):
        rendered = cli_renderer.render_hero_overlay(
            hero_spec, out_png, work_dir=tmp_path, resolution=Resolution.HD_1080P
        )
    assert rendered == out_png
    assert out_png.is_file()

    status = collect_tool_status()
    assert "hyperframes-cli" in status


def test_j22_iter2_clean_room_export_shorts_1080x1920(tmp_path: Path, capsys) -> None:
    # Build a tiny 3-second 16:9 MP4 with audio.
    src_mp4 = tmp_path / "source_16x9.mp4"
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-f",
            "lavfi",
            "-i",
            "color=c=0x1e293b:s=1280x720:r=24:d=3.0",
            "-f",
            "lavfi",
            "-i",
            "sine=frequency=330:sample_rate=48000:duration=3.0",
            "-c:v",
            "libx264",
            "-preset",
            "ultrafast",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            str(src_mp4),
        ],
        check=True,
        capture_output=True,
    )

    manifest_dict = {
        "jobId": "shorts-test",
        "title": "Dark Souls II",
        "overlayPolicy": {"engine": "auto", "maxHeroOverlays": 8},
        "scenes": [
            {
                "sceneId": "s01_hook",
                "narration": "Escena corta viral uno.",
                "estimatedSeconds": 1.5,
                "shortClipCandidate": True,
            },
            {
                "sceneId": "s02_body",
                "narration": "Escena normal no candidata.",
                "estimatedSeconds": 1.5,
                "shortClipCandidate": False,
            },
        ],
    }
    manifest = MediaPipelineManifest.model_validate(manifest_dict)
    out_dir = tmp_path / "shorts_out"
    exported = export_shorts(src_mp4, manifest, out_dir, max_shorts=5, burn_captions=False)

    assert len(exported) == 1
    assert exported[0].scene_id == "s01_hook"
    assert exported[0].width == 1080
    assert exported[0].height == 1920
    assert exported[0].output_path.is_file()
    # Zero .ass sidecar generated when burn_captions=False (default).
    assert not list(out_dir.glob("*.ass"))

    w, h, dur = probe_video_stream(exported[0].output_path)
    assert (w, h) == (1080, 1920)
    assert dur >= 1.0

    # Verify CLI `export-shorts` subcommand works cleanly too.
    m_path = tmp_path / "manifest.json"
    m_path.write_text(json.dumps(manifest_dict), encoding="utf-8")
    cli_out = tmp_path / "cli_shorts"
    rc = main(["export-shorts", str(m_path), "--input", str(src_mp4), "--output-dir", str(cli_out)])
    assert rc == 0
    payload = json.loads(capsys.readouterr().out)
    assert len(payload) == 1
    assert payload[0]["width"] == 1080 and payload[0]["height"] == 1920
