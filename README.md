# Muzska89 AI Video Software Factory (`muzska-factory`)

> **ES:** Fábrica de Software de Vídeo con IA inspirada en **Mastra AI Software Factory** y el legendario formato **"Poniendo a Parir"** de **Muzska89**. Produce ensayos/críticas humorísticas de **>= 12 minutos** en español sobre videojuegos, series o películas, con registro de modelos `@champion` / `@challenger` y un motor multimedia de 8 herramientas.
>
> **EN:** A Mastra-inspired AI Video Software Factory that produces **>= 12-minute** Spanish comedic video essays in the iconic **Muzska89 "Poniendo a Parir"** style for videogames, series, or movies — powered by Bun + TypeScript, a `@champion` vs `@challenger` Model & Style Registry, and a Python (`uv`) 8-tool media production engine.

---

## Highlights

- **Mastra-Inspired 8-Stage Factory Pipeline (`@muzska/factory`):** `Intake -> StyleLoad -> DeepResearch -> ScriptGeneration -> ChampionChallengerEval -> AssetProduction -> VideoRender -> QualityGate` with persisted run artifacts (`.factory/runs/<runId>/`), multi-source research (**Fandom MediaWiki / RAWG / Steam Reviews / Wikipedia**), a tiered LLM brain (**Gemini → OpenRouter → local Ollama**), Format & Polarity routing (`essay` vs `short_pap` / `long_pap` / `dialogue_skit`), and fast `shotBeats` EDLs.
- **ML-Lifecycle Model & Style Registry (`@muzska/registry`):** Versioned Muzska89 Style DNA (`v1`, `v2`, ...) with `@champion`, `@challenger`, and `@archived` tags, empirical `n=20` similarity scoring, automated **Tetris-Swap** & fake-receipt/spoken-BEEP forensic gates, promotion gates, instant rollback, and production feedback loops.
- **Pro CPU-First Media Production Stack (`services/media-engine`):**
  1. **`yt-dlp` + PySceneDetect + OpenCV anti-splitscreen** — Clean `no commentary` gameplay ingestion, watermark/split-screen rejection, and fast multi-shot `shotBeats` cutting (`8–16 CPM`).
  2. **`faster-whisper`** — Fast transcription of reference videos into timestamped JSON/SRT.
  3. **`Firecrawl` + Fandom/RAWG/Steam** — Structured game/series/movie research (bosses, mechanics, verified Metacritic/release facts, flaws, memes) with deterministic offline fallbacks.
  4. **`video-use` + `shotBeats`** — Prompt-driven footage selector & scene cutter mapping script cues to unique clips.
  5. **`auto-editor`** — Gentle pause trimming preserving real Muzska89 comedic dead-air beats (`maxPauseMs: 2500`).
  6. **`HyperFrames`** — Raw YouTube overlays (`punchline-card`, `receipt-card`, `vision-sidebar`, Impact-style titles) with zero burned-in Spanish VO subtitles by default.
  7. **Incompetech Stereo BGM + `pedalboard`/FFmpeg Vocal EQ Mastering** — Real CC-BY 4.0 stereo genre-switching music beds, vocal de-mud/presence EQ (`-3 dB @ 320 Hz`, `+4 dB @ 3.2 kHz`, `+2.5 dB @ 6.5 kHz`), dynamic `LRA=11 / -12 LUFS` mastering, and audio-only `1 kHz` `censor-beep` splices.
  8. **`FFmpeg` + Local Voice Cloning (`F5-Spanish` / `XTTS-v2`)** — Final 1080p / 4K H.264 + 48 kHz AAC compositor with multi-emotion voice ref routing and automatic `auto` provider detection.
- **Modern Bun Toolchain:** Fast workspaces, native `bun test`, strict TypeScript (`tsc --noEmit`), and Biome (`bun run lint`, `bun run fmt`, `bun run check`).

---

## Quick Start

### Prerequisites

- **Bun** (`>= 1.2`): `curl -fsSL https://bun.sh/install | bash`
- **uv** (`>= 0.5`) & **Python 3.11+**: `curl -LsSf https://astral.sh/uv/install.sh | sh`
- **FFmpeg** on `PATH` (for video rendering)

### Install

```bash
# TypeScript workspace (Bun)
bun install

# Python Media Engine (uv)
cd services/media-engine && uv sync --dev
```

### Produce a Video

Zero-flag defaults: **13-minute** full production, **auto-detected local cloned voice** (`f5-spanish` -> `local-clone` -> `edge-tts` fallback), automatic Peninsular Spanish (`es-ES`) phonetics, real Muzska89 comedic dead-air beats (`maxPauseMs: 2500`), **zero burned-in subtitles**, and **empirical `n=20` Muzska89 editing** (clean raw gameplay cuts, evidence `receipt-card`s, pure-black `punchline-card`s, retro `*VISION` sidebars, 6–8+ genre-switching `musicMood` beds, and audio-only `censor-beep`s).

```bash
# Full 13-minute production with your auto-detected cloned voice (zero flags needed!)
bun run produce "Monster Hunter World"

# Fast 2-minute multi-act test preview (great for checking voice + VFX + transitions)
bun run produce "Monster Hunter World" --preview-minutes 2

# Reference-paced production guided by a studied VIDEO.md blueprint + HyperFrames CLI overlays
bun run produce "Bloodborne" --reference-blueprint .factory/study/reference-blueprint.json --overlay-engine auto

# Series or movie in 4K (optional --captions to enable burned-in subtitles, --interactive to pause at approval gate)
bun run produce "The Witcher" --type series --resolution 4k
bun run produce "Morbius" --type movie --preview-minutes 2

# Instant offline smoke test (no network/GPU/voice weights required)
bun run produce "Dark Souls II" --type videogame --dry-run
```

### Registry, Reference Study & Clean-Room Shorts Commands

```bash
# Inspect and manage @champion / @challenger Style DNA versions
bun run packages/factory/src/cli.ts registry list
bun run packages/factory/src/cli.ts registry eval
bun run packages/factory/src/cli.ts registry promote
bun run packages/factory/src/cli.ts registry rollback v1

# Check installed media tools & run Python engine directly
cd services/media-engine
uv run media-engine check-tools

# Study any local MP4 or YouTube URL -> emits VIDEO.md + reference-blueprint.json (rea-video optional + FFmpeg built-in)
uv run media-engine study "https://www.youtube.com/watch?v=1vQuHvXX550" --blueprint-out ../../.factory/study

# Export up to 5 clean-room vertical 1080x1920 (9:16) Shorts from shortClipCandidate scenes (zero captions by default)
uv run media-engine export-shorts ../../.factory/runs/<runId>/media-manifest.json --input ../../output/video.mp4 --output-dir ../../output/shorts
```

---

## Development & Verification

```bash
# TypeScript / Bun checks
bun run check       # Biome lint + format check
bun run typecheck   # Strict tsc --noEmit
bun test            # All Bun unit & integration tests

# Python Media Engine checks
cd services/media-engine
uv run ruff check .
uv run pytest
```

---

## Environment Variables (Optional)

The factory runs end-to-end even without paid API keys thanks to deterministic offline/CPU fallbacks. To unlock live APIs:

| Variable | Purpose |
| --- | --- |
| `FIRECRAWL_API_KEY` | Live web scraping & research via Firecrawl |
| `GEMINI_API_KEY` | LLM script generation & judge scoring via Gemini |
| `OPENROUTER_API_KEY` | Tier-2 LLM fallback via OpenRouter (`google/gemma-4-31b-it:free`) |
| `OPENAI_API_KEY` | Alternative LLM script generation provider |
| `ELEVENLABS_API_KEY` | Optional premium voice synthesis (defaults to `auto` -> `f5-spanish` / `edge-tts`) |
| `VOICEBOX_API_URL` | Opt-in local/remote MIT `jamiepine/voicebox` HTTP server (`--voice-provider voicebox`) |
| `ACE_STEP_API_URL` | Opt-in serverless `ACE-Step 1.5` music sting API (falls back to Incompetech stereo BGM) |
| `MUZSKA_ENABLE_MANIM=1` | Opt-in Manim Cairo CPU renderer for grounded `essay` charts (falls back to Pillow PNG) |
| `REA_VIDEO_BIN` | Optional path to `JuneYaooo/rea-video` binary for `media-engine study` (`VIDEO.md`) |
| `HYPERFRAMES_BIN` | Optional path to `heygen-com/hyperframes` CLI for 5 HTML/CSS/SVG hero templates |

---

## Documentation

- [System Architecture](docs/ARCHITECTURE.md)
- [Muzska89 Empirical Master Bible (`n=20` study)](docs/muzska-study/MUZSKA89_MASTER_BIBLE.md)
- [Muzska89 "Poniendo a Parir" Style DNA](docs/MUZSKA_STYLE_DNA.md)
- [Baseline Style DNA Preset (`v1`)](registry/presets/muzska_v1.json)
