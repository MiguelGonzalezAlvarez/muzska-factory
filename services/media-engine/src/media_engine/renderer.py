"""FFmpeg final compositor & exporter for the Muzska89 Media Engine.

Assembles in parallel per-scene workers (`ThreadPoolExecutor`):
1. Act-varied TTS voiceover + `auto-editor` / FFmpeg pause removal
2. Procedural SFX stinger mixing (`sfxCue`)
3. `yt-dlp` cached B-roll ingestion (non-smoke) + `video-use` scene cutting / animated backdrops
4. HyperFrames transparent PNG overlays with real zoom/punch/shake/slide keyframes
5. Procedural or custom background music with FFmpeg `sidechaincompress` ducking
6. WhisperX / TTS-timing `.ass` / `.srt` non-overlapping karaoke captions
7. FFmpeg `loudnorm` mastering (`-14 LUFS`) + H.264/AAC 1080p/4K MP4 export & verification
"""

from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import tempfile
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from pathlib import Path

from media_engine.captions import CaptionGenerator
from media_engine.clip_editor import ClipEditor
from media_engine.ffmpeg_pro import measure_two_pass_loudnorm_filter
from media_engine.hyperframes import HyperFramesGenerator, build_overlay_filter_complex
from media_engine.hyperframes_cli import HyperFramesCliRenderer, should_use_hyperframes_cli
from media_engine.ingestor import MediaIngestor
from media_engine.mastering import (
    apply_optional_matchering,
    apply_vocal_eq,
    build_bgm_stereo_filter,
)
from media_engine.models import (
    MediaPipelineManifest,
    RenderReport,
    SceneSpec,
    TransitionType,
    VisualEffect,
    WordTimestamp,
)
from media_engine.music_library import MusicLibrary
from media_engine.pause_remover import PauseRemover
from media_engine.sfx import (
    generate_background_music,
    normalize_sfx_name,
    synthesize_sfx_cue,
)
from media_engine.tts import (
    SynthesisResult,
    VoiceoverSynthesizer,
    apply_act_prosody,
    probe_audio_duration,
)

EXPLOSIVE_SFX_CUES = {"explosion", "flash-boom", "bass-drop"}


def resolve_visual_effect(scene: SceneSpec) -> VisualEffect:
    """Resolve explicit or empirical n=20 default visual effect for a scene.

    Empirical n=20 rule: clean raw gameplay (`none`) is the default; synthetic
    explosions/rage-red/shake only fire when explicitly requested by the scene.
    """
    if scene.visual_effect is not None:
        return scene.visual_effect
    raw_sfx = (scene.sfx_cue or "").strip().lower().replace("_", "-")
    norm_sfx = normalize_sfx_name(raw_sfx) if raw_sfx else ""
    if raw_sfx in {"explosion", "flash-boom"} or norm_sfx in {"explosion", "flash-boom"}:
        return VisualEffect.EXPLOSION
    if raw_sfx in {"violin-sad", "sad-violin-short"} or norm_sfx in {
        "violin-sad",
        "sad-violin-short",
    }:
        return VisualEffect.BW_ZOOM
    return VisualEffect.NONE


def resolve_transition_in(
    idx: int,
    scene: SceneSpec,
    prev_scene: SceneSpec | None,
    visual_effect: VisualEffect,
) -> TransitionType:
    """Resolve explicit or empirical n=20 default scene-to-scene transition.

    Empirical n=20 rule: clean `hard-cut` is the dominant transition (~80%+);
    SMPTE bars and static glitches are NEVER auto-injected unless explicitly requested.
    """
    if idx == 0:
        return TransitionType.HARD_CUT
    if scene.transition_in is not None:
        return scene.transition_in
    raw_sfx = (scene.sfx_cue or "").strip().lower().replace("_", "-")
    if raw_sfx == "smpte-beep":
        return TransitionType.SMPTE_CUT
    if raw_sfx == "static-zap" or visual_effect is VisualEffect.GLITCH:
        return TransitionType.STATIC_GLITCH
    if raw_sfx == "smash-cut-whoosh":
        return TransitionType.WHIP_PAN
    return TransitionType.HARD_CUT


MEAN_VOL_RE = re.compile(r"mean_volume:\s*(-?\d+(?:\.\d+)?)\s*dB")
MAX_VOL_RE = re.compile(r"max_volume:\s*(-?\d+(?:\.\d+)?)\s*dB")


def _escape_ffmpeg_filter_path(path: Path) -> str:
    """Escape a filesystem path for use inside FFmpeg filter arguments."""
    return str(path).replace("\\", "/").replace(":", "\\:").replace("'", "\\'")


def probe_video_stream(video_path: Path) -> tuple[int, int, float]:
    """Return `(width, height, duration_seconds)` of a rendered MP4 via ffprobe."""
    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-select_streams",
        "v:0",
        "-show_entries",
        "stream=width,height:format=duration",
        "-of",
        "json",
        str(video_path),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=30)
    if res.returncode != 0:
        raise RuntimeError(f"ffprobe failed for {video_path}: {res.stderr.strip()}")
    payload = json.loads(res.stdout)
    streams = payload.get("streams") or []
    width = int(streams[0].get("width", 0)) if streams else 0
    height = int(streams[0].get("height", 0)) if streams else 0
    duration = float((payload.get("format") or {}).get("duration") or 0.0)
    return (width, height, duration)


def measure_audio_loudness(
    media_path: Path, *, ffmpeg_bin: str = "ffmpeg"
) -> tuple[float | None, float | None]:
    """Measure `(mean_volume_db, max_volume_db)` using FFmpeg `volumedetect`."""
    cmd = [
        ffmpeg_bin,
        "-i",
        str(media_path),
        "-af",
        "volumedetect",
        "-f",
        "null",
        "-",
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=60)
    mean_match = MEAN_VOL_RE.search(res.stderr)
    max_match = MAX_VOL_RE.search(res.stderr)
    mean_db = float(mean_match.group(1)) if mean_match else None
    max_db = float(max_match.group(1)) if max_match else None
    return (mean_db, max_db)


@dataclass(frozen=True)
class _RenderedScene:
    index: int
    video_path: Path
    audio_path: Path
    duration_seconds: float
    word_timings: list[WordTimestamp]
    tts_backend: str
    pause_backend: str
    transition_in: TransitionType = TransitionType.HARD_CUT
    visual_effect: VisualEffect = VisualEffect.NONE


class VideoRenderer:
    """End-to-end FFmpeg video compositor for a `MediaPipelineManifest`."""

    def __init__(
        self,
        *,
        ffmpeg_bin: str | None = None,
        offline_tts: bool = False,
        footage_pool: list[Path] | None = None,
        max_workers: int = 4,
        fetch_broll: bool = True,
        broll_cache_dir: Path | None = None,
    ) -> None:
        self.ffmpeg_bin = ffmpeg_bin or shutil.which("ffmpeg") or "ffmpeg"
        self.tts = VoiceoverSynthesizer(offline_only=offline_tts)
        self.pause_remover = PauseRemover(ffmpeg_bin=self.ffmpeg_bin)
        self.captions = CaptionGenerator()
        self.footage_pool = list(footage_pool or [])
        self.max_workers = max(1, min(max_workers, os.cpu_count() or 4))
        self.fetch_broll = fetch_broll
        self.broll_cache_dir = broll_cache_dir

    def render(
        self,
        manifest: MediaPipelineManifest,
        output_path: Path,
        *,
        smoke: bool = False,
        work_dir: Path | None = None,
    ) -> RenderReport:
        """Render a complete MP4 video from a manifest and verify output quality."""
        output_path = output_path.resolve()
        output_path.parent.mkdir(parents=True, exist_ok=True)
        warnings: list[str] = []

        if work_dir is not None:
            work_dir = work_dir.resolve()
            work_dir.mkdir(parents=True, exist_ok=True)
            return self._render_in_dir(
                manifest, output_path, work_dir, smoke=smoke, warnings=warnings
            )

        with tempfile.TemporaryDirectory(prefix="muzska_render_") as tmp:
            return self._render_in_dir(
                manifest, output_path, Path(tmp), smoke=smoke, warnings=warnings
            )

    def _resolve_broll_pool(
        self,
        scenes: list[SceneSpec],
        work_dir: Path,
        *,
        smoke: bool,
    ) -> list[Path]:
        if self.footage_pool:
            return [p for p in self.footage_pool if p.exists()]
        if smoke or not self.fetch_broll:
            return []

        queries: list[str] = []
        for s in scenes:
            if s.b_roll_query.strip():
                queries.append(s.b_roll_query.strip())
            for beat in s.shot_beats[:2]:
                if beat.query.strip():
                    queries.append(beat.query.strip())
        if not queries:
            return []

        cache_dir = self.broll_cache_dir
        if cache_dir is None:
            env_cache = os.environ.get("MUZSKA_BROLL_CACHE_DIR")
            cache_dir = (
                Path(env_cache).expanduser()
                if env_cache
                else Path.home() / ".cache" / "muzska-factory" / "broll"
            )
        cache_dir.mkdir(parents=True, exist_ok=True)
        ingestor = MediaIngestor(cache_dir, rate_limit_seconds=0.2)
        return ingestor.search_broll_batch(queries, max_unique_queries=8, per_query_timeout=75)

    def _render_single_scene(
        self,
        idx: int,
        scene: SceneSpec,
        manifest: MediaPipelineManifest,
        work_dir: Path,
        clip_editor: ClipEditor,
        hyperframes: HyperFramesGenerator,
        *,
        smoke: bool,
        presynthesized: SynthesisResult | None = None,
        trailing_breath_seconds: float = 0.0,
        transition_in: TransitionType = TransitionType.HARD_CUT,
        visual_effect: VisualEffect = VisualEffect.NONE,
        use_hyperframes_cli: bool = False,
        hyperframes_cli: HyperFramesCliRenderer | None = None,
    ) -> _RenderedScene:
        raw_wav = work_dir / f"vo_raw_{idx:03d}_{scene.scene_id}.wav"
        target_dur = min(scene.estimated_seconds, 2.0) if smoke else None
        vo_cfg = apply_act_prosody(manifest.voiceover, scene.act_number)
        if smoke:
            vo_cfg = vo_cfg.model_copy(update={"provider": "offline"})

        tts_text = (scene.tts_narration or scene.narration).strip()
        if presynthesized is not None:
            synth = presynthesized
        else:
            synth = self.tts.synthesize(
                tts_text,
                raw_wav,
                vo_cfg,
                target_duration=target_dur,
            )
        tts_backend = synth.backend

        final_wav = raw_wav
        scene_dur = synth.duration_seconds
        pause_backend = "disabled"
        should_remove_pauses = manifest.audio_mix.remove_pauses and manifest.voiceover.remove_pauses
        if should_remove_pauses:
            tight_wav = work_dir / f"vo_tight_{idx:03d}_{scene.scene_id}.wav"
            pause_margin = max(0.22, manifest.audio_mix.pause_margin_seconds)
            pause_res = self.pause_remover.tighten(
                raw_wav,
                tight_wav,
                margin_seconds=pause_margin,
                silence_threshold=manifest.audio_mix.silence_threshold,
                max_pause_ms=manifest.voiceover.max_pause_ms,
                prefer_ffmpeg=smoke,
            )
            final_wav = pause_res.output_path
            scene_dur = max(0.5, pause_res.edited_duration)
            pause_backend = pause_res.backend

        # Mix procedural SFX ONLY on authentic punctuation cues (avoid robotic whoosh/rimshot spam
        # on every cut — real Muzska89 relies on clean hard cuts + game audio + music switches).
        _REAL_SFX_WHITELIST = {
            "censor-beep",
            "static-zap",
            "record-scratch",
            "metal-clang",
            "explosion",
            "flash-boom",
            "bass-drop",
            "violin-sad",
            "vine-boom",
        }
        cue_norm = (scene.sfx_cue or "").strip().lower()
        if cue_norm in _REAL_SFX_WHITELIST:
            sfx_wav = work_dir / f"sfx_{idx:03d}_{scene.scene_id}.wav"
            synthesize_sfx_cue(cue_norm, sfx_wav)
            mixed_wav = work_dir / f"vo_sfx_{idx:03d}_{scene.scene_id}.wav"
            final_wav = self._mix_scene_sfx(final_wav, sfx_wav, mixed_wav)

        # Splice real 1 kHz censor beep at the end if requested (never spoken "BEEP").
        if scene.censor_beep_at_end:
            beep_wav = work_dir / f"censor_end_{idx:03d}_{scene.scene_id}.wav"
            synthesize_sfx_cue("censor-beep", beep_wav)
            spliced_wav = work_dir / f"vo_censor_{idx:03d}_{scene.scene_id}.wav"
            self._concat_media([final_wav, beep_wav], spliced_wav, is_audio=True)
            final_wav = spliced_wav
            scene_dur = probe_audio_duration(final_wav) or (scene_dur + 0.28)

        # Add intentional inter-scene breathing room (audio silence + matching video duration).
        breath_pad = max(0.0, trailing_breath_seconds)
        if breath_pad > 0.0:
            padded_wav = work_dir / f"vo_breath_{idx:03d}_{scene.scene_id}.wav"
            final_wav = self._pad_audio_breath(final_wav, padded_wav, breath_pad)
        total_scene_dur = scene_dur + breath_pad

        # Scale word timings to the post-pause-removal speech duration (before trailing breath).
        scale_factor = scene_dur / synth.duration_seconds if synth.duration_seconds > 0 else 1.0
        scaled_words = [
            WordTimestamp(
                word=w.word,
                start=round(w.start * scale_factor, 3),
                end=round(w.end * scale_factor, 3),
                confidence=w.confidence,
            )
            for w in synth.word_timings
        ]

        segment = clip_editor.select_and_cut(
            scene,
            target_duration=total_scene_dur,
            resolution=manifest.resolution,
            fps=manifest.fps,
        )

        # Blend real diegetic gameplay audio (-20 dB ducked under VO) so footage feels alive,
        # matching real Muzska89 videos instead of sterile muted B-roll.
        if segment.has_diegetic_audio and not segment.is_synthetic and not smoke:
            diegetic_mixed = work_dir / f"vo_game_{idx:03d}_{scene.scene_id}.wav"
            final_wav = self._mix_diegetic_game_audio(
                final_wav, segment.clip_path, diegetic_mixed, game_volume_db=-19.0
            )

        composited_scene = segment.clip_path

        # Apply mid-scene punch-in jump cut on longer scenes (> 9s) to prevent visual monotony.
        if total_scene_dur > 9.0 and visual_effect is not VisualEffect.BW_ZOOM:
            jump_scene = work_dir / f"scene_jump_{idx:03d}_{scene.scene_id}.mp4"
            self._apply_mid_scene_jump_cut(
                composited_scene,
                jump_scene,
                scene_duration=total_scene_dur,
                resolution=manifest.resolution,
            )
            composited_scene = jump_scene

        # Apply zoom-cut entry punch when incoming transition is ZOOM_CUT.
        if transition_in is TransitionType.ZOOM_CUT:
            zoom_scene = work_dir / f"scene_zcut_{idx:03d}_{scene.scene_id}.mp4"
            self._apply_zoom_cut_entry(
                composited_scene,
                zoom_scene,
                resolution=manifest.resolution,
            )
            composited_scene = zoom_scene

        # Apply v4 Muzska89 visual effects (explosion, bw-zoom, rage-red, shake, glitch)
        # BEFORE HyperFrames overlays so title cards & scorecards remain 100% crisp and legible!
        if visual_effect is not VisualEffect.NONE:
            vfx_scene = work_dir / f"scene_vfx_{idx:03d}_{scene.scene_id}.mp4"
            self._apply_visual_effect(
                composited_scene,
                vfx_scene,
                effect=visual_effect,
                hyperframes=hyperframes,
                scene_tag=f"{idx:03d}_{scene.scene_id}",
                scene_duration=total_scene_dur,
                resolution=manifest.resolution,
                fps=manifest.fps,
            )
            composited_scene = vfx_scene

        # Composite HyperFrames overlay ON TOP of B-roll + VFX so typography stays razor sharp.
        if scene.hyper_frame_overlay is not None and scene.hyper_frame_overlay.is_visible:
            overlay_png: Path | None = None
            if use_hyperframes_cli and hyperframes_cli is not None:
                overlay_png = hyperframes_cli.render_hero_overlay(
                    scene.hyper_frame_overlay,
                    work_dir / "overlays" / f"hf_cli_{idx:03d}_{scene.scene_id}.png",
                    work_dir=work_dir / "overlays",
                    resolution=manifest.resolution,
                )
            if overlay_png is None:
                rendered_overlay = hyperframes.render_overlay(
                    scene.hyper_frame_overlay,
                    name=f"overlay_{idx:03d}_{scene.scene_id}",
                    resolution=manifest.resolution,
                )
                overlay_png = rendered_overlay.png_path
            overlay_scene = work_dir / f"scene_comp_{idx:03d}_{scene.scene_id}.mp4"
            self._apply_overlay(
                composited_scene,
                overlay_png,
                overlay_scene,
                spec=scene.hyper_frame_overlay,
                scene_duration=total_scene_dur,
                resolution=manifest.resolution,
                fps=manifest.fps,
            )
            composited_scene = overlay_scene

        # Composite optional selective non-VO editorial footnote (NOT Spanish VO subtitles).
        if scene.editorial_note and scene.editorial_note.strip():
            note_png = hyperframes.render_editorial_note(
                scene.editorial_note,
                name=f"note_{idx:03d}_{scene.scene_id}",
                resolution=manifest.resolution,
            )
            note_scene = work_dir / f"scene_note_{idx:03d}_{scene.scene_id}.mp4"
            self._apply_static_png_overlay(
                composited_scene, note_png, note_scene, duration=min(total_scene_dur, 4.5)
            )
            composited_scene = note_scene

        return _RenderedScene(
            index=idx,
            video_path=composited_scene,
            audio_path=final_wav,
            duration_seconds=total_scene_dur,
            word_timings=scaled_words,
            tts_backend=tts_backend,
            pause_backend=pause_backend,
            transition_in=transition_in,
            visual_effect=visual_effect,
        )

    def _render_in_dir(
        self,
        manifest: MediaPipelineManifest,
        output_path: Path,
        work_dir: Path,
        *,
        smoke: bool,
        warnings: list[str],
    ) -> RenderReport:
        scenes = manifest.scenes[:3] if smoke else manifest.scenes
        broll_pool = self._resolve_broll_pool(scenes, work_dir, smoke=smoke)

        clip_editor = ClipEditor(
            work_dir / "clips",
            footage_pool=broll_pool,
            ffmpeg_bin=self.ffmpeg_bin,
        )
        hyperframes = HyperFramesGenerator(work_dir / "overlays")
        hyperframes_cli = HyperFramesCliRenderer()

        # Pre-assign HyperFrames CLI hero budget strictly <= overlay_policy.max_hero_overlays.
        use_hf_cli_flags: list[bool] = []
        hero_budget_used = 0
        for scene in scenes:
            if (
                not smoke
                and scene.hyper_frame_overlay is not None
                and scene.hyper_frame_overlay.is_visible
                and should_use_hyperframes_cli(
                    scene.hyper_frame_overlay,
                    manifest.overlay_policy,
                    rendered_hero_count=hero_budget_used,
                )
            ):
                use_hf_cli_flags.append(True)
                hero_budget_used += 1
            else:
                use_hf_cli_flags.append(False)

        # For f5-spanish / local-clone / xtts, load model once per batch to keep RAM low & fast.
        presynth_map: dict[int, SynthesisResult] = {}
        eff_provider = self.tts._effective_provider(manifest.voiceover)
        if not smoke and not self.tts.offline_only:
            batch_items = [
                (
                    f"s{idx:03d}",
                    (scene.tts_narration or scene.narration).strip(),
                    work_dir / f"vo_raw_{idx:03d}_{scene.scene_id}.wav",
                )
                for idx, scene in enumerate(scenes)
            ]
            batch_res: dict[str, SynthesisResult] = {}
            if eff_provider == "f5-spanish" and self.tts.f5_spanish_backend.is_available(
                manifest.voiceover.voice_ref, manifest.voiceover.voice_ref_text
            ):
                batch_res = self.tts.f5_spanish_backend.synthesize_batch(
                    batch_items, manifest.voiceover
                )
            elif eff_provider in {"local-clone", "xtts"} and (
                self.tts.local_clone_backend.is_available(manifest.voiceover.voice_ref)
            ):
                batch_res = self.tts.local_clone_backend.synthesize_batch(
                    batch_items, manifest.voiceover
                )
            for idx in range(len(scenes)):
                key = f"s{idx:03d}"
                if key in batch_res:
                    presynth_map[idx] = batch_res[key]

        # Resolve per-scene visual effects, transitions, and intentional breathing gaps.
        resolved_effects: list[VisualEffect] = [resolve_visual_effect(s) for s in scenes]
        resolved_transitions: list[TransitionType] = [
            resolve_transition_in(
                idx, s, scenes[idx - 1] if idx > 0 else None, resolved_effects[idx]
            )
            for idx, s in enumerate(scenes)
        ]

        breath_gaps: list[float] = []
        for idx, scene in enumerate(scenes):
            if idx + 1 >= len(scenes):
                breath_gaps.append(0.0)
            else:
                next_scene = scenes[idx + 1]
                act_changed = (
                    scene.act_number is not None
                    and next_scene.act_number is not None
                    and next_scene.act_number != scene.act_number
                )
                breath_gaps.append(0.65 if act_changed else 0.35)

        worker_count = min(self.max_workers, len(scenes))
        if worker_count > 1:
            with ThreadPoolExecutor(max_workers=worker_count) as pool:
                futures = [
                    pool.submit(
                        self._render_single_scene,
                        idx,
                        scene,
                        manifest,
                        work_dir,
                        clip_editor,
                        hyperframes,
                        smoke=smoke,
                        presynthesized=presynth_map.get(idx),
                        trailing_breath_seconds=breath_gaps[idx],
                        transition_in=resolved_transitions[idx],
                        visual_effect=resolved_effects[idx],
                        use_hyperframes_cli=use_hf_cli_flags[idx],
                        hyperframes_cli=hyperframes_cli,
                    )
                    for idx, scene in enumerate(scenes)
                ]
                rendered_scenes = [f.result() for f in futures]
        else:
            rendered_scenes = [
                self._render_single_scene(
                    idx,
                    scene,
                    manifest,
                    work_dir,
                    clip_editor,
                    hyperframes,
                    smoke=smoke,
                    presynthesized=presynth_map.get(idx),
                    trailing_breath_seconds=breath_gaps[idx],
                    transition_in=resolved_transitions[idx],
                    visual_effect=resolved_effects[idx],
                    use_hyperframes_cli=use_hf_cli_flags[idx],
                    hyperframes_cli=hyperframes_cli,
                )
                for idx, scene in enumerate(scenes)
            ]

        # Ensure strict original scene order before transitions, concat & timeline assembly.
        rendered_scenes.sort(key=lambda rs: rs.index)
        tts_backend = rendered_scenes[-1].tts_backend if rendered_scenes else "unknown"
        pause_backend = rendered_scenes[-1].pause_backend if rendered_scenes else "disabled"

        concat_video = work_dir / "concat_video.mp4"
        concat_audio = work_dir / "concat_vo.wav"
        timeline_words = self._assemble_with_transitions(
            rendered_scenes,
            concat_video,
            concat_audio,
            work_dir=work_dir,
            hyperframes=hyperframes,
            resolution=manifest.resolution,
            fps=manifest.fps,
        )

        # Apply broadcast vocal presence EQ (de-mud 320 Hz, +4 dB @ 3.2 kHz, +2.5 dB @ 6.5 kHz).
        eq_voice = work_dir / "concat_vo_eq.wav"
        apply_vocal_eq(concat_audio, eq_voice, ffmpeg_bin=self.ffmpeg_bin)

        # Mix real stereo Incompetech (or offline fallback) genre-switching music_mood beds.
        master_audio = eq_voice
        has_moods = any(bool(s.music_mood) for s in scenes)
        music_lib = MusicLibrary(ffmpeg_bin=self.ffmpeg_bin, allow_network=not smoke)
        bg_music_path: Path | None = None
        if has_moods:
            mood_wavs: list[Path] = []
            for idx_s, rs in enumerate(rendered_scenes):
                mood = scenes[idx_s].music_mood or "synth-funk"
                m_wav = work_dir / f"bgm_mood_{idx_s:03d}.wav"
                music_lib.get_mood_bed(
                    mood,
                    m_wav,
                    duration_seconds=max(0.6, rs.duration_seconds),
                    seed=f"{manifest.title}_{idx_s}",
                    ace_step_prompt=scenes[idx_s].ace_step_prompt,
                )
                mood_wavs.append(m_wav)
            bg_music_path = work_dir / "genre_switch_bgm.wav"
            self._concat_media(mood_wavs, bg_music_path, is_audio=True)
        else:
            if manifest.audio_mix.background_music_path:
                candidate = Path(manifest.audio_mix.background_music_path)
                if candidate.exists():
                    bg_music_path = candidate
            if bg_music_path is None:
                bg_music_path = generate_background_music(
                    work_dir / "procedural_bgm.wav",
                    duration_seconds=8.0 if smoke else 16.0,
                    seed=manifest.title,
                )

        if bg_music_path.exists():
            master_audio = work_dir / "master_audio.wav"
            self._mix_background_music(
                eq_voice,
                bg_music_path,
                master_audio,
                music_volume_db=manifest.audio_mix.music_volume_db,
                ducking_ratio=manifest.audio_mix.ducking_ratio,
            )

        # Optional reference mastering via `matchering` when MUZSKA_MATCHERING_REF is configured.
        master_audio, _ = apply_optional_matchering(master_audio, work_dir / "master_matched.wav")

        # Generate WhisperX / fallback word-synced captions.
        captions_path: Path | None = None
        captions_backend = "disabled"
        if manifest.captions.enabled and timeline_words:
            cap_artifact = self.captions.generate(
                audio_path=concat_audio,
                fallback_words=timeline_words,
                output_dir=work_dir / "captions",
                config=manifest.captions,
                resolution=manifest.resolution,
                language=manifest.voiceover.language.split("-")[0],
                prefer_fallback=smoke or manifest.captions.engine == "fallback",
            )
            captions_path = (
                cap_artifact.ass_path
                if manifest.captions.format == "ass"
                else cap_artifact.srt_path
            )
            captions_backend = cap_artifact.backend

        # Final H.264 / AAC mux + loudnorm (-14 LUFS) + optional burned-in captions.
        self._mux_final(
            concat_video,
            master_audio,
            output_path,
            captions_path=captions_path,
            burn_in=manifest.captions.burn_in,
            target_lufs=manifest.audio_mix.target_lufs,
        )

        final_captions_out: str | None = None
        if captions_path and captions_path.exists():
            sidecar = output_path.with_suffix(captions_path.suffix)
            shutil.copy2(captions_path, sidecar)
            final_captions_out = str(sidecar)

        width, height, actual_duration = probe_video_stream(output_path)
        mean_db, max_db = measure_audio_loudness(output_path, ffmpeg_bin=self.ffmpeg_bin)

        if not smoke and actual_duration < manifest.min_duration_seconds:
            warnings.append(
                f"Rendered duration ({actual_duration:.1f}s) is below target "
                f"min_duration_seconds ({manifest.min_duration_seconds:.1f}s)"
            )

        return RenderReport(
            job_id=manifest.job_id,
            output_path=str(output_path),
            resolution=manifest.resolution,
            width=width,
            height=height,
            duration_seconds=round(actual_duration, 3),
            scene_count=len(scenes),
            captions_path=final_captions_out,
            tts_backend=tts_backend,
            pause_remover_backend=pause_backend,
            captions_backend=captions_backend,
            mean_volume_db=mean_db,
            max_volume_db=max_db,
            smoke_mode=smoke,
            warnings=warnings,
        )

    def _pad_audio_breath(self, voice_wav: Path, output_wav: Path, pad_seconds: float) -> Path:
        """Append clean silence to the end of a scene WAV for natural breathing room."""
        cmd = [
            self.ffmpeg_bin,
            "-y",
            "-i",
            str(voice_wav),
            "-af",
            f"apad=pad_dur={pad_seconds:.3f}",
            "-ar",
            "44100",
            "-ac",
            "2",
            "-c:a",
            "pcm_s16le",
            str(output_wav),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=60)
        if res.returncode != 0 or not output_wav.exists():
            return voice_wav
        return output_wav

    def _apply_mid_scene_jump_cut(
        self,
        clip_path: Path,
        output_path: Path,
        *,
        scene_duration: float,
        resolution,
    ) -> None:
        """Apply a punchy 1.0x -> 1.12x centered jump cut halfway through scenes > 9s."""
        width, height = resolution.dimensions
        mid = scene_duration / 2.0
        vf = (
            f"scale=w='if(gte(t,{mid:.3f}),trunc({width}*1.12/2)*2,{width})':"
            f"h='if(gte(t,{mid:.3f}),trunc({height}*1.12/2)*2,{height})':eval=frame,"
            f"crop={width}:{height}:x='(iw-{width})/2':y='(ih-{height})/2',format=yuv420p"
        )
        cmd = [
            self.ffmpeg_bin,
            "-y",
            "-i",
            str(clip_path),
            "-vf",
            vf,
            "-an",
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "23",
            str(output_path),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=180)
        if res.returncode != 0:
            shutil.copy2(clip_path, output_path)

    def _apply_zoom_cut_entry(
        self,
        clip_path: Path,
        output_path: Path,
        *,
        resolution,
    ) -> None:
        """Apply a snappy 0.20s 1.16x -> 1.0x zoom-punch entry for `zoom-cut` transitions."""
        width, height = resolution.dimensions
        zoom_expr = "1+0.16*max(0,1-t/0.20)"
        vf = (
            f"scale=w='trunc({width}*({zoom_expr})/2)*2':"
            f"h='trunc({height}*({zoom_expr})/2)*2':eval=frame,"
            f"crop={width}:{height}:x='(iw-{width})/2':y='(ih-{height})/2',format=yuv420p"
        )
        cmd = [
            self.ffmpeg_bin,
            "-y",
            "-i",
            str(clip_path),
            "-vf",
            vf,
            "-an",
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "23",
            str(output_path),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=180)
        if res.returncode != 0:
            shutil.copy2(clip_path, output_path)

    def _apply_visual_effect(
        self,
        clip_path: Path,
        output_path: Path,
        *,
        effect: VisualEffect,
        hyperframes: HyperFramesGenerator,
        scene_tag: str,
        scene_duration: float,
        resolution,
        fps: int,
    ) -> None:
        """Apply Muzska89 visual effects (explosion, bw-zoom, rage-red, shake, glitch)."""
        width, height = resolution.dimensions

        if effect is VisualEffect.EXPLOSION:
            seq_dir = hyperframes.render_explosion_frames(
                name=f"exp_seq_{scene_tag}",
                resolution=resolution,
                num_frames=22,
            )
            pad_w, pad_h = width + 64, height + 36
            shake_dur = 0.72
            shake_x = f"if(lt(t,{shake_dur:.2f}),32+22*sin(68*t),32)"
            shake_y = f"if(lt(t,{shake_dur:.2f}),18+14*cos(76*t),18)"
            filter_complex = (
                f"[0:v]scale={pad_w}:{pad_h},crop={width}:{height}:x='{shake_x}':y='{shake_y}'[shaken];"
                f"[1:v]scale={width}:{height},format=rgba[exp];"
                f"[shaken][exp]overlay=0:0:eof_action=pass,format=yuv420p[vout]"
            )
            cmd = [
                self.ffmpeg_bin,
                "-y",
                "-i",
                str(clip_path),
                "-framerate",
                str(fps),
                "-i",
                str(seq_dir / "frame_%03d.png"),
                "-filter_complex",
                filter_complex,
                "-map",
                "[vout]",
                "-an",
                "-c:v",
                "libx264",
                "-preset",
                "veryfast",
                "-crf",
                "23",
                str(output_path),
            ]
        elif effect is VisualEffect.BW_ZOOM:
            dur = max(1.0, scene_duration)
            zoom_expr = f"1+0.15*min(1,t/{dur:.3f})"
            vf = (
                f"hue=s=0,scale=w='trunc({width}*({zoom_expr})/2)*2':"
                f"h='trunc({height}*({zoom_expr})/2)*2':eval=frame,"
                f"crop={width}:{height}:x='(iw-{width})/2':y='(ih-{height})/2',"
                f"vignette=PI/3.2,format=yuv420p"
            )
            cmd = [
                self.ffmpeg_bin,
                "-y",
                "-i",
                str(clip_path),
                "-vf",
                vf,
                "-an",
                "-c:v",
                "libx264",
                "-preset",
                "veryfast",
                "-crf",
                "23",
                str(output_path),
            ]
        elif effect is VisualEffect.RAGE_RED:
            pad_w, pad_h = width + 56, height + 32
            vf = (
                f"colorchannelmixer=rr=1.35:gg=0.62:bb=0.62,"
                f"scale={pad_w}:{pad_h},"
                f"crop={width}:{height}:x='28+18*sin(75*t)':y='16+12*cos(83*t)',"
                f"format=yuv420p"
            )
            cmd = [
                self.ffmpeg_bin,
                "-y",
                "-i",
                str(clip_path),
                "-vf",
                vf,
                "-an",
                "-c:v",
                "libx264",
                "-preset",
                "veryfast",
                "-crf",
                "23",
                str(output_path),
            ]
        elif effect is VisualEffect.GLITCH:
            pad_w, pad_h = width + 40, height + 20
            vf = (
                f"rgbashift=rh=8:bh=-8,"
                f"scale={pad_w}:{pad_h},"
                f"crop={width}:{height}:x='if(lt(t,0.65),20+16*sin(90*t),20)':y='10',"
                f"format=yuv420p"
            )
            cmd = [
                self.ffmpeg_bin,
                "-y",
                "-i",
                str(clip_path),
                "-vf",
                vf,
                "-an",
                "-c:v",
                "libx264",
                "-preset",
                "veryfast",
                "-crf",
                "23",
                str(output_path),
            ]
        else:  # SHAKE (overscan 2020x1136 on 1080p -> zero raw edge pixels ever exposed!)
            pad_w, pad_h = width + 100, height + 56
            vf = (
                f"scale={pad_w}:{pad_h},"
                f"crop={width}:{height}:x='if(lt(t,0.50),50+20*sin(55*t),50)':"
                f"y='if(lt(t,0.50),28+14*cos(43*t),28)',format=yuv420p"
            )
            cmd = [
                self.ffmpeg_bin,
                "-y",
                "-i",
                str(clip_path),
                "-vf",
                vf,
                "-an",
                "-c:v",
                "libx264",
                "-preset",
                "veryfast",
                "-crf",
                "23",
                str(output_path),
            ]

        res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=180)
        if res.returncode != 0:
            shutil.copy2(clip_path, output_path)

    def _build_transition_bumper(
        self,
        transition: TransitionType,
        *,
        work_dir: Path,
        hyperframes: HyperFramesGenerator,
        resolution,
        fps: int,
        tag: str,
    ) -> tuple[Path, Path, float] | None:
        """Build an actual SMPTE color-bars + beep or TV static snow + zap bumper clip."""
        width, height = resolution.dimensions
        if transition is TransitionType.SMPTE_CUT:
            dur = 0.32
            bars_png = hyperframes.render_smpte_bars(name=f"smpte_{tag}", resolution=resolution)
            vid_out = work_dir / f"bumper_smpte_{tag}.mp4"
            aud_raw = work_dir / f"bumper_beep_raw_{tag}.wav"
            aud_out = work_dir / f"bumper_beep_{tag}.wav"
            synthesize_sfx_cue("smpte-beep", aud_raw)
            subprocess.run(
                [
                    self.ffmpeg_bin,
                    "-y",
                    "-loop",
                    "1",
                    "-framerate",
                    str(fps),
                    "-i",
                    str(bars_png),
                    "-t",
                    f"{dur:.3f}",
                    "-vf",
                    f"scale={width}:{height},format=yuv420p",
                    "-an",
                    "-c:v",
                    "libx264",
                    "-preset",
                    "ultrafast",
                    "-crf",
                    "22",
                    str(vid_out),
                ],
                capture_output=True,
                text=True,
                check=False,
                timeout=60,
            )
            subprocess.run(
                [
                    self.ffmpeg_bin,
                    "-y",
                    "-i",
                    str(aud_raw),
                    "-t",
                    f"{dur:.3f}",
                    "-af",
                    "volume=-5dB",
                    "-ar",
                    "44100",
                    "-ac",
                    "2",
                    "-c:a",
                    "pcm_s16le",
                    str(aud_out),
                ],
                capture_output=True,
                text=True,
                check=False,
                timeout=60,
            )
            if vid_out.exists() and aud_out.exists():
                return (vid_out, aud_out, dur)
            return None

        if transition is TransitionType.STATIC_GLITCH:
            dur = 0.25
            static_dir = hyperframes.render_static_frames(
                name=f"static_{tag}", resolution=resolution, num_frames=8
            )
            vid_out = work_dir / f"bumper_static_{tag}.mp4"
            aud_raw = work_dir / f"bumper_zap_raw_{tag}.wav"
            aud_out = work_dir / f"bumper_zap_{tag}.wav"
            synthesize_sfx_cue("static-zap", aud_raw)
            subprocess.run(
                [
                    self.ffmpeg_bin,
                    "-y",
                    "-framerate",
                    str(fps),
                    "-i",
                    str(static_dir / "frame_%03d.png"),
                    "-t",
                    f"{dur:.3f}",
                    "-vf",
                    f"scale={width}:{height},format=yuv420p",
                    "-an",
                    "-c:v",
                    "libx264",
                    "-preset",
                    "ultrafast",
                    "-crf",
                    "22",
                    str(vid_out),
                ],
                capture_output=True,
                text=True,
                check=False,
                timeout=60,
            )
            subprocess.run(
                [
                    self.ffmpeg_bin,
                    "-y",
                    "-i",
                    str(aud_raw),
                    "-t",
                    f"{dur:.3f}",
                    "-af",
                    "volume=-4dB",
                    "-ar",
                    "44100",
                    "-ac",
                    "2",
                    "-c:a",
                    "pcm_s16le",
                    str(aud_out),
                ],
                capture_output=True,
                text=True,
                check=False,
                timeout=60,
            )
            if vid_out.exists() and aud_out.exists():
                return (vid_out, aud_out, dur)
            return None

        return None

    def _xfade_pair(
        self,
        vid_a: Path,
        aud_a: Path,
        dur_a: float,
        vid_b: Path,
        aud_b: Path,
        *,
        xfade_name: str,
        xfade_dur: float,
        out_vid: Path,
        out_aud: Path,
    ) -> bool:
        """Join two consecutive clips with FFmpeg `xfade` + matching `acrossfade`."""
        offset = max(0.1, dur_a - xfade_dur)
        v_res = subprocess.run(
            [
                self.ffmpeg_bin,
                "-y",
                "-i",
                str(vid_a),
                "-i",
                str(vid_b),
                "-filter_complex",
                f"[0:v][1:v]xfade=transition={xfade_name}:duration={xfade_dur:.3f}:offset={offset:.3f},format=yuv420p[vout]",
                "-map",
                "[vout]",
                "-an",
                "-c:v",
                "libx264",
                "-preset",
                "veryfast",
                "-crf",
                "23",
                str(out_vid),
            ],
            capture_output=True,
            text=True,
            check=False,
            timeout=180,
        )
        a_res = subprocess.run(
            [
                self.ffmpeg_bin,
                "-y",
                "-i",
                str(aud_a),
                "-i",
                str(aud_b),
                "-filter_complex",
                f"[0:a][1:a]acrossfade=d={xfade_dur:.3f}:c1=tri:c2=tri[aout]",
                "-map",
                "[aout]",
                "-ar",
                "44100",
                "-ac",
                "2",
                "-c:a",
                "pcm_s16le",
                str(out_aud),
            ],
            capture_output=True,
            text=True,
            check=False,
            timeout=120,
        )
        return (
            v_res.returncode == 0
            and a_res.returncode == 0
            and out_vid.exists()
            and out_aud.exists()
        )

    def _assemble_with_transitions(
        self,
        rendered_scenes: list[_RenderedScene],
        out_video: Path,
        out_audio: Path,
        *,
        work_dir: Path,
        hyperframes: HyperFramesGenerator,
        resolution,
        fps: int,
    ) -> list[WordTimestamp]:
        """Assemble scenes with real SMPTE/static bumpers and FFmpeg xfade transitions."""
        segments_v: list[Path] = []
        segments_a: list[Path] = []
        segments_d: list[float] = []
        timeline_words: list[WordTimestamp] = []
        cursor = 0.0

        for idx, rs in enumerate(rendered_scenes):
            if idx > 0 and rs.transition_in in {
                TransitionType.SMPTE_CUT,
                TransitionType.STATIC_GLITCH,
            }:
                bumper = self._build_transition_bumper(
                    rs.transition_in,
                    work_dir=work_dir,
                    hyperframes=hyperframes,
                    resolution=resolution,
                    fps=fps,
                    tag=f"{idx:03d}",
                )
                if bumper is not None:
                    b_vid, b_aud, b_dur = bumper
                    segments_v.append(b_vid)
                    segments_a.append(b_aud)
                    segments_d.append(b_dur)
                    cursor += b_dur

            elif (
                idx > 0
                and segments_v
                and rs.transition_in in {TransitionType.WHIP_PAN, TransitionType.FLASH_WHITE}
                and segments_d[-1] >= 0.7
                and rs.duration_seconds >= 0.7
            ):
                xfade_name = (
                    "smoothleft" if rs.transition_in is TransitionType.WHIP_PAN else "fadewhite"
                )
                xfade_dur = 0.22
                merged_v = work_dir / f"xfade_v_{idx:03d}.mp4"
                merged_a = work_dir / f"xfade_a_{idx:03d}.wav"
                ok = self._xfade_pair(
                    segments_v[-1],
                    segments_a[-1],
                    segments_d[-1],
                    rs.video_path,
                    rs.audio_path,
                    xfade_name=xfade_name,
                    xfade_dur=xfade_dur,
                    out_vid=merged_v,
                    out_aud=merged_a,
                )
                if ok:
                    cursor = max(0.0, cursor - xfade_dur)
                    for w in rs.word_timings:
                        timeline_words.append(
                            WordTimestamp(
                                word=w.word,
                                start=round(cursor + w.start, 3),
                                end=round(cursor + w.end, 3),
                                confidence=w.confidence,
                            )
                        )
                    segments_v[-1] = merged_v
                    segments_a[-1] = merged_a
                    segments_d[-1] = segments_d[-1] + rs.duration_seconds - xfade_dur
                    cursor += rs.duration_seconds
                    continue

            for w in rs.word_timings:
                timeline_words.append(
                    WordTimestamp(
                        word=w.word,
                        start=round(cursor + w.start, 3),
                        end=round(cursor + w.end, 3),
                        confidence=w.confidence,
                    )
                )
            segments_v.append(rs.video_path)
            segments_a.append(rs.audio_path)
            segments_d.append(rs.duration_seconds)
            cursor += rs.duration_seconds

        self._concat_media(segments_v, out_video, is_audio=False)
        self._concat_media(segments_a, out_audio, is_audio=True)
        return timeline_words

    def _apply_explosive_impact(
        self,
        clip_path: Path,
        flash_png: Path,
        output_path: Path,
        *,
        resolution,
        impact_duration: float = 0.35,
    ) -> None:
        """Composite a brief explosive radial flash + micro camera-shake punch at scene start."""
        width, height = resolution.dimensions
        # Overscale by ~4% during the first `impact_duration` seconds so sinusoidal crop shake
        # never exposes black edges, then overlay the radial flash PNG for `impact_duration`.
        pad_w = width + 48
        pad_h = height + 28
        shake_x = f"if(lt(t,{impact_duration:.2f}),24+16*sin(65*t),24)"
        shake_y = f"if(lt(t,{impact_duration:.2f}),14+10*cos(72*t),14)"
        filter_complex = (
            f"[0:v]scale={pad_w}:{pad_h},crop={width}:{height}:x='{shake_x}':y='{shake_y}'[shaken];"
            f"[shaken][1:v]overlay=0:0:enable='between(t,0,{impact_duration:.2f})'[vout]"
        )
        cmd = [
            self.ffmpeg_bin,
            "-y",
            "-i",
            str(clip_path),
            "-i",
            str(flash_png),
            "-filter_complex",
            filter_complex,
            "-map",
            "[vout]",
            "-an",
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "23",
            "-pix_fmt",
            "yuv420p",
            str(output_path),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=180)
        if res.returncode != 0:
            shutil.copy2(clip_path, output_path)

    def _mix_scene_sfx(self, voice_wav: Path, sfx_wav: Path, output_wav: Path) -> Path:
        """Blend a procedural SFX stinger at scene entry (-7 dB relative to narration)."""
        filter_complex = (
            "[1:a]volume=-7dB[sfx];[0:a][sfx]amix=inputs=2:duration=first:normalize=0[aout]"
        )
        cmd = [
            self.ffmpeg_bin,
            "-y",
            "-i",
            str(voice_wav),
            "-i",
            str(sfx_wav),
            "-filter_complex",
            filter_complex,
            "-map",
            "[aout]",
            "-ar",
            "44100",
            "-ac",
            "2",
            "-c:a",
            "pcm_s16le",
            str(output_wav),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=60)
        if res.returncode != 0 or not output_wav.exists():
            return voice_wav
        return output_wav

    def _apply_static_png_overlay(
        self,
        clip_path: Path,
        png_path: Path,
        output_path: Path,
        *,
        duration: float,
    ) -> None:
        cmd = [
            self.ffmpeg_bin,
            "-y",
            "-i",
            str(clip_path),
            "-i",
            str(png_path),
            "-filter_complex",
            f"[0:v][1:v]overlay=0:0:enable='between(t,0,{duration:.3f})'[vout]",
            "-map",
            "[vout]",
            "-an",
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "23",
            "-pix_fmt",
            "yuv420p",
            str(output_path),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=120)
        if res.returncode != 0:
            shutil.copy2(clip_path, output_path)

    def _apply_overlay(
        self,
        clip_path: Path,
        overlay_png: Path,
        output_path: Path,
        *,
        spec,
        scene_duration: float,
        resolution,
        fps: int,
    ) -> None:
        width, height = resolution.dimensions
        start = min(spec.start_offset_seconds, max(0.0, scene_duration - 0.1))
        max_dur = max(0.8, scene_duration - 0.5)
        end = min(scene_duration, start + min(spec.duration_seconds, max_dur))
        filter_complex = build_overlay_filter_complex(
            spec.motion,
            start,
            end,
            width=width,
            height=height,
            fps=fps,
        )
        cmd = [
            self.ffmpeg_bin,
            "-y",
            "-i",
            str(clip_path),
            "-i",
            str(overlay_png),
            "-filter_complex",
            filter_complex,
            "-map",
            "[vout]",
            "-an",
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "23",
            "-pix_fmt",
            "yuv420p",
            str(output_path),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=180)
        if res.returncode != 0:
            raise RuntimeError(f"HyperFrames overlay compositing failed: {res.stderr.strip()}")

    def _concat_media(self, paths: list[Path], output_path: Path, *, is_audio: bool) -> None:
        if len(paths) == 1:
            shutil.copy2(paths[0], output_path)
            return
        concat_list = output_path.with_suffix(".concat.txt")
        lines = [
            f"file '{str(p).replace(chr(39), chr(39) + chr(92) + chr(39) + chr(39))}'"
            for p in paths
        ]
        concat_list.write_text("\n".join(lines) + "\n", encoding="utf-8")
        cmd = [
            self.ffmpeg_bin,
            "-y",
            "-f",
            "concat",
            "-safe",
            "0",
            "-i",
            str(concat_list),
        ]
        if is_audio:
            cmd.extend(["-ar", "44100", "-ac", "2", "-c:a", "pcm_s16le"])
        else:
            cmd.extend(["-c", "copy"])
        cmd.append(str(output_path))
        res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=180)
        if res.returncode != 0:
            raise RuntimeError(f"FFmpeg concat failed: {res.stderr.strip()}")

    def _mix_diegetic_game_audio(
        self,
        voice_wav: Path,
        video_with_audio: Path,
        output_wav: Path,
        *,
        game_volume_db: float = -19.0,
    ) -> Path:
        """Mix real gameplay audio under narration with fast sidechain ducking."""
        filter_complex = (
            f"[1:a]aformat=sample_rates=44100:channel_layouts=stereo,"
            f"highpass=f=70,volume={game_volume_db:.1f}dB[game];"
            f"[0:a]asplit=2[vo_main][vo_sc];"
            f"[game][vo_sc]sidechaincompress=threshold=0.025:ratio=5.0:attack=20:release=220[ducked];"
            f"[vo_main][ducked]amix=inputs=2:duration=first:normalize=0[aout]"
        )
        cmd = [
            self.ffmpeg_bin,
            "-y",
            "-i",
            str(voice_wav),
            "-i",
            str(video_with_audio),
            "-filter_complex",
            filter_complex,
            "-map",
            "[aout]",
            "-ar",
            "44100",
            "-ac",
            "2",
            "-c:a",
            "pcm_s16le",
            str(output_wav),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=90)
        if res.returncode != 0 or not output_wav.exists():
            return voice_wav
        return output_wav

    def _mix_background_music(
        self,
        voice_wav: Path,
        music_path: Path,
        output_wav: Path,
        *,
        music_volume_db: float,
        ducking_ratio: float,
    ) -> None:
        vo_dur = probe_audio_duration(voice_wav)
        effective_vol = min(-11.0, music_volume_db + 4.0)
        bg_chain = build_bgm_stereo_filter(effective_vol, vo_dur)
        filter_complex = (
            f"[1:a]{bg_chain}[bg];"
            f"[0:a]asplit=2[vo_main][vo_sc];"
            f"[bg][vo_sc]sidechaincompress=threshold=0.025:ratio={max(ducking_ratio, 5.5):.1f}:"
            f"attack=20:release=180[ducked];"
            f"[vo_main][ducked]amix=inputs=2:duration=first:dropout_transition=2:normalize=0[aout]"
        )
        cmd = [
            self.ffmpeg_bin,
            "-y",
            "-i",
            str(voice_wav),
            "-i",
            str(music_path),
            "-filter_complex",
            filter_complex,
            "-map",
            "[aout]",
            "-ar",
            "44100",
            "-ac",
            "2",
            "-c:a",
            "pcm_s16le",
            str(output_wav),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=180)
        if res.returncode != 0:
            shutil.copy2(voice_wav, output_wav)

    def _mux_final(
        self,
        video_path: Path,
        audio_path: Path,
        output_path: Path,
        *,
        captions_path: Path | None,
        burn_in: bool,
        target_lufs: float = -12.0,
    ) -> None:
        af_loudnorm = measure_two_pass_loudnorm_filter(
            audio_path,
            target_i=target_lufs,
            target_tp=-1.0,
            target_lra=11.0,
            ffmpeg_bin=self.ffmpeg_bin,
        )
        cmd = [
            self.ffmpeg_bin,
            "-y",
            "-i",
            str(video_path),
            "-i",
            str(audio_path),
        ]
        if captions_path and captions_path.exists() and burn_in:
            escaped = _escape_ffmpeg_filter_path(captions_path)
            vf = (
                f"ass='{escaped}'"
                if captions_path.suffix.lower() == ".ass"
                else f"subtitles='{escaped}'"
            )
            cmd.extend(
                [
                    "-vf",
                    vf,
                    "-af",
                    af_loudnorm,
                    "-map",
                    "0:v:0",
                    "-map",
                    "1:a:0",
                    "-c:v",
                    "libx264",
                    "-preset",
                    "veryfast",
                    "-crf",
                    "21",
                    "-pix_fmt",
                    "yuv420p",
                    "-c:a",
                    "aac",
                    "-ar",
                    "48000",
                    "-b:a",
                    "192k",
                    "-movflags",
                    "+faststart",
                    "-shortest",
                    str(output_path),
                ]
            )
        else:
            cmd.extend(
                [
                    "-af",
                    af_loudnorm,
                    "-map",
                    "0:v:0",
                    "-map",
                    "1:a:0",
                    "-c:v",
                    "copy",
                    "-c:a",
                    "aac",
                    "-ar",
                    "48000",
                    "-b:a",
                    "192k",
                    "-movflags",
                    "+faststart",
                    "-shortest",
                    str(output_path),
                ]
            )

        res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=300)
        if res.returncode != 0:
            if captions_path and burn_in:
                self._mux_final(
                    video_path,
                    audio_path,
                    output_path,
                    captions_path=captions_path,
                    burn_in=False,
                    target_lufs=target_lufs,
                )
                return
            raise RuntimeError(f"Final FFmpeg mux failed: {res.stderr.strip()}")
