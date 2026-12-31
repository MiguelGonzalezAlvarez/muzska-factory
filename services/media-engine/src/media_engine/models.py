"""Pydantic v2 schemas for the Muzska89 Media Production Engine.

Designed for 100% interoperability with `@muzska/contracts` (`MediaPipelineManifestSchema`),
accepting both exact TypeScript camelCase contracts and Pythonic snake_case inputs.
"""

from __future__ import annotations

from enum import StrEnum
from typing import Any, Literal

from pydantic import AliasChoices, BaseModel, ConfigDict, Field, model_validator
from pydantic.alias_generators import to_camel


class CamelModel(BaseModel):
    """Base schema accepting both camelCase and snake_case keys."""

    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        extra="ignore",
    )


class Resolution(StrEnum):
    """Supported output video resolutions."""

    HD_1080P = "1080p"
    UHD_4K = "4k"

    @property
    def dimensions(self) -> tuple[int, int]:
        if self is Resolution.UHD_4K:
            return (3840, 2160)
        return (1920, 1080)


class OverlayKind(StrEnum):
    """HyperFrames overlay card types."""

    INTRO_CARD = "intro_card"
    CHAPTER_TITLE = "chapter_title"
    SARCASTIC_POPUP = "sarcastic_popup"
    SCORECARD = "scorecard"
    LOWER_THIRD = "lower_third"
    PUNCHLINE_CARD = "punchline_card"
    RECEIPT_CARD = "receipt_card"
    VISION_SIDEBAR = "vision_sidebar"
    NONE = "none"


class KeyframeMotion(StrEnum):
    """HyperFrames motion presets for FFmpeg filtergraphs."""

    NONE = "none"
    ZOOM_IN = "zoom_in"
    PUNCH_ZOOM = "punch_zoom"
    SHAKE = "shake"
    SLIDE_UP = "slide_up"


class TransitionType(StrEnum):
    """Muzska89 scene-to-scene transition types."""

    HARD_CUT = "hard-cut"
    SMPTE_CUT = "smpte-cut"
    STATIC_GLITCH = "static-glitch"
    WHIP_PAN = "whip-pan"
    FLASH_WHITE = "flash-white"
    ZOOM_CUT = "zoom-cut"


class VisualEffect(StrEnum):
    """Muzska89 per-scene visual effects."""

    NONE = "none"
    EXPLOSION = "explosion"
    BW_ZOOM = "bw-zoom"
    RAGE_RED = "rage-red"
    SHAKE = "shake"
    GLITCH = "glitch"


class EmotionRef(StrEnum):
    """Vocal delivery emotion tags for multi-reference F5-Spanish voice routing."""

    CALM = "calm"
    SARCASTIC = "sarcastic"
    HYPE = "hype"
    RANT = "rant"
    WHISPER = "whisper"
    DEADPAN = "deadpan"


class ShotBeat(CamelModel):
    """Sub-scene fast-cut shot specification (3-5s per beat for 8-16 CPM pacing)."""

    query: str = Field(min_length=1)
    duration_seconds: float = Field(gt=0.0)
    purpose: str | None = None


class DiagramSpec(CamelModel):
    """Grounded data-chart specification for essay-mode diagrams (requires sourceUrl)."""

    kind: Literal["timeline", "comparison-bar", "pacing-curve"]
    title: str = Field(min_length=1)
    labels: list[str] = Field(min_length=2)
    values: list[float] = Field(min_length=2)
    source_url: str = Field(
        min_length=8,
        validation_alias=AliasChoices("source_url", "sourceUrl"),
    )


_TS_OVERLAY_TYPE_MAP: dict[str, OverlayKind] = {
    "title-card": OverlayKind.INTRO_CARD,
    "chapter-banner": OverlayKind.CHAPTER_TITLE,
    "sarcastic-popup": OverlayKind.SARCASTIC_POPUP,
    "scorecard": OverlayKind.SCORECARD,
    "callback-meme": OverlayKind.LOWER_THIRD,
    "punchline-card": OverlayKind.PUNCHLINE_CARD,
    "receipt-card": OverlayKind.RECEIPT_CARD,
    "vision-sidebar": OverlayKind.VISION_SIDEBAR,
    "none": OverlayKind.NONE,
}

_TS_ANIMATION_MAP: dict[str, KeyframeMotion] = {
    "zoom": KeyframeMotion.ZOOM_IN,
    "pop": KeyframeMotion.PUNCH_ZOOM,
    "shake": KeyframeMotion.SHAKE,
    "slide": KeyframeMotion.SLIDE_UP,
    "none": KeyframeMotion.NONE,
}


HyperFramesTemplateId = Literal[
    "receipt-reveal",
    "scorecard-stamp",
    "callout-arrow",
    "essay-timeline",
    "ps2-gag",
]


class OverlayRenderPolicy(CamelModel):
    """CPU-safe rendering policy capping expensive HyperFrames CLI hero overlays."""

    engine: Literal["auto", "hyperframes", "pillow"] = "auto"
    max_hero_overlays: int = Field(default=8, ge=0, le=12)


class HyperFrameOverlaySpec(CamelModel):
    """Specification for a HyperFrames motion graphic or title card.

    Accepts both `@muzska/contracts` shape (`type`, `text`, `subtext`, `animation`)
    and native Python shape (`kind`, `title`, `subtitle`, `motion`).
    """

    kind: OverlayKind = Field(
        default=OverlayKind.SARCASTIC_POPUP,
        validation_alias=AliasChoices("kind", "type"),
    )
    title: str = Field(
        default="",
        max_length=160,
        validation_alias=AliasChoices("title", "text"),
    )
    subtitle: str | None = Field(
        default=None,
        max_length=240,
        validation_alias=AliasChoices("subtitle", "subtext"),
    )
    badge: str | None = Field(default=None, max_length=60)
    score: str | None = Field(default=None, max_length=96)
    accent_color: str = Field(default="#E63946", pattern=r"^#[0-9A-Fa-f]{6}$")
    engine: Literal["auto", "hyperframes", "pillow"] | None = None
    template_id: HyperFramesTemplateId | None = Field(
        default=None,
        validation_alias=AliasChoices("template_id", "templateId"),
    )
    motion: KeyframeMotion = Field(
        default=KeyframeMotion.PUNCH_ZOOM,
        validation_alias=AliasChoices("motion", "animation"),
    )
    start_offset_seconds: float = Field(default=0.0, ge=0.0)
    duration_seconds: float = Field(default=4.5, gt=0.0)

    @model_validator(mode="before")
    @classmethod
    def _normalize_ts_enums(cls, data: Any) -> Any:
        if not isinstance(data, dict):
            return data
        copied = dict(data)
        raw_kind = copied.get("kind", copied.get("type"))
        if isinstance(raw_kind, str) and raw_kind in _TS_OVERLAY_TYPE_MAP:
            copied["kind"] = _TS_OVERLAY_TYPE_MAP[raw_kind]
            copied.pop("type", None)
        raw_motion = copied.get("motion", copied.get("animation"))
        if isinstance(raw_motion, str) and raw_motion in _TS_ANIMATION_MAP:
            copied["motion"] = _TS_ANIMATION_MAP[raw_motion]
            copied.pop("animation", None)
        return copied

    @property
    def is_visible(self) -> bool:
        return self.kind is not OverlayKind.NONE and bool(self.title.strip())


class VoiceoverConfig(CamelModel):
    """Pluggable TTS voiceover configuration."""

    provider: Literal[
        "auto",
        "f5-spanish",
        "local-clone",
        "xtts",
        "voicebox",
        "edge-tts",
        "elevenlabs",
        "gemini",
        "offline",
        "fallback",
    ] = "auto"
    voice: str = "es-ES-AlvaroNeural"
    voice_ref: str | None = Field(
        default=None,
        validation_alias=AliasChoices(
            "voice_ref", "voiceRef", "reference_audio_path", "referenceAudioPath"
        ),
    )
    voice_ref_text: str | None = Field(
        default=None,
        validation_alias=AliasChoices(
            "voice_ref_text", "voiceRefText", "reference_text", "referenceText"
        ),
    )
    language: str = "es-ES"
    rate: str = "+6%"
    pitch: str = "+0Hz"
    target_wpm: int = Field(default=165, ge=80, le=260)
    remove_pauses: bool = True
    max_pause_ms: int = Field(default=2500, ge=50, le=5000)


class CaptionConfig(CamelModel):
    """WhisperX / subtitle generation configuration (disabled by default; opt-in only)."""

    enabled: bool = False
    engine: Literal["whisperx", "fallback"] = "whisperx"
    format: Literal["ass", "srt"] = "ass"
    burn_in: bool = False
    highlight_color: str = "&H0000D7FF"  # ASS BGR gold/yellow highlight
    max_words_per_line: int = Field(default=6, ge=1, le=14)
    font_name: str = "DejaVu Sans"
    font_size: int = Field(default=54, ge=18, le=120)


class AudioMixConfig(CamelModel):
    """Audio mastering & background music ducking configuration."""

    background_music_path: str | None = None
    music_volume_db: float = Field(
        default=-18.0,
        validation_alias=AliasChoices(
            "music_volume_db", "musicVolumeDb", "ducking_db", "duckingDb"
        ),
    )
    ducking_ratio: float = Field(default=4.0, ge=1.0, le=20.0)
    target_lufs: float = Field(
        default=-12.0,
        validation_alias=AliasChoices(
            "target_lufs", "targetLufs", "normalize_lufs", "normalizeLufs"
        ),
    )
    remove_pauses: bool = True
    pause_margin_seconds: float = Field(default=0.22, ge=0.0, le=1.0)
    silence_threshold: float = Field(default=0.025, ge=0.005, le=0.5)


class SceneSpec(CamelModel):
    """Single scene in a Muzska89 'Poniendo a Parir' video manifest."""

    scene_id: str = Field(min_length=1)
    act: str = "Acto I"
    act_number: int | None = None
    narration: str = Field(min_length=1)
    tts_narration: str | None = Field(
        default=None,
        validation_alias=AliasChoices("tts_narration", "ttsNarration"),
    )
    estimated_seconds: float = Field(default=15.0, gt=0.0)
    visual_cue: str = ""
    b_roll_query: str = ""
    b_roll_path: str | None = None
    sfx_cue: str | None = None
    music_mood: str | None = Field(
        default=None,
        validation_alias=AliasChoices("music_mood", "musicMood"),
    )
    editorial_note: str | None = Field(
        default=None,
        validation_alias=AliasChoices("editorial_note", "editorialNote"),
    )
    emotion_ref: EmotionRef | None = Field(
        default=None,
        validation_alias=AliasChoices("emotion_ref", "emotionRef"),
    )
    shot_beats: list[ShotBeat] = Field(
        default_factory=list,
        validation_alias=AliasChoices("shot_beats", "shotBeats"),
    )
    receipt_source_url: str | None = Field(
        default=None,
        validation_alias=AliasChoices("receipt_source_url", "receiptSourceUrl"),
    )
    censor_beep_at_end: bool = Field(
        default=False,
        validation_alias=AliasChoices("censor_beep_at_end", "censorBeepAtEnd"),
    )
    short_clip_candidate: bool = Field(
        default=False,
        validation_alias=AliasChoices("short_clip_candidate", "shortClipCandidate"),
    )
    diagram_spec: DiagramSpec | None = Field(
        default=None,
        validation_alias=AliasChoices("diagram_spec", "diagramSpec"),
    )
    ace_step_prompt: str | None = Field(
        default=None,
        validation_alias=AliasChoices("ace_step_prompt", "aceStepPrompt"),
    )
    pacing_note: str | None = None
    transition_in: TransitionType | None = Field(
        default=None,
        validation_alias=AliasChoices("transition_in", "transitionIn"),
    )
    visual_effect: VisualEffect | None = Field(
        default=None,
        validation_alias=AliasChoices("visual_effect", "visualEffect"),
    )
    hyper_frame_overlay: HyperFrameOverlaySpec | None = None


class MediaPipelineManifest(CamelModel):
    """Top-level manifest passed from `@muzska/factory` to `services/media-engine`."""

    job_id: str = Field(min_length=1)
    title: str = Field(min_length=1)
    media_type: Literal["videogame", "series", "movie"] = "videogame"
    resolution: Resolution = Resolution.HD_1080P
    fps: int = Field(default=30, ge=24, le=60)
    min_duration_seconds: float = Field(
        default=720.0,
        ge=1.0,
        validation_alias=AliasChoices(
            "min_duration_seconds",
            "minDurationSeconds",
            "target_duration_seconds",
            "targetDurationSeconds",
        ),
    )
    smoke_mode: bool = False
    output_path: str | None = None
    style_tag: str = "@champion"
    voiceover: VoiceoverConfig = Field(default_factory=VoiceoverConfig)
    captions: CaptionConfig = Field(default_factory=CaptionConfig)
    audio_mix: AudioMixConfig = Field(
        default_factory=AudioMixConfig,
        validation_alias=AliasChoices("audio_mix", "audioMix", "audio"),
    )
    overlay_policy: OverlayRenderPolicy = Field(
        default_factory=OverlayRenderPolicy,
        validation_alias=AliasChoices("overlay_policy", "overlayPolicy"),
    )
    scenes: list[SceneSpec] = Field(min_length=1)
    research_metadata: dict[str, Any] = Field(default_factory=dict)


class WordTimestamp(CamelModel):
    """Word-level timestamp produced by WhisperX or TTS alignment."""

    word: str
    start: float = Field(ge=0.0)
    end: float = Field(ge=0.0)
    confidence: float = Field(default=1.0, ge=0.0, le=1.0)


class TranscriptSegment(CamelModel):
    """Timed transcript segment from faster-whisper or fallback."""

    start: float = Field(ge=0.0)
    end: float = Field(ge=0.0)
    text: str
    words: list[WordTimestamp] = Field(default_factory=list)


class TranscriptResult(CamelModel):
    """Structured transcription result for reference style study."""

    source_path: str
    language: str = "es"
    backend: str
    duration_seconds: float = 0.0
    segments: list[TranscriptSegment] = Field(default_factory=list)
    full_text: str = ""


class RenderReport(CamelModel):
    """Final output report returned after FFmpeg composition & verification."""

    job_id: str
    output_path: str
    resolution: Resolution
    width: int
    height: int
    duration_seconds: float
    scene_count: int
    captions_path: str | None = None
    tts_backend: str
    pause_remover_backend: str
    captions_backend: str
    mean_volume_db: float | None = None
    max_volume_db: float | None = None
    smoke_mode: bool = False
    warnings: list[str] = Field(default_factory=list)


class ReferenceBlueprint(CamelModel):
    """Shot-by-shot pacing & loudness blueprint produced by `media-engine study`."""

    source_path: str
    duration_seconds: float = Field(gt=0.0)
    cuts_per_minute: float = Field(ge=0.0)
    median_shot_seconds: float | None = Field(default=None, gt=0.0)
    lufs: float | None = None
    lra: float | None = None
    shot_count: int | None = Field(default=None, ge=0)
    summary: str | None = None
    blueprint_markdown_path: str | None = None
