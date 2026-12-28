"""Real FFmpeg end-to-end smoke test & CLI verification."""

from __future__ import annotations

import json
from pathlib import Path

from media_engine.cli import main
from media_engine.models import MediaPipelineManifest
from media_engine.renderer import VideoRenderer, probe_video_stream


def _sample_smoke_manifest() -> dict:
    return {
        "jobId": "smoke-ds2-test",
        "title": "Dark Souls II",
        "resolution": "1080p",
        "fps": 24,
        "targetDurationSeconds": 720,
        "smokeMode": True,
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
                "sceneId": "s01_intro",
                "actNumber": 1,
                "narration": "Hola a todos y bienvenidos a Poniendo a Parir Dark Souls Dos.",
                "estimatedSeconds": 1.6,
                "visualCue": "Intro card sobre fondo oscuro",
                "bRollQuery": "dark souls 2 intro",
                "sfxCue": "record_scratch",
                "hyperFrameOverlay": {
                    "type": "title-card",
                    "text": "Poniendo a Parir: Dark Souls II",
                    "subtext": "Una tragedia en sesenta frames",
                    "animation": "pop",
                },
            },
            {
                "sceneId": "s02_rant",
                "actNumber": 2,
                "narration": "Pero qué demonios pasa con las hitboxes de este juego.",
                "estimatedSeconds": 1.6,
                "visualCue": "Popup sarcástico con shake",
                "bRollQuery": "dark souls 2 hitboxes",
                "sfxCue": "vine_boom",
                "hyperFrameOverlay": {
                    "type": "sarcastic-popup",
                    "text": "HITBOXES DE CALIDAD PREMIUM",
                    "subtext": "Aprobado por FromSoftware (no)",
                    "animation": "shake",
                },
            },
        ],
    }


def test_ffmpeg_real_smoke_render(tmp_path: Path) -> None:
    """Renders a real 1080p MP4 with HyperFrames overlays, captions, and audio."""
    manifest = MediaPipelineManifest.model_validate(_sample_smoke_manifest())
    output_mp4 = tmp_path / "smoke_out.mp4"

    renderer = VideoRenderer(offline_tts=True)
    report = renderer.render(manifest, output_mp4, smoke=True)

    assert output_mp4.exists()
    assert output_mp4.stat().st_size > 10_000
    assert report.width == 1920
    assert report.height == 1080
    assert report.duration_seconds >= 2.0
    assert report.scene_count == 2
    assert report.smoke_mode is True
    assert report.captions_path is not None
    assert Path(report.captions_path).exists()
    assert report.mean_volume_db is not None
    assert report.mean_volume_db > -60.0  # Confirmed non-silent audio track

    width, height, dur = probe_video_stream(output_mp4)
    assert (width, height) == (1920, 1080)
    assert dur >= 2.0


def test_cli_check_tools_and_render_smoke(tmp_path: Path, capsys) -> None:
    rc_tools = main(["check-tools", "--json"])
    assert rc_tools == 0
    tools_payload = json.loads(capsys.readouterr().out)
    assert tools_payload["ffmpeg"]["available"] is True
    assert tools_payload["yt-dlp"]["available"] is True
    assert tools_payload["hyperframes"]["available"] is True

    manifest_file = tmp_path / "manifest.json"
    manifest_file.write_text(json.dumps(_sample_smoke_manifest()), encoding="utf-8")
    out_mp4 = tmp_path / "cli_smoke.mp4"

    rc_render = main(["render", str(manifest_file), "--output", str(out_mp4), "--smoke"])
    assert rc_render == 0
    render_payload = json.loads(capsys.readouterr().out)
    assert Path(render_payload["outputPath"]).exists()
    assert render_payload["width"] == 1920
    assert render_payload["height"] == 1080
