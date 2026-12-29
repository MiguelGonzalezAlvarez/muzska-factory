"""auto-editor wrapper to strip dead pauses and tighten comedic pacing.

Uses the `auto-editor` CLI when available on PATH, with a deterministic
FFmpeg `silenceremove` fallback when `auto-editor` is unavailable or fails.
"""

from __future__ import annotations

import shutil
import subprocess
from dataclasses import dataclass
from pathlib import Path

from media_engine.tts import probe_audio_duration


@dataclass(frozen=True)
class PauseRemovalResult:
    """Output artifact and timing telemetry from pause stripping."""

    output_path: Path
    original_duration: float
    edited_duration: float
    backend: str

    @property
    def seconds_saved(self) -> float:
        return max(0.0, self.original_duration - self.edited_duration)


class PauseRemover:
    """Strips dead air from narration audio to achieve punchy Muzska89 comedic pacing."""

    def __init__(
        self,
        *,
        auto_editor_bin: str | None = None,
        ffmpeg_bin: str | None = None,
    ) -> None:
        self.auto_editor_bin = auto_editor_bin or shutil.which("auto-editor")
        self.ffmpeg_bin = ffmpeg_bin or shutil.which("ffmpeg") or "ffmpeg"

    def tighten(
        self,
        input_path: Path,
        output_path: Path,
        *,
        margin_seconds: float = 0.22,
        silence_threshold: float = 0.025,
        max_pause_ms: int = 2500,
        prefer_ffmpeg: bool = False,
    ) -> PauseRemovalResult:
        """Trim dead air longer than `max_pause_ms` while preserving comedic beats (up to 2.5s+)."""
        input_path = input_path.resolve()
        output_path = output_path.resolve()
        output_path.parent.mkdir(parents=True, exist_ok=True)
        if not input_path.exists():
            raise FileNotFoundError(f"Input media not found: {input_path}")

        original_dur = probe_audio_duration(input_path)
        effective_margin = max(0.22, margin_seconds)
        effective_threshold = min(silence_threshold, 0.03)

        # When max_pause_ms >= 1500ms (Muzska comedic dead-air preservation), use FFmpeg
        # silenceremove with stop_duration=max_pause_ms so beats up to 2.5s survive intact.
        if not prefer_ffmpeg and self.auto_editor_bin and max_pause_ms < 1500:
            try:
                return self._run_auto_editor(
                    input_path,
                    output_path,
                    original_dur=original_dur,
                    margin_seconds=effective_margin,
                    silence_threshold=effective_threshold,
                )
            except RuntimeError:
                pass

        return self._run_ffmpeg_silenceremove(
            input_path,
            output_path,
            original_dur=original_dur,
            silence_threshold=effective_threshold,
            max_pause_ms=max_pause_ms,
        )

    def _run_auto_editor(
        self,
        input_path: Path,
        output_path: Path,
        *,
        original_dur: float,
        margin_seconds: float,
        silence_threshold: float,
    ) -> PauseRemovalResult:
        assert self.auto_editor_bin is not None
        cmd = [
            self.auto_editor_bin,
            str(input_path),
            "--edit",
            f"audio:threshold={silence_threshold:.4f}",
            "--margin",
            f"{margin_seconds:.2f}sec",
            "--no-open",
            "-o",
            str(output_path),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=180)
        if res.returncode != 0 or not output_path.exists():
            raise RuntimeError(f"auto-editor failed: {res.stderr.strip()}")
        edited_dur = probe_audio_duration(output_path) or original_dur
        return PauseRemovalResult(
            output_path=output_path,
            original_duration=original_dur,
            edited_duration=edited_dur,
            backend="auto-editor",
        )

    def _run_ffmpeg_silenceremove(
        self,
        input_path: Path,
        output_path: Path,
        *,
        original_dur: float,
        silence_threshold: float,
        max_pause_ms: int = 2500,
    ) -> PauseRemovalResult:
        threshold_db = -38 if silence_threshold <= 0.03 else -32
        keep_pause_s = max(0.35, min(4.5, max_pause_ms / 1000.0))
        audio_filter = (
            f"silenceremove=start_periods=1:start_duration=0.05:start_threshold={threshold_db}dB:"
            f"stop_periods=-1:stop_duration={keep_pause_s:.2f}:stop_threshold={threshold_db}dB:"
            f"stop_silence={min(keep_pause_s, 1.5):.2f}"
        )
        cmd = [
            self.ffmpeg_bin,
            "-y",
            "-i",
            str(input_path),
            "-af",
            audio_filter,
            "-ar",
            "44100",
            "-ac",
            "2",
            "-c:a",
            "pcm_s16le",
            str(output_path),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=120)
        if res.returncode != 0 or not output_path.exists():
            shutil.copy2(input_path, output_path)
            return PauseRemovalResult(
                output_path=output_path,
                original_duration=original_dur,
                edited_duration=original_dur,
                backend="passthrough-fallback",
            )
        edited_dur = probe_audio_duration(output_path)
        if edited_dur < 0.2:
            # Guard against overly aggressive silence stripping on quiet clips.
            shutil.copy2(input_path, output_path)
            edited_dur = original_dur
            backend = "passthrough-guard"
        else:
            backend = "ffmpeg-silenceremove"
        return PauseRemovalResult(
            output_path=output_path,
            original_duration=original_dur,
            edited_duration=edited_dur,
            backend=backend,
        )
