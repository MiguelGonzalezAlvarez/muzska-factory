"""Tests for joyus22 Iteration 3 (Optional Offline-Safe Adapters):
- `VoiceboxTTS` mocked HTTP endpoint + strictly opt-in (never overrides `f5-spanish` in `auto`)
- `ACE-Step 1.5` serverless music sting hook mocked + clean Incompetech/synth fallback
- `DiagramRenderer` (Manim Cairo gated by `MUZSKA_ENABLE_MANIM=1` + Pillow chart fallback)
- `check-tools` reports `voicebox`, `ace-step-api`, and `manim`
"""

from __future__ import annotations

from io import BytesIO
from pathlib import Path
from unittest.mock import patch

from PIL import Image

from media_engine.cli import collect_tool_status
from media_engine.diagram_renderer import DiagramRenderer
from media_engine.models import DiagramSpec, Resolution, SceneSpec, VoiceoverConfig
from media_engine.music_library import MusicLibrary
from media_engine.tts import (
    F5SpanishTTS,
    OfflineFFmpegTTS,
    VoiceboxTTS,
    VoiceoverSynthesizer,
    probe_audio_duration,
)


class _FakeHttpResponse:
    def __init__(self, payload: bytes) -> None:
        self._buf = BytesIO(payload)

    def read(self) -> bytes:
        return self._buf.read()

    def __enter__(self) -> _FakeHttpResponse:
        return self

    def __exit__(self, *_args: object) -> None:
        pass


def test_j22_iter3_voicebox_opt_in_and_mocked_http(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.delenv("VOICEBOX_API_URL", raising=False)
    assert VoiceboxTTS().is_available() is False

    # Prepare a valid WAV payload to return from mocked Voicebox server.
    sample_wav = tmp_path / "sample.wav"
    OfflineFFmpegTTS().synthesize("Hola", sample_wav, VoiceoverConfig(), target_duration=1.0)
    wav_bytes = sample_wav.read_bytes()

    monkeypatch.setenv("VOICEBOX_API_URL", "http://127.0.0.1:8765")
    vb = VoiceboxTTS()
    assert vb.is_available() is True

    # CRITICAL: Even when VOICEBOX_API_URL is set, `provider="auto"` MUST keep `f5-spanish` first!
    fake_py = tmp_path / "py"
    fake_py.write_text("#!/bin/sh\n", encoding="utf-8")
    ref_dir = tmp_path / "refs"
    ref_dir.mkdir()
    (ref_dir / "ref_es_f5_best.wav").write_bytes(b"RIFF")
    (ref_dir / "ref_es_f5_best.txt").write_text("Hola.", encoding="utf-8")
    synth = VoiceoverSynthesizer()
    synth.f5_spanish_backend = F5SpanishTTS(python_bin=fake_py, ref_dir=ref_dir)
    assert synth.resolve_auto_provider(VoiceoverConfig(provider="auto")) == "f5-spanish"

    # Explicit `provider="voicebox"` invokes Voicebox HTTP endpoint cleanly.
    out_wav = tmp_path / "vb_out.wav"
    with patch(
        "media_engine.tts.urllib.request.urlopen", return_value=_FakeHttpResponse(wav_bytes)
    ):
        res = synth.synthesize("Probando Voicebox", out_wav, VoiceoverConfig(provider="voicebox"))
    assert res.backend == "voicebox"
    assert out_wav.is_file()
    assert res.duration_seconds >= 0.9


def test_j22_iter3_ace_step_mocked_and_offline_fallback(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.delenv("ACE_STEP_API_URL", raising=False)
    lib_off = MusicLibrary(cache_dir=tmp_path / "m_off", allow_network=False)
    assert lib_off.is_ace_step_available() is False

    # Fallback works cleanly when ACE_STEP_API_URL is unset.
    fb_wav, fb_src = lib_off.get_mood_bed(
        "epic-brass",
        tmp_path / "fb.wav",
        duration_seconds=1.2,
        ace_step_prompt="short retro brass sting",
    )
    assert fb_wav.is_file()
    assert "synth-fallback" in fb_src

    # When ACE_STEP_API_URL is set, mocked serverless API audio is cached & used.
    sample_wav = tmp_path / "ace_sample.wav"
    OfflineFFmpegTTS().synthesize("Sting", sample_wav, VoiceoverConfig(), target_duration=1.2)
    monkeypatch.setenv("ACE_STEP_API_URL", "https://ace-step.example.test/generate")
    lib_on = MusicLibrary(cache_dir=tmp_path / "m_on", allow_network=True)
    assert lib_on.is_ace_step_available() is True

    with patch(
        "media_engine.music_library.urllib.request.urlopen",
        return_value=_FakeHttpResponse(sample_wav.read_bytes()),
    ):
        ace_wav, ace_src = lib_on.get_mood_bed(
            "epic-brass",
            tmp_path / "ace.wav",
            duration_seconds=1.1,
            ace_step_prompt="ironic retro brass sting 4s",
        )
    assert ace_wav.is_file()
    assert ace_src.startswith("ace-step:")
    assert probe_audio_duration(ace_wav) >= 1.0


def test_j22_iter3_diagram_renderer_and_check_tools(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.delenv("MUZSKA_ENABLE_MANIM", raising=False)
    renderer = DiagramRenderer()
    assert renderer.is_manim_enabled() is False

    for kind in ("comparison-bar", "timeline", "pacing-curve"):
        spec = DiagramSpec.model_validate(
            {
                "kind": kind,
                "title": f"Bloodborne {kind}",
                "labels": ["Bloodborne", "Media Género"],
                "values": [92.0, 76.0],
                "sourceUrl": "https://www.metacritic.com/game/bloodborne/",
            }
        )
        out_png, backend = renderer.render(
            spec, tmp_path / f"chart_{kind}.png", resolution=Resolution.HD_1080P
        )
        assert backend == "pillow-fallback"
        assert out_png.is_file()
        with Image.open(out_png) as img:
            assert img.size == (1920, 1080)

    # SceneSpec parses camelCase `diagramSpec` and `aceStepPrompt`.
    scene = SceneSpec.model_validate(
        {
            "sceneId": "s_essay",
            "narration": "Comparativa de notas.",
            "aceStepPrompt": "short ironic brass sting",
            "diagramSpec": {
                "kind": "comparison-bar",
                "title": "Metacritic",
                "labels": ["Juego", "Media"],
                "values": [92, 75],
                "sourceUrl": "https://example.com/source",
            },
        }
    )
    assert scene.ace_step_prompt == "short ironic brass sting"
    assert scene.diagram_spec is not None

    status = collect_tool_status()
    assert "voicebox" in status
    assert "ace-step-api" in status
    assert "manim" in status
