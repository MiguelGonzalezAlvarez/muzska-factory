"""Regression tests for Iteration 1 improvements (MED-1 through MED-6)."""

from __future__ import annotations

import subprocess
from pathlib import Path
from unittest.mock import patch

from PIL import Image, ImageStat

from media_engine.captions import CaptionGenerator
from media_engine.clip_editor import ClipEditor, _render_backdrop_still
from media_engine.hyperframes import HyperFramesGenerator, build_overlay_filter_complex
from media_engine.ingestor import MediaIngestor, sanitize_filename
from media_engine.models import (
    CaptionConfig,
    HyperFrameOverlaySpec,
    KeyframeMotion,
    MediaPipelineManifest,
    OverlayKind,
    Resolution,
    SceneSpec,
    VoiceoverConfig,
    WordTimestamp,
)
from media_engine.renderer import VideoRenderer, probe_video_stream
from media_engine.sfx import (
    SUPPORTED_SFX_CUES,
    generate_background_music,
    synthesize_sfx_cue,
)
from media_engine.tts import apply_act_prosody, probe_audio_duration


def _ass_ts_to_seconds(ts: str) -> float:
    h, m, rest = ts.split(":")
    s, cs = rest.split(".")
    return int(h) * 3600 + int(m) * 60 + int(s) + int(cs) / 100.0


def test_med6_act_aware_tts_prosody() -> None:
    base = VoiceoverConfig()
    act1 = apply_act_prosody(base, 1)
    act4 = apply_act_prosody(base, 4)
    act5 = apply_act_prosody(base, 5)
    assert (act1.rate, act1.pitch) != (act4.rate, act4.pitch)
    assert (act4.rate, act4.pitch) != (act5.rate, act5.pitch)
    assert act4.rate == "+11%"
    assert act5.rate == "+0%"


def test_med5_non_overlapping_ass_timestamps_and_punchlines() -> None:
    # Rapid overlapping/tight word timestamps simulating short smoke chunks.
    words = [
        WordTimestamp(word="Hola", start=0.00, end=0.08),
        WordTimestamp(word="qué", start=0.08, end=0.14),
        WordTimestamp(word="HORROR!", start=0.14, end=0.22),
        WordTimestamp(word="Pero", start=0.20, end=0.28),
        WordTimestamp(word="esto", start=0.28, end=0.35),
        WordTimestamp(word="funciona?", start=0.35, end=0.44),
        WordTimestamp(word="Ni", start=0.42, end=0.48),
        WordTimestamp(word="de", start=0.48, end=0.53),
        WordTimestamp(word="coña.", start=0.53, end=0.62),
    ]
    ass_text = CaptionGenerator.build_ass(
        words,
        config=CaptionConfig(max_words_per_line=3),
        resolution=Resolution.HD_1080P,
    )
    dialogues = [ln for ln in ass_text.splitlines() if ln.startswith("Dialogue:")]
    assert len(dialogues) >= 3

    prev_end = -1.0
    for line in dialogues:
        parts = line.split(",", 9)
        start = _ass_ts_to_seconds(parts[1])
        end = _ass_ts_to_seconds(parts[2])
        assert end > start
        assert start >= prev_end, f"Overlap detected: {start} < {prev_end}"
        prev_end = end

    # Punchline words get crimson highlight tag
    assert "\\c&H003946FF&" in ass_text


def test_med4_hyperframes_safe_zone_scorecard_and_zoom(tmp_path: Path) -> None:
    gen = HyperFramesGenerator(tmp_path)

    # 1. Lower-third (callback-meme) must stay cleanly above ASS captions (y2 <= 860 on 1080p).
    lt_spec = HyperFrameOverlaySpec(
        kind=OverlayKind.LOWER_THIRD,
        title="CALLBACK DEL ASCENSOR IMPOSIBLE",
        subtitle="Porque la gravedad en Drangleic es opcional",
        motion=KeyframeMotion.SLIDE_UP,
    )
    lt_rendered = gen.render_overlay(lt_spec, name="lt_safe", resolution=Resolution.HD_1080P)
    with Image.open(lt_rendered.png_path) as img:
        bbox = img.getbbox()
        assert bbox is not None
        assert bbox[3] <= 860, f"lower_third collided with caption zone: y2={bbox[3]}"

    # 2. Scorecard must NEVER inject hardcoded "3.5 / 10" and must handle long troll scores.
    press_spec = HyperFrameOverlaySpec(
        kind=OverlayKind.SCORECARD,
        title="PRENSA: 9.8 / 10",
        subtitle="Obra maestra intergeneracional",
        badge="HYPE DE LANZAMIENTO",
    )
    press_rendered = gen.render_overlay(press_spec, name="press_card")
    svg_press = press_rendered.svg_path.read_text(encoding="utf-8")
    assert "3.5 / 10" not in svg_press
    assert 'data-hyperframes-kind="scorecard"' in svg_press

    troll_spec = HyperFrameOverlaySpec(
        kind=OverlayKind.SCORECARD,
        title="VEREDICTO PONIENDO A PARIR",
        score="Un ascensor de molino a volcán sobre 10",
        subtitle="Y aún así le metí 90 horas",
    )
    troll_rendered = gen.render_overlay(troll_spec, name="troll_card")
    assert troll_rendered.png_path.exists()
    assert "Un ascensor de molino" in troll_rendered.svg_path.read_text(encoding="utf-8")

    # 3. Real zoom/punch filtergraph uses FFmpeg scale expression.
    fc = build_overlay_filter_complex(
        KeyframeMotion.PUNCH_ZOOM, 0.0, 4.0, width=1920, height=1080, fps=30
    )
    assert "scale=" in fc and "eval=frame" in fc


def test_med3_all_sfx_cues_and_background_music(tmp_path: Path) -> None:
    for cue in SUPPORTED_SFX_CUES:
        wav_path = tmp_path / f"{cue}.wav"
        synthesize_sfx_cue(cue, wav_path)
        assert wav_path.exists()
        assert probe_audio_duration(wav_path) >= 0.25

    bgm_path = tmp_path / "bgm.wav"
    generate_background_music(bgm_path, duration_seconds=6.0, seed="Dark Souls II")
    assert bgm_path.exists()
    assert probe_audio_duration(bgm_path) >= 5.9


def test_med2_broll_batch_dedup_cache_and_animated_backdrop(tmp_path: Path) -> None:
    cache_dir = tmp_path / "cache"
    cache_dir.mkdir()
    # Pre-seed a cached B-roll file for one query.
    prefix = sanitize_filename("broll_dark souls 2 majula")
    cached_file = cache_dir / f"{prefix}_vid123.mp4"
    cached_file.write_bytes(b"cached-video")

    cookies = tmp_path / "cookies.txt"
    cookies.write_text("# Netscape HTTP Cookie File\n", encoding="utf-8")
    ingestor = MediaIngestor(cache_dir, rate_limit_seconds=0.0, cookies_file=cookies)

    with patch("media_engine.ingestor.subprocess.run") as mock_run:
        mock_run.return_value = subprocess.CompletedProcess(
            args=["yt-dlp"], returncode=1, stdout="", stderr="offline"
        )
        found = ingestor.search_broll_batch(
            ["dark souls 2 majula", "Dark Souls 2   Majula", "missing clip query"],
            max_unique_queries=5,
        )
    # Cached clip returned without calling yt-dlp; missing clip attempted (with section fallback).
    assert found == [cached_file.resolve()]
    yt_calls = [c for c in mock_run.call_args_list if "yt-dlp" in str(c.args[0][0])]
    assert len(yt_calls) == 2
    for call in yt_calls:
        assert "--cookies" in call.args[0]
        assert "ytsearch1:missing clip query no commentary" in call.args[0]

    # Backdrop still must be rich and non-black (mean brightness > 15).
    still = _render_backdrop_still(
        SceneSpec(
            scene_id="s_rant",
            act_number=4,
            narration="Prueba",
            b_roll_query="dark souls 2 boss fight",
        ),
        tmp_path / "backdrop.png",
        width=640,
        height=360,
    )
    with Image.open(still) as img:
        mean_luma = ImageStat.Stat(img.convert("L")).mean[0]
        assert mean_luma > 15.0

    # ClipEditor renders animated backdrop MP4 cleanly.
    editor = ClipEditor(tmp_path / "clips")
    seg = editor.select_and_cut(
        SceneSpec(scene_id="s_anim", act_number=2, narration="Test", b_roll_query="test"),
        target_duration=1.0,
        resolution=Resolution.HD_1080P,
        fps=24,
    )
    assert seg.clip_path.exists()
    assert seg.is_synthetic is True


def test_med1_med3_parallel_render_with_sfx_bgm_and_loudnorm(tmp_path: Path) -> None:
    """Parallel 4-scene render preserves order, mixes SFX + ducked BGM, and applies loudnorm."""
    manifest = MediaPipelineManifest.model_validate(
        {
            "jobId": "parallel-iter1-test",
            "title": "Dark Souls II",
            "resolution": "1080p",
            "fps": 24,
            "targetDurationSeconds": 4,
            "smokeMode": False,
            "voiceover": {
                "provider": "fallback",
                "voice": "es-ES-AlvaroNeural",
                "language": "es-ES",
                "targetWpm": 165,
                "removePauses": True,
                "maxPauseMs": 200,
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
                    "sceneId": f"s0{i}",
                    "actNumber": i,
                    "narration": f"Escena número {i} poniendo a parir este diseño IMPOSIBLE!",
                    "estimatedSeconds": 1.2,
                    "visualCue": f"Cue {i}",
                    "bRollQuery": f"query {i}",
                    "sfxCue": SUPPORTED_SFX_CUES[i - 1],
                    "hyperFrameOverlay": {
                        "type": "sarcastic-popup" if i != 4 else "scorecard",
                        "text": f"Escena {i} en acción",
                        "score": "7 hitboxes fantasmas de 10" if i == 4 else None,
                        "animation": "pop" if i % 2 == 1 else "shake",
                    },
                }
                for i in range(1, 5)
            ],
        }
    )

    out_mp4 = tmp_path / "parallel_mastered.mp4"
    renderer = VideoRenderer(offline_tts=True, max_workers=4, fetch_broll=False)
    report = renderer.render(manifest, out_mp4, smoke=False)

    assert out_mp4.exists()
    assert report.scene_count == 4
    assert report.width == 1920
    assert report.height == 1080
    assert report.duration_seconds >= 3.0
    assert report.mean_volume_db is not None
    assert -22.0 <= report.mean_volume_db <= -8.0

    w, h, dur = probe_video_stream(out_mp4)
    assert (w, h) == (1920, 1080)
    assert dur >= 3.0
