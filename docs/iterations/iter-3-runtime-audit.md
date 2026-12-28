# Iteration 3 — Final Functional & Video Generation Runtime Audit (`qa-runtime-2`)

- **Target:** `"Morbius"` (`--type movie`) — completing the 3-media triad (`videogame` -> `series` -> `movie`)
- **Date:** 2026-12-28
- **Repository:** `/home/aroukig/.gemini/antigravity/scratch/muzska-factory`
- **Audited Runs & Artifacts:**
  - Dry-run E2E (`--auto --dry-run`): `.factory/runs/20261228164009-morbius-buou/`
    - Script JSON (dry-run): `.factory/runs/20261228164009-morbius-buou/script.json`
    - Manifest JSON: `.factory/runs/20261228164009-morbius-buou/media-manifest.json`
    - Dry-run MP4: `output/morbius-20261228164009-morbius-buou.mp4`
  - Non-dry-run Live Wikipedia Research Check (`--type movie`): `.factory/runs/20261228164016-morbius-53t9/`
    - Script JSON (live Wikipedia): `.factory/runs/20261228164016-morbius-53t9/script.json`
    - Research Dossier JSON: `.factory/runs/20261228164016-morbius-53t9/research-dossier.json`
    - Eval Scorecard JSON: `.factory/runs/20261228164016-morbius-53t9/eval-scorecard.json`
  - Regression Verification — Live Wikipedia Disambiguation Fix (`"The Witcher"` `--type series`): `.factory/runs/20261228164017-the-witcher-e63v/`
    - Research Dossier JSON: `.factory/runs/20261228164017-the-witcher-e63v/research-dossier.json`
  - Real 6-Scene Non-Smoke Multi-Act Render (Acts 1–6, real `edge-tts` + `auto-editor` + live `yt-dlp` B-roll + procedural SFX + ducked BGM + `-14 LUFS` loudnorm + `48000 Hz` AAC + upgraded HyperFrames + burned-in `.ass` captions):
    - Manifest JSON: `.factory/audit/iter-3/morbius-6scene-manifest.json`
    - Rendered MP4: `.factory/audit/iter-3/real-6scene-morbius.mp4`
    - Sidecar ASS: `.factory/audit/iter-3/real-6scene-morbius.ass`
    - Extracted 1080p PNG Frames (6): `.factory/audit/iter-3/frames/`

---

## 1. Executive Summary

**Zero P0 or P1 runtime defects remain.** Every Iteration 2 runtime fix is **verified working** under real non-smoke video generation across all three media types (`videogame`, `series`, `movie`):
- **Wikipedia Disambiguation Protection (`FAC2-1`)**: Both `"Morbius"` (`--type movie` -> `es.wikipedia.org/wiki/Morbius_(película)`) and `"The Witcher"` (`--type series` -> `es.wikipedia.org/wiki/The_Witcher_(serie_de_televisión)`) resolved cleanly to their exact media-specific articles with rich real facts (Jared Leto, Daniel Espinosa, Martine Bancroft; Andrzej Sapkowski, Geralt de Rivia, Ciri, Nilfgaard) and zero disambiguation boilerplate.
- **Audio Sample Rate (`MED2-1`)**: Both dry-run and real 6-scene non-smoke MP4s output YouTube-standard **`48000 Hz` AAC LC** (fixed from `96000 Hz` in Iter 2), hitting **`-14.2 LUFS`** integrated loudness (`-1.5 dBFS` true peak, `1.9 LU` LRA).
- **B-Roll Speed & Media Relevance (`FAC2-2`, `MED2-2`)**: Cold-cache 6-scene non-smoke wall-clock render dropped **33.6%** from `153.89s` (Iter 2) to **`102.24s`** via parallel `ThreadPoolExecutor` B-roll downloads + `--download-sections`. Visually, **6/6 frames show authentic *Morbius* movie footage** (Jared Leto, Jared Harris, young Michael/Milo) with **zero videogame HUDs or cross-media contamination**.
- **Media-Type Coherence & Visual Polish (`FAC2-3`, `MED2-3`)**: `title-card` top yellow stripe is now cleanly inset with rounded pill ends inside the rounded crimson border (zero square-corner bleed) with softer panel alpha (`218`), natural Castilian subtitle (`Autopsia cinematográfica sin anestesia`), movie-native meme overlay (`NO ES UN FALLO, ES CINE`), and **`0` ASS caption overlaps** across 56 Dialogue lines.

Only **2 minor P2 polish items** were observed:
1. **[P2-1]** `services/media-engine/src/media_engine/cli.py:152-157` passes `broll_cache_dir=output_path.parent / ".broll-cache"`, which overrides `renderer.py:169-176`'s `MUZSKA_BROLL_CACHE_DIR` / `~/.cache/muzska-factory/broll` default and prevents cross-directory cache reuse when `--output` changes.
2. **[P2-2]** `packages/factory/src/adapters/firecrawl.ts:260-269` (`extractSentences()`) splits on abbreviations/initials containing a period (`"Dr."` -> `"...como el Dr."` in Morbius `summary`; `"Lauren S."` -> `"Ante las críticas, la showrunner principal, Lauren S."` in The Witcher `flaws[0]`).

---

## 2. Iteration 2 Fix Verification Matrix

| Iter 2 Fix | Verification Test | Status | Evidence |
| --- | --- | --- | --- |
| `FAC2-1` Wikipedia disambiguation & media-qualified lookup | Live `DeepResearch` on `"Morbius"` (`movie`) & `"The Witcher"` (`series`) | **PASS** | Resolved `Morbius_(película)` & `The_Witcher_(serie_de_televisión)`; zero disambiguation text |
| `FAC2-2` Media-qualified footage queries & `memesByType` | Manifest queries, `research-dossier.json`, visual frames 1–6 | **PASS** | All 8 queries include `movie`/`film`; 6/6 frames show real *Morbius* movie footage; `NO ES UN FALLO, ES CINE` |
| `FAC2-3` MediaType-aware scenes, beats & `title-card` subtitle | Live `script.json` + `eval-scorecard.json` + Frame 1 | **PASS** | `eval: 0.9027`, `Zero AI/encyclopedic slop`, `Autopsia cinematográfica sin anestesia` |
| `MED2-1` `-ar 48000` in `_mux_final()` | `ffprobe` on dry-run & real 6-scene MP4s | **PASS** | `sample_rate: "48000"` on both MP4s (down from `96000 Hz`) |
| `MED2-2` Parallel B-roll & persistent cache | Cold-cache wall-clock & CLI cache inspection | **PASS (see P2-1)** | Cold render dropped `153.89s -> 102.24s` (**-33.6%**); CLI overrides global cache dir with `output.parent/.broll-cache` |
| `MED2-3` Rounded `title-card` top stripe & softer alpha (`218`) | Visual inspection of `01_act1_title_card_1.8s.png` | **PASS** | Cleanly inset rounded yellow bar inside crimson border; subtle movie backdrop visible through card |

---

## 3. CLI & Media Telemetry

### A. Auto Dry-Run (`bun run produce "Morbius" --type movie --auto --dry-run`)
- **Run ID:** `20261228164009-morbius-buou` (exit `0`, `VideoRender` `7239ms`)
- **Script:** `2414 words` (~12.4 min), `49 scenes`, `Eval score: 0.9024 (QA: PASS)`
- **Dry-run MP4 (`ffprobe`):** `1920x1080` `30 fps` H.264 High (`5.900s`, `1.14 MB`, `1543 kbps`); AAC LC **`48000 Hz`** stereo (`5.900s`).

### B. Live Wikipedia Non-Dry-Run Checks (Approval-Gate Pause)
- **`"Morbius"` (`--type movie`, run `20261228164016-morbius-53t9`):** `DeepResearch` `653ms` -> `Morbius (película) — Wikipedia (es)`, `2409 words`, `741.26s`, `Eval: 0.9027` (`antiSlopPenalty: 1.0`, `99.5%` 4-gram uniqueness), paused cleanly (`EXIT=0`).
- **`"The Witcher"` (`--type series`, run `20261228164017-the-witcher-e63v`):** `DeepResearch` `252ms` -> `The Witcher (serie de televisión) — Wikipedia (es)`, paused cleanly (`EXIT=0`).

### C. Real 6-Scene Non-Smoke Multi-Act Render (`.factory/audit/iter-3/real-6scene-morbius.mp4`)
- **Scenes:** `act1_scene02` (`title-card`), `act2_scene05` (`scorecard` `9.8 / 10`), `act3_scene04` (`sarcastic-popup`), `act4_scene01` (`chapter-banner`), `act5_scene02` (`callback-meme` / `lower_third`), `act6_scene04` (`scorecard` `'4 explosiones de CGI sin guion de 10'`).
- **Wall-Clock Time (Cold Cache):** **`102.24s`** (1m 42s — **33.6% faster** than Iter 2's `153.89s`).
- **Backends:** `ttsBackend: "edge-tts"`, `pauseRemoverBackend: "auto-editor"`, `captionsBackend: "tts-timings-fallback"`, `warnings: []`.
- **Stream Telemetry (`ffprobe`):**
  - **Video:** H.264 High (`yuv420p`), `1920x1080`, `30 fps`, **`duration=90.867s`** (vs `88.92s` est = **+2.2%**), `1.80 Mbps`, `22.67 MB`.
  - **Audio:** AAC LC, **`48000 Hz`**, stereo, `191.8 kbps`, `duration=90.861s`.
- **Loudness (`volumedetect` & `ebur128`):**
  - `mean_volume: -16.8 dB`, `max_volume: -1.5 dB`
  - **Integrated `I: -14.2 LUFS`**, **LRA: `1.9 LU`**, **True Peak: `-1.5 dBFS`**.
- **ASS Captions (`.factory/audit/iter-3/real-6scene-morbius.ass`):** `56` Dialogue lines, **`0` overlapping timestamps**.

---

## 4. Minor P2 Polish Findings (Non-Blocking)

### [P2-1] `cli.py` Overrides `VideoRenderer`'s Persistent Global B-Roll Cache Directory
- **File:** `services/media-engine/src/media_engine/cli.py:152-157`
- **Observed:** `cmd_render()` sets `cache_dir = output_path.parent / ".broll-cache"` and passes `broll_cache_dir=cache_dir`, bypassing `renderer.py:169-176` (`MUZSKA_BROLL_CACHE_DIR` / `~/.cache/muzska-factory/broll`). Rendering to a different output path misses the cache and scatters `.broll-cache/` folders into output directories.
- **Expected:** Pass `broll_cache_dir=None` from `cmd_render()` (unless an explicit `--broll-cache-dir` CLI flag is supplied) so `VideoRenderer`'s global persistent cache (`MUZSKA_BROLL_CACHE_DIR` or `~/.cache/muzska-factory/broll`) is honored.

### [P2-2] `extractSentences()` Splits Wikipedia Sentences on Period Abbreviations (`Dr.`, `S.`)
- **File:** `packages/factory/src/adapters/firecrawl.ts:260-269`
- **Observed:** `split(/(?<=[.!?])\s+/)` truncated Morbius's `summary` at `"...como el Dr."` (orphaning `"Michael Morbius, junto a..."` into `facts[5]`) and truncated The Witcher's `flaws[0]` at `"Ante las críticas, la showrunner principal, Lauren S."`.
- **Expected:** Protect common abbreviations (`Dr.`, `Sr.`, `Sra.`, `St.`, `vs.`) and single-letter initials (`\b[A-Z]\.`) before sentence splitting.

---

## 5. Visual Inspection Summary of Extracted 1080p PNG Frames

All 6 frames in `.factory/audit/iter-3/frames/` were inspected at high resolution via `read_file`:

1. **`01_act1_title_card_1.8s.png`** (Act 1 — `title-card`):
   - **Iter 2 `MED2-3` verified fixed:** Top yellow accent bar is cleanly inset with rounded ends inside the rounded crimson border (zero corner bleed), softer panel alpha (`218`) reveals *Morbius* movie footage (Jared Harris) behind the card, and subtitle reads `Autopsia cinematográfica sin anestesia`. Zero caption overlap.
2. **`02_act2_scorecard_19.2s.png`** (Act 2 — `scorecard`):
   - Clean `HUMO CERTIFICADO` / `PRENSA ESPECIALIZADA` / **`9.8 / 10`** / `Realidad: ¿estamos viendo lo mismo?` over dark movie scene with crisp bottom captions.
3. **`03_act3_sarcastic_popup_36.8s.png`** (Act 3 — `sarcastic-popup`):
   - **Jared Leto as Morbius** (glowing blue eyes) clearly visible behind top-right `MUDANZA EN AGOSTO SIN ASCENSOR` / `Prueba de resistencia mental` popup. Zero clipping, 100% movie-authentic B-roll.
4. **`04_act4_chapter_banner_52.2s.png`** (Act 4 — `chapter-banner`):
   - Real *Morbius* movie scene behind `CAPÍTULO` / `ACTO IV: ZONA DE RANT NUCLEAR` / `Bajad el volumen por precaución`. Crisp captions below.
5. **`05_act5_lower_third_64.8s.png`** (Act 5 — `callback-meme` / `lower_third`):
   - Real *Morbius* movie scene (young Michael/Milo) behind **`NO ES UN FALLO, ES CINE`** / `Sello de calidad comunitaria` — ~120px clean separation above captions, zero videogame HUDs, zero videogame memes.
6. **`06_act6_troll_scorecard_78.5s.png`** (Act 6 — `scorecard` verdict):
   - Real *Morbius* movie scene (Jared Harris) behind `NOTA TROLL OFICIAL` / `VEREDICTO: MORBIUS` / **`4 explosiones de CGI sin guion de 10`** / 2-line wrapped subtext. Clean layout, zero overflow, crisp captions.
