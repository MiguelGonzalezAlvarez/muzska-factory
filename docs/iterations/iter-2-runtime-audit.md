# Iteration 2 — Functional & Video Generation Runtime Audit (`qa-runtime-2`)

- **Target:** `"The Witcher"` (`--type series`)
- **Date:** 2026-12-28
- **Repository:** `/home/aroukig/.gemini/antigravity/scratch/muzska-factory`
- **Audited Runs & Artifacts:**
  - Dry-run E2E (`--auto --dry-run`): `.factory/runs/20261228162624-the-witcher-rkma/`
    - Script JSON: `.factory/runs/20261228162624-the-witcher-rkma/script.json`
    - Manifest JSON: `.factory/runs/20261228162624-the-witcher-rkma/media-manifest.json`
    - Render Result JSON: `.factory/runs/20261228162624-the-witcher-rkma/render-result.json`
    - Quality Gate JSON: `.factory/runs/20261228162624-the-witcher-rkma/quality-gate.json`
    - Dry-run MP4: `output/the-witcher-20261228162624-the-witcher-rkma.mp4`
  - Approval-gate Pause + Resume E2E (`--dry-run` without `--auto`, then `resume <runId>`): `.factory/runs/20261228162638-the-witcher-vthi/`
    - Resumed MP4: `output/the-witcher-20261228162638-the-witcher-vthi.mp4`
  - Non-dry-run Pause (live `DeepResearch` Wikipedia check): `.factory/runs/20261228162815-the-witcher-4k5c/`
    - Research Dossier JSON: `.factory/runs/20261228162815-the-witcher-4k5c/research-dossier.json`
  - Real 6-Scene Non-Smoke Multi-Act Render (Acts 1–6, real `edge-tts` + `auto-editor` + live `yt-dlp` B-roll + procedural SFX + ducked BGM + `-14 LUFS` loudnorm + upgraded HyperFrames + burned-in `.ass` captions):
    - Manifest JSON: `.factory/audit/iter-2/witcher-6scene-manifest.json`
    - Rendered MP4: `.factory/audit/iter-2/real-6scene-witcher.mp4`
    - Sidecar ASS: `.factory/audit/iter-2/real-6scene-witcher.ass`
    - Extracted 1080p PNG Frames (6): `.factory/audit/iter-2/frames/`

---

## 1. Executive Summary

Iteration 1's core production blockers are **verified fixed** under real non-smoke video generation:
- **`parseReportedDuration()`** now parses multi-line `RenderReport` JSON accurately (`5.9s` reported vs `5.900s` probed in dry-run; `91.067s` reported vs `91.067s` probed in non-smoke).
- **`resume <runId>` approval-gate flow** pauses cleanly with exit code `0`, prints the exact resume command, and resumes from `AssetProduction -> VideoRender -> QualityGate` with exit code `0`.
- **WPM calibration (`2448 words`, `753.23s` estimated)** eliminated the `-14.4%` runtime compression bug: the 6-scene non-smoke render produced **`91.067s`** against **`89.54s`** estimated (**+1.7%**), ensuring a full 49-scene production render clears the mandatory `>= 720s` (12-minute) gate (~766s projected).
- **Audio mastering** hit **`-14.3 LUFS`** integrated loudness (`-1.5 dBFS` true peak, `2.1 LU` LRA) via FFmpeg `loudnorm`, with procedural SFX and sidechain-ducked procedural BGM wired and active.
- **Real B-roll + Visual Overlays**: All 6 scenes rendered with real downloaded B-roll (`5.73 Mbps` / `67.5 MB` vs `453 kbps` / `5.44 MB` in Iter 1 — zero black-void screens), `scorecard` no longer hardcodes `3.5 / 10` (both `9.8 / 10` and a 48-char troll score wrap cleanly), `lower_third` sits ~120px above ASS captions with zero overlap, and ASS captions have **0 overlapping timestamps** across all 57 Dialogue lines.

**New Iteration 2 Defects Found (especially exposed by `--type series`):**
1. **[P0-1] Wikipedia Disambiguation Page Ingested Verbatim**: For `"The Witcher"` (`--type series`), `tryWikipedia()` fetches `es.wikipedia.org/wiki/The_Witcher` (a disambiguation page) and injects `"The Witcher puede hacer referencia a uno de los siguientes artículos:"` into `summary`, `facts[0]`, and `sources[0].snippet` (leaking straight into script narration).
2. **[P1-1] Non-Standard `96000 Hz` AAC Audio Sample Rate**: FFmpeg `loudnorm` internally upsamples audio; because `_mux_final()` omits `-ar 48000`, every rendered MP4 (both dry-run and non-smoke) outputs `96000 Hz` AAC LC instead of YouTube-standard `48000 Hz`.
3. **[P1-2] Cross-Media B-Roll Contamination (`--type series` pulls *The Witcher 3* videogame gameplay)**: 6 of 8 `series` footage queries omit `"TV series"` / `"Netflix"`, causing `yt-dlp` to download *The Witcher 3* gameplay (complete with a visible **`70 FPS`** HUD counter in Frame 5) and game CGI trailers for a TV series review.
4. **[P1-3] Videogame Memes Hardcoded in `buildOfflineResearchDossier()`**: `memes` is not keyed by `mediaType`, leaking `"No es un bug, es una mecánica avanzada de inmersión"` and `"enemigo final ... control de calidad"` into `--type series` scripts and overlays (`NO ES UN BUG, ES ARTE`).
5. **[P2-1] Ephemeral & Sequential B-Roll Downloads Dominate Wall-Clock Time (`153.89s` for 6 scenes)**: `broll_cache_dir` defaults to a `TemporaryDirectory` that is deleted after every render, and `search_broll_batch()` downloads up to 5 full YouTube videos sequentially (~100–120s wasted on every run).
6. **[P2-2] Minor Visual Polish on `title-card` Top Stripe**: Square yellow rectangle overlaps the rounded top corners of the `title-card` frame (`hyperframes.py:242-244`).

---

## 2. Iteration 1 Fix Verification Matrix

| Iter 1 Issue | Verification Test | Status | Evidence |
| --- | --- | --- | --- |
| `FAC-1` `parseReportedDuration()` | Dry-run `render-result.json` vs `ffprobe` | **PASS** | Reported `5.9s` == probed `5.900000s` (was hardcoded `30s`) |
| `FAC-2` Non-smoke timeout (`900_000ms`) & non-retryable `RenderTimeoutError` | Code & runtime extrapolation (49 scenes) | **PASS** | Projected 49-scene wall-clock ~8.1 min < 15 min timeout |
| `FAC-3` Effective WPM calibration (`>= 720s`) | Real 6-scene `edge-tts` + `auto-editor` ratio | **PASS** | `91.067s` actual vs `89.54s` est (**+1.7%** vs Iter 1 `-14.4%`); 2448 words -> ~766s |
| `FAC-4` Wikipedia `prop=extracts` sections | Non-dry-run `DeepResearch` for `"The Witcher"` | **FAIL (New P0-1)** | Hit disambiguation page verbatim; no `mediaType` disambiguation |
| `FAC-6` `resume <runId>` approval gate | Pause without `--auto` -> `resume <runId>` -> `status` | **PASS** | Clean pause exit `0`; resumed cleanly from `AssetProduction` to exit `0` |
| `MED-1` Parallel `ThreadPoolExecutor` scenes | Real 6-scene non-smoke render (`max_workers=4`) | **PASS** | Scene compute parallelized (~35–50s); bottleneck shifted to sequential `yt-dlp` B-roll (~100–120s) |
| `MED-2` B-roll ingestion & animated backdrop | Visual inspection of 6 frames + bitrate check | **PASS (see P1-2)** | 6/6 frames show real B-roll (`5.73 Mbps`, `67.5 MB`); zero black voids |
| `MED-3` `-14 LUFS` loudnorm, SFX, ducked BGM | `volumedetect` + `ebur128` on 6-scene MP4 | **PASS (see P1-1)** | `-14.3 LUFS` integrated, `-1.5 dBFS` true peak, `2.1 LU` LRA |
| `MED-4` Scorecard `3.5/10`, `lower_third` collision, wrapping | Visual inspection of Frames 1–6 | **PASS** | `9.8 / 10` & long troll score render cleanly; `lower_third` ~120px above captions; zero clipping |
| `MED-5` ASS caption timestamp overlaps | Parsed all 57 `Dialogue:` lines in `.ass` | **PASS** | **0 overlaps** (down from 1 in real / 15+ in dry-run) |

---

## 3. CLI & Workflow Execution Telemetry

### A. Auto Dry-Run (`bun run produce "The Witcher" --type series --auto --dry-run`)
- **Run ID:** `20261228162624-the-witcher-rkma` (exit `0`, ~6.7s total; `VideoRender` `6657ms`)
- **Script:** `2448 words`, `49 scenes` across 6 acts, `753.23s` (~12.6 min), `generationMode: "deterministic-fallback"`
- **Eval:** `0.8918` (`QA: PASS`, all hard gates passed; `sarcasmAndContrast: 0.5671`, others `1.0`)
- **Dry-run MP4 (`ffprobe`):** H.264 High `1920x1080` `30 fps`, `duration=5.900s`, `1.15 MB`, `1558 kbps`; AAC LC `96000 Hz` stereo (`5.896s`). `render-result.json` accurately reported `durationSeconds: 5.9`.

### B. Approval-Gate Pause & Resume Flow
1. `bun run produce "The Witcher" --type series --dry-run` (without `--auto`):
   - Completed `Intake -> StyleLoad -> DeepResearch -> ScriptGeneration -> ChampionChallengerEval`.
   - Paused cleanly with **`EXIT_CODE=0`** and printed:
     `Run paused awaiting approval: 20261228162638-the-witcher-vthi`
     `  Resume with: bun run packages/factory/src/cli.ts resume 20261228162638-the-witcher-vthi`
2. `bun run packages/factory/src/cli.ts resume 20261228162638-the-witcher-vthi`:
   - Resumed from `AssetProduction (1ms) -> VideoRender (6641ms) -> QualityGate (0ms)` with **`RESUME_EXIT=0`**.
3. `bun run packages/factory/src/cli.ts status 20261228162638-the-witcher-vthi`:
   - Reported `status: completed` with all 8 stages `completed (attempts=1)`.

### C. Real 6-Scene Non-Smoke Multi-Act Render (Acts 1–6)
- **Command:**
  ```bash
  cd services/media-engine && uv run media-engine render \
    /home/aroukig/.gemini/antigravity/scratch/muzska-factory/.factory/audit/iter-2/witcher-6scene-manifest.json \
    --output /home/aroukig/.gemini/antigravity/scratch/muzska-factory/.factory/audit/iter-2/real-6scene-witcher.mp4
  ```
- **Selected Scenes (6 scenes spanning Acts 1–6 & all overlay kinds):**
  1. `act1_scene02` (Act 1, `title-card`, `vine-boom`, `shake`)
  2. `act2_scene05` (Act 2, `scorecard` `9.8 / 10`, `crickets-deadpan`, `pop`)
  3. `act3_scene04` (Act 3, `sarcastic-popup`, `sad-violin-short`, `zoom`)
  4. `act4_scene01` (Act 4, `chapter-banner`, `metal-gear-alert`, `shake`)
  5. `act5_scene02` (Act 5, `callback-meme` / `lower_third`, `vine-boom`, `zoom`)
  6. `act6_scene04` (Act 6, `scorecard` long troll score `'3 cliffhangers de relleno y medio guion sobre 10'`, `dramatic-choir-hit`, `shake`)
- **Wall-Clock Time:** **`153.89s`** (2m 34s; ~100–120s sequential `yt-dlp` B-roll downloads + ~35–50s parallel 4-worker scene render, concat, BGM ducking, loudnorm & ASS burn-in).
- **Backends Used:** `ttsBackend: "edge-tts"`, `pauseRemoverBackend: "auto-editor"`, `captionsBackend: "tts-timings-fallback"`, `warnings: []`.
- **Stream Telemetry (`ffprobe`):**
  - **Video:** H.264 High (`yuv420p`, `bt709`), `1920x1080`, `30 fps`, **`duration=91.067s`** (vs `89.54s` est), **`5.73 Mbps`**, **`67.54 MB`**.
  - **Audio:** AAC LC, **`96000 Hz`** (**BUG P1-1**), stereo, `191.9 kbps`, `duration=91.063s`.
- **Loudness Telemetry (`volumedetect` & `ebur128`):**
  - `volumedetect`: `mean_volume: -16.8 dB`, `max_volume: -1.5 dB`
  - `ebur128`: **Integrated `I: -14.3 LUFS`**, **LRA: `2.1 LU`** (`-15.4` to `-13.3 LUFS`), **True Peak: `-1.5 dBFS`**.
- **ASS Captions (`.factory/audit/iter-2/real-6scene-witcher.ass`):** `57` Dialogue lines, **`0` overlapping timestamps**.

---

## 4. Detailed Findings (New Defects)

### [P0-1] Wikipedia Disambiguation Pages Ingested Verbatim Into `summary` & `facts[0]`
- **File:** `packages/factory/src/adapters/firecrawl.ts:448-534` (`tryWikipedia()`)
- **Observed:** Running `bun run produce "The Witcher" --type series` (non-dry-run run `20261228162815-the-witcher-4k5c`) queried `https://es.wikipedia.org/w/api.php?...&titles=The%20Witcher`, which resolved to the Spanish Wikipedia disambiguation page. `research-dossier.json` recorded:
  ```json
  "summary": "The Witcher puede hacer referencia a uno de los siguientes artículos:",
  "facts": [
    "The Witcher puede hacer referencia a uno de los siguientes artículos:",
    ...
  ]
  ```
  Because `isEncyclopedicLead()` (`firecrawl.ts:61-74`) does not filter disambiguation boilerplate and `tryWikipedia()` does not disambiguate by `mediaType` (`(serie de televisión)` / `(TV series)`), this broken string flows directly into `script.json` narration.
- **Expected:**
  1. Detect and reject disambiguation pages (via MediaWiki `prop=extracts|pageprops&ppprop=disambiguation` and regex matching `/puede hacer referencia a|may refer to/i`).
  2. Query media-type-qualified candidate titles first (e.g. `The Witcher (serie de televisión)`, `The Witcher (TV series)`) or fall back to `action=query&list=search&srsearch=<title> <mediaType>` before giving up.

### [P1-1] FFmpeg `loudnorm` Upsamples AAC Audio Output to Non-Standard `96000 Hz`
- **File:** `services/media-engine/src/media_engine/renderer.py:601-656` (`_mux_final()`)
- **Observed:** Both `output/the-witcher-20261228162624-the-witcher-rkma.mp4` and `.factory/audit/iter-2/real-6scene-witcher.mp4` report `sample_rate: "96000"` in `ffprobe`. FFmpeg's `loudnorm` filter internally upsamples to 192 kHz / 96 kHz and outputs 96 kHz unless `-ar 48000` (or `-ar 44100`) is explicitly passed to the AAC encoder.
- **Impact:** Wastes AAC bitrate on ultrasonic frequencies, violates YouTube's recommended 48 kHz audio spec, and can trigger resampling/playback glitches on mobile/web players.
- **Expected:** Pass `"-ar", "48000"` in both branches of `_mux_final()` (`renderer.py:625-652`).

### [P1-2] Cross-Media B-Roll Contamination (`--type series` Pulls *The Witcher 3* Videogame Gameplay)
- **File:** `packages/factory/src/adapters/firecrawl.ts:109-119` (`buildDefaultFootageQueries()`)
- **Observed:** For `mediaType === "series"`, 6 of 8 queries omit any TV-series qualifier (`"${title} worst scene dialogue compilation"`, `"${title} plot holes explained"`, `"${title} cgi budget moments"`, etc.). For franchises that exist as both videogames and TV series (e.g., *The Witcher*, *The Last of Us*, *Fallout*, *Halo*), `ytsearch1:` returns videogame clips. Visual inspection of `05_act5_lower_third_65.0s.png` caught literal *The Witcher 3* PC gameplay with a **`70 FPS`** counter in the top-right corner, and Frames 2/3/6 show *The Witcher* game CGI trailers instead of the Netflix series.
- **Expected:** Append `"TV series"` / `"series"` to every `series` query (and `"movie"` / `"film"` to `movie` queries, `"videogame"` / `"gameplay"` to `videogame` queries).

### [P1-3] Videogame Memes Hardcoded in `buildOfflineResearchDossier()` Leak Into `--type series`
- **File:** `packages/factory/src/adapters/firecrawl.ts:213-218`
- **Observed:** `memes` is a single hardcoded array shared across all `MediaType` values, containing `"No es un bug, es una mecánica avanzada de inmersión"` and `"El verdadero enemigo final de ${title} era el departamento de control de calidad"`. This leaked into Act 5 Scene 2 of our `--type series` render (both narration and the `NO ES UN BUG, ES ARTE` overlay in Frame 5).
- **Expected:** Split into `memesByType: Record<MediaType, string[]>` with authentic series/movie memes (e.g. filler episodes, wigs/CGI budget, showrunner retcons, 2-year season waits) and keep `"No es un bug"` strictly for `videogame`.

### [P2-1] Ephemeral & Sequential B-Roll Cache Wastes ~100–120s Per Render
- **File:** `services/media-engine/src/media_engine/renderer.py:165` & `services/media-engine/src/media_engine/ingestor.py:211-230`
- **Observed:** `broll_cache_dir` defaults to `work_dir / "broll_cache"` inside `tempfile.TemporaryDirectory()`, so downloaded B-roll clips are deleted after every render. Combined with sequential downloads in `search_broll_batch()`, 5 B-roll queries consumed ~100–120s of the `153.89s` wall-clock time on the 6-scene render.
- **Expected:** Default `broll_cache_dir` to a persistent workspace cache (e.g. `.factory/cache/broll` or `MUZSKA_BROLL_CACHE_DIR`), run `search_broll_batch()` with a small 2–3 worker pool, and consider capping download duration (e.g. `--download-sections "*00:00-00:45"`).

### [P2-2] Minor Visual Polish: `title-card` Yellow Accent Stripe Overlaps Rounded Top Corners
- **File:** `services/media-engine/src/media_engine/hyperframes.py:242-244`
- **Observed:** In `01_act1_title_card_1.8s.png`, `draw.rectangle([pad_x, pad_y, w - pad_x, pad_y + int(18 * scale)])` draws sharp square yellow corners over the rounded corners of the card border.
- **Expected:** Inset the stripe horizontally by `radius` or clip it to the rounded-rectangle mask.

---

## 5. Visual Inspection Summary of Extracted 1080p PNG Frames

All 6 frames in `.factory/audit/iter-2/frames/` were inspected at high resolution via `read_file`:

1. **`01_act1_title_card_1.8s.png`** (Act 1 — `title-card`):
   - Real Netflix *The Witcher* Season 1 B-roll behind the card (Netflix logo visible bottom-right). `PONIENDO A PARIR` badge, 2-line wrapped `PONIENDO A PARIR: THE WITCHER`, gold subtitle `Autopsia sin anestesia (serie)`, and yellow/white karaoke ASS captions sit cleanly with zero collision. Minor square-corner overlap on top yellow stripe (P2-2).
2. **`02_act2_scorecard_19.2s.png`** (Act 2 — `scorecard`):
   - **Iter 1 P1-1 verified fixed:** `HUMO CERTIFICADO` eyebrow, `PRENSA ESPECIALIZADA` title, giant gold **`9.8 / 10`** (no hardcoded `3.5 / 10`), and `Realidad: ¿estamos viendo lo mismo?` render cleanly over real B-roll with crisp bottom captions.
3. **`03_act3_sarcastic_popup_36.8s.png`** (Act 3 — `sarcastic-popup`):
   - **Iter 1 P1-4 verified fixed:** 30-char title wraps cleanly onto 2 lines (`MUDANZA EN AGOSTO SIN` / `ASCENSOR`) inside the top-right card with generous margins and zero clipping. Background is *The Witcher* game CGI trailer (P1-2).
4. **`04_act4_chapter_banner_52.2s.png`** (Act 4 — `chapter-banner`):
   - Full-width translucent dark banner with crimson left bar, gold top rule, crimson bottom rule, `CAPÍTULO` eyebrow, single-line `ACTO IV: ZONA DE RANT NUCLEAR`, and subtitle over burning-city B-roll. Zero caption overlap.
5. **`05_act5_lower_third_65.0s.png`** (Act 5 — `callback-meme` / `lower_third`):
   - **Iter 1 P1-2 verified fixed:** `NO ES UN BUG, ES ARTE` / `Sello de calidad comunitaria` lower-third sits cleanly ~120px above the ASS captions (`"de la fama comunitario:"`) with zero overlap.
   - **New defects caught:** Background is *The Witcher 3* videogame gameplay with a visible **`70 FPS`** counter top-right (P1-2), and the meme text is videogame-specific (P1-3).
6. **`06_act6_troll_scorecard_78.5s.png`** (Act 6 — `scorecard` stress test):
   - **Wrapping stress test passed:** 48-char troll score (`3 cliffhangers de relleno y medio` / `guion sobre 10`) and 106-char subtext both wrap cleanly onto 2 lines inside the card with zero overflow or clipping over dramatic snowy monster-fight B-roll (game trailer, P1-2).
