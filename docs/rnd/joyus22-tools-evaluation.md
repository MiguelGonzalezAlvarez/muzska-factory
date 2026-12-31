# Independent Evaluation: `joyus22` "20 FREE GitHub Repos" AI YouTube Studio Stack

**Author:** `tool-evaluator`  
**Date:** 2026-12-31  
**Target repo:** `~/.../muzska-factory` (HEAD `4c11ef6` — Director v7+)  
**Scope:** Strictly R&D evaluation under `docs/rnd/`. Zero application code (`packages/`, `services/`) was modified.

---

## 0. Verification Context & Count Discrepancy

### Host Hardware & Pre-Installed Runtimes (Measured Live)
| Spec | Measured Value | Implication |
|---|---|---|
| OS | Linux (x86-64) | Linux compatibility required (macOS/Windows-only GUI tools are poor fits). |
| CPU | **8 cores** | Fast for FFmpeg, OpenCV, PySceneDetect, Pillow, Cairo/Manim CE; slow for software-WebGL/Cycles/local TTS diffusion. |
| RAM | **15 GiB total** (~9.8 GiB free) | Tight for running local LLMs + headless Chromium + PyTorch TTS/music simultaneously. |
| GPU | **Intel Iris Xe (11th Gen GT2)** — **NO NVIDIA/CUDA GPU** | Eliminates local CUDA-only diffusion/music/3D raytracing as viable defaults. |
| Runtimes | `ffmpeg n9.1`, `ffprobe`, `node v26.15.0`, `bun 1.5.0`, `python3`, `uv`, `g++`, `google-chrome` | Ready for `heygen-com/hyperframes` (requires Node `>=22.19` + FFmpeg) and C++20/FFmpeg tools. **No `chromium` on PATH, no `blender`.** |

### Screenshot Count Note (`20` claimed vs `18` unique tools verified)
The `joyus22` Threads series advertised *"20 FREE GitHub repos"*, with **post `3/6` missing** from the 4 provided screenshots. Across the 4 visible screenshots (`1/6`, `2/6`, `4/6`, `5/6`+`6/6`):
- **18 unique tools** are verified below (counting **Explainer Video** once — it is commonly listed in both the `1/6` grid and the `2/6` list, creating 19 raw slots / 18 unique repos across the 4 screenshots; the missing `3/6` post likely held the remaining audio/visual items).
- Two notable **screenshot star/fact discrepancies** were caught during live verification:
  - **`petergpt/cpp-3d-styles`**: screenshot cited `~3K` stars; verified count is **`~750+` stars**.
  - **`Forward-Future/scarlet`**: screenshot framed it as *"macOS and Windows"*; verified repo **does** include a Linux preview (Ubuntu 24.04 x86-64).

### Already Integrated in `muzska-factory` (Avoided Duplication)
Before scoring external repos, the existing stack was audited directly:
- **Compositor / Audio:** `ffmpeg n9.1` + `libass` (`services/media-engine/src/media_engine/renderer.py`, `clip_editor.py`, `mastering.py`) + `auto-editor` (`pause_remover.py`) + `yt-dlp` (`ingestor.py`) + `faster-whisper` (`transcriber.py`).
- **Music & Mastering:** Real CC-BY 4.0 stereo **Incompetech** `pieces.json` catalog (`music_library.py`), broadcast vocal EQ + `stereotools` + `loudnorm` + optional `matchering` hook (`mastering.py`).
- **Voice:** `F5SpanishTTS` with v7 per-emotion ref routing (`ref_<emotion>.wav`) + `edge-tts` + `strip_spoken_beep()` (`tts.py`).
- **B-Roll QA & Memes:** OpenCV/NumPy vertical split-screen seam detector + optional `paddleocr` corner watermark check + `yt-dlp` `match_filter` (`clip_filter.py`), Imgflip `/get_memes` + `rembg` (`u2netp`/`isnet-general-use`) (`memes.py`).
- **Overlays (`hyperframes.py`):** **Important finding** — `services/media-engine/src/media_engine/hyperframes.py` is **NOT** the real `heygen-com/hyperframes` CLI/Node renderer! It is a ~50 KB pure-Python **Pillow + SVG + FFmpeg** generator *"HyperFrames-inspired"*. Upgrading selectively to real `heygen-com/hyperframes` is therefore a genuine capability jump, not duplication.
- **Brain & QA Gates:** Multi-source **Fandom + RAWG + Steam + Wikipedia** research (`packages/factory/src/adapters/game-research.ts`), tiered LLM cascade Gemini → OpenRouter → Ollama (`llm-client.ts`), Format/Polarity router (`scriptwriter.ts`), Tetris-Swap / Fake-Receipt / Spoken-`"BEEP"` / `bRollQuery` diversity gates (`packages/registry/src/evaluator.ts`).

---

## 1. Master Summary Table (All 18 Unique Tools)

| # | Tool | Verified GitHub Repo | License | Stars (Approx.) | CPU/Linux Viability (8c / 15 GiB / No GPU) | Verdict |
|---:|---|---|---|---|---|---|
| 1 | **Explainer Video** | `doorlessai/explainer-video` | **MIT** | ~6.9k | Moderate (Canvas/Three.js headless Chromium) | **`ADOPT (ADAPT PATTERN / OPTIONAL)`** |
| 2 | **Three.js** | `mrdoob/three.js` | **MIT** | ~122–123k | Poor (software WebGL on Iris Xe) | **`SKIP`** |
| 3 | **Blender MCP** | `ahujasid/mcp-for-blender` *(ex-`blender-mcp`)* | **GPL-3.0** | ~42.8k | Poor (GUI socket addon + no `blender` + CPU Cycles) | **`SKIP`** |
| 4 | **Papercraft** | `xikhar/papercraft` | **MIT** | ~5.6k | Moderate (Canvas/Three.js browser raster) | **`SKIP`** |
| 5 | **C++ 3D Styles** | `petergpt/cpp-3d-styles` | **MIT** | ~750+ *(not 3k)* | Good (`g++` CPU-native) | **`SKIP`** |
| 6 | **Manim** | `ManimCommunity/manim` *(pref. over `3b1b/manim`)* | **MIT** | ~45k *(CE)* / ~97k *(GL)* | Good (CE Cairo CPU backend) | **`ADOPT (ADAPT PATTERN / OPTIONAL)`** |
| 7 | **Animation Skills** | `artemnovitckii/claude-animation-skills` | **MIT** | ~3.6–4.7k | Moderate (uses HyperFrames/Playwright/FFmpeg) | **`ADOPT (ADAPT PATTERN / OPTIONAL)`** |
| 8 | **Shorts Studio** | `fahniazz/shorts-studio-skills` | **MIT** *(bundles Remotion!)* | ~1.1–1.2k | Poor–Moderate (Remotion + Three.js) | **`SKIP`** |
| 9 | **Rea Video** | `JuneYaooo/rea-video` | **Apache-2.0** | ~23.2k | Excellent (offline CLI/analysis per ref video) | **`ADOPT`** |
| 10 | **Popost** | `PopostAI/popost` | **Apache-2.0 + commercial restriction** | ~14.0k | Good (Node/agent skill) | **`SKIP`** |
| 11 | **Cinecode** | `sarpstar/cinecode` | **MIT** | ~3.7k | Poor for 13m (Chromium frame capture + synth audio) | **`SKIP`** |
| 12 | **Voicebox** | `jamiepine/voicebox` | **MIT** | ~28–31k | Slow on CPU (Linux AppImage/Docker OK; best w/ GPU) | **`ADOPT (ADAPT PATTERN / OPTIONAL)`** |
| 13 | **ACE Music** | `ACE-Step/ACE-Step-1.5` *(`ACE-Music` org)* | **MIT** *(code + weights)* | ~13.6–14.4k | Very slow on CPU (6–12+ GB VRAM needed) | **`ADOPT (ADAPT PATTERN / OPTIONAL)`** |
| 14 | **Scarlet** | `Forward-Future/scarlet` | **MIT** | ~1.1–2k | Good (Tauri desktop, Linux preview exists) | **`SKIP`** |
| 15 | **HyperFrames** | `heygen-com/hyperframes` | **Apache-2.0** | ~117.5k | Good for selective hero overlays (Node 26 + FFmpeg OK) | **`ADOPT`** |
| 16 | **Remotion** | `remotion-dev/remotion` | **Source-available (paid >3 seats)** | ~82.7k | Moderate (headless Chromium per frame) | **`SKIP`** |
| 17 | **NeonClipping** | `iamajmeena/neonclipping` | **AGPL-3.0** *(copyleft trap!)* | ~3.9k | Slow–Moderate (Python + faster-whisper + Ollama) | **`ADOPT (ADAPT PATTERN / OPTIONAL)`** |
| 18 | **FFmpeg** | `FFmpeg/FFmpeg` | **LGPL-2.1+** *(opt. GPL-2+)* | ~71.3k | Excellent (`n9.1` already installed) | **`ALREADY INTEGRATED`** |

**Verdict totals (18 unique tools):** `ALREADY INTEGRATED`: **1** · `ADOPT`: **2** · `ADOPT (ADAPT PATTERN / OPTIONAL)`: **6** · `SKIP`: **9**.

---

## 2. Tool-by-Tool Technical & Muzska89-Fit Verdicts

### 1. Explainer Video — **`ADOPT (ADAPT PATTERN / OPTIONAL)`**
- **Repo:** `https://github.com/doorlessai/explainer-video` · **License:** MIT · **Stars:** ~6.9k · **Maintenance:** Active agent skill (`npx skills add doorlessai/explainer-video`).
- **Capabilities:** Pure Three.js/Canvas editorial motion-graphic styles (Vox relief maps, halftone editorial cards, Kurzgesagt flat vectors) with zero AI-video API cost.
- **CPU/Linux:** Runs anywhere Chromium/Node runs, though Three.js WebGL scenes crawl on Iris Xe CPU software rasterization.
- **Muzska89 fit:** Poor for bulk *Poniendo a Parir* (Muzska uses raw gameplay + meme bathos, never Vox-style paper documentaries). **High value selectively** in `formatMode: "essay"` for 3–6s historical/context beats (e.g., studio decline timeline, franchise chart).
- **Decision:** Do **not** install as a runtime dependency or add heavy Three.js WebGL rendering. Borrow its deterministic easing & editorial HTML/CSS timeline layout patterns into our HyperFrames templates (Iteration 2).

### 2. Three.js — **`SKIP`**
- **Repo:** `https://github.com/mrdoob/three.js` · **License:** MIT · **Stars:** ~122–123k · **Maintenance:** Gold-standard, extremely active.
- **Capabilities:** WebGL 3D rendering engine for browsers.
- **CPU/Linux:** On our **Intel Iris Xe (no NVIDIA GPU)**, headless Chromium WebGL drops to CPU software rendering (SwiftShader/llvmpipe), making 1080p frame capture painfully slow and RAM-hungry.
- **Muzska89 fit:** Wrong visual language. Real Muzska89 videos thrive on raw captured game footage, PNG cutouts, and Impact text — not bespoke procedural 3D scenes.
- **Decision:** Skip as a direct dependency in `muzska-factory`. Only allow it transiently inside a single isolated HyperFrames template if a specific gag ever truly demands a spinning 3D box art.

### 3. Blender MCP — **`SKIP`**
- **Repo:** `https://github.com/ahujasid/mcp-for-blender` (formerly `ahujasid/blender-mcp`) · **License:** **GPL-3.0** · **Stars:** ~42.8k · **Maintenance:** Active (requires Blender 3.0+/4.x/5.x, Python 3.10+, `uv`).
- **Capabilities:** MCP server bridging coding agents to a live Blender GUI via a local TCP socket addon (`localhost:9876`).
- **CPU/Linux:** **Architecture mismatch** — standard `mcp-for-blender` requires an **interactive GUI Blender window**, not headless `blender -b` batch mode. `blender` is not even installed on this host, and CPU Cycles rendering on 8 cores is orders of magnitude too slow for automated 13-min production.
- **Muzska89 fit:** Zero need for custom 3D raytraced scenes.
- **Decision:** Skip completely.

### 4. Papercraft — **`SKIP`**
- **Repo:** `https://github.com/xikhar/papercraft` · **License:** MIT · **Stars:** ~5.6k · **Maintenance:** Active agent skill.
- **Capabilities:** Handcrafted pop-up cardstock/diorama scenes, folded boxes, hinges, and tilt-shift macro shadows in Canvas/Three.js.
- **CPU/Linux:** Browser rasterization tax for every frame.
- **Muzska89 fit:** Opposite aesthetic (cozy handcrafted storybook vs aggressive sarcastic Castilian game-essay energy + raw gameplay chaos).
- **Decision:** Skip.

### 5. C++ 3D Styles — **`SKIP`**
- **Repo:** `https://github.com/petergpt/cpp-3d-styles` · **License:** MIT · **Stars:** ~750+ *(screenshot cited ~3K — verified significantly lower)* · **Maintenance:** Newer niche repo.
- **Capabilities:** 630 procedural C++20 geometric/lighting animation recipes + Python `styles.py` CLI piping into FFmpeg H.264.
- **CPU/Linux:** Very strong CPU viability (`g++` is already installed on this host; pure CPU C++20 beats Chromium hands down).
- **Muzska89 fit:** Wrong style — outputs abstract geometric/demoscene visuals, not real gameplay, screenshots, or comedy edits. Would reintroduce synthetic filler visually similar to V6's hated procedural backdrops.
- **Decision:** Skip.

### 6. Manim — **`ADOPT (ADAPT PATTERN / OPTIONAL)`**
- **Repo:** `https://github.com/ManimCommunity/manim` *(preferred over `3b1b/manim`, MIT, ~97k stars)* · **License:** **MIT** · **Stars:** ~45k (CE) · **Maintenance:** Very mature, stable PyPI package, active community.
- **Capabilities:** Programmatic vector/diagram/chart animations. **Choose Manim Community Edition (`ManimCE`)** over `3b1b/manim` (ManimGL) because CE uses a stable **Cairo CPU backend** (no OpenGL GPU requirement!).
- **CPU/Linux:** Good for short 2–5s 1080p charts/diagrams (export transparent `.webm`/`.png` sequence, overlay in FFmpeg). Avoid adding LaTeX/Cairo to core CI dependencies to keep installs lean.
- **Muzska89 fit:** Not for whole videos (Muzska != 3Blue1Brown), **but genuinely awesome for 1–2 crisp `essay`-mode data visuals** (e.g., boss HP scaling curve, Metacritic vs User score divergence bar, price-per-hour graph) grounded in verified `dossier` numbers.
- **Decision:** Optional env-gated plugin (`MUZSKA_ENABLE_MANIM=1`, Iteration 3) — zero core dependency bloat.

### 7. Animation Skills — **`ADOPT (ADAPT PATTERN / OPTIONAL)`**
- **Repo:** `https://github.com/artemnovitckii/claude-animation-skills` · **License:** MIT · **Stars:** ~3.6–4.7k · **Maintenance:** Active late-2026 release.
- **Capabilities:** 11–16 agent skills/slash commands (`/ps2`, `/graph`, `/map-route`, `/stick-figure`, `/kurzgesagt`, `/minecraft`, `/roblox`, etc.) built **directly on top of HyperFrames + Three.js + GSAP + Playwright + FFmpeg**.
- **CPU/Linux:** Same profile as HyperFrames — fine for short 2–4s gag clips when avoiding heavy WebGL.
- **Muzska89 fit:** Targets **9:16 vertical reels** by default, not 16:9 long-form videos. However, its **`/ps2` retro nostalgia gag**, **`/graph` stat callout**, and **`/stick-figure` cutaway** + framing safe-zone check scripts map well to brief Muzska89 comedic tangents!
- **Decision:** Do not install the full reel pack verbatim; adapt its clean HTML/GSAP/safe-zone patterns into 16:9 hero templates inside our HyperFrames bridge (Iteration 2).

### 8. Shorts Studio — **`SKIP`**
- **Repo:** `https://github.com/fahniazz/shorts-studio-skills` · **License:** MIT wrapper *(pulls in **Remotion** commercial license restrictions!)* · **Stars:** ~1.1–1.2k · **Maintenance:** Active niche agent skill pack.
- **Capabilities:** Agent skills for Claude Code/Codex/Gemini CLI generating 9:16 vertical Shorts via **Remotion + Three.js**.
- **CPU/Linux:** Heavy double tax (Remotion headless Chromium + Three.js software WebGL).
- **Muzska89 fit:** Redundant and license-tainted. We get cleaner, faster, zero-restriction 9:16 Shorts directly from our existing **FFmpeg + `libass` + `faster-whisper`** pipeline (see NeonClipping clean-room pattern below).
- **Decision:** Skip.

### 9. Rea Video — **`ADOPT`**
- **Repo:** `https://github.com/JuneYaooo/rea-video` · **License:** **Apache-2.0** · **Stars:** ~23.2k · **Maintenance:** Active, strong community traction.
- **Capabilities:** CLI + agent skill that **reverse-engineers any reference video shot by shot** — extracting frame cadence, cut timing, sensor/noise classification, OCR overlays, BPM, camera/lighting notes — into an open, versionable **`VIDEO.md`** blueprint.
- **CPU/Linux:** **Excellent** — runs offline once per reference study video (not inside every render loop), completely CPU-viable on 8 cores / 15 GiB RAM.
- **Muzska89 fit:** **Direct bulls-eye upgrade** for `media-engine study` and `docs/muzska-study/`! Replaces ad-hoc forensic scripts with reproducible quantitative `VIDEO.md` blueprints from real Muzska89 videos so `scriptwriter.ts` and `registry` gates target verified real CPM, median shot length, burst pacing, and BPM.
- **Decision:** Integrate as optional-binary CLI adapter inside `services/media-engine/src/media_engine/reference_analyzer.py` + `ReferenceBlueprintSchema` contract (Iteration 1).

### 10. Popost — **`SKIP`**
- **Repo:** `https://github.com/PopostAI/popost` · **License:** **Popost License (Apache-2.0 + CLIPCAT AI LTD custom commercial restrictions)** — prohibits SaaS/managed hosting for external parties and selling/commercial packaging without written permission · **Stars:** ~14.0k · **Maintenance:** Active viral project.
- **Capabilities:** Paste TikTok/IG/YouTube/X/Douyin URLs to reverse-engineer viral hooks/structure into editable local carousel/video projects.
- **CPU/Linux:** Lightweight agent/Node orchestration.
- **Muzska89 fit:** **Anti-pattern + license trap.** Clones generic viral clickbait formulas (exact AI-slop Muzska89 mocks!), while our `game-research.ts` (Fandom + RAWG + Steam + Wikipedia) already delivers verified, game-specific facts/bosses/mechanics.
- **Decision:** Skip (license restriction + style mismatch + redundant with `game-research.ts`).

### 11. Cinecode — **`SKIP`**
- **Repo:** `https://github.com/sarpstar/cinecode` · **License:** MIT · **Stars:** ~3.7k · **Maintenance:** Active newer repo.
- **Capabilities:** Agent skill writing 100% synthetic HTML Canvas short films + procedural audio, capturing frames via headless Chromium, muxing with FFmpeg.
- **CPU/Linux:** Heavy CPU bottleneck for 13–16 min 1080p renders (23,400–28,800 sequential Chromium frames).
- **Muzska89 fit:** **Catastrophic regression.** Synthetic Canvas visuals + procedural audio are literally what made V6 fail against real Muzska89 videos (real footage, real screenshots, real stereo music).
- **Decision:** Skip.

### 12. Voicebox — **`ADOPT (ADAPT PATTERN / OPTIONAL)`**
- **Repo:** `https://github.com/jamiepine/voicebox` · **License:** **MIT** · **Stars:** ~28–31k · **Maintenance:** Very active, Linux AppImage/deb + Docker + MCP server.
- **Capabilities:** Local-first AI voice studio wrapping Qwen3-TTS, Kokoro, Chatterbox, zero-shot cloning across **23 languages incl. Spanish**, multi-track "Stories" editor, real-time Spotify `pedalboard` FX, and an **MCP server**.
- **CPU/Linux:** Runs on Linux + CPU (explicitly slower without GPU; CUDA/ROCm/Metal recommended).
- **Muzska89 fit:** Our `tts.py` already integrates `F5SpanishTTS` (with per-emotion ref routing) + `edge-tts` + `mastering.py` EQ (`pedalboard`/FFmpeg). Replacing our core TTS with local CPU Voicebox/Qwen3-TTS on 15 GiB RAM would stall 13-min synthesis. **However**, exposing an optional **`VoiceboxTTS` HTTP/MCP adapter** lets anyone with a GPU/remote Voicebox server plug in Qwen3-TTS/Chatterbox Spanish voices seamlessly!
- **Decision:** Add optional `VOICEBOX_API_URL` backend adapter in `tts.py` + `"voicebox"` in `VoiceProviderSchema` (Iteration 3); do not bundle heavy weights.

### 13. ACE Music — **`ADOPT (ADAPT PATTERN / OPTIONAL)`**
- **Repo:** `https://github.com/ACE-Step/ACE-Step-1.5` (`ACE-Music` org) · **License:** **MIT** *(both code AND model weights — beats Meta MusicGen's CC-BY-NC-4.0!)* · **Stars:** ~13.6–14.4k · **Maintenance:** Very active (XL 4B variants added April 2026).
- **Capabilities:** Hybrid LM planner + Diffusion Transformer (DiT) full-song/instrumental/vocal generator with LoRA personalization, cover generation, repainting, and multilingual lyrics.
- **CPU/Linux:** **Not locally viable on our host** — 2B DiT needs 6–12 GB VRAM (4B XL needs 12–20+ GB VRAM); CPU-only mode is explicitly experimental and very slow.
- **Muzska89 fit:** Our `music_library.py` already ships zero-key, real stereo CC-BY 4.0 **Incompetech** tracks for all 8 Muzska89 moods. Where ACE-Step shines is **occasional bespoke 30–60s comedic stings** (e.g., an absurd ironic salsa or heavy-metal jingle referencing a specific boss) via a **cheap serverless API** (~$0.0003/s, MIT commercial-safe).
- **Decision:** Optional remote hook (`ACE_STEP_API_URL`) in `music_library.py` with local disk cache and automatic fallback to Incompetech (Iteration 3). Never run locally on CPU.

### 14. Scarlet — **`SKIP`**
- **Repo:** `https://github.com/Forward-Future/scarlet` · **License:** MIT · **Stars:** ~1.1–2k · **Maintenance:** Active newer repo.
- **Capabilities:** Tauri + Node.js desktop AI video editor using local Whisper to remove silences/bad takes/retakes via text or voice prompts (supports macOS, Windows, and **Linux Ubuntu 24.04 x86-64 preview** — correcting the screenshot's macOS/Windows-only wording).
- **CPU/Linux:** Good desktop usability, wrong architecture.
- **Muzska89 fit:** Designed for human talking-head camera takes in an interactive GUI. Our pipeline is headless, script/manifest-driven, and **already wraps `auto-editor` + FFmpeg `silenceremove`** in `services/media-engine/src/media_engine/pause_remover.py`.
- **Decision:** Skip.

### 15. HyperFrames — **`ADOPT`**
- **Repo:** `https://github.com/heygen-com/hyperframes` · **License:** **Apache-2.0** · **Stars:** ~117.5k · **Maintenance:** Extremely active (regular late-2026 commits: motion validation, proxy handling, local + Lambda render).
- **Capabilities:** HeyGen's agent-native video framework compiling HTML/CSS/JS/GSAP/SVG timelines into crisp MP4/transparent assets via local CLI (`npx hyperframes` / `npx skills add heygen-com/hyperframes`).
- **CPU/Linux:** **Ready on this host today!** Requires Node `>=22.19` (**we have `v26.15.0`**), FFmpeg (**we have `n9.1`**), and Chrome (**we have `/usr/local/bin/google-chrome`** — just pass/detect Chrome path cleanly). CPU load stays low **if restricted to 3–6 selective hero overlays (2–5s each)** rather than rendering an entire 13-min video.
- **Muzska89 fit:** **Huge gap discovered:** our existing `hyperframes.py` is only a Pillow+SVG lookalike — real `heygen-com/hyperframes` lets us render genuinely sharp, animated **Steam/Metacritic receipt reveals, timeline-synced lower-thirds, kinetic Castilian punchlines, animated red circles/arrows over HUDs, and troll scorecards** with validated motion safety.
- **Decision:** Adopt as an **opt-in hero overlay engine** (`hyperframes_cli.py`, Iteration 2), keeping Pillow `hyperframes.py` as the instant zero-overhead CI/bulk default.

### 16. Remotion — **`SKIP`**
- **Repo:** `https://github.com/remotion-dev/remotion` · **License:** **Source-available (Free ≤3 employees; 4+ employees require `$25/mo/seat` or `$0.01/render` with `$100/mo` minimum; Enterprise `$500+/mo`)** · **Stars:** ~82.7k · **Maintenance:** Mature, active.
- **Capabilities:** React-based programmatic video rendering framework with Studio & Lambda scaling.
- **CPU/Linux:** Same headless Chromium per-frame CPU/RAM footprint as HyperFrames.
- **Muzska89 fit:** **License trap + fully redundant.** With **Apache-2.0 `heygen-com/hyperframes`** handling HTML/CSS/GSAP hero overlays and **FFmpeg + `libass`** handling blazing-fast bulk compositing, taking on Remotion's commercial seat/render licensing makes zero sense.
- **Decision:** Skip.

### 17. NeonClipping — **`ADOPT (ADAPT PATTERN / OPTIONAL)`** *(CLEAN-ROOM ONLY — ZERO AGPL CODE!)*
- **Repo:** `https://github.com/iamajmeena/neonclipping` · **License:** **`AGPL-3.0`** *(strict network/distribution copyleft — **DO NOT vendor or copy code!**)* · **Stars:** ~3.9k · **Maintenance:** Active.
- **Capabilities:** Python engine (`FastAPI`, `yt-dlp`, `faster-whisper`, Ollama) turning long videos/streams into scored, hooked, captioned 9:16 vertical Shorts/Reels.
- **CPU/Linux:** CPU supported, slow for heavy local Ollama + optical flow + Whisper reruns.
- **Muzska89 fit:** Great **growth workflow** (automatically spin 3–5 punchy captioned 9:16 Shorts out of every finished 13–16 min *Poniendo a Parir* video!), **without** re-transcribing from scratch since we already own the exact scene timestamps, `ttsNarration`, punchline beats, and `faster-whisper` + `ffmpeg` + `libass`!
- **Decision:** **Clean-room pattern adoption ONLY** — write a small MIT/project-licensed `export-shorts` subcommand (Iteration 2) using our existing `ffmpeg` + `libass` + manifest punchline scores. **Never import, vendor, or copy AGPL-3.0 code from `neonclipping`.**

### 18. FFmpeg — **`ALREADY INTEGRATED`**
- **Repo:** `https://github.com/FFmpeg/FFmpeg` · **License:** **LGPL-2.1+** (optional GPL-2+ filters/codecs like `libx264`) · **Stars:** ~71.3k · **Maintenance:** Industry bedrock (`ffmpeg n9.1` already installed here).
- **Current status:** Already powers `renderer.py`, `clip_editor.py`, `mastering.py`, `pause_remover.py`, `music_library.py`, `transcriber.py`.
- **Action (Deepen, don't replace):** Add clean `libass` raw white black-stroked Impact meme text helper, sub-pixel `scale=8000:-2,zoompan` anti-jitter helper, and optional true two-pass `loudnorm` measurement in Iteration 1.

---

## 3. Exact 3-Iteration Integration Plan (Strictly Non-Overlapping Ownership)

> **Design rule:** Keep the default CI/offline pipeline 100% CPU-fast, zero-API-key, and license-clean (MIT / Apache-2.0 / BSD / LGPL only — **zero AGPL, Remotion, Popost, or `bria-rmbg`**). Every heavy or remote integration is strictly opt-in behind env vars/flags with clean fallbacks.

### Iteration 1 — Real Reference Blueprints (`Rea Video`), Deepened `FFmpeg` & Contracts Foundation
*Goal: Anchor pacing/cuts in real `VIDEO.md` measurements and eliminate remaining FFmpeg compositing polish gaps with zero browser overhead.*

- **`@architect`** (`packages/contracts/src/index.ts`, `README.md`):
  - Export `OverlayEngineSchema = z.enum(["pillow", "hyperframes", "manim"])`, `ReferenceBlueprintSchema` (`sourceUrl`, `targetCpm`, `medianShotSeconds`, `peakBurstCuts30s`, `bpm`, `ocrWatermarkRatio`, `rawVideoMdPath`).
  - Add optional fields on `ScriptSceneSchema` & `MediaManifestSceneSchema`: `overlayEngine`, `shortClipCandidate: z.boolean().optional()`.
  - Add optional `referenceBlueprint: ReferenceBlueprintSchema.optional()` on `ScriptDocumentSchema`.
- **`@factory-core`** (`packages/factory/`):
  - Wire optional `--reference-blueprint <path>` flag into `cli.ts` and `scriptwriter.ts` so target scene/beat durations adapt from real measured Muzska89 `VIDEO.md` stats instead of hardcoded constants.
  - Mark 3–5 sharpest roast/gag scenes with `shortClipCandidate: true` (clean-room scoring heuristic).
- **`@media-engine`** (`services/media-engine/`):
  - Add `src/media_engine/reference_analyzer.py`: optional CLI wrapper around `JuneYaooo/rea-video` (Apache-2.0) generating `VIDEO.md` + parsed JSON blueprint during `media-engine study` (graceful `ffprobe`/cut-stats fallback when `rea-video` isn't installed).
  - Deepen existing `FFmpeg` stack (`renderer.py`, `clip_editor.py`, `mastering.py`): reusable `libass` Impact meme-text style builder, sub-pixel `scale=8000:-2,zoompan` anti-jitter helper, and optional two-pass `loudnorm` measurement pass.
- **`@registry-eval`** (`packages/registry/`):
  - Add `referenceBlueprint` pacing-delta scorer (warn when script beat durations drift >35% from blueprint median shot length / CPM) + validate `shortClipCandidate` count (0–6 per video).
- **`@verifier`**:
  - Run `bun test`, `bun run check`, `bun run typecheck`, `uv run ruff check`, `uv run pytest -v`, `media-engine check-tools` (reports `rea-video` optional status), and `bun run produce "Bloodborne" --preview-minutes 2 --dry-run`. Confirm clean git diff and zero absolute `/home/...` paths.

---

### Iteration 2 — Real `heygen-com/hyperframes` Hero Engine & Clean-Room 9:16 Shorts Exporter
*Goal: Unlock crisp HTML/CSS/GSAP hero overlays (and 16:9 adaptations of `explainer-video` & `claude-animation-skills` patterns) + automated growth Shorts without AGPL or Remotion traps.*

- **`@architect`** (`packages/contracts/src/index.ts`, `README.md`):
  - Export `HyperFramesTemplateIdSchema = z.enum(["receipt-reveal", "scorecard-stamp", "essay-timeline", "callout-arrow", "ps2-gag"])` and `OverlayRenderPolicySchema = z.enum(["auto", "pillow_only", "hyperframes_hero"])`.
  - Add optional `hyperframesTemplate: HyperFramesTemplateIdSchema.optional()` on `HyperFrameOverlaySchema`.
- **`@media-engine`** (`services/media-engine/`):
  - Add `src/media_engine/hyperframes_cli.py`: invokes real **`heygen-com/hyperframes`** (`node >=22.19`, auto-detecting `/usr/local/bin/google-chrome` via env/PATH) strictly for hero scenes tagged `overlay_engine="hyperframes"`, outputting transparent WebM/MOV or MP4 + instant fallback to existing Pillow `hyperframes.py`.
  - Add 5 lightweight 16:9 templates under `services/media-engine/templates/hyperframes/`:
    - `receipt-reveal`, `scorecard-stamp`, `callout-arrow` (original Muzska89 style),
    - `essay-timeline` (clean CSS/SVG easing pattern adapted from `doorlessai/explainer-video`),
    - `ps2-gag` (nostalgic retro-card pattern adapted from `artemnovitckii/claude-animation-skills`, no heavy WebGL).
  - Add clean-room `src/media_engine/shorts_exporter.py` + `media-engine export-shorts <video.mp4> <manifest.json>` CLI subcommand using **existing `ffmpeg` + `libass` + `faster-whisper`**, cutting 9:16 vertical clips from `shortClipCandidate` scenes (zero AGPL code copied from `neonclipping`!).
- **`@factory-core`** (`packages/factory/`):
  - Assign `overlayEngine: "hyperframes"` + `hyperframesTemplate` **only** to 3–6 hero overlays per 13-min script (receipt reveals, `essay-timeline`, final troll scorecard) so bulk CPU rendering stays fast.
- **`@registry-eval`** (`packages/registry/`):
  - Add hero-overlay budget gate (warn if `> 8` `hyperframes` overlays in one 13-min script to protect 8-core CPU render time) and verify `receipt-reveal` overlays carry a verified `receiptSourceUrl`.
- **`@verifier`**:
  - Verify real Node 26 + Chrome `hyperframes_cli.py` renders 1 hero overlay end-to-end (log CPU wall time), confirm clean Pillow fallback when CLI unavailable, and run `export-shorts` smoke verifying `1080x1920` via `ffprobe` + full test/lint/typecheck/CI green.

---

### Iteration 3 — Optional GPU/Serverless Adapters (`Voicebox`, `ACE-Step 1.5`, `Manim CE`)
*Goal: Unlock optional high-end voice, bespoke comedic music stings, and essay data charts with zero mandatory repo bloat and 100% offline/CPU CI compatibility.*

- **`@architect`** (`packages/contracts/src/index.ts`, `README.md`):
  - Add `"voicebox"` to `VoiceProviderSchema`.
  - Add optional `DiagramSpecSchema` (`kind: "bar" | "curve" | "timeline"`, `title`, `labels`, `values`, `sourceUrl`) and `aceStepPrompt: z.string().optional()` on `ScriptSceneSchema` / `MediaManifestSceneSchema`.
  - Document optional env vars in `README.md`: `VOICEBOX_API_URL`, `ACE_STEP_API_URL`, `MUZSKA_ENABLE_MANIM`.
- **`@media-engine`** (`services/media-engine/`):
  - `src/media_engine/tts.py`: Add optional **`VoiceboxTTS`** HTTP/MCP adapter (`VOICEBOX_API_URL`) cleanly falling back to `F5SpanishTTS` / `edge-tts`.
  - `src/media_engine/music_library.py`: Add optional **`ACE-Step 1.5`** remote/serverless API hook (`ACE_STEP_API_URL`) for cached 30–60s comedic stereo stings, falling back instantly to CC-BY 4.0 Incompetech tracks.
  - `src/media_engine/diagram_renderer.py`: Add optional **Manim Community Edition (`manim` Cairo CPU backend)** renderer generating 2–5s transparent `essay`-mode charts strictly when `MUZSKA_ENABLE_MANIM=1` and `manim` is installed.
- **`@factory-core`** (`packages/factory/`):
  - Allow `scriptwriter.ts` to emit `diagramSpec` only when `formatMode === "essay"` and backed by verified numeric `dossier` data (`sourceUrl` mandatory), and optional `aceStepPrompt` sting cues on peak comedic switches.
- **`@registry-eval`** (`packages/registry/`):
  - Add anti-hallucination chart gate (fail hard if `diagramSpec` omits `sourceUrl` or uses ungrounded numbers) + offline degradation assertions verifying unset env vars keep eval score intact.
- **`@verifier`**:
  - Confirm full offline CI passes with all 3 optional env vars unset, mock-test HTTP adapters for `Voicebox` / `ACE-Step` + Cairo chart fallback, run license/privacy audit verifying **zero AGPL-3.0, Remotion, Popost, `bria-rmbg`, or `/home/...` paths** entered the repo, and confirm GitHub Actions CI/CD is green.
