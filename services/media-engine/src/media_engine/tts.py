"""Pluggable TTS voiceover synthesizer for Castilian Spanish narration.

Supported providers:
- `f5-spanish`: Local zero-shot Castilian Spanish cloning via `jpgallegoar/F5-Spanish`.
- `local-clone` / `xtts`: Local zero-shot voice cloning via Coqui XTTS-v2 in an isolated venv.
- `edge-tts`: Realistic Castilian Spanish neural voice (`es-ES-AlvaroNeural`).
- `elevenlabs`: Optional API synthesis when `ELEVENLABS_API_KEY` is configured.
- `gemini`: Optional Google Gemini TTS hook when `GEMINI_API_KEY` is configured.
- `offline`: Deterministic FFmpeg speech-cadence tone/formant generator for offline/smoke tests.
"""

from __future__ import annotations

import asyncio
import importlib.util
import json
import os
import re
import subprocess
import tempfile
import threading
import urllib.request
from dataclasses import dataclass
from pathlib import Path
from typing import Protocol

from media_engine.models import VoiceoverConfig, WordTimestamp

DEFAULT_VOICE_CLONE_PYTHON = (
    Path.home() / ".local" / "share" / "muzska-factory" / "voice-env" / "bin" / "python"
)
DEFAULT_F5_PYTHON = (
    Path.home() / ".local" / "share" / "muzska-factory" / "f5-env" / "bin" / "python"
)
DEFAULT_VOICE_REF_DIR = Path.home() / ".local" / "share" / "muzska-factory" / "voices" / "user"
_LOCAL_CLONE_LOCK = threading.Lock()

# Act-aware Castilian Spanish prosody profiles (rate, pitch) for dynamic Muzska89 delivery.
ACT_PROSODY_PROFILES: dict[int, tuple[str, str]] = {
    1: ("+3%", "-2Hz"),  # Act 1: Cold open / deadpan intro
    2: ("+6%", "+0Hz"),  # Act 2: Hype vs Reality / ironic setup
    3: ("+7%", "+0Hz"),  # Act 3: Core mechanics / deep-dive dissection
    4: ("+11%", "+3Hz"),  # Act 4: Rant climax / rapid escalation
    5: ("+0%", "-1Hz"),  # Act 5: Momento de Honestidad / sincere pause
    6: ("+4%", "-2Hz"),  # Act 6: Verdict & deadpan troll score
}


def apply_act_prosody(config: VoiceoverConfig, act_number: int | None) -> VoiceoverConfig:
    """Return a VoiceoverConfig tuned with act-specific rate and pitch."""
    if act_number is None:
        return config
    profile = ACT_PROSODY_PROFILES.get(act_number)
    if profile is None:
        return config
    rate, pitch = profile
    return config.model_copy(update={"rate": rate, "pitch": pitch})


@dataclass(frozen=True)
class SynthesisResult:
    """Audio artifact and approximate word timings produced by a TTS backend."""

    audio_path: Path
    duration_seconds: float
    backend: str
    word_timings: list[WordTimestamp]


class TTSBackend(Protocol):
    """Protocol for pluggable voiceover engines."""

    name: str

    def synthesize(
        self,
        text: str,
        output_path: Path,
        config: VoiceoverConfig,
        *,
        target_duration: float | None = None,
    ) -> SynthesisResult: ...


def estimate_word_timings(text: str, total_duration: float) -> list[WordTimestamp]:
    """Distribute word timestamps proportionally to word character length."""
    words = [w for w in text.split() if w.strip()]
    if not words or total_duration <= 0:
        return []
    weights = [max(len(w), 2) for w in words]
    total_weight = sum(weights)
    cursor = 0.0
    timings: list[WordTimestamp] = []
    for word, weight in zip(words, weights, strict=True):
        seg_dur = total_duration * (weight / total_weight)
        start = round(cursor, 3)
        end = round(min(total_duration, cursor + seg_dur), 3)
        timings.append(WordTimestamp(word=word, start=start, end=max(start + 0.01, end)))
        cursor += seg_dur
    return timings


def probe_audio_duration(audio_path: Path) -> float:
    """Return audio duration in seconds using ffprobe."""
    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        str(audio_path),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=30)
    try:
        return max(0.0, float(res.stdout.strip()))
    except ValueError:
        return 0.0


class OfflineFFmpegTTS:
    """Deterministic offline audio synthesizer using FFmpeg (ideal for CI/smoke tests)."""

    name = "offline-ffmpeg"

    def synthesize(
        self,
        text: str,
        output_path: Path,
        config: VoiceoverConfig,
        *,
        target_duration: float | None = None,
    ) -> SynthesisResult:
        output_path.parent.mkdir(parents=True, exist_ok=True)
        word_count = max(1, len(text.split()))
        estimated = (word_count / max(config.target_wpm, 80)) * 60.0
        duration = max(0.8, target_duration if target_duration is not None else estimated)

        # Generate a gentle, speech-cadence modulated tone so audio is non-silent and measurable.
        expr = (
            "0.12*sin(2*PI*185*t)*(0.5+0.5*sin(2*PI*3.2*t))"
            "+0.05*sin(2*PI*370*t)*(0.5+0.5*cos(2*PI*2.1*t))"
        )
        cmd = [
            "ffmpeg",
            "-y",
            "-f",
            "lavfi",
            "-i",
            f"aevalsrc={expr}:s=44100:d={duration:.3f}",
            "-ac",
            "2",
            "-c:a",
            "pcm_s16le",
            str(output_path),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=60)
        if res.returncode != 0:
            raise RuntimeError(f"Offline FFmpeg TTS failed: {res.stderr.strip()}")
        actual_dur = probe_audio_duration(output_path) or duration
        return SynthesisResult(
            audio_path=output_path,
            duration_seconds=actual_dur,
            backend=self.name,
            word_timings=estimate_word_timings(text, actual_dur),
        )


class EdgeTTSBackend:
    """Microsoft Edge neural TTS backend (`es-ES-AlvaroNeural` for Castilian Spanish)."""

    name = "edge-tts"

    @staticmethod
    def is_available() -> bool:
        return importlib.util.find_spec("edge_tts") is not None

    def synthesize(
        self,
        text: str,
        output_path: Path,
        config: VoiceoverConfig,
        *,
        target_duration: float | None = None,
    ) -> SynthesisResult:
        import edge_tts

        output_path.parent.mkdir(parents=True, exist_ok=True)
        mp3_tmp = output_path.with_suffix(".edge.mp3")
        word_timings: list[WordTimestamp] = []
        audio_buffer = bytearray()

        async def _run() -> None:
            communicate = edge_tts.Communicate(
                text=text,
                voice=config.voice,
                rate=config.rate,
                pitch=config.pitch,
            )
            async for chunk in communicate.stream():
                if chunk["type"] == "audio":
                    audio_buffer.extend(chunk["data"])
                elif chunk["type"] == "WordBoundary":
                    start = float(chunk["offset"]) / 10_000_000.0
                    dur = float(chunk["duration"]) / 10_000_000.0
                    word_timings.append(
                        WordTimestamp(
                            word=str(chunk["text"]).strip(),
                            start=round(start, 3),
                            end=round(start + max(dur, 0.05), 3),
                        )
                    )

        asyncio.run(_run())
        mp3_tmp.write_bytes(bytes(audio_buffer))

        # Convert to clean WAV for downstream auto-editor & FFmpeg mixing.
        cmd = [
            "ffmpeg",
            "-y",
            "-i",
            str(mp3_tmp),
            "-ar",
            "44100",
            "-ac",
            "2",
            "-c:a",
            "pcm_s16le",
            str(output_path),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=120)
        mp3_tmp.unlink(missing_ok=True)
        if res.returncode != 0:
            raise RuntimeError(f"Failed converting edge-tts output to WAV: {res.stderr.strip()}")

        actual_dur = probe_audio_duration(output_path)
        if not word_timings:
            word_timings = estimate_word_timings(text, actual_dur)
        return SynthesisResult(
            audio_path=output_path,
            duration_seconds=actual_dur,
            backend=self.name,
            word_timings=word_timings,
        )


class ElevenLabsTTSBackend:
    """ElevenLabs REST TTS backend when ELEVENLABS_API_KEY is present."""

    name = "elevenlabs"

    def __init__(self, api_key: str | None = None, voice_id: str | None = None) -> None:
        self.api_key = api_key or os.environ.get("ELEVENLABS_API_KEY")
        self.voice_id = voice_id or os.environ.get("ELEVENLABS_VOICE_ID", "pNInz6obpgDQGcFmaJgB")

    def is_available(self) -> bool:
        return bool(self.api_key)

    def synthesize(
        self,
        text: str,
        output_path: Path,
        config: VoiceoverConfig,
        *,
        target_duration: float | None = None,
    ) -> SynthesisResult:
        if not self.api_key:
            raise RuntimeError("ELEVENLABS_API_KEY is not set")
        output_path.parent.mkdir(parents=True, exist_ok=True)
        url = f"https://api.elevenlabs.io/v1/text-to-speech/{self.voice_id}"
        payload = json.dumps(
            {
                "text": text,
                "model_id": "eleven_multilingual_v2",
                "voice_settings": {"stability": 0.45, "similarity_boost": 0.75},
            }
        ).encode("utf-8")
        req = urllib.request.Request(
            url,
            data=payload,
            headers={
                "xi-api-key": self.api_key,
                "Content-Type": "application/json",
                "Accept": "audio/mpeg",
            },
            method="POST",
        )
        mp3_tmp = output_path.with_suffix(".eleven.mp3")
        with urllib.request.urlopen(req, timeout=60) as resp:
            mp3_tmp.write_bytes(resp.read())

        cmd = [
            "ffmpeg",
            "-y",
            "-i",
            str(mp3_tmp),
            "-ar",
            "44100",
            "-ac",
            "2",
            "-c:a",
            "pcm_s16le",
            str(output_path),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=120)
        mp3_tmp.unlink(missing_ok=True)
        if res.returncode != 0:
            raise RuntimeError(f"Failed converting ElevenLabs output: {res.stderr.strip()}")
        actual_dur = probe_audio_duration(output_path)
        return SynthesisResult(
            audio_path=output_path,
            duration_seconds=actual_dur,
            backend=self.name,
            word_timings=estimate_word_timings(text, actual_dur),
        )


_XTTS_BATCH_SCRIPT = r"""
import json, os, sys, time
from pathlib import Path

os.environ.setdefault("COQUI_TOS_AGREED", "1")
payload = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
speaker_wavs = payload["speaker_wavs"]
language = payload.get("language", "es")
items = payload["items"]

import torch
from TTS.api import TTS

threads = max(1, min(os.cpu_count() or 4, 8))
torch.set_num_threads(threads)
t0 = time.time()
tts = TTS("tts_models/multilingual/multi-dataset/xtts_v2", progress_bar=False).to("cpu")
load_s = time.time() - t0
results = []
for item in items:
    t1 = time.time()
    out_path = item["output_path"]
    Path(out_path).parent.mkdir(parents=True, exist_ok=True)
    tts.tts_to_file(
        text=item["text"],
        file_path=out_path,
        speaker_wav=speaker_wavs,
        language=language,
        split_sentences=True,
    )
    results.append({"id": item["id"], "output_path": out_path, "synth_seconds": time.time() - t1})

print(json.dumps({"load_seconds": load_s, "results": results}))
"""


class LocalVoiceCloneTTS:
    """Local zero-shot Castilian Spanish voice cloning backend using Coqui XTTS-v2.

    Runs inside an isolated Python venv (default:
    `~/.local/share/muzska-factory/voice-env/bin/python`) so heavy PyTorch / Coqui
    dependencies never pollute the core media-engine environment or CI.
    """

    name = "local-clone"

    def __init__(
        self,
        *,
        python_bin: Path | None = None,
        ref_dir: Path | None = None,
        ref_wav: str | None = None,
    ) -> None:
        env_py = os.environ.get("MUZSKA_VOICE_CLONE_PYTHON")
        self.python_bin = (
            Path(python_bin).expanduser()
            if python_bin
            else (Path(env_py).expanduser() if env_py else DEFAULT_VOICE_CLONE_PYTHON)
        )
        env_dir = os.environ.get("MUZSKA_VOICE_REF_DIR")
        self.ref_dir = (
            Path(ref_dir).expanduser()
            if ref_dir
            else (Path(env_dir).expanduser() if env_dir else DEFAULT_VOICE_REF_DIR)
        )
        self.ref_wav = ref_wav or os.environ.get("MUZSKA_VOICE_REF_WAV")

    def resolve_reference_wavs(self, override_ref: str | None = None) -> list[Path]:
        """Resolve one or more reference WAV files for speaker conditioning."""
        explicit = override_ref or self.ref_wav
        if explicit:
            candidates = [Path(p.strip()).expanduser() for p in explicit.split(",") if p.strip()]
            return [p for p in candidates if p.is_file()]

        if not self.ref_dir.is_dir():
            return []
        clean_wavs = sorted(self.ref_dir.glob("*_clean.wav"))
        if clean_wavs:
            return clean_wavs
        combined = self.ref_dir / "reference_combined.wav"
        if combined.is_file():
            return [combined]
        return sorted(self.ref_dir.glob("*.wav"))

    def is_available(self, override_ref: str | None = None) -> bool:
        """Return True if the isolated XTTS Python runtime and >=1 reference WAV exist."""
        return self.python_bin.is_file() and bool(self.resolve_reference_wavs(override_ref))

    @staticmethod
    def _normalize_to_wav(raw_wav: Path, output_path: Path) -> None:
        output_path.parent.mkdir(parents=True, exist_ok=True)
        cmd = [
            "ffmpeg",
            "-y",
            "-i",
            str(raw_wav),
            "-ar",
            "48000",
            "-ac",
            "2",
            "-c:a",
            "pcm_s16le",
            str(output_path),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=120)
        if res.returncode != 0:
            raise RuntimeError(f"Failed converting XTTS output to WAV: {res.stderr.strip()}")

    @staticmethod
    def _xtts_language(lang: str) -> str:
        code = (lang or "es").split("-")[0].lower()
        return code if code in {"es", "en", "fr", "de", "it", "pt", "pl", "tr", "ru"} else "es"

    def synthesize_batch(
        self,
        items: list[tuple[str, str, Path]],
        config: VoiceoverConfig,
        *,
        timeout: int = 900,
    ) -> dict[str, SynthesisResult]:
        """Synthesize multiple `(item_id, text, output_path)` entries loading XTTS once."""
        if not items:
            return {}
        refs = self.resolve_reference_wavs(config.voice_ref)
        if not self.python_bin.is_file():
            raise RuntimeError(f"Local voice-clone Python not found: {self.python_bin}")
        if not refs:
            raise RuntimeError(f"No reference WAV files found in {self.ref_dir}")

        with tempfile.TemporaryDirectory(prefix="muzska_xtts_") as tmp:
            tmp_dir = Path(tmp)
            raw_items = [
                {
                    "id": item_id,
                    "text": text,
                    "output_path": str(tmp_dir / f"{idx:03d}_{item_id}.wav"),
                }
                for idx, (item_id, text, _out) in enumerate(items)
            ]
            job_json = tmp_dir / "job.json"
            job_json.write_text(
                json.dumps(
                    {
                        "speaker_wavs": [str(p) for p in refs],
                        "language": self._xtts_language(config.language),
                        "items": raw_items,
                    },
                    ensure_ascii=False,
                ),
                encoding="utf-8",
            )
            env = os.environ.copy()
            env.setdefault("COQUI_TOS_AGREED", "1")
            with _LOCAL_CLONE_LOCK:
                res = subprocess.run(
                    [str(self.python_bin), "-c", _XTTS_BATCH_SCRIPT, str(job_json)],
                    capture_output=True,
                    text=True,
                    check=False,
                    timeout=timeout,
                    env=env,
                )
            if res.returncode != 0:
                raise RuntimeError(
                    f"LocalVoiceCloneTTS failed (exit {res.returncode}): {res.stderr[-1200:]}"
                )

            results: dict[str, SynthesisResult] = {}
            for (item_id, text, out_path), raw_item in zip(items, raw_items, strict=True):
                raw_wav = Path(raw_item["output_path"])
                if not raw_wav.is_file():
                    raise RuntimeError(f"XTTS did not produce expected audio: {raw_wav}")
                self._normalize_to_wav(raw_wav, out_path)
                actual_dur = probe_audio_duration(out_path)
                results[item_id] = SynthesisResult(
                    audio_path=out_path,
                    duration_seconds=actual_dur,
                    backend=self.name,
                    word_timings=estimate_word_timings(text, actual_dur),
                )
            return results

    def synthesize(
        self,
        text: str,
        output_path: Path,
        config: VoiceoverConfig,
        *,
        target_duration: float | None = None,
    ) -> SynthesisResult:
        batch = self.synthesize_batch([("single", text, output_path)], config)
        return batch["single"]


_SPOKEN_BEEP_RE = re.compile(r"(?:\[\s*beep\s*\]|\(\s*beep\s*\)|\bbeep\b)", re.IGNORECASE)


def strip_spoken_beep(text: str) -> str:
    """Remove literal `BEEP` / `[BEEP]` tokens so TTS never speaks the word 'beep'."""
    cleaned = _SPOKEN_BEEP_RE.sub("", text)
    cleaned = re.sub(r"\s{2,}", " ", cleaned).strip()
    return cleaned


def sanitize_f5_text(text: str) -> str:
    """Normalize Spanish text for F5-TTS to avoid inverted-punctuation tokenization glitches."""
    cleaned = strip_spoken_beep(text)
    cleaned = cleaned.replace("¡", "").replace("¿", "")
    cleaned = cleaned.replace("…", ", ").replace("...", ", ")
    cleaned = cleaned.replace("“", '"').replace("”", '"').replace("«", '"').replace("»", '"')
    cleaned = cleaned.replace('"', "")
    cleaned = re.sub(r"\s+", " ", cleaned)
    cleaned = re.sub(r"(?:, ){2,}", ", ", cleaned)
    cleaned = cleaned.replace(" ,", ",").strip()
    return cleaned


def split_f5_chunks(text: str, *, max_chars: int = 160) -> list[str]:
    """Split sanitized text into sentence chunks, merging tiny exclamations into prior chunk."""
    sanitized = sanitize_f5_text(text)
    if not sanitized:
        return []
    raw_parts = [p.strip() for p in re.split(r"(?<=[.!?])\s+", sanitized) if p.strip()]
    chunks: list[str] = []
    for part in raw_parts:
        word_count = len(part.split())
        if chunks and (word_count <= 2 or len(chunks[-1]) + 1 + len(part) <= max_chars):
            chunks[-1] = f"{chunks[-1]} {part}"
        else:
            chunks.append(part)
    return chunks


_F5_BATCH_SCRIPT = r"""
import json, os, sys, time
from pathlib import Path

payload = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
ref_wav = payload["ref_wav"]
ref_text = payload["ref_text"]
speed = float(payload.get("speed", 0.90))
nfe_step = int(payload.get("nfe_step", 16))
cfg_strength = float(payload.get("cfg_strength", 2.0))
pause_seconds = float(payload.get("pause_seconds", 0.45))
items = payload["items"]

import numpy as np
import soundfile as sf
import torch
from huggingface_hub import hf_hub_download
from f5_tts.api import F5TTS

threads = max(1, min(os.cpu_count() or 4, 8))
torch.set_num_threads(threads)
repo = "jpgallegoar/F5-Spanish"
ckpt = hf_hub_download(repo_id=repo, filename="model_1200000.safetensors")
vocab = hf_hub_download(repo_id=repo, filename="vocab.txt")

t0 = time.time()
f5 = F5TTS(model="F5TTS_Base", ckpt_file=ckpt, vocab_file=vocab, device="cpu")
load_s = time.time() - t0

results = []
for item in items:
    t1 = time.time()
    chunks = item["chunks"]
    parts = []
    sr_out = 24000
    for idx, text in enumerate(chunks):
        wav, sr, _ = f5.infer(
            ref_file=ref_wav,
            ref_text=ref_text,
            gen_text=text,
            nfe_step=nfe_step,
            cfg_strength=cfg_strength,
            speed=speed,
            remove_silence=False,
        )
        sr_out = sr
        arr = np.asarray(wav, dtype=np.float32).squeeze()
        if arr.size:
            parts.append(arr)
            if idx + 1 < len(chunks):
                extra_breath = 0.22 if text.rstrip().endswith(("?", "...", "…")) else 0.0
                parts.append(
                    np.zeros(int(sr_out * (pause_seconds + extra_breath)), dtype=np.float32)
                )
    out_path = item["output_path"]
    Path(out_path).parent.mkdir(parents=True, exist_ok=True)
    combined = np.concatenate(parts) if parts else np.zeros(sr_out, dtype=np.float32)
    sf.write(out_path, combined, sr_out)
    results.append({
        "id": item["id"],
        "output_path": out_path,
        "duration_seconds": float(len(combined) / sr_out),
        "synth_seconds": time.time() - t1,
    })

print(json.dumps({"load_seconds": load_s, "results": results}))
"""


class F5SpanishTTS:
    """Local zero-shot Castilian Spanish voice cloning backend using `jpgallegoar/F5-Spanish`.

    Runs inside an isolated Python venv (default:
    `~/.local/share/muzska-factory/f5-env/bin/python`) so heavy PyTorch / F5-TTS
    dependencies never pollute the core media-engine environment or CI.
    """

    name = "f5-spanish"

    def __init__(
        self,
        *,
        python_bin: Path | None = None,
        ref_dir: Path | None = None,
        ref_wav: str | None = None,
        ref_text: str | None = None,
        speed: float = 0.90,
        nfe_step: int = 16,
        cfg_strength: float = 2.0,
        pause_seconds: float = 0.45,
    ) -> None:
        env_py = os.environ.get("MUZSKA_F5_PYTHON")
        self.python_bin = (
            Path(python_bin).expanduser()
            if python_bin
            else (Path(env_py).expanduser() if env_py else DEFAULT_F5_PYTHON)
        )
        env_dir = os.environ.get("MUZSKA_VOICE_REF_DIR")
        self.ref_dir = (
            Path(ref_dir).expanduser()
            if ref_dir
            else (Path(env_dir).expanduser() if env_dir else DEFAULT_VOICE_REF_DIR)
        )
        self.ref_wav = ref_wav or os.environ.get("MUZSKA_VOICE_REF_WAV")
        self.ref_text = ref_text or os.environ.get("MUZSKA_VOICE_REF_TEXT")
        self.speed = speed
        env_nfe = os.environ.get("MUZSKA_F5_NFE_STEP")
        self.nfe_step = int(env_nfe) if env_nfe else nfe_step
        self.cfg_strength = cfg_strength
        self.pause_seconds = pause_seconds

    def resolve_reference_for_emotion(
        self,
        emotion_ref: str | None = None,
        override_ref: str | None = None,
    ) -> tuple[Path | None, str | None]:
        """Resolve `ref_<emotion>.wav` + `.txt` in `ref_dir`, falling back to default ref."""
        if emotion_ref and self.ref_dir.is_dir():
            emo = emotion_ref.strip().lower()
            emo_wav = self.ref_dir / f"ref_{emo}.wav"
            if emo_wav.is_file():
                emo_txt = self.resolve_reference_text(emo_wav)
                if emo_txt:
                    return (emo_wav, emo_txt)
        default_wav = self.resolve_reference_wav(override_ref)
        default_txt = self.resolve_reference_text(default_wav)
        return (default_wav, default_txt)

    def resolve_reference_wav(self, override_ref: str | None = None) -> Path | None:
        """Resolve a single clean Spanish reference WAV path."""
        explicit = override_ref or self.ref_wav
        if explicit:
            first = explicit.split(",")[0].strip()
            candidate = Path(first).expanduser()
            return candidate if candidate.is_file() else None
        if not self.ref_dir.is_dir():
            return None
        for name in ("ref_es_f5_best.wav", "ref_es_f5_clean.wav", "ref_es_clean_20s.wav"):
            p = self.ref_dir / name
            if p.is_file():
                return p
        clean_wavs = sorted(self.ref_dir.glob("*_clean.wav"))
        return clean_wavs[0] if clean_wavs else None

    def resolve_reference_text(
        self,
        ref_wav: Path | None,
        override_text: str | None = None,
    ) -> str | None:
        """Resolve reference transcript from literal string, file path, or `.txt` sidecar."""
        explicit = override_text or self.ref_text
        if explicit:
            stripped = explicit.strip()
            maybe_path = Path(stripped).expanduser()
            if maybe_path.is_file():
                content = maybe_path.read_text(encoding="utf-8").strip()
                return content or None
            return stripped or None
        if ref_wav is not None:
            sidecar = ref_wav.with_suffix(".txt")
            if sidecar.is_file():
                content = sidecar.read_text(encoding="utf-8").strip()
                return content or None
        return None

    def is_available(
        self,
        override_ref: str | None = None,
        override_text: str | None = None,
    ) -> bool:
        """Return True when isolated F5 venv, reference WAV, and transcript are available."""
        if not self.python_bin.is_file():
            return False
        ref_wav = self.resolve_reference_wav(override_ref)
        if ref_wav is None:
            return False
        return bool(self.resolve_reference_text(ref_wav, override_text))

    def synthesize_batch(
        self,
        items: list[tuple[str, str, Path]],
        config: VoiceoverConfig,
        *,
        timeout: int = 1800,
    ) -> dict[str, SynthesisResult]:
        """Synthesize multiple `(item_id, text, output_path)` entries loading F5-Spanish once."""
        if not items:
            return {}
        ref_wav = self.resolve_reference_wav(config.voice_ref)
        if not self.python_bin.is_file():
            raise RuntimeError(f"F5-Spanish Python not found: {self.python_bin}")
        if ref_wav is None:
            raise RuntimeError(f"No F5-Spanish reference WAV found in {self.ref_dir}")
        ref_text = self.resolve_reference_text(ref_wav, config.voice_ref_text)
        if not ref_text:
            raise RuntimeError(
                f"No F5-Spanish reference transcript found (expected {ref_wav.with_suffix('.txt')})"
            )

        with tempfile.TemporaryDirectory(prefix="muzska_f5_") as tmp:
            tmp_dir = Path(tmp)
            raw_items = [
                {
                    "id": item_id,
                    "chunks": split_f5_chunks(text),
                    "output_path": str(tmp_dir / f"{idx:03d}_{item_id}.wav"),
                }
                for idx, (item_id, text, _out) in enumerate(items)
            ]
            job_json = tmp_dir / "job.json"
            job_json.write_text(
                json.dumps(
                    {
                        "ref_wav": str(ref_wav),
                        "ref_text": ref_text,
                        "speed": self.speed,
                        "nfe_step": self.nfe_step,
                        "cfg_strength": self.cfg_strength,
                        "pause_seconds": self.pause_seconds,
                        "items": raw_items,
                    },
                    ensure_ascii=False,
                ),
                encoding="utf-8",
            )
            env_timeout = os.environ.get("MUZSKA_F5_TIMEOUT_SECONDS")
            effective_timeout = int(env_timeout) if env_timeout else max(timeout, 900 * len(items))
            with _LOCAL_CLONE_LOCK:
                res = subprocess.run(
                    [str(self.python_bin), "-c", _F5_BATCH_SCRIPT, str(job_json)],
                    capture_output=True,
                    text=True,
                    check=False,
                    timeout=effective_timeout,
                )
            if res.returncode != 0:
                raise RuntimeError(
                    f"F5SpanishTTS failed (exit {res.returncode}): {res.stderr[-1200:]}"
                )

            results: dict[str, SynthesisResult] = {}
            for (item_id, text, out_path), raw_item in zip(items, raw_items, strict=True):
                raw_wav = Path(raw_item["output_path"])
                if not raw_wav.is_file():
                    raise RuntimeError(f"F5-Spanish did not produce expected audio: {raw_wav}")
                LocalVoiceCloneTTS._normalize_to_wav(raw_wav, out_path)
                actual_dur = probe_audio_duration(out_path)
                results[item_id] = SynthesisResult(
                    audio_path=out_path,
                    duration_seconds=actual_dur,
                    backend=self.name,
                    word_timings=estimate_word_timings(text, actual_dur),
                )
            return results

    def synthesize(
        self,
        text: str,
        output_path: Path,
        config: VoiceoverConfig,
        *,
        target_duration: float | None = None,
    ) -> SynthesisResult:
        batch = self.synthesize_batch([("single", text, output_path)], config)
        return batch["single"]


class VoiceboxTTS:
    """Strictly opt-in adapter for local/remote MIT `jamiepine/voicebox` HTTP server.

    Activated ONLY when `VOICEBOX_API_URL` is set and `provider="voicebox"` is selected.
    Never overrides local `f5-spanish` when `provider="auto"`.
    """

    name = "voicebox"

    def __init__(
        self,
        *,
        api_url: str | None = None,
        profile_id: str | None = None,
    ) -> None:
        self.api_url = (api_url or os.environ.get("VOICEBOX_API_URL", "")).strip().rstrip("/")
        self.profile_id = (profile_id or os.environ.get("VOICEBOX_PROFILE_ID", "")).strip() or None

    def is_available(self) -> bool:
        return self.api_url.startswith(("http://", "https://"))

    def synthesize(
        self,
        text: str,
        output_path: Path,
        config: VoiceoverConfig,
        *,
        target_duration: float | None = None,
    ) -> SynthesisResult:
        if not self.is_available():
            raise RuntimeError("VOICEBOX_API_URL is not configured")
        output_path.parent.mkdir(parents=True, exist_ok=True)
        endpoint = f"{self.api_url}/generate"
        payload: dict[str, object] = {
            "text": strip_spoken_beep(text),
            "language": (config.language or "es").split("-")[0],
        }
        if self.profile_id:
            payload["profile_id"] = self.profile_id
        req = urllib.request.Request(
            endpoint,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json", "Accept": "audio/wav"},
            method="POST",
        )
        raw_wav = output_path.with_suffix(".voicebox.wav")
        with urllib.request.urlopen(req, timeout=90) as resp:
            raw_wav.write_bytes(resp.read())

        LocalVoiceCloneTTS._normalize_to_wav(raw_wav, output_path)
        raw_wav.unlink(missing_ok=True)
        actual_dur = probe_audio_duration(output_path)
        return SynthesisResult(
            audio_path=output_path,
            duration_seconds=actual_dur,
            backend=self.name,
            word_timings=estimate_word_timings(text, actual_dur),
        )


class VoiceoverSynthesizer:
    """High-level pluggable TTS facade with automatic fallback chain."""

    def __init__(self, *, offline_only: bool = False) -> None:
        self.offline_only = offline_only
        self.offline_backend = OfflineFFmpegTTS()
        self.f5_spanish_backend = F5SpanishTTS()
        self.local_clone_backend = LocalVoiceCloneTTS()
        self.voicebox_backend = VoiceboxTTS()
        self.edge_backend = EdgeTTSBackend()
        self.elevenlabs_backend = ElevenLabsTTSBackend()

    def resolve_auto_provider(self, config: VoiceoverConfig) -> str:
        """Resolve `"auto"` to the highest-priority available backend on this machine.

        Priority: `MUZSKA_VOICE_PROVIDER` env -> `f5-spanish` -> `local-clone`
        -> `elevenlabs` -> `edge-tts` -> `offline`.
        """
        env_provider = os.environ.get("MUZSKA_VOICE_PROVIDER", "").strip().lower()
        if config.provider == "auto" and env_provider in {
            "f5-spanish",
            "local-clone",
            "xtts",
            "voicebox",
            "edge-tts",
            "elevenlabs",
            "offline",
            "fallback",
        }:
            return env_provider
        if config.provider != "auto":
            return config.provider
        if self.f5_spanish_backend.is_available(config.voice_ref, config.voice_ref_text):
            return "f5-spanish"
        if self.local_clone_backend.is_available(config.voice_ref):
            return "local-clone"
        if self.elevenlabs_backend.is_available():
            return "elevenlabs"
        if self.edge_backend.is_available():
            return "edge-tts"
        return "offline"

    def _effective_provider(self, config: VoiceoverConfig) -> str:
        return self.resolve_auto_provider(config)

    def synthesize(
        self,
        text: str,
        output_path: Path,
        config: VoiceoverConfig,
        *,
        target_duration: float | None = None,
    ) -> SynthesisResult:
        """Synthesize narration text using the configured provider with safe fallback."""
        safe_text = strip_spoken_beep(text) or text
        provider = self._effective_provider(config)
        if self.offline_only or provider in {"offline", "fallback"}:
            return self.offline_backend.synthesize(
                safe_text, output_path, config, target_duration=target_duration
            )

        candidates: list[TTSBackend] = []
        if config.provider == "auto" and not os.environ.get("MUZSKA_VOICE_PROVIDER", "").strip():
            # Full graceful cascade when provider is "auto":
            # f5-spanish -> local-clone -> elevenlabs -> edge-tts -> offline
            if self.f5_spanish_backend.is_available(config.voice_ref, config.voice_ref_text):
                candidates.append(self.f5_spanish_backend)
            if self.local_clone_backend.is_available(config.voice_ref):
                candidates.append(self.local_clone_backend)
            if self.elevenlabs_backend.is_available():
                candidates.append(self.elevenlabs_backend)
            if self.edge_backend.is_available():
                candidates.append(self.edge_backend)
        elif provider == "f5-spanish" and self.f5_spanish_backend.is_available(
            config.voice_ref, config.voice_ref_text
        ):
            candidates.append(self.f5_spanish_backend)
        elif provider in {"local-clone", "xtts"} and self.local_clone_backend.is_available(
            config.voice_ref
        ):
            candidates.append(self.local_clone_backend)
        elif provider == "voicebox" and self.voicebox_backend.is_available():
            candidates.append(self.voicebox_backend)
        elif provider == "elevenlabs" and self.elevenlabs_backend.is_available():
            candidates.append(self.elevenlabs_backend)
        elif provider == "edge-tts" and self.edge_backend.is_available():
            candidates.append(self.edge_backend)

        for backend in candidates:
            try:
                return backend.synthesize(
                    safe_text, output_path, config, target_duration=target_duration
                )
            except Exception:
                continue

        return self.offline_backend.synthesize(
            safe_text, output_path, config, target_duration=target_duration
        )
