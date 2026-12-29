"""Unit tests for the F5-TTS Spanish local voice cloning backend (mocked, fast for CI)."""

from __future__ import annotations

import json
import subprocess
from pathlib import Path
from unittest.mock import patch

from media_engine.cli import collect_tool_status
from media_engine.models import VoiceoverConfig
from media_engine.tts import (
    F5SpanishTTS,
    OfflineFFmpegTTS,
    VoiceoverSynthesizer,
    sanitize_f5_text,
    split_f5_chunks,
)


def test_sanitize_f5_text_strips_inverted_punctuation_and_ellipses() -> None:
    raw = '  ¡Muy buenas, rusos!   ¿Qué tal... «bienvenidos» "hoy"?  '
    assert sanitize_f5_text(raw) == "Muy buenas, rusos! Qué tal, bienvenidos hoy?"


def test_split_f5_chunks_merges_short_trailing_exclamation() -> None:
    text = (
        "¡Muy buenas, rusos! Bienvenidos a Poniendo a Parir. "
        "Y si no os gusta, a llorar a la llorería. ¡Chao!"
    )
    chunks = split_f5_chunks(text, max_chars=95)
    assert all("¡" not in c and "¿" not in c for c in chunks)
    # "Chao!" must be merged into the preceding sentence rather than isolated.
    assert chunks[-1].endswith("Chao!")
    assert len(chunks[-1].split()) > 2


def test_f5_spanish_resolves_sidecar_and_file_ref_text(tmp_path: Path) -> None:
    fake_py = tmp_path / "python"
    fake_py.write_text("#!/bin/sh\n", encoding="utf-8")
    ref_dir = tmp_path / "refs"
    ref_dir.mkdir()
    ref_wav = ref_dir / "ref_es_f5_best.wav"
    ref_txt = ref_dir / "ref_es_f5_best.txt"
    ref_wav.write_bytes(b"RIFF")
    ref_txt.write_text("Hola, buenos días.", encoding="utf-8")

    backend = F5SpanishTTS(python_bin=fake_py, ref_dir=ref_dir)
    assert backend.is_available() is True
    assert backend.resolve_reference_wav() == ref_wav
    assert backend.resolve_reference_text(ref_wav) == "Hola, buenos días."
    assert backend.resolve_reference_text(ref_wav, "Texto explícito") == "Texto explícito"

    alt_txt = tmp_path / "alt.txt"
    alt_txt.write_text("Desde archivo.", encoding="utf-8")
    assert backend.resolve_reference_text(ref_wav, str(alt_txt)) == "Desde archivo."

    missing = F5SpanishTTS(python_bin=tmp_path / "missing", ref_dir=ref_dir)
    assert missing.is_available() is False


def test_f5_spanish_synthesize_batch_mocked(tmp_path: Path) -> None:
    fake_py = tmp_path / "python"
    fake_py.write_text("#!/bin/sh\n", encoding="utf-8")
    ref_wav = tmp_path / "ref.wav"
    ref_wav.write_bytes(b"RIFF")
    ref_txt = tmp_path / "ref.txt"
    ref_txt.write_text("Hola, buenos días.", encoding="utf-8")
    out_wav = tmp_path / "scene.wav"

    real_run = subprocess.run

    def fake_run(cmd: list[str], **kwargs: object) -> subprocess.CompletedProcess[str]:
        if cmd[0] == str(fake_py):
            job = json.loads(Path(cmd[3]).read_text(encoding="utf-8"))
            assert job["ref_wav"] == str(ref_wav)
            assert job["ref_text"] == "Hola, buenos días."
            assert job["speed"] == 0.90
            assert job["nfe_step"] == 16
            for item in job["items"]:
                assert all("¡" not in c and "¿" not in c for c in item["chunks"])
                OfflineFFmpegTTS().synthesize(
                    " ".join(item["chunks"]),
                    Path(item["output_path"]),
                    VoiceoverConfig(provider="offline"),
                    target_duration=1.1,
                )
            return subprocess.CompletedProcess(cmd, 0, stdout="{}", stderr="")
        return real_run(cmd, check=False, capture_output=True, text=True)

    backend = F5SpanishTTS(python_bin=fake_py, ref_wav=str(ref_wav))
    with patch("media_engine.tts.subprocess.run", side_effect=fake_run):
        res = backend.synthesize(
            "¡Muy buenas, rusos! ¿Listos? ¡Chao!",
            out_wav,
            VoiceoverConfig(provider="f5-spanish", reference_text=str(ref_txt)),
        )
    assert res.backend == "f5-spanish"
    assert out_wav.exists()
    assert res.duration_seconds >= 1.0


def test_synthesizer_routes_f5_spanish_env_and_check_tools(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("MUZSKA_VOICE_PROVIDER", "f5-spanish")
    synth = VoiceoverSynthesizer()
    assert synth._effective_provider(VoiceoverConfig(provider="auto")) == "f5-spanish"
    synth.f5_spanish_backend = F5SpanishTTS(
        python_bin=tmp_path / "no-py", ref_dir=tmp_path / "no-refs"
    )
    out = tmp_path / "fallback.wav"
    res = synth.synthesize("Prueba fallback", out, VoiceoverConfig(provider="auto"))
    assert res.backend == "offline-ffmpeg"

    status = collect_tool_status()
    assert "f5-spanish" in status
    assert "hasRefWav" in status["f5-spanish"]
    assert "hasRefText" in status["f5-spanish"]
