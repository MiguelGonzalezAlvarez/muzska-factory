# Media Engine (`services/media-engine`)

Python (`uv`) video production engine for the Muzska89 "Poniendo a Parir" AI Video Software Factory.

## Integrated Stack

1. **yt-dlp** (`ingestor.py`) — Reference video study & gameplay/trailer B-roll search/download
2. **faster-whisper** (`transcriber.py`) — Reference transcription to structured JSON/SRT
3. **Firecrawl** (upstream metadata consumed via `MediaPipelineManifest`)
4. **video-use** (`clip_editor.py`) — Prompt-driven footage selection & scene cutting
5. **auto-editor** (`pause_remover.py`) — Dead-pause stripping & comedic pacing tightening (with FFmpeg `silenceremove` fallback)
6. **HyperFrames** (`hyperframes.py`) — Motion graphics, title cards, sarcastic popups & scorecards (PNG + SVG/HTML)
7. **WhisperX** (`captions.py`) — Word-level synced `.ass`/`.srt` karaoke captions (with TTS-timing fallback)
8. **FFmpeg** (`renderer.py`) — Final 1080p/4K H.264/AAC compositor with audio ducking & loudness verification
9. **Pluggable TTS** (`tts.py`) — Castilian Spanish `edge-tts` (`es-ES-AlvaroNeural`), ElevenLabs/Gemini API hooks, and deterministic offline FFmpeg tone/speech fallback

## Quickstart

```bash
uv sync
uv run media-engine check-tools
uv run pytest
uv run ruff check
```
