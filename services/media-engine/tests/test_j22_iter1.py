"""Tests for joyus22 Iteration 1 (Foundations):
- `ReferenceAnalyzer` (`rea-video` optional wrapper + FFmpeg fallback emitting VIDEO.md + JSON)
- `ffmpeg_pro`: Impact `libass` helper, sub-pixel `zoompan`, real two-pass `loudnorm`
- `models.py`: `shortClipCandidate` and `HyperFrameOverlaySpec.engine` aliases
- `cli.py`: `study <local.mp4> --blueprint-out <dir>` & `check-tools` `rea-video` entry
"""

from __future__ import annotations

import json
import subprocess
from pathlib import Path

from media_engine.cli import collect_tool_status, main
from media_engine.ffmpeg_pro import (
    build_impact_ass_document,
    build_smooth_zoompan_filter,
    measure_two_pass_loudnorm_filter,
)
from media_engine.models import HyperFrameOverlaySpec, Resolution, SceneSpec, VoiceoverConfig
from media_engine.reference_analyzer import ReferenceAnalyzer
from media_engine.tts import OfflineFFmpegTTS


def _make_tiny_multishot_mp4(out_mp4: Path) -> Path:
    """Generate a tiny 3-second 2-shot MP4 (red -> blue) with audio for analyzer testing."""
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-f",
            "lavfi",
            "-i",
            "color=c=red:s=640x360:r=24:d=1.5",
            "-f",
            "lavfi",
            "-i",
            "color=c=blue:s=640x360:r=24:d=1.5",
            "-f",
            "lavfi",
            "-i",
            "sine=frequency=440:sample_rate=44100:duration=3.0",
            "-filter_complex",
            "[0:v][1:v]concat=n=2:v=1:a=0,format=yuv420p[v]",
            "-map",
            "[v]",
            "-map",
            "2:a",
            "-c:v",
            "libx264",
            "-preset",
            "ultrafast",
            "-c:a",
            "aac",
            str(out_mp4),
        ],
        check=True,
        capture_output=True,
    )
    return out_mp4


def test_j22_iter1_reference_analyzer_and_cli_study(tmp_path: Path, capsys) -> None:
    sample_mp4 = _make_tiny_multishot_mp4(tmp_path / "sample_ref.mp4")
    out_dir = tmp_path / "blueprint_out"

    bp = ReferenceAnalyzer().analyze(sample_mp4, output_dir=out_dir)
    assert bp.duration_seconds >= 2.8
    assert bp.shot_count is not None and bp.shot_count >= 2
    assert bp.cuts_per_minute > 0.0
    assert (out_dir / "VIDEO.md").is_file()
    assert (out_dir / "reference-blueprint.json").is_file()
    md_text = (out_dir / "VIDEO.md").read_text(encoding="utf-8")
    assert "Reference Video Blueprint" in md_text
    assert "| Shot # |" in md_text

    # CLI `study <local.mp4> --blueprint-out <dir>` works cleanly on local files.
    cli_out = tmp_path / "cli_bp"
    rc = main(["study", str(sample_mp4), "--blueprint-out", str(cli_out)])
    assert rc == 0
    payload = json.loads(capsys.readouterr().out)
    assert payload["durationSeconds"] >= 2.8
    assert (cli_out / "VIDEO.md").is_file()

    # `check-tools` reports `rea-video`.
    status = collect_tool_status()
    assert "rea-video" in status


def test_j22_iter1_ffmpeg_pro_helpers(tmp_path: Path) -> None:
    # 1. Sub-pixel jitter-free zoompan
    zp = build_smooth_zoompan_filter(1920, 1080, 4.0, fps=30, zoom_end=1.25)
    assert "scale=min(iw*4\\,7680):-2" in zp
    assert "zoompan=" in zp
    assert "s=1920x1080:fps=30" in zp

    # 2. Selective Impact libass commentary helper
    ass_doc = build_impact_ass_document(
        [(0.5, 2.5, "ESTO NO SON SUBTÍTULOS DE VOZ")],
        resolution=Resolution.HD_1080P,
    )
    assert "Style: ImpactMeme,Impact," in ass_doc
    assert "ESTO NO SON SUBTÍTULOS DE VOZ" in ass_doc

    # 3. Real two-pass loudnorm measurement on synthetic WAV
    wav = tmp_path / "tone.wav"
    OfflineFFmpegTTS().synthesize("Prueba dos pasadas", wav, VoiceoverConfig(), target_duration=1.5)
    ln_filter = measure_two_pass_loudnorm_filter(
        wav, target_i=-12.0, target_tp=-1.0, target_lra=11.0
    )
    assert "loudnorm=I=-12.0:TP=-1.0:LRA=11.0:" in ln_filter
    assert "measured_I=" in ln_filter
    assert "linear=true" in ln_filter


def test_j22_iter1_model_aliases() -> None:
    scene = SceneSpec.model_validate(
        {
            "sceneId": "s_short",
            "narration": "Momento viral para Shorts.",
            "shortClipCandidate": True,
            "hyperFrameOverlay": {
                "type": "receipt-card",
                "text": "Metacritic 92",
                "engine": "hyperframes",
            },
        }
    )
    assert scene.short_clip_candidate is True
    assert scene.hyper_frame_overlay is not None
    assert scene.hyper_frame_overlay.engine == "hyperframes"
    ov = HyperFrameOverlaySpec(title="Test", engine="pillow")
    assert ov.engine == "pillow"
