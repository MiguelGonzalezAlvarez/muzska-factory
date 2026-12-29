"""Unit & real FFmpeg integration tests for v4 Muzska89 Transitions, Animated Explosions & VFX."""

from __future__ import annotations

import json
import subprocess
from pathlib import Path

from PIL import Image, ImageChops

from media_engine.hyperframes import HyperFramesGenerator
from media_engine.models import (
    MediaPipelineManifest,
    Resolution,
    SceneSpec,
    TransitionType,
    VisualEffect,
)
from media_engine.renderer import (
    VideoRenderer,
    probe_video_stream,
    resolve_transition_in,
    resolve_visual_effect,
)
from media_engine.sfx import SUPPORTED_SFX_CUES, normalize_sfx_name, synthesize_sfx_cue
from media_engine.tts import probe_audio_duration


def test_v4_sfx_cues_synthesize_valid_wavs(tmp_path: Path) -> None:
    expected = {
        "explosion": 1.0,
        "flash-boom": 0.85,
        "smpte-beep": 0.35,
        "static-zap": 0.30,
        "violin-sad": 1.70,
    }
    for cue, min_dur in expected.items():
        assert cue in SUPPORTED_SFX_CUES
        assert normalize_sfx_name(cue) == cue
        wav = tmp_path / f"{cue}.wav"
        synthesize_sfx_cue(cue, wav)
        assert wav.exists()
        assert probe_audio_duration(wav) >= min_dur


def test_v4_animated_explosion_smpte_bars_and_static_frames(tmp_path: Path) -> None:
    gen = HyperFramesGenerator(tmp_path)

    # 1. Animated multi-frame explosion sequence (22 RGBA frames)
    exp_dir = gen.render_explosion_frames(
        name="exp_test", resolution=Resolution.HD_1080P, num_frames=22
    )
    frames = sorted(exp_dir.glob("frame_*.png"))
    assert len(frames) == 22
    with (
        Image.open(frames[0]) as f0,
        Image.open(frames[6]) as f_mid,
        Image.open(frames[-1]) as f_end,
    ):
        assert f0.mode == "RGBA"
        assert f_mid.mode == "RGBA"
        # Ignition frame has bright flash; mid frame has expanding fireball; end frame fades out.
        assert f0.getpixel((f0.width // 2, f0.height // 2))[3] >= 180
        assert f_mid.getpixel((f_mid.width // 2, f_mid.height // 2))[0] >= 200
        assert f_end.getpixel((5, 5))[3] == 0
        # Frames actually animate (not static duplicates).
        assert ImageChops.difference(f0, f_mid).getbbox() is not None

    # 2. SMPTE TV color bars
    smpte_png = gen.render_smpte_bars(name="smpte_test", resolution=Resolution.HD_1080P)
    assert smpte_png.exists()
    with Image.open(smpte_png) as img:
        assert img.size == (1920, 1080)
        # Sample top 7 bars on non-scanline row (y=101): 7 distinct SMPTE colors.
        bar_colors = {img.getpixel((int((i + 0.5) * 1920 / 7), 101)) for i in range(7)}
        assert len(bar_colors) == 7

    # 3. TV static snow frames
    static_dir = gen.render_static_frames(
        name="static_test", resolution=Resolution.HD_1080P, num_frames=8
    )
    static_frames = sorted(static_dir.glob("frame_*.png"))
    assert len(static_frames) == 8
    with Image.open(static_frames[0]) as s0, Image.open(static_frames[1]) as s1:
        assert s0.size == (1920, 1080)
        assert ImageChops.difference(s0, s1).getbbox() is not None


def test_v4_transition_and_vfx_resolution() -> None:
    s1 = SceneSpec.model_validate(
        {
            "sceneId": "s1",
            "actNumber": 1,
            "narration": "Intro explosiva",
            "sfxCue": "explosion",
            "transitionIn": "hard-cut",
            "visualEffect": "explosion",
        }
    )
    s2 = SceneSpec.model_validate(
        {
            "sceneId": "s2",
            "actNumber": 2,
            "narration": "Corte técnico",
            "sfxCue": "violin-sad",
        }
    )
    assert resolve_visual_effect(s1) is VisualEffect.EXPLOSION
    assert resolve_transition_in(0, s1, None, VisualEffect.EXPLOSION) is TransitionType.HARD_CUT
    assert resolve_visual_effect(s2) is VisualEffect.BW_ZOOM
    assert resolve_transition_in(1, s2, s1, VisualEffect.BW_ZOOM) is TransitionType.SMPTE_CUT


def test_v4_real_ffmpeg_render_all_transitions_and_vfx_zero_captions(tmp_path: Path) -> None:
    """Real multi-scene FFmpeg render exercising explosion, bw-zoom, rage-red, glitch,
    smpte-cut, static-glitch, whip-pan, flash-white, and zoom-cut with ZERO subtitles."""
    manifest = MediaPipelineManifest.model_validate(
        {
            "jobId": "v4-muzska-full-vfx",
            "title": "Monster Hunter World",
            "resolution": "1080p",
            "fps": 24,
            "targetDurationSeconds": 6,
            "smokeMode": False,
            "voiceover": {"provider": "fallback"},
            "scenes": [
                {
                    "sceneId": "s01_exp",
                    "actNumber": 1,
                    "narration": "Bienvenidos a Poniendo a Parir Monster Hunter World.",
                    "ttsNarration": "Bienvenidos a Poniendo a Parir Mónster Jánter Güorld.",
                    "estimatedSeconds": 1.2,
                    "sfxCue": "explosion",
                    "transitionIn": "hard-cut",
                    "visualEffect": "explosion",
                    "hyperFrameOverlay": {
                        "type": "title-card",
                        "text": "Poniendo a Parir: Monster Hunter World",
                        "subtext": "Autopsia jugable sin anestesia",
                        "animation": "pop",
                    },
                },
                {
                    "sceneId": "s02_smpte_bw",
                    "actNumber": 2,
                    "narration": "Corta, ponme las barras. Y ahora el drama trágico.",
                    "estimatedSeconds": 1.2,
                    "sfxCue": "violin-sad",
                    "transitionIn": "smpte-cut",
                    "visualEffect": "bw-zoom",
                },
                {
                    "sceneId": "s03_static_rage",
                    "actNumber": 4,
                    "narration": "Pero qué demonios pasa con las hitboxes!",
                    "estimatedSeconds": 1.2,
                    "sfxCue": "flash-boom",
                    "transitionIn": "static-glitch",
                    "visualEffect": "rage-red",
                },
                {
                    "sceneId": "s04_whip_glitch",
                    "actNumber": 5,
                    "narration": "Un momento de honestidad con glitch.",
                    "estimatedSeconds": 1.2,
                    "sfxCue": "smash-cut-whoosh",
                    "transitionIn": "whip-pan",
                    "visualEffect": "glitch",
                },
                {
                    "sceneId": "s05_flash_zoom",
                    "actNumber": 6,
                    "narration": "Veredicto final: cuatro colas de Rátalos de diez.",
                    "estimatedSeconds": 1.2,
                    "sfxCue": "vine-boom",
                    "transitionIn": "zoom-cut",
                    "visualEffect": "shake",
                    "hyperFrameOverlay": {
                        "type": "scorecard",
                        "text": "VEREDICTO",
                        "score": "4 colas de Rathalos de 10",
                        "animation": "pop",
                    },
                },
            ],
        }
    )

    out_mp4 = tmp_path / "muzska_v4_vfx.mp4"
    renderer = VideoRenderer(offline_tts=True, max_workers=4, fetch_broll=False)
    report = renderer.render(manifest, out_mp4, smoke=False)

    assert out_mp4.exists()
    assert report.scene_count == 5
    # Triple-check ZERO subtitles by default.
    assert report.captions_path is None
    assert report.captions_backend == "disabled"
    assert not out_mp4.with_suffix(".ass").exists()
    assert not out_mp4.with_suffix(".srt").exists()

    w, h, dur = probe_video_stream(out_mp4)
    assert (w, h) == (1920, 1080)
    assert dur >= 5.5
    assert report.mean_volume_db is not None
    assert report.mean_volume_db > -25.0

    # Verify YouTube-standard 48000 Hz AAC audio stream.
    probe = subprocess.run(
        [
            "ffprobe",
            "-v",
            "error",
            "-select_streams",
            "a:0",
            "-show_entries",
            "stream=sample_rate",
            "-of",
            "json",
            str(out_mp4),
        ],
        capture_output=True,
        text=True,
        check=True,
    )
    assert json.loads(probe.stdout)["streams"][0]["sample_rate"] == "48000"
