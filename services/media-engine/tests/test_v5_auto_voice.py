"""Unit tests for v5 `"auto"` voice provider resolution priority and CPU-friendly `nfe_step=16`."""

from __future__ import annotations

from pathlib import Path
from unittest.mock import patch

from media_engine.cli import collect_tool_status
from media_engine.models import VoiceoverConfig
from media_engine.tts import F5SpanishTTS, LocalVoiceCloneTTS, VoiceoverSynthesizer


def test_f5_default_nfe_step_is_16_and_env_override_works(monkeypatch) -> None:
    monkeypatch.delenv("MUZSKA_F5_NFE_STEP", raising=False)
    assert F5SpanishTTS().nfe_step == 16

    monkeypatch.setenv("MUZSKA_F5_NFE_STEP", "28")
    assert F5SpanishTTS().nfe_step == 28


def test_auto_provider_priority_order(tmp_path: Path, monkeypatch) -> None:
    """Priority: f5-spanish > local-clone > elevenlabs > edge-tts > offline."""
    monkeypatch.delenv("MUZSKA_VOICE_PROVIDER", raising=False)
    monkeypatch.delenv("ELEVENLABS_API_KEY", raising=False)

    fake_py = tmp_path / "python"
    fake_py.write_text("#!/bin/sh\n", encoding="utf-8")
    ref_dir = tmp_path / "refs"
    ref_dir.mkdir()
    ref_wav = ref_dir / "ref_es_f5_best.wav"
    ref_txt = ref_dir / "ref_es_f5_best.txt"
    ref_wav.write_bytes(b"RIFF")
    ref_txt.write_text("Hola mundo.", encoding="utf-8")
    clean_wav = ref_dir / "ref_es_clean.wav"
    clean_wav.write_bytes(b"RIFF")

    cfg = VoiceoverConfig()
    assert cfg.provider == "auto"

    synth = VoiceoverSynthesizer()
    synth.f5_spanish_backend = F5SpanishTTS(python_bin=fake_py, ref_dir=ref_dir)
    synth.local_clone_backend = LocalVoiceCloneTTS(python_bin=fake_py, ref_dir=ref_dir)
    synth.elevenlabs_backend.api_key = None

    # 1. Both f5-spanish & local-clone available -> chooses f5-spanish
    assert synth.resolve_auto_provider(cfg) == "f5-spanish"

    # 2. f5-spanish unavailable, local-clone available -> chooses local-clone
    synth.f5_spanish_backend = F5SpanishTTS(python_bin=tmp_path / "missing", ref_dir=ref_dir)
    assert synth.resolve_auto_provider(cfg) == "local-clone"

    # 3. Both local cloners unavailable, edge-tts available -> chooses edge-tts
    synth.local_clone_backend = LocalVoiceCloneTTS(python_bin=tmp_path / "missing", ref_dir=ref_dir)
    with patch.object(synth.edge_backend, "is_available", return_value=True):
        assert synth.resolve_auto_provider(cfg) == "edge-tts"

    # 4. Nothing available -> chooses offline
    with patch.object(synth.edge_backend, "is_available", return_value=False):
        assert synth.resolve_auto_provider(cfg) == "offline"


def test_check_tools_reports_resolved_auto_provider() -> None:
    status = collect_tool_status()
    assert "auto-voice" in status
    assert status["auto-voice"]["resolvedProvider"] in {
        "f5-spanish",
        "local-clone",
        "elevenlabs",
        "edge-tts",
        "offline",
    }
