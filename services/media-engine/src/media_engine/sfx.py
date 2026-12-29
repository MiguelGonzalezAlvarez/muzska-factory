"""Procedural SFX stinger & background music generator for Muzska89 edits.

Uses pure Python `wave` + `math` (zero external audio asset files required,
blazingly fast, deterministic, 44.1kHz stereo PCM16 WAV) to synthesize:
- All 8 Muzska89 SFX palette cues
- A subtle moody dark-synth background music bed for `sidechaincompress` ducking
"""

from __future__ import annotations

import hashlib
import math
import struct
import wave
from pathlib import Path

SAMPLE_RATE = 44100

SUPPORTED_SFX_CUES: tuple[str, ...] = (
    "record-scratch",
    "vine-boom",
    "metal-gear-alert",
    "dramatic-choir-hit",
    "cash-register",
    "sad-violin-short",
    "violin-sad",
    "crickets-deadpan",
    "smash-cut-whoosh",
    "explosion",
    "flash-boom",
    "smpte-beep",
    "censor-beep",
    "static-zap",
)

SUPPORTED_MUSIC_MOODS: tuple[str, ...] = (
    "epic-brass",
    "salsa-ironic",
    "swing-jazz",
    "chiptune-arcade",
    "piano-melancholic",
    "synth-funk",
    "metal-roast",
    "dead-air",
)


def normalize_sfx_name(cue: str) -> str:
    """Normalize cue identifiers (underscores, whitespace, casing) to canonical kebab-case."""
    cleaned = cue.strip().lower().replace("_", "-").replace(" ", "-")
    aliases = {
        "censor-beep": "censor-beep",
        "censor": "censor-beep",
        "explosion": "explosion",
        "explos": "explosion",
        "flash-boom": "flash-boom",
        "flash": "flash-boom",
        "smpte-beep": "smpte-beep",
        "smpte": "smpte-beep",
        "beep": "censor-beep",
        "static-zap": "static-zap",
        "static": "static-zap",
        "zap": "static-zap",
        "violin-sad": "violin-sad",
        "bass-drop": "vine-boom",
        "scratch": "record-scratch",
        "boom": "vine-boom",
        "alert": "metal-gear-alert",
        "choir": "dramatic-choir-hit",
        "cash": "cash-register",
        "violin": "sad-violin-short",
        "crickets": "crickets-deadpan",
        "whoosh": "smash-cut-whoosh",
    }
    if cleaned in SUPPORTED_SFX_CUES:
        return cleaned
    for key, canonical in aliases.items():
        if key in cleaned:
            return canonical
    return "smash-cut-whoosh"


def _pseudo_noise(seed_int: int) -> float:
    """Fast deterministic pseudo-random sample in [-1.0, 1.0]."""
    x = (seed_int * 1103515245 + 12345) & 0x7FFFFFFF
    return (x / 1073741823.5) - 1.0


def _write_stereo_wav(path: Path, samples: list[float], sample_rate: int = SAMPLE_RATE) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    frames = bytearray()
    for s in samples:
        clamped = max(-0.98, min(0.98, s))
        val = int(clamped * 32767)
        frames.extend(struct.pack("<hh", val, val))
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(bytes(frames))
    return path


def synthesize_sfx_cue(cue: str, output_path: Path) -> Path:
    """Synthesize a punchy procedural WAV stinger for any Muzska89 SFX cue."""
    canonical = normalize_sfx_name(cue)
    samples: list[float] = []

    if canonical == "vine-boom":
        dur = 0.85
        n = int(SAMPLE_RATE * dur)
        phase = 0.0
        for i in range(n):
            t = i / SAMPLE_RATE
            freq = 32.0 + 95.0 * math.exp(-t * 9.0)
            phase += 2.0 * math.pi * freq / SAMPLE_RATE
            env = math.exp(-t * 3.8) * min(1.0, t / 0.008)
            sub = math.sin(phase) + 0.35 * math.sin(phase * 2.0)
            punch = 0.25 * _pseudo_noise(i) * math.exp(-t * 35.0)
            samples.append(0.75 * env * sub + punch)

    elif canonical == "record-scratch":
        dur = 0.48
        n = int(SAMPLE_RATE * dur)
        phase = 0.0
        for i in range(n):
            t = i / SAMPLE_RATE
            # Rapid back-and-forth vinyl pitch sweep
            freq = 620.0 + 480.0 * math.sin(2.0 * math.pi * 11.5 * t) * math.exp(-t * 2.0)
            phase += 2.0 * math.pi * max(120.0, freq) / SAMPLE_RATE
            env = math.sin(math.pi * (t / dur))
            grit = 0.35 * _pseudo_noise(i * 3 + 7)
            tone = math.sin(phase) + 0.4 * math.sin(2.3 * phase)
            samples.append(0.55 * env * (0.65 * tone + grit))

    elif canonical == "metal-gear-alert":
        dur = 0.55
        n = int(SAMPLE_RATE * dur)
        for i in range(n):
            t = i / SAMPLE_RATE
            env = math.exp(-t * 6.5) * min(1.0, t / 0.004)
            # Classic urgent twin-harmonic stab
            f1 = 1046.5 if t < 0.09 else 1567.98
            f2 = f1 * 1.5
            sig = 0.65 * math.sin(2.0 * math.pi * f1 * t) + 0.35 * math.sin(2.0 * math.pi * f2 * t)
            samples.append(0.62 * env * math.tanh(sig * 1.8))

    elif canonical == "dramatic-choir-hit":
        dur = 1.05
        n = int(SAMPLE_RATE * dur)
        chord = (146.83, 174.61, 220.0, 293.66, 349.23)  # D minor dark swell
        for i in range(n):
            t = i / SAMPLE_RATE
            env = min(1.0, t / 0.04) * math.exp(-t * 2.4)
            val = sum(math.sin(2.0 * math.pi * f * t) for f in chord) / len(chord)
            brass = 0.25 * math.sin(2.0 * math.pi * 73.42 * t)
            samples.append(0.70 * env * (val + brass))

    elif canonical == "cash-register":
        dur = 0.65
        n = int(SAMPLE_RATE * dur)
        for i in range(n):
            t = i / SAMPLE_RATE
            if t < 0.08:
                # Mechanical drawer clack
                click = 0.5 * _pseudo_noise(i * 5) * math.exp(-t * 45.0)
                samples.append(click)
            else:
                bt = t - 0.08
                env = math.exp(-bt * 5.2)
                bell = (
                    0.55 * math.sin(2.0 * math.pi * 2093.0 * bt)
                    + 0.30 * math.sin(2.0 * math.pi * 3136.0 * bt)
                    + 0.15 * math.sin(2.0 * math.pi * 4186.0 * bt)
                )
                samples.append(0.60 * env * bell)

    elif canonical == "sad-violin-short":
        dur = 0.95
        n = int(SAMPLE_RATE * dur)
        phase = 0.0
        for i in range(n):
            t = i / SAMPLE_RATE
            base_freq = 587.33 - 140.0 * (t / dur)  # Descending D5 -> ~A4
            vibrato = 5.5 * math.sin(2.0 * math.pi * 6.0 * t)
            phase += 2.0 * math.pi * (base_freq + vibrato) / SAMPLE_RATE
            env = min(1.0, t / 0.08) * math.exp(-max(0.0, t - 0.35) * 3.0)
            # Bow-like rich harmonic tone
            sig = (
                0.55 * math.sin(phase) + 0.25 * math.sin(2.0 * phase) + 0.12 * math.sin(3.0 * phase)
            )
            samples.append(0.55 * env * sig)

    elif canonical == "crickets-deadpan":
        dur = 0.90
        n = int(SAMPLE_RATE * dur)
        for i in range(n):
            t = i / SAMPLE_RATE
            # Two crisp rhythmic chirp pulses
            pulse = (0.05 < t < 0.32) or (0.48 < t < 0.78)
            if not pulse:
                samples.append(0.0)
                continue
            mod = 0.5 + 0.5 * math.sin(2.0 * math.pi * 28.0 * t)
            chirp = math.sin(2.0 * math.pi * 4250.0 * t) + 0.4 * math.sin(
                2.0 * math.pi * 4520.0 * t
            )
            samples.append(0.32 * mod * chirp)

    elif canonical == "explosion":
        # Massive crunchy YouTube-montage boom: sub-bass drop + bandpass roar + debris crackle.
        dur = 1.10
        n = int(SAMPLE_RATE * dur)
        phase = 0.0
        lp1 = 0.0
        lp2 = 0.0
        for i in range(n):
            t = i / SAMPLE_RATE
            freq = 20.0 + 80.0 * math.exp(-t * 7.5)
            phase += 2.0 * math.pi * freq / SAMPLE_RATE
            sub_env = math.exp(-t * 2.8) * min(1.0, t / 0.004)
            sub = math.sin(phase) + 0.55 * math.sin(phase * 1.5) + 0.25 * math.sin(phase * 2.0)
            raw_noise = _pseudo_noise(i * 11 + 3)
            # Bandpass roar (difference of two 1-pole lowpass filters)
            lp1 += (0.04 + 0.24 * math.exp(-t * 3.8)) * (raw_noise - lp1)
            lp2 += 0.015 * (raw_noise - lp2)
            roar = (lp1 - lp2 * 0.45) * math.exp(-t * 2.2) * min(1.0, t / 0.005)
            # Crunchy debris crackle bursts in the first 0.55s
            debris_gate = 1.0 if ((i // 260) % 5 == 0 and t < 0.55) else 0.15
            crackle = 0.55 * raw_noise * debris_gate * math.exp(-t * 7.5)
            samples.append(math.tanh((0.82 * sub_env * sub + 1.05 * roar + crackle) * 1.45))

    elif canonical == "flash-boom":
        dur = 0.95
        n = int(SAMPLE_RATE * dur)
        phase = 0.0
        lp = 0.0
        for i in range(n):
            t = i / SAMPLE_RATE
            freq = 24.0 + 125.0 * math.exp(-t * 9.5)
            phase += 2.0 * math.pi * freq / SAMPLE_RATE
            sub = (
                (math.sin(phase) + 0.4 * math.sin(phase * 2.0))
                * math.exp(-t * 3.2)
                * min(1.0, t / 0.003)
            )
            flash_ping = (
                0.45 * math.sin(2.0 * math.pi * 2350.0 * t)
                + 0.25 * math.sin(2.0 * math.pi * 3520.0 * t)
            ) * math.exp(-t * 18.0)
            raw_noise = _pseudo_noise(i * 13 + 5)
            lp += 0.16 * (raw_noise - lp)
            shock = 0.85 * lp * math.exp(-t * 3.2)
            samples.append(math.tanh((0.85 * sub + flash_ping + shock) * 1.4))

    elif canonical == "censor-beep":
        # Audio-only 1000 Hz broadcast censorship bleep (~0.28s, zero SMPTE color bars).
        dur = 0.28
        n = int(SAMPLE_RATE * dur)
        for i in range(n):
            t = i / SAMPLE_RATE
            env = min(1.0, t / 0.003) * min(1.0, max(0.0, (dur - t) / 0.005))
            samples.append(0.62 * env * math.sin(2.0 * math.pi * 1000.0 * t))

    elif canonical == "smpte-beep":
        # Classic 1000 Hz TV color-bar censorship / hard-cut beep (~0.40s).
        dur = 0.40
        n = int(SAMPLE_RATE * dur)
        for i in range(n):
            t = i / SAMPLE_RATE
            env = min(1.0, t / 0.004) * min(1.0, max(0.0, (dur - t) / 0.006))
            tone = math.sin(2.0 * math.pi * 1000.0 * t)
            samples.append(0.55 * env * tone)

    elif canonical == "static-zap":
        # Gritty TV snow static noise burst with electrical zap transient (~0.35s).
        dur = 0.35
        n = int(SAMPLE_RATE * dur)
        for i in range(n):
            t = i / SAMPLE_RATE
            env = min(1.0, t / 0.005) * min(1.0, max(0.0, (dur - t) / 0.025))
            snow = _pseudo_noise(i * 17 + 29)
            hum = 0.25 * math.sin(2.0 * math.pi * 120.0 * t)
            zap = (
                0.45
                * math.sin(2.0 * math.pi * (900.0 + 1800.0 * math.exp(-t * 25.0)) * t)
                * math.exp(-t * 16.0)
            )
            samples.append(0.58 * env * math.tanh(snow * 0.9 + hum + zap))

    elif canonical == "violin-sad":
        # Tragic descending synth-violin sting for bw-zoom moments (~1.8s).
        dur = 1.80
        n = int(SAMPLE_RATE * dur)
        phase = 0.0
        for i in range(n):
            t = i / SAMPLE_RATE
            # Melancholic minor descent: D5 -> C5 -> Bb4 -> A4
            if t < 0.45:
                base_freq = 587.33
            elif t < 0.90:
                base_freq = 523.25
            elif t < 1.35:
                base_freq = 466.16
            else:
                base_freq = 440.0
            vibrato = 6.0 * math.sin(2.0 * math.pi * 5.8 * t)
            phase += 2.0 * math.pi * (base_freq + vibrato) / SAMPLE_RATE
            env = min(1.0, t / 0.09) * min(1.0, max(0.0, (dur - t) / 0.28))
            sig = (
                0.55 * math.sin(phase)
                + 0.26 * math.sin(2.0 * phase)
                + 0.14 * math.sin(3.0 * phase)
                + 0.08 * math.sin(4.0 * phase)
            )
            samples.append(0.52 * env * sig)

    else:  # smash-cut-whoosh
        dur = 0.38
        n = int(SAMPLE_RATE * dur)
        prev = 0.0
        for i in range(n):
            t = i / SAMPLE_RATE
            env = math.sin(math.pi * (t / dur)) ** 1.5
            raw = _pseudo_noise(i * 7 + 13)
            # Simple low-pass smoothing sweep
            alpha = 0.08 + 0.45 * (t / dur)
            prev = prev + alpha * (raw - prev)
            sub = 0.35 * math.sin(2.0 * math.pi * (90.0 + 180.0 * (t / dur)) * t)
            samples.append(0.65 * env * (prev + sub))

    return _write_stereo_wav(output_path, samples)


def generate_background_music(
    output_path: Path,
    *,
    duration_seconds: float = 16.0,
    seed: str = "muzska-bed",
) -> Path:
    """Generate a subtle, loopable dark-synth/lo-fi video-essay background music bed."""
    dur = max(4.0, min(duration_seconds, 32.0))
    n = int(SAMPLE_RATE * dur)
    root_shift = (int(hashlib.sha256(seed.encode()).hexdigest()[:2], 16) % 3) - 1
    semitone_ratio = 2.0 ** (root_shift / 12.0)

    # 4-bar minor progression (Am - F - Dm - E)
    progression = [
        (110.0, 220.0, 261.63, 329.63),
        (87.31, 174.61, 220.00, 261.63),
        (73.42, 146.83, 220.00, 293.66),
        (82.41, 164.81, 207.65, 246.94),
    ]
    bar_len = dur / len(progression)
    samples: list[float] = []

    for i in range(n):
        t = i / SAMPLE_RATE
        bar_idx = min(len(progression) - 1, int(t / bar_len))
        bar_t = t - bar_idx * bar_len
        chord = progression[bar_idx]

        # Gentle pad envelope per bar + smooth loop boundary fade
        bar_env = min(1.0, bar_t / 0.15) * min(1.0, max(0.0, (bar_len - bar_t) / 0.15))
        loop_env = min(1.0, t / 0.1) * min(1.0, max(0.0, (dur - t) / 0.1))

        # Subtle lo-fi pulse at ~100 BPM
        beat_pulse = 0.78 + 0.22 * math.sin(2.0 * math.pi * 1.667 * t)
        pad = 0.0
        for idx, freq in enumerate(chord):
            f = freq * semitone_ratio
            weight = 0.42 if idx == 0 else 0.19
            pad += weight * math.sin(2.0 * math.pi * f * t)

        samples.append(0.32 * pad * beat_pulse * (0.65 + 0.35 * bar_env) * loop_env)

    return _write_stereo_wav(output_path, samples)


def normalize_music_mood(mood: str | None) -> str:
    """Normalize a music mood tag to one of the supported Muzska89 comedic BGM genres."""
    if not mood:
        return "synth-funk"
    cleaned = mood.strip().lower().replace("_", "-").replace(" ", "-")
    if cleaned in SUPPORTED_MUSIC_MOODS:
        return cleaned
    if any(k in cleaned for k in ("dead", "silence", "silent", "none")):
        return "dead-air"
    if any(k in cleaned for k in ("salsa", "latin", "tropical")):
        return "salsa-ironic"
    if any(k in cleaned for k in ("epic", "brass", "trailer", "orchestr")):
        return "epic-brass"
    if any(k in cleaned for k in ("jazz", "swing", "ragtime")):
        return "swing-jazz"
    if any(k in cleaned for k in ("chip", "arcade", "8bit", "retro")):
        return "chiptune-arcade"
    if any(k in cleaned for k in ("piano", "melanchol", "sad", "sincere", "violin")):
        return "piano-melancholic"
    if any(k in cleaned for k in ("metal", "rock", "rant", "roast")):
        return "metal-roast"
    return "synth-funk"


def generate_music_bed_for_mood(
    mood: str | None,
    output_path: Path,
    *,
    duration_seconds: float = 12.0,
    seed: str = "muzska",
) -> Path:
    """Generate a distinct procedural BGM bed for a Muzska89 genre-switching cue.

    When `mood == "dead-air"`, writes clean digital silence for cut-to-silence comedic drops.
    """
    canonical = normalize_music_mood(mood)
    dur = max(0.5, min(duration_seconds, 60.0))
    n = int(SAMPLE_RATE * dur)

    if canonical == "dead-air":
        return _write_stereo_wav(output_path, [0.0] * n)

    samples: list[float] = []
    if canonical == "salsa-ironic":
        # Upbeat tropical clave + syncopated tumbao bass + bright brassy stabs (118 BPM).
        beat_hz = 118.0 / 60.0
        chord_roots = (130.81, 174.61, 196.00, 174.61)  # C - F - G - F
        for i in range(n):
            t = i / SAMPLE_RATE
            beat = t * beat_hz
            bar_idx = int(beat // 4) % len(chord_roots)
            root = chord_roots[bar_idx]
            sub_beat = beat % 4.0
            # Syncopated tumbao bass pulse on 1, 2.5, 4
            bass_env = math.exp(-((sub_beat % 1.5) * 4.2))
            bass = 0.45 * math.sin(2.0 * math.pi * root * t) * bass_env
            # Bright montuno piano/brass stabs
            stab_env = math.exp(-((sub_beat % 0.5) * 7.5))
            stab = (
                0.22 * math.sin(2.0 * math.pi * root * 2.0 * t)
                + 0.18 * math.sin(2.0 * math.pi * root * 2.5 * t)
                + 0.15 * math.sin(2.0 * math.pi * root * 3.0 * t)
            ) * stab_env
            # Crisp wooden clave clicks on 3-2 pattern
            clave_hit = any(abs(sub_beat - pos) < 0.04 for pos in (0.0, 0.75, 1.5, 2.5, 3.0))
            clave = 0.25 * math.sin(2.0 * math.pi * 2450.0 * t) if clave_hit else 0.0
            fade = min(1.0, t / 0.08) * min(1.0, max(0.0, (dur - t) / 0.08))
            samples.append(0.36 * fade * (bass + stab + clave))

    elif canonical == "epic-brass":
        # Mock-epic orchestral trailer brass swells + deep timpani hits.
        chords = [
            (73.42, 146.83, 220.00, 261.63),  # Dm
            (58.27, 116.54, 174.61, 233.08),  # Bb
            (65.41, 130.81, 196.00, 261.63),  # C
            (55.00, 110.00, 164.81, 220.00),  # A
        ]
        for i in range(n):
            t = i / SAMPLE_RATE
            bar_idx = int(t // 2.0) % len(chords)
            bar_t = t % 2.0
            swell = min(1.0, bar_t / 0.35) * (0.75 + 0.25 * math.sin(math.pi * bar_t / 2.0))
            brass = 0.0
            for f in chords[bar_idx]:
                brass += 0.22 * math.tanh(1.8 * math.sin(2.0 * math.pi * f * t))
            timp = 0.35 * math.sin(2.0 * math.pi * 62.0 * bar_t) * math.exp(-bar_t * 6.0)
            fade = min(1.0, t / 0.1) * min(1.0, max(0.0, (dur - t) / 0.1))
            samples.append(0.34 * fade * (brass * swell + timp))

    elif canonical == "swing-jazz":
        # Walking upright bass + upbeat game-show swing chords (132 BPM).
        walk = (98.0, 110.0, 123.47, 130.81, 146.83, 130.81, 123.47, 110.0)
        beat_hz = 132.0 / 60.0
        for i in range(n):
            t = i / SAMPLE_RATE
            step = int(t * beat_hz)
            step_t = (t * beat_hz) - step
            f_bass = walk[step % len(walk)]
            bass = 0.50 * math.sin(2.0 * math.pi * f_bass * t) * math.exp(-step_t * 3.5)
            comp = (
                0.20 * math.sin(2.0 * math.pi * f_bass * 3.0 * t)
                + 0.16 * math.sin(2.0 * math.pi * f_bass * 3.75 * t)
            ) * math.exp(-step_t * 6.0)
            fade = min(1.0, t / 0.08) * min(1.0, max(0.0, (dur - t) / 0.08))
            samples.append(0.34 * fade * (bass + comp))

    elif canonical == "chiptune-arcade":
        # Retro 8-bit square-wave arpeggio + triangle bassline.
        arp = (523.25, 659.25, 783.99, 1046.50, 783.99, 659.25)
        for i in range(n):
            t = i / SAMPLE_RATE
            idx_n = int(t * 10.0)
            f_lead = arp[idx_n % len(arp)]
            f_bass = 130.81 if (idx_n // 6) % 2 == 0 else 196.00
            sq = 1.0 if math.sin(2.0 * math.pi * f_lead * t) >= 0 else -1.0
            tri = (2.0 / math.pi) * math.asin(math.sin(2.0 * math.pi * f_bass * t))
            fade = min(1.0, t / 0.06) * min(1.0, max(0.0, (dur - t) / 0.06))
            samples.append(0.24 * fade * (0.45 * sq + 0.55 * tri))

    elif canonical == "piano-melancholic":
        # Soft solo piano minor arpeggio for sincere fairness pivots & tragic bathos.
        notes = (220.0, 261.63, 329.63, 392.00, 329.63, 261.63, 196.00, 246.94)
        for i in range(n):
            t = i / SAMPLE_RATE
            step = int(t * 2.2)
            step_t = (t * 2.2) - step
            f = notes[step % len(notes)]
            env = math.exp(-step_t * 3.4) * min(1.0, step_t / 0.015)
            piano = (
                0.65 * math.sin(2.0 * math.pi * f * t)
                + 0.25 * math.sin(2.0 * math.pi * f * 2.0 * t)
                + 0.10 * math.sin(2.0 * math.pi * f * 3.0 * t)
            )
            fade = min(1.0, t / 0.12) * min(1.0, max(0.0, (dur - t) / 0.12))
            samples.append(0.34 * fade * env * piano)

    elif canonical == "metal-roast":
        # Driving distorted power-chord chug for montage roasts.
        riffs = (82.41, 82.41, 98.00, 110.00)
        for i in range(n):
            t = i / SAMPLE_RATE
            step = int(t * 6.0)
            step_t = (t * 6.0) - step
            f = riffs[(step // 2) % len(riffs)]
            chug = math.sin(2.0 * math.pi * f * t) + 0.7 * math.sin(2.0 * math.pi * f * 1.5 * t)
            distorted = math.tanh(chug * 3.2) * math.exp(-step_t * 4.0)
            fade = min(1.0, t / 0.06) * min(1.0, max(0.0, (dur - t) / 0.06))
            samples.append(0.30 * fade * distorted)

    else:  # synth-funk
        return generate_background_music(output_path, duration_seconds=dur, seed=seed)

    return _write_stereo_wav(output_path, samples)
