# Muzska89 AI Video Software Factory (`muzska-factory`)

> **ES:** Fábrica de Software de Vídeo con IA inspirada en **Mastra AI Software Factory** y el legendario formato **"Poniendo a Parir"** de **Muzska89**. Produce ensayos/críticas humorísticas de **>= 12 minutos** en español sobre videojuegos, series o películas, con registro de modelos `@champion` / `@challenger` y un motor multimedia de 8 herramientas.
>
> **EN:** A Mastra-inspired AI Video Software Factory that produces **>= 12-minute** Spanish comedic video essays in the iconic **Muzska89 "Poniendo a Parir"** style for videogames, series, or movies — powered by Bun + TypeScript, a `@champion` vs `@challenger` Model & Style Registry, and a Python (`uv`) 8-tool media production engine.

---

## Highlights

- **Mastra-Inspired 8-Stage Factory Pipeline (`@muzska/factory`):** `Intake -> StyleLoad -> DeepResearch -> ScriptGeneration -> ChampionChallengerEval -> AssetProduction -> VideoRender -> QualityGate` with persisted run artifacts (`.factory/runs/<runId>/`), retries, and human-in-the-loop approval gates.
- **ML-Lifecycle Model & Style Registry (`@muzska/registry`):** Versioned Muzska89 Style DNA (`v1`, `v2`, ...) with `@champion`, `@challenger`, and `@archived` tags, deterministic + LLM-assisted fidelity scoring, automated promotion gates, instant rollback, and production feedback loops.
- **8-Tool Media Production Stack (`services/media-engine`):**
  1. **`yt-dlp`** — Ingests reference Muzska89 videos for style study and B-roll gameplay/trailer clips.
  2. **`faster-whisper`** — Fast transcription of reference videos into timestamped JSON/SRT.
  3. **`Firecrawl`** — Deep web research adapter (facts, flaws, controversies, memes, footage queries) with Wikipedia & deterministic offline fallbacks.
  4. **`video-use`** — Prompt-driven footage selector & scene cutter mapping script cues to clips.
  5. **`auto-editor`** — Strips dead pauses (`>220ms`) for snappy Muzska-style comedic pacing.
  6. **`HyperFrames`** — Generates crisp motion graphics, `"PONIENDO A PARIR"` title cards, sarcastic popups, and troll scorecards.
  7. **`WhisperX`** — Word-level synced `.ass`/`.srt` karaoke captions.
  8. **`FFmpeg`** — Final 1080p / 4K H.264 + AAC compositor with audio ducking and loudness normalization.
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

# Series or movie in 4K (optional --captions to enable burned-in subtitles, --interactive to pause at approval gate)
bun run produce "The Witcher" --type series --resolution 4k
bun run produce "Morbius" --type movie --preview-minutes 2

# Instant offline smoke test (no network/GPU/voice weights required)
bun run produce "Dark Souls II" --type videogame --dry-run
```

### Registry & Media Engine Commands

```bash
# Inspect and manage @champion / @challenger Style DNA versions
bun run packages/factory/src/cli.ts registry list
bun run packages/factory/src/cli.ts registry eval
bun run packages/factory/src/cli.ts registry promote
bun run packages/factory/src/cli.ts registry rollback v1

# Check installed media tools & run Python engine directly
cd services/media-engine
uv run media-engine check-tools
uv run media-engine study "https://www.youtube.com/watch?v=1vQuHvXX550"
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
| `OPENAI_API_KEY` | Alternative LLM script generation provider |
| `ELEVENLABS_API_KEY` | Optional premium voice synthesis (defaults to `edge-tts` `es-ES-AlvaroNeural`) |

---

## Documentation

- [System Architecture](docs/ARCHITECTURE.md)
- [Muzska89 Empirical Master Bible (`n=20` study)](docs/muzska-study/MUZSKA89_MASTER_BIBLE.md)
- [Muzska89 "Poniendo a Parir" Style DNA](docs/MUZSKA_STYLE_DNA.md)
- [Baseline Style DNA Preset (`v1`)](registry/presets/muzska_v1.json)
