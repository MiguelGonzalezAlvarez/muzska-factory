"""Unit tests for the local zero-shot voice cloning backend (mocked, no GPU/network)."""

from __future__ import annotations

import json
import subprocess
from pathlib import Path
from unittest.mock import patch

from media_engine.cli import collect_tool_status
from media_engine.models import VoiceoverConfig
from media_engine.tts import LocalVoiceCloneTTS, OfflineFFmpegTTS, VoiceoverSynthesizer


def test_local_voice_clone_resolves_refs_and_availability(tmp_path: Path) -> None:
    fake_py = tmp_path / "python"
    fake_py.write_text("#!/bin/sh\n", encoding="utf-8")
    ref_dir = tmp_path / "refs"
    ref_dir.mkdir()
    clip1 = ref_dir / "clip_0001_clean.wav"
    clip2 = ref_dir / "clip_0002_clean.wav"
    clip1.write_bytes(b"RIFF")
    clip2.write_bytes(b"RIFF")

    backend = LocalVoiceCloneTTS(python_bin=fake_py, ref_dir=ref_dir)
    assert backend.is_available() is True
    assert backend.resolve_reference_wavs() == [clip1, clip2]
    assert backend.resolve_reference_wavs(str(clip2)) == [clip2]

    missing_backend = LocalVoiceCloneTTS(python_bin=tmp_path / "missing", ref_dir=ref_dir)
    assert missing_backend.is_available() is False


def test_local_voice_clone_synthesize_batch_mocked(tmp_path: Path) -> None:
    fake_py = tmp_path / "python"
    fake_py.write_text("#!/bin/sh\n", encoding="utf-8")
    ref_wav = tmp_path / "ref.wav"
    ref_wav.write_bytes(b"RIFF")
    out_wav = tmp_path / "out_scene.wav"

    real_run = subprocess.run

    def fake_subprocess_run(cmd: list[str], **kwargs: object) -> subprocess.CompletedProcess[str]:
        if cmd[0] == str(fake_py):
            job = json.loads(Path(cmd[3]).read_text(encoding="utf-8"))
            assert job["language"] == "es"
            assert job["speaker_wavs"] == [str(ref_wav)]
            for item in job["items"]:
                OfflineFFmpegTTS().synthesize(
                    item["text"],
                    Path(item["output_path"]),
                    VoiceoverConfig(provider="offline"),
                    target_duration=1.1,
                )
            return subprocess.CompletedProcess(cmd, 0, stdout="{}", stderr="")
        return real_run(cmd, check=False, capture_output=True, text=True)

    backend = LocalVoiceCloneTTS(python_bin=fake_py, ref_wav=str(ref_wav))
    with patch("media_engine.tts.subprocess.run", side_effect=fake_subprocess_run):
        res = backend.synthesize(
            "Bienvenidos a Poniendo a Parir",
            out_wav,
            VoiceoverConfig(provider="local-clone", language="es-ES"),
        )
    assert res.backend == "local-clone"
    assert res.audio_path == out_wav
    assert out_wav.exists()
    assert res.duration_seconds >= 1.0
    assert len(res.word_timings) == 5


def test_synthesizer_routes_env_provider_and_falls_back(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("MUZSKA_VOICE_PROVIDER", "xtts")
    synth = VoiceoverSynthesizer()
    assert synth._effective_provider(VoiceoverConfig(provider="auto")) == "xtts"
    # If local clone runtime is unavailable, synthesizer falls back safely to offline-ffmpeg.
    synth.local_clone_backend = LocalVoiceCloneTTS(
        python_bin=tmp_path / "no-py", ref_dir=tmp_path / "no-refs"
    )
    out = tmp_path / "fallback.wav"
    res = synth.synthesize("Prueba de fallback", out, VoiceoverConfig(provider="auto"))
    assert res.backend == "offline-ffmpeg"
    assert out.exists()


def test_check_tools_reports_local_clone() -> None:
    status = collect_tool_status()
    assert "local-clone" in status
    assert "available" in status["local-clone"]
    assert "referenceCount" in status["local-clone"]
