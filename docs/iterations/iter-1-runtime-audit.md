# Iteration 1 — Functional & Video Generation Runtime Audit (`qa-runtime`)

- **Target:** `"Dark Souls II"` (`--type videogame`)
- **Date:** 2026-12-28
- **Repository:** `/home/aroukig/.gemini/antigravity/scratch/muzska-factory`
- **Audited Runs & Artifacts:**
  - Dry-run E2E run: `.factory/runs/20261228160424-dark-souls-ii-g1sh/`
    - Script JSON: `.factory/runs/20261228160424-dark-souls-ii-g1sh/script.json`
    - Manifest JSON: `.factory/runs/20261228160424-dark-souls-ii-g1sh/media-manifest.json`
    - Dry-run MP4: `output/dark-souls-ii-20261228160424-dark-souls-ii-g1sh.mp4`
  - Full non-dry-run E2E run (timed-out trajectory): `.factory/runs/20261228160502-dark-souls-ii-pkrf/`
    - Script JSON: `.factory/runs/20261228160502-dark-souls-ii-pkrf/script.json`
    - Manifest JSON: `.factory/runs/20261228160502-dark-souls-ii-pkrf/media-manifest.json`
    - Research Dossier (Wikipedia live fallback): `.factory/runs/20261228160502-dark-souls-ii-pkrf/research-dossier.json`
  - Real 6-scene non-smoke render (real `edge-tts` + `auto-editor` + all 5 HyperFrame overlay kinds + burned-in `.ass` captions):
    - Manifest: `.factory/audit/iter-1/sample-manifest.json`
    - Rendered MP4: `.factory/audit/iter-1/real-6scene-sample.mp4`
    - Sidecar ASS: `.factory/audit/iter-1/real-6scene-sample.ass`
    - Extracted frames (6 PNGs): `.factory/audit/iter-1/frames/`

---

## 1. Executive Summary

The pipeline executes cleanly in `--dry-run` smoke mode (5.3s), and the Python `media-engine` successfully invokes real `edge-tts` (`es-ES-AlvaroNeural`), real `auto-editor`, Pillow HyperFrames, and FFmpeg H.264/AAC encoding with burned-in `.ass` captions.

**However, full production mode (`bun run produce "Dark Souls II" --type videogame --auto` without `--dry-run`) is fundamentally broken end-to-end**, and even when `media-engine render` succeeds directly, the output MP4 has severe functional, audio, and visual defects:

1. **[P0] Full 38-scene non-dry-run render ALWAYS times out** in `MediaEngineBridge` (300s timeout vs ~430s+ sequential render time) and retries 2x (15+ minutes wasted).
2. **[P0] `parseReportedDuration()` NEVER parses `media-engine` JSON output**, silently substituting `estimatedDuration` from the script and completely bypassing `QualityGate` duration enforcement.
3. **[P0] Actual `edge-tts` + `auto-editor` duration compresses ~14% below script estimates**, causing a 756.73s script to render at ~650s (< 720s 12-minute hard requirement).
4. **[P0] Zero B-roll footage is ever ingested or rendered** (`MediaIngestor.search_broll()` is dead code during rendering), leaving **~85% of the 12-minute video as a pitch-black solid-color void** once the 2.5s HyperFrame overlay vanishes.
5. **[P0] Audio loudness normalization (`normalizeLufs: -14`) is completely unimplemented** (`-21.3 LUFS` measured via `ebur128`, 7.3 LU too quiet), **`sfxCue` is 100% ignored** (zero SFX mixed), and **background music ducking is never wired**.
6. **[P1] Visual bugs in rendered frames**:
   - `scorecard` overlays hardcode **`"3.5 / 10"`** regardless of the overlay text (e.g., `"PRENSA: 9.8 / 10"` displays giant red `"3.5 / 10"` underneath).
   - `lower_third` (`callback-meme`) **collides/overlaps with burned-in ASS captions** at the bottom of the frame.
   - ASS subtitle chunks have **overlapping timestamps** (1 overlap in real 6-scene render, 15+ in dry-run) due to `max(chunk[-1].end, chunk[0].start + 0.2)`.
   - `chapter_title` and `scorecard` titles have **no text wrapping** (overflow risk), and `sarcastic_popup` wraps at 30 chars (can clip right edge at 42px bold).
7. **[P1] CLI approval gate (`produce` without `--auto`) pauses with exit code 1 and has no `resume <runId>` command.**

---

## 2. Tool Readiness & Environment Check

Command:
```bash
cd services/media-engine && uv run media-engine check-tools
```
Observed output:
- `[OK      ] ffmpeg` (`/usr/bin/ffmpeg`)
- `[OK      ] ffprobe` (`/usr/bin/ffprobe`)
- `[OK      ] yt-dlp` (inside `.venv`, tested `ytsearch1:Dark Souls II official trailer` -> returned `Dark Souls 2 Announcement Trailer`, 121s, `U6uyuIQYlfY`)
- `[OK      ] auto-editor` (inside `.venv`, confirmed active in non-smoke render: `pauseRemoverBackend: "auto-editor"`)
- `[OK      ] edge-tts` (inside `.venv`, confirmed active in non-smoke render: `ttsBackend: "edge-tts"`)
- `[OK      ] hyperframes` (Pillow)
- `[OK      ] video-use` (built-in `ClipEditor`)
- `[FALLBACK] elevenlabs` (no `ELEVENLABS_API_KEY`)
- `[FALLBACK] faster-whisper` (optional extra not installed)
- `[FALLBACK] whisperx` (optional extra not installed; falls back to `tts-timings-fallback`)

Note on `media-engine study "https://www.youtube.com/watch?v=1vQuHvXX550" --metadata-only`:
- Fails with `yt-dlp` age-restriction error (`Sign in to confirm your age. Use --cookies-from-browser or --cookies`). `MediaIngestor` (`services/media-engine/src/media_engine/ingestor.py`) does not expose a `--cookies` / `YT_DLP_COOKIES` option.

---

## 3. Media Telemetry (`ffprobe`, `volumedetect`, `ebur128`)

### A. Dry-Run Smoke MP4 (`output/dark-souls-ii-20261228160424-dark-souls-ii-g1sh.mp4`)
- **Command:** `bun run produce "Dark Souls II" --type videogame --auto --dry-run` (exit 0, 5.3s)
- **Video:** H.264 High (`yuv420p`), `1920x1080`, `30 fps`, `duration=5.833s` (only 3 of 38 scenes, capped at 2.0s each)
- **Audio:** AAC LC, `44100 Hz`, stereo, `duration=5.849s`, synthetic sine-wave formant tone (`offline-ffmpeg`)
- **Loudness (`volumedetect`):** `mean_volume: -27.8 dB`, `max_volume: -19.3 dB`
- **Reported by `MediaEngineBridge` in `render-result.json`:** `durationSeconds: 30` (**WRONG** — actual is `5.849s`!)

### B. Real 6-Scene Non-Smoke MP4 (`.factory/audit/iter-1/real-6scene-sample.mp4`)
- **Command:** `uv run media-engine render .factory/audit/iter-1/sample-manifest.json --output .factory/audit/iter-1/real-6scene-sample.mp4` (exit 0, 65s for 6 scenes)
- **Backends used:** `ttsBackend: "edge-tts"`, `pauseRemoverBackend: "auto-editor"`, `captionsBackend: "tts-timings-fallback"`
- **Video:** H.264 High (`yuv420p`), `1920x1080`, `30 fps`, `duration=96.000s`, `5.44 MB`, `453 kbps`
- **Audio:** AAC LC, `44100 Hz`, stereo, `duration=96.000s` (video/audio duration match exactly at 96.000s)
- **Loudness (`volumedetect` & `ebur128`):**
  - `mean_volume: -24.0 dB`, `max_volume: -6.5 dB`
  - **Integrated loudness (`ebur128`): `-21.3 LUFS`** (LRA `2.2 LU`) — **7.3 LU below** the manifest's `normalizeLufs: -14` target!

---

## 4. Detailed Findings (Bugs, Stubs, Visual Flaws, Broken Integrations)

### [P0-1] `parseReportedDuration()` Fails on Multi-Line JSON — QualityGate Duration Check Is Defeated
- **File:** `packages/factory/src/adapters/media-bridge.ts:131-155` & `240-249`
- **Observed:** `services/media-engine/src/media_engine/cli.py:145` prints `json.dumps(report.model_dump(by_alias=True), indent=2)` (pretty-printed multi-line JSON). `parseReportedDuration()` iterates line-by-line checking `trimmed.startsWith("{") && trimmed.endsWith("}")`, which never matches multi-line JSON. Its fallback regex `/duration(?:_seconds|Seconds)?\s*[:=]\s*(\d+(?:\.\d+)?)/i` also fails because JSON keys are quoted (`"durationSeconds": 5.849` has `"` before `:`).
- **Impact:** `parseReportedDuration()` ALWAYS returns `null`. `render()` falls back to `estimatedDuration` (or `30` in smoke mode), so `render-result.json` reported `durationSeconds: 30` for a `5.849s` video, and in production mode `QualityGate` can NEVER catch an under-length MP4.
- **Expected:** Parse the full JSON object from `stdout` (or accept quoted JSON keys) and verify the actual probed duration from `RenderReport.durationSeconds`.

### [P0-2] Full 38-Scene Non-Dry-Run Render Always Exceeds 300s Subprocess Timeout
- **File:** `packages/factory/src/adapters/media-bridge.ts:161` (`timeoutMs = 300_000`) & `services/media-engine/src/media_engine/renderer.py:153-227` (strictly sequential per-scene loop)
- **Observed:** Running `bun run produce "Dark Souls II" --type videogame --auto` (run `20261228160502-dark-souls-ii-pkrf`, 38 scenes) processed only **17 of 38 scenes in 180 seconds** (~10.6s/scene). Extrapolated total runtime is **~403s for scenes + ~30s for concat & ASS burn-in = ~433s**, exceeding the 300s hard timeout. Worse, `MuzskaFactoryEngine` defaults to `maxRetries: 2` (`packages/factory/src/workflow/engine.ts:241`), retrying a timed-out 5-minute render twice more (15 minutes total before failing).
- **Expected:**
  1. Parallelize independent per-scene TTS (`edge-tts` async concurrency), pause removal, backdrop/clip cutting, and overlay compositing in `renderer.py` (e.g. `asyncio.gather` / `ThreadPoolExecutor`), cutting 38-scene render time from ~7 min to ~60-90s.
  2. Increase `MediaEngineBridge` default timeout for non-smoke renders (e.g. `900_000ms` or configurable) and avoid blindly retrying deterministic timeouts without progress.

### [P0-3] Real `edge-tts` (+6% rate) + `auto-editor` Compresses Runtime ~14% Below 12-Minute Hard Gate
- **File:** `services/media-engine/src/media_engine/models.py:130` (`rate = "+6%"`), `packages/factory/src/agents/scriptwriter.ts` (`targetWpm = 165`, generated `2081 words`, `756.73s`)
- **Observed:** In `.factory/audit/iter-1/real-6scene-sample.mp4`, 6 scenes with combined `estimatedSeconds = 112.2s` rendered to **`96.0s`** (-14.4%) after `edge-tts` (`+6%` speech rate) and `auto-editor` dead-pause stripping. At that ratio, the 38-scene `756.73s` script will render at **~648s (10.8 min)** — failing the mandatory `>= 720s` (12-minute) production requirement once P0-1 is fixed!
- **Expected:** Calibrate `scriptwriter.ts` minimum word count / WPM estimate to account for `+6%` TTS rate + `auto-editor` pause removal (~185-195 effective WPM -> ~2,350-2,450 words minimum for a guaranteed >= 720s final MP4).

### [P0-4] Zero B-Roll Footage Is Ever Downloaded or Rendered (~85% of Video Is Blank Dark Void)
- **File:** `services/media-engine/src/media_engine/renderer.py:133-204`, `clip_editor.py:66-125`, `ingestor.py:131-176`, `packages/factory/src/adapters/media-bridge.ts:216-227`
- **Observed:**
  - `MediaIngestor.search_broll()` exists and `ytsearch1:Dark Souls II official trailer` works live, **but `renderer.py` never imports or calls `MediaIngestor`**.
  - `MediaEngineBridge` never passes `--footage` to `media-engine render`.
  - Every scene has `bRollPath: None`, so `ClipEditor.select_and_cut()` falls back 100% of the time to `_render_stylized_backdrop()` — a completely static solid-color dark rectangle with vignette.
  - Because `HyperFrameOverlaySpec.duration_seconds` defaults to `2.5s`, for the remaining **13–22 seconds of every scene** (~85% of the video), the viewer sees **nothing but a blank dark screen and subtitles** (see `.factory/audit/iter-1/frames/02_blank_screen_and_caption_overlap_7.68s.png`).
- **Expected:** In non-smoke mode, fetch/cache a small pool of B-roll clips via `MediaIngestor.search_broll()` from unique `bRollQuery` values (with graceful fallback to rich animated/visual backdrops + longer/staged visual cues when offline or yt-dlp fails).

### [P0-5] `normalizeLufs: -14`, `sfxCue`, and Background Music Ducking Are Completely Dead/Unwired
- **File:** `services/media-engine/src/media_engine/renderer.py:229-270`, `packages/factory/src/adapters/media-bridge.ts:80-84`
- **Observed:**
  - `AudioMixConfig.target_lufs` (`-14.0`) is parsed from `manifest.audio.normalizeLufs` and **never referenced anywhere** in `renderer.py`. Measured loudness is `-21.3 LUFS` (7.3 LU too quiet for YouTube's -14 LUFS standard).
  - `SceneSpec.sfx_cue` is populated on all 38 scenes (`record-scratch`, `vine-boom`, `metal-gear-alert`, `dramatic-choir-hit`, `cash-register`, `sad-violin-short`, `crickets-deadpan`, `smash-cut-whoosh`) and **never referenced anywhere** in `renderer.py`.
  - `buildMediaManifest()` never sets `backgroundMusicPath`, so `_mix_background_music()` (`sidechaincompress` ducking) never executes in production runs.
- **Expected:** Apply FFmpeg `loudnorm=I=-14:TP=-1.5:LRA=11` in `_mux_final()` / audio mastering; synthesize or load lightweight SFX cues at scene transitions/punchlines; wire optional royalty-free / procedural background music bed with `sidechaincompress` ducking.

### [P1-1] `scorecard` Overlay Hardcodes `"3.5 / 10"` — Contradicts Its Own Title!
- **File:** `services/media-engine/src/media_engine/hyperframes.py:266` & `packages/contracts/src/index.ts:107-113`
- **Observed:** Screenshot `.factory/audit/iter-1/frames/05_scorecard_bug_51s.png` (Act 2 Scene 5): the card title says **`PRENSA: 9.8 / 10`**, and directly underneath in 112px bold red text it displays **`3.5 / 10`**! Because `HyperFrameOverlaySchema` in `@muzska/contracts` has no `score` field, `spec.score` is always `None` and `_draw_scorecard` falls back to `"3.5 / 10"`.
- **Expected:** Add optional `score` and `badge` fields to `HyperFrameOverlaySchema`, populate them in `scriptwriter.ts`, and in `hyperframes.py` extract score from `spec.title` (or omit the big score line) rather than hardcoding `"3.5 / 10"`.

### [P1-2] `lower_third` (`callback-meme`) Collides With Burned-In ASS Captions
- **File:** `services/media-engine/src/media_engine/hyperframes.py:286-289` (`y1 = h - 250`, `y2 = h - 115`) & `captions.py:139` (`margin_v = 72`, `font_size = 54`)
- **Observed:** Screenshot `.factory/audit/iter-1/frames/06_callback_lower_third_70.5s.png`: the `"NO ES UN BUG, ES ARTE"` lower-third box bottom (`y = 965`) directly overlaps the top of the yellow/white ASS karaoke captions (`"Número dos en el salón de"`).
- **Expected:** Raise `lower_third` vertical position (e.g., `y1 = h - 340`, `y2 = h - 205`) or place it above the caption safe zone (`y < h - 190`).

### [P1-3] Overlapping ASS Subtitle Timestamps
- **File:** `services/media-engine/src/media_engine/captions.py:158` & `176`
- **Observed:** `end_ts = format_ass_timestamp(max(chunk[-1].end, chunk[0].start + 0.2))` forces a minimum 0.2s duration without clamping to the next chunk's `start`. In `real-6scene-sample.ass`, Dialogue line 5 (`0:00:07.49 -> 0:00:07.69`, `"II."`) overlaps line 6 (`0:00:07.67 -> ...`, `"Qué inocencia la tuya, chaval."`). In dry-run mode, 15+ lines overlap simultaneously.
- **Expected:** Clamp each chunk's `end` to `min(end, next_chunk[0].start)` so consecutive subtitle lines never overlap on screen.

### [P1-4] HyperFrames Text Overflow, Fake Zoom Animation, and Hardcoded SVG Output
- **File:** `services/media-engine/src/media_engine/hyperframes.py`
  - `_draw_chapter_title` (line 206) and `_draw_scorecard` (line 258): No text wrapping at all; titles > ~25 chars overflow the box/frame.
  - `_draw_sarcastic_popup` (line 237): `textwrap.wrap(spec.title, width=30)[:2]` at 42px bold in a 760px box can overflow horizontally and silently drops line 3+.
  - `build_keyframe_overlay_expr` (lines 74-77): `ZOOM_IN` and `PUNCH_ZOOM` do not scale/zoom at all — they only apply a 12px vertical bounce (`-12*sin(...)`).
  - `_build_svg` (lines 352-367): Always emits the same hardcoded `760x210` popup rectangle regardless of `spec.kind`.

### [P1-5] Non-Dry-Run `DeepResearch` & `ScriptGeneration` Silently Degrade to Generic Templates
- **File:** `packages/factory/src/adapters/firecrawl.ts:289-339` & `packages/factory/src/agents/scriptwriter.ts:905-938`
- **Observed:**
  - In non-dry-run mode (`20261228160502-dark-souls-ii-pkrf`), `DeepResearch` used `wikipedia-fallback` (244ms), which fetched 2 real Wikipedia sentences for `summary` and `facts[0..1]`, **but `flaws`, `controversies`, `memes`, and `facts[2..6]` are still 100% generic boilerplate** from `buildOfflineResearchDossier()`.
  - Without `GEMINI_API_KEY` or `OPENAI_API_KEY`, `ScriptGeneration` silently falls back in 4ms to `buildDeterministicActs()` without recording `generationMode: "deterministic-fallback"` in the script metadata or warning the user.

### [P2-1] Human Approval Gate Has No `resume <runId>` CLI Command
- **File:** `packages/factory/src/cli.ts:207-237`
- **Observed:** Running `bun run produce "Dark Souls II" --type videogame --dry-run` (without `--auto`) pauses at `AssetProduction`, prints `(re-run with --auto to auto-approve)`, and exits with code 1. There is no `resume <runId>` command, so re-running creates a brand new run from scratch instead of resuming the paused run.

---

## 5. Visual Inspection Summary of Extracted Frames

All 6 frames from `.factory/audit/iter-1/real-6scene-sample.mp4` were visually inspected via `read_file`:

| Frame | Timestamp | Overlay Kind | Visual Verdict |
|---|---|---|---|
| `01_sarcastic_popup_1s.png` | `1.0s` | `sarcastic-popup` | Readable card & karaoke captions, but sits over an empty black void (no B-roll). |
| `02_blank_screen_and_caption_overlap_7.68s.png` | `7.68s` | None (expired at 2.5s) | **FAIL:** Pitch-black empty screen with only captions; represents ~85% of total video runtime. |
| `03_title_card_16.2s.png` | `16.2s` | `title-card` | Clean typography & high contrast, wraps cleanly, no overlap with captions. |
| `04_chapter_banner_30s.png` | `30.0s` | `chapter-banner` | Clean full-width bar & contrast, though un-wrapped title would overflow on longer act titles. |
| `05_scorecard_bug_51s.png` | `51.0s` | `scorecard` | **FAIL:** Title says `"PRENSA: 9.8 / 10"` while giant red score says hardcoded **`"3.5 / 10"`**. |
| `06_callback_lower_third_70.5s.png` | `70.5s` | `callback-meme` (`lower_third`) | **FAIL:** Lower-third box bottom collides directly with burned-in ASS karaoke captions. |
