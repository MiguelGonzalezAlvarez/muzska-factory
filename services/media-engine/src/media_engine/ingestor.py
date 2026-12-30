"""yt-dlp wrapper for reference video study and B-roll footage ingestion.

Security notes:
- Never invokes shell=True.
- Validates URLs to allow only http/https schemes or ytsearch queries.
- Strictly sanitizes filenames to prevent path traversal.
"""

from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import time
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from pathlib import Path
from urllib.parse import urlparse

from media_engine.clip_filter import (
    BANNED_TITLE_KEYWORDS,
    build_clean_broll_query,
    detect_split_screen,
)

SAFE_FILENAME_RE = re.compile(r"[^a-zA-Z0-9._-]+")
ALLOWED_SCHEMES = {"http", "https"}


def sanitize_filename(name: str, max_length: int = 80) -> str:
    """Return a filesystem-safe, traversal-free filename stem."""
    cleaned = SAFE_FILENAME_RE.sub("_", name.strip()).strip("._-")
    if not cleaned:
        cleaned = "media_asset"
    return cleaned[:max_length]


def validate_media_target(target: str) -> str:
    """Validate that target is an http(s) URL or a safe ytsearch query."""
    target = target.strip()
    if not target:
        raise ValueError("Media target must not be empty")
    if target.startswith("ytsearch"):
        if ":" not in target:
            raise ValueError("ytsearch target must have the form 'ytsearchN:<query>'")
        return target
    parsed = urlparse(target)
    if parsed.scheme not in ALLOWED_SCHEMES or not parsed.netloc:
        raise ValueError(f"Unsupported or unsafe media URL: {target!r}")
    return target


@dataclass(frozen=True)
class IngestedAsset:
    """Metadata and local path of an ingested video or audio file."""

    source_query: str
    local_path: Path
    title: str
    duration_seconds: float
    uploader: str | None = None


class MediaIngestor:
    """Wrapper around yt-dlp with rate-limiting and safe output naming."""

    def __init__(
        self,
        output_dir: Path,
        *,
        rate_limit_seconds: float = 1.0,
        max_download_rate: str = "4M",
        yt_dlp_bin: str | None = None,
        cookies_file: Path | None = None,
    ) -> None:
        self.output_dir = output_dir.resolve()
        self.output_dir.mkdir(parents=True, exist_ok=True)
        self.rate_limit_seconds = max(0.0, rate_limit_seconds)
        self.max_download_rate = max_download_rate
        self.yt_dlp_bin = yt_dlp_bin or shutil.which("yt-dlp") or "yt-dlp"
        env_cookies = os.environ.get("YT_DLP_COOKIES")
        self.cookies_file = cookies_file or (Path(env_cookies) if env_cookies else None)
        self._last_request_ts: float = 0.0

    def _cookie_args(self) -> list[str]:
        if self.cookies_file and self.cookies_file.exists():
            return ["--cookies", str(self.cookies_file.resolve())]
        return []

    def _throttle(self) -> None:
        if self.rate_limit_seconds <= 0:
            return
        elapsed = time.monotonic() - self._last_request_ts
        if elapsed < self.rate_limit_seconds:
            time.sleep(self.rate_limit_seconds - elapsed)
        self._last_request_ts = time.monotonic()

    def _safe_output_template(self, prefix: str) -> str:
        safe_prefix = sanitize_filename(prefix)
        return str(self.output_dir / f"{safe_prefix}_%(id)s.%(ext)s")

    def fetch_metadata(self, target: str) -> dict[str, object]:
        """Fetch video metadata as JSON without downloading media."""
        validated = validate_media_target(target)
        self._throttle()
        cmd = [
            self.yt_dlp_bin,
            *self._cookie_args(),
            "--no-playlist",
            "--dump-single-json",
            "--no-warnings",
            "--",
            validated,
        ]
        result = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=60)
        if result.returncode != 0:
            raise RuntimeError(f"yt-dlp metadata fetch failed: {result.stderr.strip()}")
        return json.loads(result.stdout)

    def download_reference_video(
        self,
        youtube_url: str,
        *,
        audio_only: bool = True,
        prefix: str = "reference",
    ) -> IngestedAsset:
        """Download a Muzska89 reference video (or audio track) for style study."""
        validated = validate_media_target(youtube_url)
        self._throttle()
        out_tmpl = self._safe_output_template(prefix)
        cmd = [
            self.yt_dlp_bin,
            *self._cookie_args(),
            "--no-playlist",
            "--restrict-filenames",
            "--limit-rate",
            self.max_download_rate,
            "--print-json",
            "-o",
            out_tmpl,
        ]
        if audio_only:
            cmd.extend(["-x", "--audio-format", "wav"])
        else:
            cmd.extend(["-f", "bestvideo[height<=1080]+bestaudio/best[height<=1080]"])
        cmd.extend(["--", validated])

        result = subprocess.run(cmd, capture_output=True, text=True, check=False, timeout=300)
        if result.returncode != 0:
            raise RuntimeError(f"yt-dlp reference download failed: {result.stderr.strip()}")
        return self._parse_download_output(validated, result.stdout)

    def search_broll(
        self,
        query: str,
        *,
        max_results: int = 1,
        max_duration_seconds: int = 300,
        timeout_seconds: int = 60,
        download_section: str | None = "*00:00-00:45",
        enforce_clean_filter: bool = True,
    ) -> list[IngestedAsset]:
        """Search and download clean gameplay/trailer B-roll clips via `ytsearchN:<query>`."""
        clean_query = build_clean_broll_query(query) if enforce_clean_filter else query.strip()
        if not clean_query:
            return []
        count = max(1, min(max_results, 5))
        search_target = f"ytsearch{count}:{clean_query}"
        self._throttle()
        out_tmpl = self._safe_output_template(f"broll_{query.strip()}")

        match_clauses = [f"duration <= {max_duration_seconds}"]
        if enforce_clean_filter and BANNED_TITLE_KEYWORDS:
            import re

            banned_pattern = "|".join(re.escape(kw) for kw in BANNED_TITLE_KEYWORDS)
            match_clauses.append(f'title !~= "(?i)({banned_pattern})"')
        match_filter_expr = " & ".join(match_clauses)

        def _build_cmd(section: str | None) -> list[str]:
            cmd = [
                self.yt_dlp_bin,
                *self._cookie_args(),
                "--no-playlist",
                "--restrict-filenames",
                "--limit-rate",
                self.max_download_rate,
                "--match-filter",
                match_filter_expr,
                "-f",
                "mp4[height<=1080]/best[height<=1080]/best",
                "--print-json",
                "-o",
                out_tmpl,
            ]
            if section:
                cmd.extend(["--download-sections", section])
            cmd.extend(["--", search_target])
            return cmd

        result = subprocess.run(
            _build_cmd(download_section),
            capture_output=True,
            text=True,
            check=False,
            timeout=timeout_seconds,
        )
        if result.returncode != 0 and download_section:
            # Retry without --download-sections if the format/extractor rejects ranged download.
            result = subprocess.run(
                _build_cmd(None),
                capture_output=True,
                text=True,
                check=False,
                timeout=timeout_seconds,
            )
        if result.returncode != 0:
            raise RuntimeError(f"yt-dlp B-roll search failed: {result.stderr.strip()}")

        assets: list[IngestedAsset] = []
        for line in result.stdout.splitlines():
            line = line.strip()
            if not line.startswith("{"):
                continue
            assets.append(self._parse_download_output(search_target, line))
        return assets

    def search_broll_batch(
        self,
        queries: list[str],
        *,
        max_unique_queries: int = 5,
        per_query_timeout: int = 45,
        max_workers: int = 3,
    ) -> list[Path]:
        """Deduplicate queries, reuse cached clips, and download missing B-roll in parallel."""
        unique_queries: list[str] = []
        seen: set[str] = set()
        for q in queries:
            norm = " ".join(q.strip().lower().split())
            if norm and norm not in seen:
                seen.add(norm)
                unique_queries.append(q.strip())
            if len(unique_queries) >= max_unique_queries:
                break

        def _fetch_one(query: str) -> list[Path]:
            prefix = sanitize_filename(f"broll_{query}")
            cached = sorted(self.output_dir.glob(f"{prefix}_*.mp4"))
            if cached:
                clean_cached = [p.resolve() for p in cached if detect_split_screen(p).accepted]
                if clean_cached:
                    return [clean_cached[0]]
            try:
                assets = self.search_broll(
                    query,
                    max_results=1,
                    max_duration_seconds=240,
                    timeout_seconds=per_query_timeout,
                )
                return [
                    a.local_path
                    for a in assets
                    if a.local_path.exists() and detect_split_screen(a.local_path).accepted
                ]
            except Exception:
                return []

        if not unique_queries:
            return []

        workers = max(1, min(max_workers, len(unique_queries)))
        if workers == 1:
            results = [_fetch_one(q) for q in unique_queries]
        else:
            with ThreadPoolExecutor(max_workers=workers) as pool:
                results = list(pool.map(_fetch_one, unique_queries))

        collected: list[Path] = []
        for paths in results:
            collected.extend(paths)
        return collected

    def _parse_download_output(self, source_query: str, raw_json: str) -> IngestedAsset:
        lines = [ln.strip() for ln in raw_json.splitlines() if ln.strip().startswith("{")]
        if not lines:
            raise RuntimeError("yt-dlp did not return JSON metadata for downloaded asset")
        payload = json.loads(lines[-1])
        filename = payload.get("_filename") or payload.get("filename")
        if not filename:
            requested = payload.get("requested_downloads") or []
            if requested and isinstance(requested, list):
                filename = requested[0].get("filepath")
        if not filename:
            raise RuntimeError("Could not determine downloaded file path from yt-dlp output")
        local_path = Path(str(filename)).resolve()
        return IngestedAsset(
            source_query=source_query,
            local_path=local_path,
            title=str(payload.get("title") or local_path.stem),
            duration_seconds=float(payload.get("duration") or 0.0),
            uploader=payload.get("uploader"),
        )
