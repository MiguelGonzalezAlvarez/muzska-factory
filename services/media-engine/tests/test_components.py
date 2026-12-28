"""Component tests for TTS, pause remover, transcriber, clip editor, HyperFrames, and captions."""

from __future__ import annotations

import subprocess
from pathlib import Path

from PIL import Image

from media_engine.captions import CaptionGenerator, format_ass_timestamp
from media_engine.clip_editor import ClipEditor
from media_engine.hyperframes import HyperFramesGenerator, build_keyframe_overlay_expr
from media_engine.models import (
    CaptionConfig,
    HyperFrameOverlaySpec,
    KeyframeMotion,
    OverlayKind,
    Resolution,
    SceneSpec,
    VoiceoverConfig,
)
from media_engine.pause_remover import PauseRemover
from media_engine.transcriber import ReferenceTranscriber, format_srt_timestamp
from media_engine.tts import OfflineFFmpegTTS, VoiceoverSynthesizer


def test_offline_tts_and_word_timings(tmp_path: Path) -> None:
    tts = VoiceoverSynthesizer(offline_only=True)
    wav_path = tmp_path / "narration.wav"
    res = tts.synthesize(
        "Hola y bienvenidos a Poniendo a Parir",
        wav_path,
        VoiceoverConfig(provider="offline"),
        target_duration=1.5,
    )
    assert res.audio_path.exists()
    assert res.backend == "offline-ffmpeg"
    assert res.duration_seconds >= 1.4
    assert len(res.word_timings) == 7
    assert res.word_timings[0].start == 0.0
    assert res.word_timings[-1].end <= res.duration_seconds + 0.05


def test_pause_remover_strips_silence_with_ffmpeg_fallback(tmp_path: Path) -> None:
    # Create 1s silence + 1s tone + 1s silence = 3s WAV.
    input_wav = tmp_path / "with_pauses.wav"
    cmd = [
        "ffmpeg",
        "-y",
        "-f",
        "lavfi",
        "-i",
        "anullsrc=r=44100:cl=stereo:d=1.0",
        "-f",
        "lavfi",
        "-i",
        "sine=frequency=440:sample_rate=44100:duration=1.0",
        "-f",
        "lavfi",
        "-i",
        "anullsrc=r=44100:cl=stereo:d=1.0",
        "-filter_complex",
        "[0:a][1:a][2:a]concat=n=3:v=0:a=1[out]",
        "-map",
        "[out]",
        "-c:a",
        "pcm_s16le",
        str(input_wav),
    ]
    subprocess.run(cmd, check=True, capture_output=True)

    remover = PauseRemover()
    out_wav = tmp_path / "tightened.wav"
    res = remover.tighten(input_wav, out_wav, prefer_ffmpeg=True)
    assert res.output_path.exists()
    assert res.backend == "ffmpeg-silenceremove"
    assert res.edited_duration < res.original_duration
    assert res.seconds_saved > 0.5


def test_transcriber_fallback_writes_json_and_srt(tmp_path: Path) -> None:
    wav_path = tmp_path / "ref.wav"
    OfflineFFmpegTTS().synthesize("Prueba", wav_path, VoiceoverConfig(), target_duration=1.0)

    transcriber = ReferenceTranscriber(language="es")
    out_dir = tmp_path / "transcripts"
    result = transcriber.transcribe(wav_path, output_dir=out_dir)

    assert result.duration_seconds >= 0.9
    assert len(result.segments) >= 1
    assert (out_dir / "ref.transcript.json").exists()
    assert (out_dir / "ref.transcript.srt").exists()
    assert format_srt_timestamp(3661.25) == "01:01:01,250"


def test_hyperframes_renders_all_overlay_kinds(tmp_path: Path) -> None:
    gen = HyperFramesGenerator(tmp_path)
    for kind in [
        OverlayKind.INTRO_CARD,
        OverlayKind.CHAPTER_TITLE,
        OverlayKind.SARCASTIC_POPUP,
        OverlayKind.SCORECARD,
        OverlayKind.LOWER_THIRD,
    ]:
        spec = HyperFrameOverlaySpec(
            kind=kind,
            title="Poniendo a Parir: Test",
            subtitle="Subtítulo sarcástico de prueba",
            score="2/10",
            motion=KeyframeMotion.SHAKE,
        )
        rendered = gen.render_overlay(
            spec, name=f"test_{kind.value}", resolution=Resolution.HD_1080P
        )
        assert rendered.png_path.exists()
        assert rendered.svg_path.exists()
        with Image.open(rendered.png_path) as img:
            assert img.size == (1920, 1080)
            assert img.mode == "RGBA"

    x_expr, y_expr = build_keyframe_overlay_expr(KeyframeMotion.SHAKE, 0.5, 2.5)
    assert "sin" in x_expr and "cos" in y_expr


def test_captions_generates_karaoke_ass_and_srt(tmp_path: Path) -> None:
    wav_path = tmp_path / "voice.wav"
    synth = OfflineFFmpegTTS().synthesize(
        "Esto no tiene ningún sentido jugable en absoluto.",
        wav_path,
        VoiceoverConfig(),
        target_duration=2.4,
    )
    gen = CaptionGenerator()
    artifact = gen.generate(
        audio_path=wav_path,
        fallback_words=synth.word_timings,
        output_dir=tmp_path / "caps",
        config=CaptionConfig(max_words_per_line=4),
        prefer_fallback=True,
    )
    assert artifact.ass_path.exists()
    assert artifact.srt_path.exists()
    assert artifact.backend == "tts-timings-fallback"
    ass_text = artifact.ass_path.read_text(encoding="utf-8")
    assert "\\kf" in ass_text
    assert format_ass_timestamp(65.5) == "0:01:05.50"


def test_clip_editor_synthetic_fallback(tmp_path: Path) -> None:
    editor = ClipEditor(tmp_path)
    scene = SceneSpec(
        scene_id="scene_intro",
        narration="Texto de prueba",
        b_roll_query="dark souls gameplay",
        visual_cue="Intro oscura",
    )
    seg = editor.select_and_cut(scene, target_duration=1.2, resolution=Resolution.HD_1080P, fps=24)
    assert seg.clip_path.exists()
    assert seg.is_synthetic is True
