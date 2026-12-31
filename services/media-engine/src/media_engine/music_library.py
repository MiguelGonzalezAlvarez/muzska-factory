"""Real CC-BY 4.0 stereo music library backed by Incompetech (`pieces.json`).

Downloads and caches real full-bandwidth stereo MP3 tracks from Kevin MacLeod's
Incompetech royalty-free catalog (zero API key required!) mapped to Muzska89's
8 genre-switching comedic moods. Cleanly falls back to `sfx.py` synthesis ONLY
when offline/CI or when `allow_network=False`.
"""

from __future__ import annotations

import hashlib
import json
import os
import shutil
import subprocess
import urllib.parse
import urllib.request
from pathlib import Path

from media_engine.sfx import generate_music_bed_for_mood, normalize_music_mood

INCOMPETECH_CATALOG_URL = "https://incompetech.com/music/royalty-free/pieces.json"
INCOMPETECH_MP3_BASE = "https://incompetech.com/music/royalty-free/mp3-royaltyfree/"

# Curated CC-BY 4.0 Incompetech mood -> preferred genre/feel keywords + known classic filenames.
MOOD_CATALOG_RULES: dict[str, dict[str, list[str]]] = {
    "epic-brass": {
        "keywords": ["epic", "action", "trailer", "orchestral", "brass", "dramatic"],
        "preferred_files": ["Volatile Reaction.mp3", "Clash Defiant.mp3", "Epic Unease.mp3"],
    },
    "salsa-ironic": {
        "keywords": ["latin", "salsa", "bossa", "samba", "tropical", "calypso"],
        "preferred_files": ["Bossa Antigua.mp3", "Samba Isobel.mp3", "Quasi Motion.mp3"],
    },
    "swing-jazz": {
        "keywords": ["jazz", "swing", "ragtime", "lounge", "quirky", "comedy"],
        "preferred_files": [
            "Airport Lounge.mp3",
            "Bassa Island Game Loop.mp3",
            "Sneaky Snitch.mp3",
        ],
    },
    "synth-funk": {
        "keywords": ["funk", "groove", "disco", "retro", "upbeat", "electronic"],
        "preferred_files": ["Funkorama.mp3", "Voxel Revolution.mp3", "George Street Shuffle.mp3"],
    },
    "piano-melancholic": {
        "keywords": ["piano", "sad", "somber", "melancholic", "classical", "emotional"],
        "preferred_files": ["Sad Trio.mp3", "Heartbreaking.mp3", "Gymnopedie No 1.mp3"],
    },
    "chiptune-arcade": {
        "keywords": ["8-bit", "chiptune", "arcade", "video game", "pixel", "synth"],
        "preferred_files": ["Pixelland.mp3", "8bit Dungeon Boss.mp3", "Cyberspace.mp3"],
    },
    "metal-roast": {
        "keywords": ["rock", "metal", "heavy", "aggressive", "intense", "punk"],
        "preferred_files": ["Take a Chance.mp3", "Movement Proposition.mp3", "Rynos Theme.mp3"],
    },
    "dead-air": {
        "keywords": [],
        "preferred_files": [],
    },
}


class MusicLibrary:
    """Caches and serves real stereo CC-BY 4.0 Incompetech tracks per Muzska89 mood."""

    def __init__(
        self,
        cache_dir: Path | None = None,
        *,
        ffmpeg_bin: str | None = None,
        allow_network: bool = True,
    ) -> None:
        if cache_dir is not None:
            self.cache_dir = Path(cache_dir).expanduser().resolve()
        else:
            env_dir = os.environ.get("MUZSKA_MUSIC_CACHE_DIR")
            self.cache_dir = (
                Path(env_dir).expanduser().resolve()
                if env_dir
                else (Path.home() / ".cache" / "muzska-factory" / "music")
            )
        self.cache_dir.mkdir(parents=True, exist_ok=True)
        self.ffmpeg_bin = ffmpeg_bin or shutil.which("ffmpeg") or "ffmpeg"
        self.allow_network = allow_network
        self._catalog_cache: list[dict[str, object]] | None = None

    def _load_catalog(self) -> list[dict[str, object]]:
        if self._catalog_cache is not None:
            return self._catalog_cache
        local_catalog = self.cache_dir / "incompetech_pieces.json"
        if local_catalog.is_file():
            try:
                data = json.loads(local_catalog.read_text(encoding="utf-8"))
                if isinstance(data, list):
                    self._catalog_cache = data
                    return data
            except Exception:
                pass
        if not self.allow_network:
            return []
        try:
            req = urllib.request.Request(
                INCOMPETECH_CATALOG_URL,
                headers={
                    "User-Agent": "muzska-factory/0.7 (+https://github.com/MiguelGonzalezAlvarez/muzska-factory)"
                },
            )
            with urllib.request.urlopen(req, timeout=15) as resp:
                raw = resp.read().decode("utf-8", errors="replace")
            data = json.loads(raw)
            if isinstance(data, list):
                local_catalog.write_text(raw, encoding="utf-8")
                self._catalog_cache = data
                return data
        except Exception:
            return []
        return []

    def pick_track_filename(self, mood: str) -> str | None:
        """Select a matching Incompetech MP3 filename for a normalized mood."""
        canonical = normalize_music_mood(mood)
        if canonical == "dead-air":
            return None
        rules = MOOD_CATALOG_RULES.get(canonical, MOOD_CATALOG_RULES["synth-funk"])
        catalog = self._load_catalog()

        # 1. Match preferred known classics if present in catalog.
        if catalog:
            by_file = {
                str(item.get("filename", "")): item
                for item in catalog
                if isinstance(item, dict) and item.get("filename")
            }
            for pref in rules["preferred_files"]:
                if pref in by_file:
                    return pref
            # 2. Score catalog entries by genre/feel/instruments keyword overlap.
            best_file: str | None = None
            best_score = 0
            keywords = rules["keywords"]
            for item in catalog:
                if not isinstance(item, dict):
                    continue
                fname = str(item.get("filename") or "").strip()
                if not fname.lower().endswith(".mp3"):
                    continue
                haystack = " ".join(
                    str(item.get(k, "")).lower()
                    for k in ("genre", "feel", "instruments", "description", "title")
                )
                score = sum(1 for kw in keywords if kw in haystack)
                if score > best_score:
                    best_score = score
                    best_file = fname
            if best_file:
                return best_file

        # 3. Direct preferred filename fallback if catalog couldn't be loaded.
        return rules["preferred_files"][0] if rules["preferred_files"] else None

    def _download_mp3(self, filename: str) -> Path | None:
        safe_name = Path(filename).name
        cached_mp3 = self.cache_dir / safe_name
        if cached_mp3.is_file() and cached_mp3.stat().st_size > 10_000:
            return cached_mp3
        if not self.allow_network:
            return None
        url = INCOMPETECH_MP3_BASE + urllib.parse.quote(safe_name)
        try:
            req = urllib.request.Request(
                url,
                headers={"User-Agent": "muzska-factory/0.7"},
            )
            with urllib.request.urlopen(req, timeout=25) as resp:
                data = resp.read()
            if len(data) > 10_000:
                cached_mp3.write_bytes(data)
                return cached_mp3
        except Exception:
            return None
        return None

    def is_ace_step_available(self) -> bool:
        api_url = os.environ.get("ACE_STEP_API_URL", "").strip()
        return api_url.startswith(("http://", "https://"))

    def fetch_ace_step_sting(
        self,
        prompt: str,
        output_wav: Path,
        *,
        duration_seconds: float,
    ) -> tuple[Path, str] | None:
        """Optional serverless MIT ACE-Step 1.5 music sting hook (strictly opt-in via env)."""
        api_url = os.environ.get("ACE_STEP_API_URL", "").strip()
        if not self.allow_network or not api_url.startswith(("http://", "https://")):
            return None
        clean_prompt = prompt.strip()
        if not clean_prompt:
            return None

        ace_dir = self.cache_dir / "ace-step"
        ace_dir.mkdir(parents=True, exist_ok=True)
        digest = hashlib.sha256(
            f"{clean_prompt}:{round(duration_seconds, 1)}".encode()
        ).hexdigest()[:16]
        cached_raw = ace_dir / f"ace_{digest}.wav"

        if not (cached_raw.is_file() and cached_raw.stat().st_size > 1000):
            try:
                headers = {"Content-Type": "application/json", "Accept": "audio/wav"}
                api_key = os.environ.get("ACE_STEP_API_KEY", "").strip()
                if api_key:
                    headers["Authorization"] = f"Bearer {api_key}"
                req = urllib.request.Request(
                    api_url,
                    data=json.dumps(
                        {"prompt": clean_prompt, "duration_seconds": round(duration_seconds, 2)}
                    ).encode("utf-8"),
                    headers=headers,
                    method="POST",
                )
                with urllib.request.urlopen(req, timeout=45) as resp:
                    audio_bytes = resp.read()
                if len(audio_bytes) > 1000:
                    cached_raw.write_bytes(audio_bytes)
            except Exception:
                return None

        if not cached_raw.is_file():
            return None
        output_wav.parent.mkdir(parents=True, exist_ok=True)
        cmd = [
            self.ffmpeg_bin,
            "-y",
            "-i",
            str(cached_raw),
            "-t",
            f"{max(0.5, duration_seconds):.3f}",
            "-ar",
            "48000",
            "-ac",
            "2",
            "-c:a",
            "pcm_s16le",
            str(output_wav),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=60)
        if res.returncode == 0 and output_wav.is_file():
            return (output_wav, f"ace-step:{digest}")
        return None

    def get_mood_bed(
        self,
        mood: str | None,
        output_wav: Path,
        *,
        duration_seconds: float,
        seed: str = "muzska",
        ace_step_prompt: str | None = None,
    ) -> tuple[Path, str]:
        """Return `(wav_path, source_tag)` for the requested mood with true stereo width.

        - `dead-air` always returns true digital silence (`dead-air-silence`).
        - If `ACE_STEP_API_URL` is set and `ace_step_prompt` is provided, tries ACE-Step 1.5 first.
        - Real cached/downloaded Incompetech stereo MP3s are trimmed/looped to `duration_seconds`
          with subtle stereo widening (`stereotools=mlev=1.0:slev=1.25`).
        - Falls back to procedural `sfx.generate_music_bed_for_mood` ONLY when offline/CI.
        """
        canonical = normalize_music_mood(mood)
        dur = max(0.5, duration_seconds)
        if canonical == "dead-air":
            generate_music_bed_for_mood("dead-air", output_wav, duration_seconds=dur, seed=seed)
            return (output_wav, "dead-air-silence")

        if ace_step_prompt:
            ace_res = self.fetch_ace_step_sting(ace_step_prompt, output_wav, duration_seconds=dur)
            if ace_res is not None:
                return ace_res

        # Check pre-cached mood mp3 or fetch from Incompetech.
        fname = self.pick_track_filename(canonical)
        mp3_path = self._download_mp3(fname) if fname else None
        if mp3_path is not None and mp3_path.is_file():
            output_wav.parent.mkdir(parents=True, exist_ok=True)
            cmd = [
                self.ffmpeg_bin,
                "-y",
                "-stream_loop",
                "-1",
                "-i",
                str(mp3_path),
                "-t",
                f"{dur:.3f}",
                "-af",
                "stereotools=mlev=1.0:slev=1.25",
                "-ar",
                "48000",
                "-ac",
                "2",
                "-c:a",
                "pcm_s16le",
                str(output_wav),
            ]
            res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=60)
            if res.returncode == 0 and output_wav.exists():
                return (output_wav, f"incompetech:{mp3_path.name}")

        # Offline/CI fallback: procedural bed + subtle stereo width expansion so corr < 1.0.
        raw_fallback = output_wav.with_suffix(".mono_fallback.wav")
        generate_music_bed_for_mood(canonical, raw_fallback, duration_seconds=dur, seed=seed)
        cmd = [
            self.ffmpeg_bin,
            "-y",
            "-i",
            str(raw_fallback),
            "-af",
            "haas=level_in=1:level_out=1:side_gain=0.45:middle_source=left:left_delay=2.0:right_delay=9.5",
            "-ar",
            "48000",
            "-ac",
            "2",
            "-c:a",
            "pcm_s16le",
            str(output_wav),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=60)
        raw_fallback.unlink(missing_ok=True)
        if res.returncode != 0 or not output_wav.exists():
            generate_music_bed_for_mood(canonical, output_wav, duration_seconds=dur, seed=seed)
        return (output_wav, f"synth-fallback:{canonical}")
