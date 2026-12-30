# R&D: Video Editing, B-Roll Indexing, Watermark QA, Memes & Motion Graphics (2026)

**Author:** `rnd-video`  
**Date:** 2026-12-30  
**Target gaps** (from [`v6-vs-real-visual-forensics.md`](../muzska-study/v6-vs-real-visual-forensics.md)):
1. **`2.48 CPM`** — **6.15× slower** than real *MGS/Kojima* (`15.26 CPM`) and **5.46× slower** than *Fallout 4* (`13.55 CPM`); median shot `19.60s` vs `2.20–2.64s`; peak burst `2 cuts/30s` vs `33–35 cuts/30s`.
2. **`64%` recycled footage + flashing red `PWND` watermark** — only **2** visual sources across `145.07s` (one 5-panel vertical-split Central Yharnam montage with `PWND` watermark + one ink-smoke reveal clip).
3. **`0` real memes, `0` real screenshots/receipts, `0` UI zooms/arrows, `0` comedic juxtaposition** — missing *Viva Piñata* cutout, reaction memes, Metacritic/Steam/Wikipedia/comment receipts.
4. **Bootstrap/HTML-looking `receipt-card` & `chapter-banner` + broken `shake` edge clip** — rounded white modal with blank red dot & ~45% dead space, SaaS yellow/red banner, synthetic magenta-line `static-glitch`, and `shake` exposing raw pixels along top/left edges.

> **Scope & constraints:** CPU-first Linux pipeline, zero mandatory paid SaaS, permissive licenses preferred. No application code was edited.

---

## 1. Beat-Synced Smart B-Roll Indexing & Cutting

| Tool / API | Repo / Source | License | CPU Viability | Fit & Notes |
|---|---|---|---|---|
| **PySceneDetect** | `https://github.com/Breakthrough/PySceneDetect` | **BSD 3-Clause** | **Excellent** (OpenCV CPU, fast) | Structural gatekeeper: `ContentDetector` / `AdaptiveDetector` splits long raw gameplay VODs into clean individual shots with exact timestamps so you never embed/cut mid-transition. |
| **OpenCLIP** | `https://github.com/mlfoundations/open_clip` | **MIT** (check third-party weights) | **Good** (keyframe-only, ONNX/CPU) | Zero-shot text-to-shot matching (`"Central Yharnam lantern"`, `"boss fight"`, `"HUD inventory"`). Run once per shot's middle keyframe and index vectors in **FAISS** / **LanceDB** / SQLite. |
| **SigLIP 2** | `https://huggingface.co/google/siglip2-base-patch16-224` (via `transformers`) | **Apache 2.0** code / **CC BY 4.0** weights | **Good** (exportable to ONNX Runtime CPU) | Outperforms standard CLIP on dense semantic retrieval and localization; sigmoid loss handles zero-shot matching of specific game mechanics/areas cleanly. |
| **yt-dlp** | `https://github.com/yt-dlp/yt-dlp` | **Unlicense** | **Excellent** | Query optimization is critical (see below) to pull clean `"no commentary"` raw longplays instead of watermarked montages. |
| **Gemini Video Understanding API** | Google AI Studio / Vertex AI | Commercial API | N/A (cloud) | Optional low-cost QA/indexing tier using Flash models + context caching; ingests raw frames+audio natively without standing up a vector DB. |
| **TwelveLabs (Marengo / Pegasus)** | `twelvelabs.io` / Amazon Bedrock | Commercial API | N/A (cloud) | Video-native embeddings (`Marengo` ~$0.26/1M video tokens + storage fees) and generative summaries (`Pegasus` ~$1.75/hr video input). Overkill vs local PySceneDetect + OpenCLIP/SigLIP 2 for a single-channel CPU factory. |

### `yt-dlp` Query Optimization for Clean Raw Gameplay
Replace generic gameplay searches (which return `PWND`-style montages and vertical splits) with strict `ytsearchN:` + `match_filter` rules:
- **Positive query templates:** `"<Game> full gameplay walkthrough no commentary 1080p"`, `"<Game> <area/boss> no commentary PS4/PC"`.
- **Negative `match_filter`:**
  ```python
  ydl_opts = {
      "format": "bv*[height<=1080]+ba/b[height<=1080]",
      "match_filter": (
          "duration > 300 & "
          "title !*=commentary & title !*=Commentary & "
          "title !*=montage & title !*=Montage & "
          "title !*=compilation & title !*=Compilation & "
          "title !*=reaction & title !*=Reaction & "
          "title !*=pwnd & title !*=PWND & "
          "title !*=funny moments & title !*=shorts"
      ),
  }
  ```
- **Ingest requirement:** Fetch from **>= 4 distinct longplays/trailers/cutscene sources** per video so a 2-minute *Poniendo a Parir* edit has **>= 12 distinct clean shots** (no shot reused > 2×; target `12–16 CPM`, median `2.2–3.5s`).

---

## 2. Watermark, HUD, Split-Screen & Text Detection QA

| Tool | Repo | License | CPU Viability | Speed / Accuracy Verdict |
|---|---|---|---|---|
| **PaddleOCR (PP-OCR mobile)** | `https://github.com/PaddlePaddle/PaddleOCR` | **Apache 2.0** | **Best on CPU** (MKL-DNN, explicit `cpu_threads`) | **1.5–2× faster** than EasyOCR on CPU (`~50–150ms` full frame, `~10–30ms` per cropped corner region) and significantly more accurate on faded, tilted, or semi-transparent watermarks like red `PWND`. |
| **EasyOCR** | `https://github.com/JaidedAI/EasyOCR` | **Apache 2.0** | Moderate (heavier PyTorch CRAFT) | Slower on CPU and prone to thread oversubscription under Python `multiprocessing` unless manually exported to ONNX Runtime. |
| **Tesseract** | `https://github.com/tesseract-ocr/tesseract` | **Apache 2.0** | Fast | Weak on noisy/stylized/rotated gameplay overlays; good only for clean document scans, **not** recommended for watermark rejection. |

### Recommended Zero-Cost Pre-Filter + OCR Gate (Reject Bad Clips Before Editing)
1. **Split-panel / border detector (OpenCV, <5ms/frame):** Detect persistent vertical/horizontal seam lines or uniform-color pillarboxes across sampled frames (would have **immediately rejected** V6's 5-panel Central Yharnam montage and stone-wall gaps).
2. **Static corner watermark detector (temporal variance + PaddleOCR mobile):** Sample 1 frame every `2s`; run PP-OCR **only on the 4 corner crops + top banner** (`use_angle_cls=False`, `cpu_threads=4`). Reject any clip where non-game text (`PWND`, `SUBSCRIBE`, `@handle`, `tiktok`, URL, channel logo) repeats across `>= 2` sampled frames.
3. **Optional VLM spot-check:** Send a single 3×3 contact sheet JPEG of candidate shots to Gemini Flash only for borderline clips.

---

## 3. Real Screenshot / Receipt Capture

| Tool | Repo | License | CPU Viability | Fit & Notes |
|---|---|---|---|---|
| **Playwright (Python)** | `https://github.com/microsoft/playwright` | **Apache 2.0** | **Good** (headless Chromium, ~1–2s/shot) | Cleanest API for crisp `locator.screenshot()` captures of real **Wikipedia / wiki pages, Steam store pages/reviews, public Metacritic pages, public Reddit threads, and YouTube comments**. Supports `device_scale_factor=2` for razor-sharp crops. |
| **Puppeteer** | `https://github.com/puppeteer/puppeteer` | **Apache 2.0** | Good | Node-only; Playwright Python fits better alongside PySceneDetect/PaddleOCR/rembg. |
| **Wayback Machine / Internet Archive API** | `https://archive.org/help/wayback_api.php` | Public API | Excellent | Fallback source for archived press articles, historical Metacritic snapshots, or pages blocked/deleted. |

### Honest Capture & Fallbacks Policy
- **Primary path:** Capture real elements via Playwright (`page.get_by_role(...)` / `locator.screenshot()`) or call official public JSON endpoints where available (e.g., Steam store/reviews JSON) and render a **faithful, tightly cropped** screenshot card with real metadata (username, date, votes, zero empty padding, zero fake solid-red dot avatar).
- **Anti-bot/CAPTCHA note:** Some sites (Metacritic, Reddit, YouTube) may rate-limit or gate headless traffic. **Do not bypass CAPTCHAs or anti-bot challenges.** Use documented public APIs, cached Wayback Machine snapshots, or Wikimedia/official press captures as clean fallbacks.

---

## 4. Pro YouTube-Native Programmatic Motion Graphics & Timelines

| Tool | Repo / Source | License | CPU Viability | Fit & Verdict |
|---|---|---|---|---|
| **FFmpeg + `libass` (ASS subtitles)** | `https://github.com/FFmpeg/FFmpeg` / `libass` | LGPL/GPL (CLI) | **Blazing fast** (zero browser overhead) | **Core compositor.** Native crisp white Impact/Montserrat meme text with thick black stroke & drop shadow via `.ass` (`Outline`, `Shadow`, `Alignment`), real high-res static/glitch clip inserts (`0.15–0.35s`), plus sub-pixel `zoompan` and overscan `shake` fixes (see snippets below). |
| **Motion Canvas** | `https://github.com/motion-canvas/motion-canvas` | **MIT** | **Good** (local Vite/Canvas 2D) | **Best MIT choice for vector overlays:** hand-drawn yellow arrows, animated red circles around HUD stats (`20 Pebble`, Insight), punchy chapter stamps, and timeline-synced callouts exported as transparent WebM/PNG sequences and overlaid in FFmpeg. |
| **Remotion** | `https://github.com/remotion-dev/remotion` | **Source-available (Free ≤3 employees; paid above)** | Moderate (headless Chromium per frame) | Great React DX & parallelization, **but licensing restriction** (`$25/mo/seat` or `$0.01/render`, `$100/mo` min for automators if 4+ employees). Skip unless strictly staying under the 3-person free tier and needing complex DOM animations. |
| **OpenTimelineIO + `otio-mlt-adapter` + MLT/`melt`** | `https://github.com/AcademySoftwareFoundation/OpenTimelineIO` / `https://github.com/mltframework/mlt` | **Apache 2.0** (OTIO) / **MIT** (adapter) / **LGPLv2.1** (MLT) | **Good** | Best **interchange layer** if you want Python-generated timelines exported to `.otio` / `.mlt` so a human can open and tweak cuts in **Shotcut** / Kdenlive, or render headlessly via `melt`. |
| **DaVinci Resolve Scripting** | Blackmagic Design | **Studio-only ($295)** for Python / headless Linux | Poor fit | **Reject for this pipeline.** Starting with DaVinci Resolve **21.1+**, Blackmagic Design **removed external/advanced Python scripting from the Free version**, and `-nogui` headless Linux execution has always required Studio. |

### Exact FFmpeg Fixes for V6's Broken Visuals
1. **Eliminate `shake` exposed top/left edges (overscan buffer):**
   Scale up ~3–5% **before** applying `crop` shake offsets so raw background pixels never peek through:
   ```bash
   [in]scale=2020:1136,crop=1920:1080:'50+20*sin(t*55)':'28+14*cos(t*43)'[shaken]
   ```
2. **Eliminate `zoompan` jitter (sub-pixel upscale trick):**
   ```bash
   [0:v]scale=8000:-2,zoompan=z='min(zoom+0.0018,1.35)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=75:s=1920x1080:fps=30,scale=1920:1080[zoomed]
   ```
3. **Crisp YouTube meme text via `libass` (`subtitles.ass`):**
   ```ass
   Style: MemeStyle,Impact,90,&H00FFFFFF,&H000000FF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,5,3,2,10,10,50,1
   ```
   Zero SaaS banners, zero Bootstrap modals — bare white bold black-stroked text with hard drop shadow straight over clean full-bleed gameplay (matching Muzska89's `Fallout 4` frame `04_fo4_180s.png`).

---

## 5. Reaction Memes, Cutouts & Stock Cutaway Sourcing

| Tool / API | Source | License / 2026 Status | CPU Viability | Fit & Notes |
|---|---|---|---|---|
| **rembg** | `https://github.com/danielgatis/rembg` | **MIT** code (**model caveat below!**) | **Good** (`pip install "rembg[cpu,cli]"`, ONNX Runtime) | Turns any image into a hilarious transparent PNG cutout (e.g., *Viva Piñata* box art, Kojima face, sombrero + mustache, PS4 logo) for cheap comedic bathos. **CRITICAL LICENSE TRAP:** Avoid `bria-rmbg` (requires commercial license); explicitly pass **`-m u2netp`** (fast CPU) or **`-m u2net`** / **`-m isnet-general-use`**. |
| **Imgflip API** | `https://imgflip.com/api` | Free tier (`/get_memes` free; watermark on `/caption_image`) | N/A (REST) | **Use `/get_memes` for clean, watermark-free meme template URLs**, then render text locally with `libass` / Pillow so there is **no Imgflip watermark**. Full search/GIF captioning requires Premium (`$9.99/mo`). |
| **Klipy API** | `https://klipy.com` / `https://github.com/klipy` | **Lifetime free** (opt-in ad model + attribution) | N/A (REST) | **Best 2026 drop-in GIF/sticker/clip replacement** after Tenor's shutdown. Test key (~100 calls/hr), scales for production with attribution (`"Powered by KLIPY"` / search placeholder). |
| **Tenor API** | Google | **SHUT DOWN (June 30, 2026)** | N/A | **DO NOT BUILD ON TENOR.** Google halted new API keys on **Jan 13, 2026** and shut down the Tenor API on **June 30, 2026**. |
| **Giphy API** | `developers.giphy.com` | Heavily restricted beta (~100 req/hr) / paid enterprise | N/A (REST) | Viable only for low-volume personal tests; Shutterstock-era terms restrict modifying GIFs and scaling without paid agreements. |
| **Wikimedia Commons API** | `https://commons.wikimedia.org/w/api.php` | **Free / Open (CC / Public Domain)** | N/A (REST) | Best reliable source for clean historical photos, logos, flags, hardware photos, and public-domain visual gags. |
| **Internet Archive API** | `https://archive.org/services/docs/api/` | **Free / Open** | N/A (REST) | Ideal for real retro TV static/VHS glitch clips (`0.15–0.35s` to replace V6's fake magenta-line noise!), public-domain PS1/arcade commercials, and archived web pages. |
| **Pexels API** | `https://www.pexels.com/api/` | **Free (200 req/hr, 20k/mo)**, commercial OK | N/A (REST) | Clean filler B-roll (crowds, money, clocks, rage typing) for comedic contrast cuts. |

---

## Ranked Top 5 Actionable Stack (Build This First)

1. **`yt-dlp` (strict `no commentary` filters) + `PySceneDetect` (BSD 3-Clause) + `OpenCLIP`/`SigLIP 2` (MIT/Apache 2.0)**  
   *Fixes:* `2.48 CPM` velocity gap and `64%` recycled footage. Ingest >= 4 clean longplays, segment into clean shots, embed keyframes locally on CPU, and hit **`12–16 CPM`** (`2.2–3.5s` median, `>= 12` distinct clips/2 min) with beat-synced semantic matching.
2. **OpenCV Split-Screen Detector + `PaddleOCR` PP-OCR Mobile (Apache 2.0)**  
   *Fixes:* Flashing red `PWND` watermark and 5-panel vertical-split montage. Runs fast on CPU (`~10–30ms` per corner crop) and automatically rejects watermarked, facecam, or split-screen clips before timeline assembly.
3. **FFmpeg + `libass` Overscan Compositor (with `Motion Canvas` MIT for vector arrows/circles)**  
   *Fixes:* Bootstrap/SaaS `chapter-banner`, flat PowerPoint cards, jittery zooms, and broken `shake` edge clip. Delivers crisp white black-stroked YouTube meme text, overscan-safe shake, smooth upscale-then-`zoompan`, and real `0.15–0.35s` Internet Archive analog static clips — zero paid licenses (unlike Remotion >3 seats or DaVinci Resolve 21.1+ Studio).
4. **`Playwright` Python (Apache 2.0) Real Receipt Capture + Wayback Fallback**  
   *Fixes:* Fake HTML `receipt-card` with blank red dot and ~45% dead white space. Captures tight, razor-sharp real screenshots of Wikipedia/wiki pages, Steam reviews, public Metacritic/Reddit/YouTube threads (or renders faithful screenshots from official JSON APIs where pages rate-limit).
5. **`rembg[cpu]` (`-m u2netp`/`isnet-general-use`, MIT code) + `Imgflip` `/get_memes` + `Klipy` + `Wikimedia`/`Internet Archive`**  
   *Fixes:* `0` real memes and `0` comedic juxtaposition (e.g., *Viva Piñata* cutout, Kojima/reaction PNG bathos). Replaces deprecated **Tenor API (shut down June 30, 2026)** and avoids Imgflip's free-tier caption watermark by compositing text locally in `libass`/Pillow.
