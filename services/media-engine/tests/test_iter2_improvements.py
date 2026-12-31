"""Regression tests for Iteration 2 improvements (MED2-1, MED2-2, MED2-3)."""

from __future__ import annotations

import json
import subprocess
from pathlib import Path
from unittest.mock import patch

from PIL import Image

from media_engine.hyperframes import HyperFramesGenerator
from media_engine.ingestor import MediaIngestor, sanitize_filename
from media_engine.models import (
    HyperFrameOverlaySpec,
    MediaPipelineManifest,
    OverlayKind,
    Resolution,
    SceneSpec,
)
from media_engine.renderer import VideoRenderer


def _probe_audio_sample_rate(video_path: Path) -> str:
    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-select_streams",
        "a:0",
        "-show_entries",
        "stream=sample_rate",
        "-of",
        "json",
        str(video_path),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=True, timeout=30)
    payload = json.loads(res.stdout)
    return str(payload["streams"][0]["sample_rate"])


def test_med2_1_audio_output_is_48000hz(tmp_path: Path) -> None:
    """FFmpeg loudnorm must output YouTube-standard 48000 Hz AAC, never 96000 Hz."""
    manifest = MediaPipelineManifest.model_validate(
        {
            "jobId": "sr-48k-test",
            "title": "The Witcher",
            "mediaType": "series",
            "resolution": "1080p",
            "fps": 24,
            "targetDurationSeconds": 2,
            "smokeMode": True,
            "voiceover": {"provider": "fallback"},
            "captions": {"enabled": True, "engine": "fallback", "format": "ass", "burnIn": True},
            "audio": {"duckingDb": -18, "normalizeLufs": -14},
            "scenes": [
                {
                    "sceneId": "s01",
                    "actNumber": 1,
                    "narration": "Probando frecuencia de muestreo de cuarenta y ocho kilohercios.",
                    "estimatedSeconds": 1.4,
                    "visualCue": "Intro",
                    "bRollQuery": "the witcher tv series trailer",
                    "sfxCue": "vine-boom",
                    "hyperFrameOverlay": {
                        "type": "title-card",
                        "text": "Poniendo a Parir: The Witcher",
                        "subtext": "Autopsia televisiva sin anestesia",
                        "animation": "pop",
                    },
                }
            ],
        }
    )

    out_mp4 = tmp_path / "out_48k.mp4"
    renderer = VideoRenderer(offline_tts=True, fetch_broll=False)
    renderer.render(manifest, out_mp4, smoke=True)

    assert out_mp4.exists()
    assert _probe_audio_sample_rate(out_mp4) == "48000"


def test_med2_2_persistent_broll_cache_and_parallel_batch(tmp_path: Path, monkeypatch) -> None:
    """Verify MUZSKA_BROLL_CACHE_DIR persistence, cache reuse, and parallel search_broll_batch."""
    cache_dir = tmp_path / "persistent_broll"
    monkeypatch.setenv("MUZSKA_BROLL_CACHE_DIR", str(cache_dir))

    # Pre-seed one cached file and mock a second download.
    cache_dir.mkdir(parents=True, exist_ok=True)
    cached_prefix = sanitize_filename("broll_the witcher tv series")
    cached_clip = cache_dir / f"{cached_prefix}_abc.mp4"
    cached_clip.write_bytes(b"cached")

    dl_prefix = sanitize_filename("broll_the witcher netflix trailer")
    downloaded_clip = cache_dir / f"{dl_prefix}_xyz.mp4"

    def fake_run(cmd, **_kwargs):
        if "yt-dlp" in str(cmd[0]):
            downloaded_clip.write_bytes(b"downloaded")
            payload = json.dumps(
                {"_filename": str(downloaded_clip), "title": "Trailer", "duration": 30.0}
            )
            return subprocess.CompletedProcess(
                args=cmd, returncode=0, stdout=payload + "\n", stderr=""
            )
        return subprocess.CompletedProcess(args=cmd, returncode=1, stdout="", stderr="skip-qa")

    ingestor = MediaIngestor(cache_dir, rate_limit_seconds=0.0)
    with patch("media_engine.ingestor.subprocess.run", side_effect=fake_run) as mock_run:
        first = ingestor.search_broll_batch(
            ["the witcher tv series", "the witcher netflix trailer"],
            max_workers=3,
        )
        assert len(first) == 2
        yt_calls_first = [c for c in mock_run.call_args_list if "yt-dlp" in str(c.args[0][0])]
        assert len(yt_calls_first) == 1
        assert "--download-sections" in yt_calls_first[0].args[0]

        # Second call reuses both cached clips with zero additional yt-dlp invocations.
        second = ingestor.search_broll_batch(
            ["the witcher tv series", "the witcher netflix trailer"],
            max_workers=3,
        )
        assert second == first
        yt_calls_second = [c for c in mock_run.call_args_list if "yt-dlp" in str(c.args[0][0])]
        assert len(yt_calls_second) == 1

    # Renderer defaults to MUZSKA_BROLL_CACHE_DIR when broll_cache_dir is None.
    renderer = VideoRenderer(offline_tts=True, fetch_broll=True)
    resolved = renderer._resolve_broll_pool(
        [
            SceneSpec(
                scene_id="s1",
                narration="Test",
                b_roll_query="the witcher tv series",
            )
        ],
        tmp_path / "ephemeral_work",
        smoke=False,
    )
    assert resolved == [cached_clip.resolve()]


def test_med2_3_intro_card_rounded_corners_clean(tmp_path: Path) -> None:
    """Intro card top yellow bar must stay inside the rounded border (outer corners transparent)."""
    gen = HyperFramesGenerator(tmp_path)
    spec = HyperFrameOverlaySpec(
        kind=OverlayKind.INTRO_CARD,
        title="Poniendo a Parir: The Witcher",
        subtitle="Autopsia televisiva sin anestesia",
    )
    rendered = gen.render_overlay(spec, name="intro_clean", resolution=Resolution.HD_1080P)
    with Image.open(rendered.png_path) as img:
        # Card starts at (110, 190) with radius 20; exact corner pixels (110, 190) and (1809, 190)
        # must remain transparent (alpha == 0), proving zero square-bar protrusion.
        assert img.getpixel((110, 190))[3] == 0
        assert img.getpixel((1920 - 110 - 1, 190))[3] == 0
        # Inside card panel should have softened alpha (~218, < 238).
        center_alpha = img.getpixel((960, 540))[3]
        assert 200 <= center_alpha <= 225


def test_med3_1_cli_render_respects_global_broll_cache_default(tmp_path: Path) -> None:
    """CLI `render` passes broll_cache_dir=None by default so VideoRenderer uses global cache."""
    from media_engine.cli import main

    manifest_path = tmp_path / "m.json"
    manifest_path.write_text(
        json.dumps(
            {
                "jobId": "cli-cache-check",
                "title": "Morbius",
                "mediaType": "movie",
                "scenes": [{"sceneId": "s1", "narration": "Prueba corta."}],
            }
        ),
        encoding="utf-8",
    )
    captured: list[Path | None] = []

    class _DummyRenderer:
        def __init__(self, *, broll_cache_dir=None, **_kwargs) -> None:
            captured.append(broll_cache_dir)

        def render(self, manifest, output_path, *, smoke=False):
            from media_engine.models import RenderReport

            return RenderReport(
                job_id=manifest.job_id,
                output_path=str(output_path),
                resolution=manifest.resolution,
                width=1920,
                height=1080,
                duration_seconds=1.0,
                scene_count=1,
                tts_backend="offline-ffmpeg",
                pause_remover_backend="disabled",
                captions_backend="disabled",
                smoke_mode=smoke,
            )

    with patch("media_engine.cli.VideoRenderer", _DummyRenderer):
        assert main(["render", str(manifest_path), "--smoke"]) == 0
        custom_cache = tmp_path / "custom_cache"
        assert (
            main(["render", str(manifest_path), "--smoke", "--broll-cache-dir", str(custom_cache)])
            == 0
        )

    assert captured == [None, custom_cache.resolve()]
