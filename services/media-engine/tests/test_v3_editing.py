"""Unit & integration tests for v3 Muzska89 editing upgrades:
- Captions disabled by default (opt-in via `--captions`)
- `ttsNarration` phonetic override + gentle pause/breath preservation
- `explosion` / `flash-boom` SFX + radial explosion-flash overlay + camera shake
"""

from __future__ import annotations

import json
from pathlib import Path
from unittest.mock import patch

from PIL import Image

from media_engine.cli import main
from media_engine.hyperframes import HyperFramesGenerator
from media_engine.models import CaptionConfig, MediaPipelineManifest, Resolution, VoiceoverConfig
from media_engine.renderer import VideoRenderer, probe_video_stream
from media_engine.sfx import SUPPORTED_SFX_CUES, normalize_sfx_name, synthesize_sfx_cue
from media_engine.tts import _F5_BATCH_SCRIPT, F5SpanishTTS, probe_audio_duration


def test_captions_disabled_by_default_and_voiceover_breath_defaults() -> None:
    cfg = CaptionConfig()
    assert cfg.enabled is False
    assert cfg.burn_in is False

    vo = VoiceoverConfig()
    assert vo.max_pause_ms == 2500

    f5 = F5SpanishTTS()
    assert f5.pause_seconds == 0.45
    assert "remove_silence=False" in _F5_BATCH_SCRIPT
    assert "remove_silence=True" not in _F5_BATCH_SCRIPT


def test_cli_captions_flag_is_opt_in(tmp_path: Path) -> None:
    manifest_path = tmp_path / "m.json"
    manifest_path.write_text(
        json.dumps(
            {
                "jobId": "captions-optin",
                "title": "Monster Hunter World",
                "scenes": [{"sceneId": "s1", "narration": "Hola rusos."}],
            }
        ),
        encoding="utf-8",
    )
    seen_enabled: list[bool] = []
    seen_burn_in: list[bool] = []

    class _SpyRenderer:
        def __init__(self, **_kwargs) -> None:
            pass

        def render(self, manifest: MediaPipelineManifest, output_path: Path, *, smoke=False):
            from media_engine.models import RenderReport

            seen_enabled.append(manifest.captions.enabled)
            seen_burn_in.append(manifest.captions.burn_in)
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

    with patch("media_engine.cli.VideoRenderer", _SpyRenderer):
        assert main(["render", str(manifest_path), "--smoke"]) == 0
        assert main(["render", str(manifest_path), "--smoke", "--captions"]) == 0

    assert seen_enabled == [False, True]
    assert seen_burn_in == [False, True]


def test_tts_narration_preferred_over_display_narration(tmp_path: Path) -> None:
    manifest = MediaPipelineManifest.model_validate(
        {
            "jobId": "tts-phonetic-test",
            "title": "Monster Hunter World",
            "scenes": [
                {
                    "sceneId": "s1",
                    "actNumber": 1,
                    "narration": "Monster Hunter World tiene hitboxes de Capcom.",
                    "ttsNarration": "Mónster Jánter Güorld tiene jítbocs de Cápcom.",
                    "estimatedSeconds": 1.2,
                }
            ],
        }
    )
    assert manifest.scenes[0].narration == "Monster Hunter World tiene hitboxes de Capcom."
    assert manifest.scenes[0].tts_narration == "Mónster Jánter Güorld tiene jítbocs de Cápcom."

    synthesized_texts: list[str] = []
    renderer = VideoRenderer(offline_tts=True, fetch_broll=False)
    orig_synth = renderer.tts.synthesize

    def _spy_synth(text: str, output_path: Path, config: VoiceoverConfig, **kwargs):
        synthesized_texts.append(text)
        return orig_synth(text, output_path, config, **kwargs)

    with patch.object(renderer.tts, "synthesize", side_effect=_spy_synth):
        renderer.render(manifest, tmp_path / "out.mp4", smoke=True)

    assert synthesized_texts == ["Mónster Jánter Güorld tiene jítbocs de Cápcom."]


def test_explosion_and_flash_boom_sfx_and_overlay(tmp_path: Path) -> None:
    assert "explosion" in SUPPORTED_SFX_CUES
    assert "flash-boom" in SUPPORTED_SFX_CUES
    assert normalize_sfx_name("explosion") == "explosion"
    assert normalize_sfx_name("flash_boom") == "flash-boom"
    assert normalize_sfx_name("bass-drop") == "vine-boom"

    for cue in ("explosion", "flash-boom"):
        wav_path = tmp_path / f"{cue}.wav"
        synthesize_sfx_cue(cue, wav_path)
        assert wav_path.exists()
        assert probe_audio_duration(wav_path) >= 0.8

    gen = HyperFramesGenerator(tmp_path)
    flash_png = gen.render_explosion_flash(name="boom_flash", resolution=Resolution.HD_1080P)
    assert flash_png.exists()
    with Image.open(flash_png) as img:
        assert img.size == (1920, 1080)
        assert img.mode == "RGBA"
        # Center core is bright white-hot; far corner is transparent.
        center_px = img.getpixel((960, 540))
        corner_px = img.getpixel((5, 5))
        assert center_px[0] >= 240 and center_px[3] >= 200
        assert corner_px[3] == 0


def test_real_ffmpeg_render_no_captions_by_default_with_explosions_and_breaths(
    tmp_path: Path,
) -> None:
    manifest = MediaPipelineManifest.model_validate(
        {
            "jobId": "mhw-v3-explosive",
            "title": "Monster Hunter World",
            "resolution": "1080p",
            "fps": 24,
            "targetDurationSeconds": 3,
            "smokeMode": True,
            "voiceover": {"provider": "fallback"},
            "scenes": [
                {
                    "sceneId": "s01",
                    "actNumber": 1,
                    "narration": "Bienvenidos a Poniendo a Parir Monster Hunter World.",
                    "ttsNarration": "Bienvenidos a Poniendo a Parir Mónster Jánter Güorld.",
                    "estimatedSeconds": 1.3,
                    "sfxCue": "explosion",
                    "hyperFrameOverlay": {
                        "type": "title-card",
                        "text": "Poniendo a Parir: Monster Hunter World",
                        "subtext": "Autopsia jugable sin anestesia",
                        "animation": "pop",
                    },
                },
                {
                    "sceneId": "s02",
                    "actNumber": 2,
                    "narration": "Y ahora hablemos de las hitboxes imposibles.",
                    "ttsNarration": "Y ahora hablemos de las jítbocs imposibles.",
                    "estimatedSeconds": 1.3,
                    "sfxCue": "flash-boom",
                    "hyperFrameOverlay": {
                        "type": "sarcastic-popup",
                        "text": "EXPLOSIÓN DE DISEÑO",
                        "animation": "shake",
                    },
                },
            ],
        }
    )

    out_mp4 = tmp_path / "mhw_v3.mp4"
    renderer = VideoRenderer(offline_tts=True, fetch_broll=False)
    report = renderer.render(manifest, out_mp4, smoke=True)

    assert out_mp4.exists()
    assert report.captions_path is None
    assert report.captions_backend == "disabled"
    assert not out_mp4.with_suffix(".ass").exists()
    assert not out_mp4.with_suffix(".srt").exists()
    width, height, dur = probe_video_stream(out_mp4)
    assert (width, height) == (1920, 1080)
    # 2 scenes (~1.3s each) + 0.65s inter-act breathing gap > 2.6s.
    assert dur >= 2.6
