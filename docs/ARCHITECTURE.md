# Architecture — Muzska89 AI Video Software Factory

`muzska-factory` combines two engineering paradigms into a single reproducible video production pipeline:

1. **Mastra-inspired AI Software Factory** (TypeScript + Bun): Specialized agents, typed contracts (`@muzska/contracts`), persisted workflow state, human-in-the-loop quality gates, and structured telemetry.
2. **ML-Lifecycle Model & Style Registry (`@champion` vs `@challenger`)**: Versioned Style DNA + prompt/editing hyperparameters (`@muzska/registry`) evaluated against deterministic Muzska89 fidelity benchmarks before promotion.
3. **8-Tool Media Production Engine** (Python + `uv`): Integrates `yt-dlp`, `faster-whisper`, `Firecrawl` (via TS adapter), `video-use`, `auto-editor`, `HyperFrames`, `WhisperX`, and `FFmpeg` to render 1080p/4K MP4 videos >= 12 minutes long.

---

## System Topology

```mermaid
flowchart LR
  CLI["Bun CLI<br/>bun run produce"] --> Orchestrator["@muzska/factory<br/>Workflow Engine"]
  Orchestrator --> Contracts["@muzska/contracts<br/>Zod Schemas"]
  Orchestrator --> Registry["@muzska/registry<br/>@champion / @challenger"]
  Orchestrator --> Firecrawl["Firecrawl Adapter<br/>(Web + Wiki + Mock)"]
  Orchestrator --> Scriptwriter["Muzska Scriptwriter<br/>(>= 12 min / 6 Acts)"]
  Scriptwriter --> Evaluator["Muzska Fidelity Evaluator<br/>& Champion/Challenger Gate"]
  Evaluator --> Manifest["MediaPipelineManifest<br/>(JSON Contract)"]
  Manifest --> MediaEngine["services/media-engine<br/>(Python + uv)"]

  subgraph MediaEngine["8-Tool Media Engine"]
    YTDLP["yt-dlp<br/>(B-roll & Reference)"]
    FW["faster-whisper<br/>(Reference Study)"]
    VU["video-use<br/>(Clip Selection)"]
    TTS["TTS Voiceover<br/>(es-ES-AlvaroNeural)"]
    AE["auto-editor<br/>(Pause Removal)"]
    HF["HyperFrames<br/>(Motion Overlays)"]
    WX["WhisperX<br/>(Word Captions)"]
    FF["FFmpeg<br/>(1080p/4K Compositor)"]
  end

  MediaEngine --> Output["Final MP4 + QA Telemetry"]
  Output --> Feedback["Registry Feedback Loop"]
  Feedback --> Registry
```

---

## Monorepo Layout

```text
muzska-factory/
├── package.json                  # Bun workspace root + scripts (test, lint, fmt, check, typecheck, produce)
├── tsconfig.json                 # Strict TypeScript config for Bun
├── biome.json                    # Biome linter & formatter
├── docs/
│   ├── ARCHITECTURE.md           # System architecture & workflow stages
│   └── MUZSKA_STYLE_DNA.md       # Editorial & comedic blueprint for Muzska89
├── registry/
│   ├── presets/muzska_v1.json    # Baseline @champion Style DNA
│   └── experiments/              # Persisted experiment runs & scorecards
├── packages/
│   ├── contracts/                # @muzska/contracts — Shared Zod schemas & TS types
│   ├── registry/                 # @muzska/registry — Experiments, Model Registry, Evaluator, Gate, Feedback
│   └── factory/                  # @muzska/factory — Mastra-inspired Workflow Engine, Firecrawl, Scriptwriter, CLI
└── services/
    └── media-engine/             # Python (uv) media production engine wrapping the 8-tool stack
```

---

## 8-Stage Factory Workflow

Every run is persisted under `.factory/runs/<runId>/` so any stage can be inspected, resumed, or audited:

1. **Intake**: Validates `VideoJobRequest` (`title`, `mediaType`, `minDurationMinutes >= 12`, `resolution`, `styleTag`).
2. **StyleLoad**: Resolves the active `@champion` (or requested version/tag) `MuzskaStyleDNA` from `@muzska/registry`.
3. **DeepResearch**: Queries `Firecrawl` (with Wikipedia and deterministic offline fallbacks) to compile a `ResearchDossier` (facts, flaws, controversies, memes, footage queries).
4. **ScriptGeneration**: Produces a 6-act `ScriptDocument` targeting >= 12 minutes (~2,100–2,600 words at 165 WPM) with `visualCue`, `hyperFrameOverlay`, `sfxCue`, and `bRollQuery` on every scene.
5. **ChampionChallengerEval**: Scores the script on 5 rubric dimensions (Duration Compliance, Sarcasm & Contrast, Structural Fidelity, Visual Cue Density, Anti-Slop Penalty), logs an `ExperimentRun`, and checks hard gates.
6. **AssetProduction**: Builds `MediaPipelineManifest` JSON and passes it to `services/media-engine` for B-roll ingestion (`yt-dlp`), clip selection (`video-use`), TTS narration, `auto-editor` pause removal, `HyperFrames` overlay generation, and `WhisperX` captions.
7. **VideoRender**: `FFmpeg` composites video layers, overlays, ducked music, and subtitles into 1080p or 4K H.264/AAC MP4.
8. **QualityGate**: Verifies output file integrity, duration compliance (>= 720s in production, shorter in `--dry-run` smoke mode), and logs production feedback into `@muzska/registry`.

---

## 7-Stage ML-Lifecycle Model & Style Registry

- **Experiments**: Immutable logs of every run (`run_01`, `run_02`, ...) with latency, word count, and rubric scores.
- **Model Registry**: Versioned Style DNA (`v1`, `v2`, ...) with mutable alias tags (`@champion`, `@challenger`, `@archived`).
- **Validation**: Automated rubric evaluating duration, comedic contrast, act structure, visual cadence, and anti-AI-slop compliance.
- **Champion vs. Challenger Gate**: Promotes `@challenger` to `@champion` **only** when it beats `@champion` by `>= minImprovement` (default `0.02`) and passes all hard gates.
- **Instant Rollback**: `rollback("v1")` atomically restores `@champion` to a previous known-good version.
- **Feedback Loop**: Production QA metrics feed future prompt/pacing iterations.
