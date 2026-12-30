"""Tests for Director v7 Pro Stack:
- Shake overscan zero-edge leak (`scale=2020:1136,crop=1920:1080`)
- `VIEJUNO VISION` spacing, raw `chapter-banner`, sleek `receipt-card`
- Anti-splitscreen seam detector & `yt-dlp` query hygiene
- Incompetech `MusicLibrary` mood mapping + `dead-air` silence
- Broadcast vocal EQ filter (`-3 dB @ 320 Hz`, `+4 dB @ 3.2 kHz`, `+2.5 dB @ 6.5 kHz`)
- Multi-ref emotion routing (`ref_<emotion>.wav`) & spoken `"BEEP"` sanitizer
- Offline-safe Imgflip/rembg meme helper
"""

from __future__ import annotations

from pathlib import Path

import pytest
from PIL import Image, ImageDraw

from media_engine.clip_filter import (
    build_clean_broll_query,
    detect_split_screen_image,
    is_clean_broll_title,
)
from media_engine.hyperframes import HyperFramesGenerator, build_overlay_filter_complex
from media_engine.mastering import apply_vocal_eq, build_vocal_eq_filter
from media_engine.memes import cutout_subject, fetch_imgflip_templates, render_local_meme_caption
from media_engine.models import (
    HyperFrameOverlaySpec,
    KeyframeMotion,
    Resolution,
    VoiceoverConfig,
)
from media_engine.music_library import MusicLibrary
from media_engine.renderer import measure_audio_loudness
from media_engine.tts import (
    F5SpanishTTS,
    OfflineFFmpegTTS,
    probe_audio_duration,
    sanitize_f5_text,
    strip_spoken_beep,
)


def test_v7_shake_overscan_prevents_off_canvas_edges() -> None:
    fc = build_overlay_filter_complex(
        KeyframeMotion.SHAKE, 0.0, 3.0, width=1920, height=1080, fps=30
    )
    assert "scale=2020:1136" in fc
    assert "crop=1920:1080" in fc
    assert "overlay=0:0" in fc


def test_v7_viejuno_vision_spacing_and_raw_overlays(tmp_path: Path) -> None:
    gen = HyperFramesGenerator(tmp_path)

    # 1. VIEJUNO VISION preserves the space between VIEJUNO and VISION (index 7 in 14 chars).
    v_spec = HyperFrameOverlaySpec.model_validate(
        {"type": "vision-sidebar", "text": "VIEJUNO VISION"}
    )
    v_out = gen.render_overlay(v_spec, name="vision_spaced", resolution=Resolution.HD_1080P)
    with Image.open(v_out.png_path) as img:
        # At index 7 (space between VIEJUNO and VISION), y = 70 + 7 * 67 = 539;
        # center of left sidebar (x=120) should be pure sidebar background (no white letter stroke).
        px = img.getpixel((120, 555))
        assert px[0] < 100 and px[3] >= 200

    # 2. Raw Impact-style chapter banner has NO full-width corporate dark SaaS box.
    c_spec = HyperFrameOverlaySpec.model_validate(
        {"type": "chapter-banner", "text": "1 — EL HUMO", "subtext": "Marketing vs realidad"}
    )
    c_out = gen.render_overlay(c_spec, name="chapter_raw", resolution=Resolution.HD_1080P)
    with Image.open(c_out.png_path) as img:
        # Far left edge mid-height must be completely transparent (no full-width dark rectangle).
        assert img.getpixel((10, 540))[3] == 0

    # 3. Sleek receipt card without score has no fake red circle avatar.
    r_spec = HyperFrameOverlaySpec.model_validate(
        {
            "type": "receipt-card",
            "badge": "STEAM REVIEWS",
            "text": "Bloodborne — 92 en Metacritic",
            "subtext": "Obra de culto confirmada",
        }
    )
    r_out = gen.render_overlay(r_spec, name="receipt_sleek", resolution=Resolution.HD_1080P)
    assert r_out.png_path.exists()


def test_v7_split_screen_detector_and_query_hygiene() -> None:
    # 1. Synthetic 5-panel vertical split screen -> MUST be rejected.
    split_img = Image.new("RGB", (640, 360), (20, 20, 20))
    draw = ImageDraw.Draw(split_img)
    panel_colors = [(180, 40, 40), (40, 170, 50), (40, 60, 190), (190, 170, 40), (160, 50, 170)]
    for i, col in enumerate(panel_colors):
        x1 = i * 128 + 4
        x2 = (i + 1) * 128 - 4
        draw.rectangle([x1, 0, x2, 360], fill=col)
    is_split, seams = detect_split_screen_image(split_img)
    assert is_split is True
    assert seams >= 2

    # 2. Normal smooth gameplay frame -> MUST be accepted.
    clean_img = Image.new("RGB", (640, 360))
    px = clean_img.load()
    assert px is not None
    for y in range(360):
        for x in range(640):
            px[x, y] = (int(30 + x * 0.15), int(40 + y * 0.2), 70)
    is_split_clean, _ = detect_split_screen_image(clean_img)
    assert is_split_clean is False

    # 3. Title & query hygiene
    assert is_clean_broll_title("Bloodborne Boss Fight 1080p No Commentary") is True
    assert is_clean_broll_title("Bloodborne PWND Funny Moments Montage") is False
    assert build_clean_broll_query("Bloodborne Central Yharnam gameplay").endswith("no commentary")


def test_v7_music_library_moods_and_dead_air(tmp_path: Path) -> None:
    lib = MusicLibrary(cache_dir=tmp_path / "music", allow_network=False)
    assert lib.pick_track_filename("salsa-ironic") is not None
    assert lib.pick_track_filename("epic-brass") is not None
    assert lib.pick_track_filename("dead-air") is None

    dead_wav, dead_src = lib.get_mood_bed("dead-air", tmp_path / "dead.wav", duration_seconds=1.5)
    assert dead_src == "dead-air-silence"
    mean_db, _ = measure_audio_loudness(dead_wav)
    assert mean_db is None or mean_db <= -80.0

    salsa_wav, salsa_src = lib.get_mood_bed(
        "salsa-ironic", tmp_path / "salsa.wav", duration_seconds=1.5
    )
    assert salsa_wav.exists()
    assert "salsa-ironic" in salsa_src
    assert probe_audio_duration(salsa_wav) >= 1.4


def test_v7_vocal_eq_filter_and_processing(tmp_path: Path) -> None:
    eq_str = build_vocal_eq_filter()
    assert "highpass=f=85" in eq_str
    assert "f=320" in eq_str and "g=-3.0" in eq_str
    assert "f=3200" in eq_str and "g=4.0" in eq_str
    assert "f=6500" in eq_str and "g=2.5" in eq_str

    raw_wav = tmp_path / "raw_vo.wav"
    OfflineFFmpegTTS().synthesize(
        "Prueba de ecualización", raw_wav, VoiceoverConfig(), target_duration=1.0
    )
    eq_wav = apply_vocal_eq(raw_wav, tmp_path / "eq_vo.wav")
    assert eq_wav.exists()
    assert probe_audio_duration(eq_wav) >= 0.9


def test_v7_multi_ref_emotion_lookup_and_spoken_beep_stripping(tmp_path: Path) -> None:
    ref_dir = tmp_path / "refs"
    ref_dir.mkdir()
    default_wav = ref_dir / "ref_es_f5_best.wav"
    default_txt = ref_dir / "ref_es_f5_best.txt"
    rant_wav = ref_dir / "ref_rant.wav"
    rant_txt = ref_dir / "ref_rant.txt"
    default_wav.write_bytes(b"RIFF")
    default_txt.write_text("Voz neutra.", encoding="utf-8")
    rant_wav.write_bytes(b"RIFF")
    rant_txt.write_text("Voz enfadada.", encoding="utf-8")

    f5 = F5SpanishTTS(ref_dir=ref_dir)
    w_rant, t_rant = f5.resolve_reference_for_emotion("rant")
    assert w_rant == rant_wav
    assert t_rant == "Voz enfadada."

    # Missing emotion falls back cleanly to default ref.
    w_whisp, t_whisp = f5.resolve_reference_for_emotion("whisper")
    assert w_whisp == default_wav
    assert t_whisp == "Voz neutra."

    # Spoken "BEEP" sanitizer strips standalone BEEP / [BEEP] / (BEEP).
    assert strip_spoken_beep("Qué hijos de [BEEP] sois BEEP!") == "Qué hijos de sois !"
    assert "beep" not in sanitize_f5_text("¡Qué [BEEP] desastre, BEEP!").lower()


def test_v7_memes_helper_offline_and_license_guard(tmp_path: Path) -> None:
    assert fetch_imgflip_templates(cache_dir=tmp_path / "mcache", allow_network=False) == []

    base_img = tmp_path / "base.png"
    Image.new("RGB", (400, 300), (40, 60, 90)).save(base_img)
    captioned = render_local_meme_caption(
        base_img,
        tmp_path / "captioned.png",
        top_text="CUANDO PROMETEN 60 FPS",
        bottom_text="PERO VA A 22",
    )
    assert captioned.exists()

    out_cut, _ = cutout_subject(base_img, tmp_path / "cut.png", model="u2netp")
    assert out_cut.exists()

    with pytest.raises(ValueError):
        cutout_subject(base_img, tmp_path / "bad.png", model="bria-rmbg")
