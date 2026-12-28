"""faster-whisper wrapper for transcribing reference videos into JSON/SRT.

Gracefully falls back to a deterministic metadata/duration stub when
`faster-whisper` or its CTranslate2 model weights are not installed.
"""

from __future__ import annotations

import importlib.util
import json
import subprocess
from pathlib import Path

from media_engine.models import TranscriptResult, TranscriptSegment, WordTimestamp


def _probe_duration(media_path: Path) -> float:
    """Probe media duration via ffprobe; returns 0.0 on failure."""
    if not media_path.exists():
        return 0.0
    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        str(media_path),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=30)
    try:
        return max(0.0, float(res.stdout.strip()))
    except ValueError:
        return 0.0


def format_srt_timestamp(seconds: float) -> str:
    """Format seconds as HH:MM:SS,mmm for SRT files."""
    total_ms = max(0, int(round(seconds * 1000)))
    hours, rem = divmod(total_ms, 3_600_000)
    minutes, rem = divmod(rem, 60_000)
    secs, ms = divmod(rem, 1000)
    return f"{hours:02d}:{minutes:02d}:{secs:02d},{ms:03d}"


def transcript_to_srt(result: TranscriptResult) -> str:
    """Serialize a TranscriptResult to standard SRT subtitle text."""
    blocks: list[str] = []
    for idx, seg in enumerate(result.segments, start=1):
        blocks.append(
            f"{idx}\n"
            f"{format_srt_timestamp(seg.start)} --> {format_srt_timestamp(seg.end)}\n"
            f"{seg.text.strip()}\n"
        )
    return "\n".join(blocks)


class ReferenceTranscriber:
    """Transcribes Muzska89 reference videos using faster-whisper with graceful fallback."""

    def __init__(
        self,
        *,
        model_size: str = "medium",
        device: str = "auto",
        compute_type: str = "int8",
        language: str = "es",
    ) -> None:
        self.model_size = model_size
        self.device = device
        self.compute_type = compute_type
        self.language = language

    @staticmethod
    def is_faster_whisper_available() -> bool:
        return importlib.util.find_spec("faster_whisper") is not None

    def transcribe(
        self,
        media_path: Path,
        *,
        output_dir: Path | None = None,
    ) -> TranscriptResult:
        """Transcribe audio/video to structured JSON and optional SRT artifacts."""
        media_path = media_path.resolve()
        if not media_path.exists():
            raise FileNotFoundError(f"Media file not found for transcription: {media_path}")

        duration = _probe_duration(media_path)
        result: TranscriptResult

        if self.is_faster_whisper_available():
            try:
                result = self._transcribe_with_faster_whisper(media_path, duration)
            except Exception as exc:
                result = self._fallback_transcript(
                    media_path,
                    duration,
                    reason=f"faster-whisper runtime fallback ({exc.__class__.__name__})",
                )
        else:
            result = self._fallback_transcript(
                media_path,
                duration,
                reason="faster-whisper-unavailable-fallback",
            )

        if output_dir is not None:
            output_dir.mkdir(parents=True, exist_ok=True)
            json_path = output_dir / f"{media_path.stem}.transcript.json"
            srt_path = output_dir / f"{media_path.stem}.transcript.srt"
            json_path.write_text(
                json.dumps(result.model_dump(by_alias=True), indent=2, ensure_ascii=False),
                encoding="utf-8",
            )
            srt_path.write_text(transcript_to_srt(result), encoding="utf-8")

        return result

    def _transcribe_with_faster_whisper(
        self, media_path: Path, duration: float
    ) -> TranscriptResult:
        from faster_whisper import WhisperModel  # type: ignore[import-not-found]

        model = WhisperModel(
            self.model_size,
            device=self.device,
            compute_type=self.compute_type,
        )
        raw_segments, info = model.transcribe(
            str(media_path),
            language=self.language,
            word_timestamps=True,
            vad_filter=True,
        )
        segments: list[TranscriptSegment] = []
        for seg in raw_segments:
            words = [
                WordTimestamp(
                    word=w.word.strip(),
                    start=float(w.start),
                    end=float(w.end),
                    confidence=float(getattr(w, "probability", 1.0)),
                )
                for w in (seg.words or [])
                if w.word.strip()
            ]
            segments.append(
                TranscriptSegment(
                    start=float(seg.start),
                    end=float(seg.end),
                    text=seg.text.strip(),
                    words=words,
                )
            )
        full_text = " ".join(s.text for s in segments).strip()
        return TranscriptResult(
            source_path=str(media_path),
            language=getattr(info, "language", self.language) or self.language,
            backend="faster-whisper",
            duration_seconds=float(getattr(info, "duration", duration) or duration),
            segments=segments,
            full_text=full_text,
        )

    def _fallback_transcript(
        self, media_path: Path, duration: float, *, reason: str
    ) -> TranscriptResult:
        end_sec = max(duration, 1.0)
        placeholder = (
            "[Transcripción pendiente: instala el extra 'whisper' "
            "(uv sync --extra whisper) para activar faster-whisper]"
        )
        return TranscriptResult(
            source_path=str(media_path),
            language=self.language,
            backend=reason,
            duration_seconds=duration,
            segments=[TranscriptSegment(start=0.0, end=end_sec, text=placeholder)],
            full_text=placeholder,
        )
