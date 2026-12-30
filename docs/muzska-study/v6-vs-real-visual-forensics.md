# V6 vs. Real Muzska89 — Visual & Editing Forensics

**Audit date:** 2026-12-30  
**Auditor:** `forensic-video` (independent visual & editing audit; read-only on application code)  
**Target render:** `~/Descargas/Bloodborne-Muzska-V6-2Min.mp4` (run `20261230070426-bloodborne-ym4c`, 1920×1080, 30 fps, H.264, `2,708 kbps`, `145.07s`, `51 MB`)  
**Real references:**
- `~/Vídeos/Muzska89/PONIENDO A PARIR FALLOUT 4.mp4` (1920×1080, 59.94 fps, `664.18s`)
- `~/Vídeos/Muzska89/PONIENDO A PARIR ... METAL GEAR Y KOJIMA.mp4` (1920×1080, 29.97 fps, `455.95s`)
- `~/Vídeos/Muzska89/BLOODBORNE NO ES DIFÍCIL.mp4` (1920×1080, 29.97 fps, `393.28s`)

**Extracted evidence frames:**
- Ours: `.factory/audit/v6-vs-real/ours/` (8 primary scene frames + 3 supplemental verification frames + `_contact_sheet_6s.png`)
- Real: `.factory/audit/v6-vs-real/real/` (2 frames from `MGS/Kojima`, 2 frames from `Fallout 4`)

---

## Executive Verdict

**`Bloodborne-Muzska-V6-2Min.mp4` does not look like a Muzska89 video — it looks like an automated slideshow wrapping a single watermarked YouTube montage clip in HTML/CSS template cards.**

Across `145.07s`, the entire video recycles literally **two** visual sources:
1. A **single third-party 5-panel vertical-split montage clip** of Central Yharnam gameplay (`20 Pebble`, `52723 / 99` Insight HUD visible throughout) with a giant tilted red **`PWND`** watermark flashing in the top-right corner.
2. The **official *Bloodborne* CGI/ink reveal clip** (smoke + saw-cleaver hunter key art).

Every overlay (`receipt-card`, `chapter-banner`, `vision-sidebar`, `punchline-card`, `static-glitch`) is held for a mechanical **`~4.53s`** window and then dumps the viewer right back into those same two assets. No real screenshots, no memes, no cutouts, no reaction images, no UI zooms, no press footage, and no beat-synced comedic juxtaposition.

---

## 1. Exact Scene-Cut Velocity Comparison

Measured with `ffmpeg -hide_banner -i <video> -vf "select='gt(scene,0.32)',showinfo" -f null -`:

| Video | Format | Duration | Total Cuts (`0.32`) | CPM | Avg Shot | Median Shot | Longest Shot | Shortest Shot | Fastest 30s Burst |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| **`Bloodborne-Muzska-V6-2Min.mp4`** (ours) | Intended *Poniendo a Parir* | `145.07s` | **`6`** | **`2.48`** | **`20.72s`** | **`19.60s`** | **`34.83s`** | **`11.00s`** | **`2` cuts** (start `19.60s`) |
| `PONIENDO A PARIR FALLOUT 4.mp4` | Real *Poniendo a Parir* | `664.18s` | `150` | `13.55` | `4.40s` | `2.64s` | `57.51s` | `0.02s` | `35` cuts (start `87.15s`) |
| `PONIENDO A PARIR ... METAL GEAR Y KOJIMA.mp4` | Real *Poniendo a Parir* | `455.95s` | `116` | `15.26` | `3.90s` | `2.20s` | `29.70s` | `0.03s` | `33` cuts (start `245.24s`) |
| `BLOODBORNE NO ES DIFÍCIL.mp4` | Real calm Essay | `393.28s` | `22` | `3.36` | `17.10s` | `11.44s` | `73.14s` | `0.67s` | `7` cuts (start `132.43s`) |

### Velocity Gaps (at `scene > 0.32`)
- **6.15× slower** than `MGS/Kojima` (`2.48` vs `15.26 CPM`)
- **5.46× slower** than `Fallout 4` (`2.48` vs `13.55 CPM`)
- **1.35× slower** even than Muzska89's calm *Bloodborne* essay (`2.48` vs `3.36 CPM`)
- **Median shot is 8.9× longer** than `MGS/Kojima` (`19.60s` vs `2.20s`) and **7.4× longer** than `Fallout 4` (`19.60s` vs `2.64s`)
- **Peak comedic burst is 16.5×–17.5× weaker** (`2` cuts / 30s vs `33–35` cuts / 30s)

### Multi-Threshold Check on Ours (Checking for Soft Cuts)

| Threshold | Cuts | CPM | Avg Shot | Median Shot | Longest Shot | Timestamps (`s`) |
|---:|---:|---:|---:|---:|---:|---|
| `0.15` | `15` | `6.20` | `9.07s` | `7.57s` | `28.60s` | `19.6, 24.13, 37.07, 41.6, 54.0, 62.97, 71.9, 100.5, 100.77, 105.3, 111.5, 116.03, 127.8, 132.33, 132.37` |
| `0.20` | `10` | `4.14` | `13.19s` | `11.77s` | `30.30s` | `19.6, 24.13, 37.07, 41.6, 71.9, 100.5, 111.5, 116.03, 127.8, 132.33` |
| `0.25` | `7` | `2.90` | `18.13s` | `16.88s` | `34.83s` | `19.6, 37.07, 71.9, 100.5, 111.5, 116.03, 132.33` |
| `0.32` | `6` | `2.48` | `20.72s` | `19.60s` | `34.83s` | `19.6, 37.07, 71.9, 100.5, 111.5, 132.33` |
| `0.40` | `5` | `2.07` | `24.18s` | `24.10s` | `34.83s` | `19.6, 37.07, 71.9, 100.5, 111.5` |

Even at `thresh=0.15`, **5 of the 15 detected cuts** are simply the mechanical **`4.53s` overlay pop-outs**:
- `19.60 → 24.13s` (`4.53s`)
- `37.07 → 41.60s` (`4.53s`)
- `100.77 → 105.30s` (`4.53s`)
- `111.50 → 116.03s` (`4.53s`)
- `127.80 → 132.33s` (`4.53s`)

There is no real editorial cutting inside scenes — just a fixed-timer overlay slapped onto a looping background clip.

---

## 2. Frame-by-Frame Visual Inspection

### A. Our `Bloodborne-Muzska-V6-2Min.mp4` (8 scenes + verification frames)

| Frame | Scene / Overlay | What Is Actually On Screen | Brutal Verdict |
|---|---|---|---|
| `01_scene1_none_008s.png` (`8.0s`) | `act1_scene01` (`none`) | **5-panel vertical-split montage** of Central Yharnam gameplay (`20 Pebble`, `52723 / 99` Insight HUD). Dark, chopped into 5 strips with stone-wall background peeking between them. | Looks scraped from a random montage video, not original gameplay. Completely unrelated to the "Timmy / sesenta pavos / Day One update" fairy-tale intro. |
| `01b_pwnd_watermark_014s.png` (`14.0s`) | `act1_scene01` (`none`) | Same 5-panel vertical-split clip (and across `_contact_sheet_6s.png`, a giant red tilted **`PWND`** watermark flashes across the top-right corner in **5 different tiles** of the 25-tile sheet). | **Catastrophic.** Shipping another channel's flashing `PWND` meme watermark screams "blind yt-dlp scrape, zero human or VLM QA." |
| `02_scene2_punchline_020s.png` (`20.5s`) | `act1_scene02` (`punchline-card`) | Flat `#000000` black screen, centered bold white sans-serif `VA A SER QUE NO.` + thin gray subtitle `PONIENDO A PARIR: BLOODBORNE`. | Generic PowerPoint title slide. Zero texture, zero character, zero comedic snap, zero visual riff. |
| `03_scene3_receipt_038s.png` (`38.5s`) | `act1_scene03` (`receipt-card`) | Floating white rounded-corner **HTML/Bootstrap modal** over the Bloodborne cover smoke art. Dark header `RECIBO #1`, **blank solid red circle** placeholder avatar, bold sans-serif `COMENTARIOS DE YOUTUBE`, italic quote `«Es una obra maestra incomprendida, no sabes nada»`, and **~45% dead empty white space** below the text. | Peak "AI-generated template." Fake comment card with no username, no real avatar, no likes/date, no screenshot artifacts, huge wasted padding. |
| `04_scene4_chapter1_055s.png` (`55.0s`) | `act2_scene01` (`chapter-banner`) | Full-width translucent dark SaaS notification banner with yellow top line and red left/bottom borders (`CAPÍTULO / 1 — EL HUMO / Marketing de diez, ejecución de lunes`) plastered across the 5-panel `PWND` gameplay. | Looks like a corporate webinar lower-third. Completely breaks the scrappy, raw YouTube aesthetic. |
| `05_scene5_vision_sidebar_075s.png` (`75.0s`) | `act3_scene05` (`vision-sidebar`) | Two solid blue scanlined CSS sidebars with vertically stacked letters `V-I-E-J-U-N-O-V-I-S-I-O-N` (no word gap/padding) crushing the already-sliced 5-panel gameplay into a narrow square. | Horrific visual clutter: vertical split strips *inside* vertical blue sidebars. Looks broken, not retro. |
| `06b_keyart_wallpaper_098s.png` (`98.0s`) | `act3_scene05` → `act4_scene01` | Blurry dark/grey ink-smoke frame from the official Bloodborne CGI/key-art reveal trailer. | One of only **2** visual assets in the whole video, zoomed into a muddy abstract blur. |
| `06_scene6_static_glitch_100s.png` (`100.6s`) | `act4_scene01` (`static-glitch`) | Coarse low-res blocky grayscale RGB noise with **5 evenly spaced thin magenta horizontal lines**. | Looks like a synthetic Pillow/NumPy script output from 1998, not real VHS/TV static or analog tape tear. |
| `07_scene7_punchline_beep_113s.png` (`113.0s`) | `act4_scene03` (`punchline-card` + `shake`) | Flat black card `QUE HIJOS DE &%=$` / `Censura de emergencia`. **Visible compositing bug:** the entire black card shifts down-right during `shake`, exposing raw grey/video pixels along the **top and left edges**. | Broken transform bounds + fake HTML censor joke instead of a real comedic punchline cut. |
| `08b_verdict_card_128s.png` (`128.0s`) | `act6_scene04` (`punchline-card`) | Flat `#000000` black screen with `NIVEL DE IMPARIBLE, EMPATADO CON VIVA PIÑATA` and a tiny 2-line gray blurb. | Another plain black PowerPoint slide — no tier graphic, no *Viva Piñata* image cutout, no visual payoff. |
| `08_scene8_verdict_card_135s.png` (`135.0s`) | `act6_scene04` (after `4.53s` card expires) | Right back to the **exact same 5-panel Central Yharnam `PWND` clip** (`20 Pebble`, `52723 / 99`) for the remaining ~12.7s outro. | Zero visual ending, zero outro gag, just recycling clip #1 again. |

### B. Full-Timeline Contact Sheet (`_contact_sheet_6s.png`, 5×5 grid, 1 frame every 6s)
Counting all **25** sampled tiles across the `145.07s` video:
- **16 tiles (64%)** are the **same 5-panel vertical-split Central Yharnam gameplay clip** (with **`PWND`** visible in **5 separate tiles** — top-right corner!)
- **4 tiles (16%)** are the **same Bloodborne cover/ink-smoke clip**
- **3 tiles (12%)** are **plain `#000000` black text cards** (`VA A SER QUE NO.`, `NIVEL DE IMPARIBLE...`, and card transitions)
- **2 tiles (8%)** are **overlays on top of those same 2 clips** (`receipt-card`, `chapter-banner`, `vision-sidebar` caught mid-window)
- **0 tiles (0%)** show a real meme, reaction face, press screenshot, Reddit/YouTube screenshot, *Viva Piñata* image, UI zoom, or second gameplay clip from another area/boss of *Bloodborne*.

---

### C. Real Muzska89 Side-by-Side (`real/`)

| Frame | Source Video | What Is Actually On Screen | Why It Works (and Ours Fails) |
|---|---|---|---|
| `01_mgs_025s.png` | `MGS/Kojima` (`25.0s`) | Full-bleed **Buddy Christ / smiling Jesus reaction meme**, no frame, no border, no card. | Instant comedic juxtaposition. Zero AI template sheen. |
| `02_mgs_120s.png` | `MGS/Kojima` (`120.0s`) | Full-bleed, crisp, watermark-free **MGS3 Snake Eater cutscene** matching the exact subject of the joke. | Clean original footage, zero split-panel clutter, zero sidebars. |
| `03_fo4_030s.png` | `Fallout 4` (`30.0s`) | Full-bleed **Vault 111 cryo-pod opening cutscene** (`Mysterious Figure: Goddammit! Get the kid out of here...`). | Exact story beat synchronized with the VO narration. |
| `04_fo4_180s.png` | `Fallout 4` (`180.0s`) | Full-bleed **Power Armor outdoor gameplay** with one raw white bold drop-shadow word: `Fallout 4`. | Minimal, effortless, zero dark translucent banner, zero yellow/red SaaS stripes, zero forced subtitle. |

---

## 3. Root Visual Reasons Ours Looks "Cutre" / "IA-Made"

1. **Asset starvation & stolen watermarked B-roll:** Recycling 2 clips for `145s` — especially a third-party 5-panel vertical-split montage stamped with a flashing **`PWND`** graphic — immediately destroys credibility in the first 10 seconds.
2. **HTML/SaaS UI chrome instead of raw YouTube editing:** Every overlay (`receipt-card`, `chapter-banner`, `vision-sidebar`) looks like a CSS component library demo (rounded corners, flat red placeholder dot, half-empty white modal, yellow/red corporate border, vertical scanline sidebars). Real Muzska89 drops bare text with drop shadow or a raw full-bleed screenshot/meme.
3. **Hardcoded `4.53s` card rhythm & zero editorial pacing:** Cutting `2.48 CPM` with `19.6s` median shots feels sedated and robotic compared to `13.55–15.26 CPM` (`2.20–2.64s` median) in real *Poniendo a Parir*.
4. **Zero comedic juxtaposition:** No real reaction memes (like `Buddy Christ`), no *Viva Piñata* image on the verdict joke, no press/Metacritic/patch screenshots, no red arrows/circles/zooms on specific UI elements mentioned by the voiceover.
5. **Broken visual effects & lazy black cards:** Synthetic blocky `static-glitch` with 5 magenta lines, `shake` animation shifting the black card off-canvas to expose raw edges, and flat `#000000` Arial slides.

---

## 4. Concrete Fixes Required Before Next Visual Render

1. **Ban split-panel/watermarked clips with automated frame QA:** Sample keyframes during ingest and reject clips containing borders, split-screen panels, watermarks, or repeating logos (`PWND`), plus require **`>= 12` distinct clips** per 2-minute video (`>= 1` new clip per `10s`, no clip reused >2×).
2. **Hit real pacing targets by format:**
   - *Poniendo a Parir*: target **`12–16 CPM`**, median shot **`2.2–3.5s`**, at least one rapid comedic burst (`>= 8` cuts in 15s).
   - *Essay*: target **`3–6 CPM`** with clean, full-bleed gameplay matching the exact mechanic/area being discussed.
3. **Replace synthetic HTML cards with real media:**
   - `receipt-card` → real captured screenshot (YouTube/Reddit/Metacritic/press) cropped tightly with drop shadow — **never** a placeholder red circle or empty white box.
   - `chapter-banner` → bare high-impact text with hard drop shadow/outline over clean footage (like `04_fo4_180s.png`), or a genuine 1–2s black smash card max.
   - `punchline-card` → max `1.0–2.0s` (not `4.53s`), scale/overscan the background so `shake` never reveals frame edges.
   - `vision-sidebar` → remove completely unless framing genuine 4:3 archival footage with real letterbox/pillarbox styling and proper word spacing.
   - `static-glitch` → use a real high-res analog TV static clip (`0.15–0.35s`) instead of coarse procedural blocks + magenta lines.
4. **Add beat-synced comedic cutaways:** Every punchline or named reference (e.g., *Viva Piñata*, Day-One patch, Metacritic, commenter) must trigger a literal matching visual cutaway/meme/image cutout, not generic dark gameplay.
