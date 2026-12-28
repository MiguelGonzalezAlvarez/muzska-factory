"""Unit tests for Pydantic v2 manifest schemas and @muzska/contracts compatibility."""

from __future__ import annotations

import pytest
from pydantic import ValidationError

from media_engine.models import (
    KeyframeMotion,
    MediaPipelineManifest,
    OverlayKind,
    Resolution,
)


def test_parses_typescript_contracts_manifest() -> None:
    """Exact JSON shape emitted by @muzska/contracts MediaPipelineManifestSchema."""
    ts_payload = {
        "jobId": "job-ds2-001",
        "title": "Dark Souls II",
        "resolution": "1080p",
        "fps": 30,
        "targetDurationSeconds": 720,
        "smokeMode": True,
        "outputPath": "/tmp/ds2.mp4",
        "voiceover": {
            "provider": "fallback",
            "voice": "es-ES-AlvaroNeural",
            "language": "es-ES",
            "targetWpm": 165,
            "removePauses": True,
            "maxPauseMs": 220,
        },
        "captions": {
            "enabled": True,
            "engine": "fallback",
            "format": "ass",
            "burnIn": True,
        },
        "audio": {
            "duckingDb": -18,
            "normalizeLufs": -14,
        },
        "scenes": [
            {
                "sceneId": "s01",
                "actNumber": 1,
                "narration": "Bienvenidos a Poniendo a Parir Dark Souls II.",
                "estimatedSeconds": 12.0,
                "visualCue": "Intro card sobre Majula",
                "bRollQuery": "dark souls 2 majula gameplay",
                "sfxCue": "record_scratch",
                "hyperFrameOverlay": {
                    "type": "title-card",
                    "text": "Poniendo a Parir: Dark Souls II",
                    "subtext": "El alma perdida de Drangleic",
                    "animation": "pop",
                },
            },
            {
                "sceneId": "s02",
                "actNumber": 2,
                "narration": "Y ahora hablemos de las hitboxes.",
                "estimatedSeconds": 10.0,
                "visualCue": "Boss fight clip",
                "bRollQuery": "dark souls 2 hitbox",
                "sfxCue": "vine_boom",
                "hyperFrameOverlay": {
                    "type": "none",
                    "text": "",
                    "animation": "none",
                },
            },
        ],
    }

    manifest = MediaPipelineManifest.model_validate(ts_payload)
    assert manifest.job_id == "job-ds2-001"
    assert manifest.resolution is Resolution.HD_1080P
    assert manifest.resolution.dimensions == (1920, 1080)
    assert manifest.min_duration_seconds == 720.0
    assert manifest.smoke_mode is True
    assert manifest.audio_mix.music_volume_db == -18.0
    assert manifest.audio_mix.target_lufs == -14.0

    first_overlay = manifest.scenes[0].hyper_frame_overlay
    assert first_overlay is not None
    assert first_overlay.kind is OverlayKind.INTRO_CARD
    assert first_overlay.motion is KeyframeMotion.PUNCH_ZOOM
    assert first_overlay.is_visible is True

    second_overlay = manifest.scenes[1].hyper_frame_overlay
    assert second_overlay is not None
    assert second_overlay.kind is OverlayKind.NONE
    assert second_overlay.is_visible is False


def test_4k_resolution_and_validation() -> None:
    manifest = MediaPipelineManifest(
        job_id="job-4k",
        title="Bloodborne",
        resolution=Resolution.UHD_4K,
        scenes=[{"scene_id": "s1", "narration": "Esto es una obra maestra."}],
    )
    assert manifest.resolution.dimensions == (3840, 2160)

    with pytest.raises(ValidationError):
        MediaPipelineManifest(job_id="empty", title="Test", scenes=[])
