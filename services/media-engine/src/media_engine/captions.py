"""WhisperX word-level synced caption generator.

Produces `.ass` (karaoke word-highlighted) and `.srt` subtitles. Uses WhisperX
forced alignment when installed and GPU/weights are available, with a clean,
deterministic fallback using TTS word timings.
"""

from __future__ import annotations

import importlib.util
from dataclasses import dataclass
from pathlib import Path

from media_engine.models import CaptionConfig, Resolution, WordTimestamp
from media_engine.transcriber import format_srt_timestamp


@dataclass(frozen=True)
class CaptionArtifact:
    """Generated subtitle files and backend provenance."""

    ass_path: Path
    srt_path: Path
    word_count: int
    backend: str


def format_ass_timestamp(seconds: float) -> str:
    """Format seconds as H:MM:SS.cc (centiseconds) for ASS subtitles."""
    total_cs = max(0, int(round(seconds * 100)))
    hours, rem = divmod(total_cs, 360_000)
    minutes, rem = divmod(rem, 6_000)
    secs, cs = divmod(rem, 100)
    return f"{hours}:{minutes:02d}:{secs:02d}.{cs:02d}"


def _escape_ass_text(text: str) -> str:
    return text.replace("\\", "\\\\").replace("{", "\\{").replace("}", "\\}")


def _chunk_words(words: list[WordTimestamp], max_per_line: int) -> list[list[WordTimestamp]]:
    chunks: list[list[WordTimestamp]] = []
    current: list[WordTimestamp] = []
    for word in words:
        current.append(word)
        if len(current) >= max_per_line or word.word.endswith((".", "!", "?", ":")):
            chunks.append(current)
            current = []
    if current:
        chunks.append(current)
    return chunks


class CaptionGenerator:
    """Generates WhisperX word-synced karaoke ASS and SRT captions."""

    @staticmethod
    def is_whisperx_available() -> bool:
        return importlib.util.find_spec("whisperx") is not None

    def generate(
        self,
        *,
        audio_path: Path,
        fallback_words: list[WordTimestamp],
        output_dir: Path,
        config: CaptionConfig,
        resolution: Resolution = Resolution.HD_1080P,
        language: str = "es",
        prefer_fallback: bool = False,
    ) -> CaptionArtifact:
        """Align words (via WhisperX if available, else TTS timings) and write ASS + SRT."""
        output_dir = output_dir.resolve()
        output_dir.mkdir(parents=True, exist_ok=True)
        words = fallback_words
        backend = "tts-timings-fallback"

        if not prefer_fallback and self.is_whisperx_available() and audio_path.exists():
            try:
                aligned = self._align_with_whisperx(audio_path, language=language)
                if aligned:
                    words = aligned
                    backend = "whisperx"
            except Exception:
                backend = "tts-timings-fallback"

        ass_path = output_dir / "captions.ass"
        srt_path = output_dir / "captions.srt"
        ass_path.write_text(
            self.build_ass(words, config=config, resolution=resolution),
            encoding="utf-8",
        )
        srt_path.write_text(
            self.build_srt(words, max_words_per_line=config.max_words_per_line),
            encoding="utf-8",
        )
        return CaptionArtifact(
            ass_path=ass_path,
            srt_path=srt_path,
            word_count=len(words),
            backend=backend,
        )

    def _align_with_whisperx(self, audio_path: Path, *, language: str) -> list[WordTimestamp]:
        import torch  # type: ignore[import-not-found]
        import whisperx  # type: ignore[import-not-found]

        device = "cuda" if torch.cuda.is_available() else "cpu"
        compute_type = "float16" if device == "cuda" else "int8"
        model = whisperx.load_model("medium", device, compute_type=compute_type)
        audio = whisperx.load_audio(str(audio_path))
        result = model.transcribe(audio, language=language)
        align_model, metadata = whisperx.load_align_model(language_code=language, device=device)
        aligned = whisperx.align(
            result["segments"], align_model, metadata, audio, device, return_char_alignments=False
        )
        words: list[WordTimestamp] = []
        for seg in aligned.get("segments", []):
            for w in seg.get("words", []):
                if "start" in w and "end" in w and w.get("word"):
                    words.append(
                        WordTimestamp(
                            word=str(w["word"]).strip(),
                            start=float(w["start"]),
                            end=float(w["end"]),
                            confidence=float(w.get("score", 1.0)),
                        )
                    )
        return words

    @staticmethod
    def build_ass(
        words: list[WordTimestamp],
        *,
        config: CaptionConfig,
        resolution: Resolution = Resolution.HD_1080P,
    ) -> str:
        """Render word-highlighted karaoke ASS subtitle text."""
        width, height = resolution.dimensions
        font_size = config.font_size if resolution is Resolution.HD_1080P else config.font_size * 2
        margin_v = 72 if resolution is Resolution.HD_1080P else 144

        header = (
            "[Script Info]\n"
            "Title: Muzska89 Poniendo a Parir Captions\n"
            "ScriptType: v4.00+\n"
            f"PlayResX: {width}\n"
            f"PlayResY: {height}\n"
            "WrapStyle: 0\n\n"
            "[V4+ Styles]\n"
            "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, "
            "BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, "
            "BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n"
            f"Style: Default,{config.font_name},{font_size},{config.highlight_color},&H00FFFFFF,"
            f"&H00000000,&H90000000,-1,0,0,0,100,100,0,0,1,4,2,2,80,80,{margin_v},1\n\n"
            "[Events]\n"
            "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n"
        )

        raw_chunks = _chunk_words(words, config.max_words_per_line)
        timed_chunks: list[tuple[float, float, list[WordTimestamp]]] = []
        for chunk in raw_chunks:
            start = max(0.0, chunk[0].start)
            end = max(chunk[-1].end, start + 0.12)
            timed_chunks.append((start, end, chunk))

        # Guarantee strictly non-overlapping timestamps: prev.end <= next.start.
        normalized_chunks: list[tuple[float, float, list[WordTimestamp]]] = []
        for idx, (start, end, chunk) in enumerate(timed_chunks):
            if normalized_chunks:
                prev_start, prev_end, prev_chunk = normalized_chunks[-1]
                if start < prev_end:
                    # Clamp previous chunk end to current start - 0.01s if room exists.
                    clamped_prev_end = max(prev_start + 0.04, start - 0.01)
                    normalized_chunks[-1] = (prev_start, clamped_prev_end, prev_chunk)
                    start = max(start, clamped_prev_end)
            if idx + 1 < len(timed_chunks):
                next_start = timed_chunks[idx + 1][0]
                if end > next_start - 0.01:
                    end = max(start + 0.04, next_start - 0.01)
            end = max(end, start + 0.04)
            normalized_chunks.append((start, end, chunk))

        lines: list[str] = []
        for start, end, chunk in normalized_chunks:
            start_ts = format_ass_timestamp(start)
            end_ts = format_ass_timestamp(end)
            karaoke_parts: list[str] = []
            for w in chunk:
                cs = max(5, int(round((w.end - w.start) * 100)))
                escaped = _escape_ass_text(w.word)
                stripped = w.word.strip("¿¡.,;:()\"'")
                is_punchline = w.word.endswith(("!", "?")) or (
                    len(stripped) >= 3 and stripped.isupper() and stripped.isalpha()
                )
                if is_punchline:
                    karaoke_parts.append(
                        f"{{\\kf{cs}\\b1\\c&H003946FF&\\fscx112\\fscy112}}{escaped}{{\\r}}"
                    )
                else:
                    karaoke_parts.append(f"{{\\kf{cs}}}{escaped}")
            dialogue = " ".join(karaoke_parts)
            lines.append(f"Dialogue: 0,{start_ts},{end_ts},Default,,0,0,0,,{dialogue}")

        return header + "\n".join(lines) + "\n"

    @staticmethod
    def build_srt(words: list[WordTimestamp], *, max_words_per_line: int = 6) -> str:
        """Render standard SRT subtitle text from word timestamps."""
        blocks: list[str] = []
        for idx, chunk in enumerate(_chunk_words(words, max_words_per_line), start=1):
            start_ts = format_srt_timestamp(chunk[0].start)
            end_ts = format_srt_timestamp(max(chunk[-1].end, chunk[0].start + 0.2))
            text = " ".join(w.word for w in chunk)
            blocks.append(f"{idx}\n{start_ts} --> {end_ts}\n{text}\n")
        return "\n".join(blocks)
