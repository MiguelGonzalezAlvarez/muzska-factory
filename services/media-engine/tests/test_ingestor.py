"""Unit tests for yt-dlp ingestor security, sanitization, and mocked execution."""

from __future__ import annotations

import json
import subprocess
from pathlib import Path
from unittest.mock import patch

import pytest

from media_engine.ingestor import MediaIngestor, sanitize_filename, validate_media_target


def test_sanitize_filename_blocks_traversal() -> None:
    assert sanitize_filename("../../etc/passwd") == "etc_passwd"
    assert (
        sanitize_filename("Muzska89: Poniendo a Parir (2014)!") == "Muzska89_Poniendo_a_Parir_2014"
    )
    assert sanitize_filename("   ...   ") == "media_asset"


def test_validate_media_target_security() -> None:
    assert (
        validate_media_target("https://www.youtube.com/watch?v=1vQuHvXX550")
        == "https://www.youtube.com/watch?v=1vQuHvXX550"
    )
    assert (
        validate_media_target("ytsearch2:dark souls 2 gameplay")
        == "ytsearch2:dark souls 2 gameplay"
    )

    with pytest.raises(ValueError):
        validate_media_target("file:///etc/passwd")
    with pytest.raises(ValueError):
        validate_media_target("javascript:alert(1)")
    with pytest.raises(ValueError):
        validate_media_target("ytsearch2")


def test_ingestor_search_broll_mocked(tmp_path: Path) -> None:
    ingestor = MediaIngestor(tmp_path, rate_limit_seconds=0.0, yt_dlp_bin="yt-dlp")
    fake_clip = tmp_path / "broll_ds2_abc123.mp4"
    fake_clip.write_bytes(b"fake")

    payload = json.dumps(
        {
            "_filename": str(fake_clip),
            "title": "Dark Souls II Gameplay",
            "duration": 42.5,
            "uploader": "TestChannel",
        }
    )

    with patch("subprocess.run") as mock_run:
        mock_run.return_value = subprocess.CompletedProcess(
            args=["yt-dlp"], returncode=0, stdout=payload + "\n", stderr=""
        )
        assets = ingestor.search_broll("dark souls 2 gameplay", max_results=1)

    assert len(assets) == 1
    assert assets[0].local_path == fake_clip.resolve()
    assert assets[0].duration_seconds == 42.5
    called_cmd = mock_run.call_args.args[0]
    assert "--" in called_cmd
    assert "ytsearch1:dark souls 2 gameplay no commentary" in called_cmd
