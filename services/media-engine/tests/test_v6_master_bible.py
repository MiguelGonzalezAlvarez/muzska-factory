"""Tests for Director v6 empirical n=20 Muzska89 Master Bible features:
- `punchline-card`, `receipt-card`, `vision-sidebar` overlays & selective `editorialNote`
- `censor-beep` audio-only cue (zero SMPTE bars)
- Genre-switching `music_mood` beds (including `dead-air` silence)
- `max_pause_ms=2500` comedic dead-air preservation & dynamic `-12 LUFS` mastering
- Zero burned-in Spanish VO subtitles in a real FFmpeg render
"""

from __future__ import annotations

import subprocess
from pathlib import Path

from PIL import Image

from media_engine.hyperframes import HyperFramesGenerator
from media_engine.models import (
    AudioMixConfig,
    HyperFrameOverlaySpec,
    MediaPipelineManifest,
    OverlayKind,
    Resolution,
    SceneSpec,
    TransitionType,
    VisualEffect,
    VoiceoverConfig,
)
from media_engine.pause_remover import PauseRemover
from media_engine.renderer import (
    VideoRenderer,
    measure_audio_loudness,
    probe_video_stream,
    resolve_transition_in,
    resolve_visual_effect,
)
from media_engine.sfx import (
    SUPPORTED_MUSIC_MOODS,
    SUPPORTED_SFX_CUES,
    generate_music_bed_for_mood,
    normalize_sfx_name,
    synthesize_sfx_cue,
)
from media_engine.tts import probe_audio_duration


def test_v6_empirical_defaults_and_clean_hard_cut_policy() -> None:
    vo = VoiceoverConfig()
    assert vo.max_pause_ms == 2500
    assert vo.provider == "auto"

    mix = AudioMixConfig()
    assert mix.target_lufs == -12.0

    # Clean raw gameplay + hard-cut default (no auto-injected SMPTE bars or rage-red!).
    s1 = SceneSpec(scene_id="s1", act_number=1, narration="Fábula inicial.")
    s2 = SceneSpec(scene_id="s2", act_number=2, narration="Siguiente acto limpio.")
    assert resolve_visual_effect(s2) is VisualEffect.NONE
    assert resolve_transition_in(1, s2, s1, VisualEffect.NONE) is TransitionType.HARD_CUT


def test_v6_authentic_overlays_punchline_receipt_and_vision_sidebar(tmp_path: Path) -> None:
    gen = HyperFramesGenerator(tmp_path)

    # 1. Pure-black full-screen punchline card
    p_spec = HyperFrameOverlaySpec.model_validate(
        {
            "type": "punchline-card",
            "text": "Va a ser que no.",
            "subtext": "EFECTO DE SONIDO DE INCEPTION",
        }
    )
    assert p_spec.kind is OverlayKind.PUNCHLINE_CARD
    p_out = gen.render_overlay(p_spec, name="punchline", resolution=Resolution.HD_1080P)
    with Image.open(p_out.png_path) as img:
        assert img.size == (1920, 1080)
        # Outer background is pure opaque black (0, 0, 0, 255).
        assert img.getpixel((10, 10)) == (0, 0, 0, 255)

    # 2. Evidence receipt card (Metacritic score tile)
    r_spec = HyperFrameOverlaySpec.model_validate(
        {
            "type": "receipt-card",
            "badge": "METACRITIC",
            "score": "48",
            "text": "Aliens: Colonial Marines",
            "subtext": "User Score: 3.9 — 'Obra maestra intergeneracional'",
        }
    )
    assert r_spec.kind is OverlayKind.RECEIPT_CARD
    r_out = gen.render_overlay(r_spec, name="receipt", resolution=Resolution.HD_1080P)
    with Image.open(r_out.png_path) as img:
        assert img.size == (1920, 1080)
        # Outside receipt card stays transparent so raw gameplay shows through.
        assert img.getpixel((10, 10))[3] == 0

    # 3. Retro *VISION vertical sidebars framing transparent 4:3 window
    v_spec = HyperFrameOverlaySpec.model_validate(
        {"type": "vision-sidebar", "text": "VIEJUNO VISION"}
    )
    assert v_spec.kind is OverlayKind.VISION_SIDEBAR
    v_out = gen.render_overlay(v_spec, name="vision", resolution=Resolution.HD_1080P)
    with Image.open(v_out.png_path) as img:
        assert img.size == (1920, 1080)
        # Left & right sidebars are opaque; center 4:3 gameplay window is transparent.
        assert img.getpixel((100, 540))[3] >= 200
        assert img.getpixel((1820, 540))[3] >= 200
        assert img.getpixel((960, 540))[3] == 0

    # 4. Selective editorial note renders cleanly
    note_png = gen.render_editorial_note("NOTA: ESTO ES REAL", name="ed_note")
    assert note_png.exists()


def test_v6_censor_beep_and_genre_switching_music_beds(tmp_path: Path) -> None:
    assert "censor-beep" in SUPPORTED_SFX_CUES
    assert normalize_sfx_name("censor-beep") == "censor-beep"
    beep_wav = tmp_path / "censor.wav"
    synthesize_sfx_cue("censor-beep", beep_wav)
    assert 0.24 <= probe_audio_duration(beep_wav) <= 0.34

    # All 8 genre-switching moods synthesize cleanly; `dead-air` is true silence.
    for mood in SUPPORTED_MUSIC_MOODS:
        wav = tmp_path / f"bgm_{mood}.wav"
        generate_music_bed_for_mood(mood, wav, duration_seconds=2.0)
        assert wav.exists()
        assert probe_audio_duration(wav) >= 1.9
        mean_db, _ = measure_audio_loudness(wav)
        if mood == "dead-air":
            assert mean_db is None or mean_db <= -80.0
        else:
            assert mean_db is not None and mean_db > -45.0


def test_v6_pause_remover_preserves_comedic_dead_air_up_to_2500ms(tmp_path: Path) -> None:
    # Build 1.0s tone + 1.5s comedic pause + 1.0s tone = 3.5s WAV.
    input_wav = tmp_path / "comedic_beat.wav"
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-f",
            "lavfi",
            "-i",
            "sine=frequency=440:sample_rate=44100:duration=1.0",
            "-f",
            "lavfi",
            "-i",
            "anullsrc=r=44100:cl=stereo:d=1.5",
            "-f",
            "lavfi",
            "-i",
            "sine=frequency=440:sample_rate=44100:duration=1.0",
            "-filter_complex",
            "[0:a][1:a][2:a]concat=n=3:v=0:a=1[out]",
            "-map",
            "[out]",
            "-c:a",
            "pcm_s16le",
            str(input_wav),
        ],
        check=True,
        capture_output=True,
    )
    out_wav = tmp_path / "preserved.wav"
    res = PauseRemover().tighten(input_wav, out_wav, max_pause_ms=2500)
    # 1.5s comedic pause is < 2.5s max_pause_ms -> must be preserved (>= 3.2s total)!
    assert res.edited_duration >= 3.2


def test_v6_real_ffmpeg_render_master_bible_manifest_zero_subtitles(tmp_path: Path) -> None:
    """Real multi-scene FFmpeg render exercising punchline-card, receipt-card, vision-sidebar,
    censor-beep, genre-switching musicMood (incl. dead-air), editorialNote, and zero VO subs."""
    manifest = MediaPipelineManifest.model_validate(
        {
            "jobId": "v6-master-bible-test",
            "title": "Monster Hunter World",
            "resolution": "1080p",
            "fps": 24,
            "targetDurationSeconds": 4,
            "smokeMode": False,
            "voiceover": {"provider": "fallback", "maxPauseMs": 2500},
            "scenes": [
                {
                    "sceneId": "s01_receipt",
                    "actNumber": 1,
                    "narration": "Mirad esta nota de Metacritic mientras el juego arde.",
                    "estimatedSeconds": 1.2,
                    "sfxCue": "censor-beep",
                    "musicMood": "epic-brass",
                    "editorialNote": "NOTA: CAPTURA REAL DE 2018",
                    "hyperFrameOverlay": {
                        "type": "receipt-card",
                        "badge": "METACRITIC",
                        "score": "90",
                        "text": "Monster Hunter World",
                        "subtext": "Crítica rendida",
                    },
                },
                {
                    "sceneId": "s02_punchline",
                    "actNumber": 2,
                    "narration": "Y entonces pides una joya de ataque. Va a ser que no.",
                    "estimatedSeconds": 1.2,
                    "musicMood": "dead-air",
                    "hyperFrameOverlay": {
                        "type": "punchline-card",
                        "text": "VA A SER QUE NO.",
                    },
                },
                {
                    "sceneId": "s03_vision",
                    "actNumber": 3,
                    "narration": "Viejuno Vision activada con salsa tropical de fondo.",
                    "estimatedSeconds": 1.2,
                    "musicMood": "salsa-ironic",
                    "hyperFrameOverlay": {
                        "type": "vision-sidebar",
                        "text": "VIEJUNO VISION",
                    },
                },
            ],
        }
    )

    out_mp4 = tmp_path / "v6_muzska.mp4"
    renderer = VideoRenderer(offline_tts=True, max_workers=3, fetch_broll=False)
    report = renderer.render(manifest, out_mp4, smoke=False)

    assert out_mp4.exists()
    assert report.scene_count == 3
    assert report.captions_path is None
    assert report.captions_backend == "disabled"
    assert not out_mp4.with_suffix(".ass").exists()
    assert not out_mp4.with_suffix(".srt").exists()
    w, h, dur = probe_video_stream(out_mp4)
    assert (w, h) == (1920, 1080)
    assert dur >= 3.5
    assert report.mean_volume_db is not None
    assert report.mean_volume_db > -24.0
