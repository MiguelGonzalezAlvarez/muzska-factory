# Iteration 3 — Analyst 3: *PONIENDO A PARIR ... METAL GEAR Y KOJIMA* (2015)

- **Source file:** `~/Vídeos/Muzska89/PONIENDO A PARIR ... METAL GEAR Y KOJIMA.mp4`
- **Metadata date:** `2015-02-01 14:08:43`
- **Format role:** Peak 2015 **Mid/Long-Form *Poniendo a Parir*** (`7m 36s`) — validates the **Long *PaP* high-CPM cluster** discovered in *Fallout 4* (`iter-2-analyst-2`).
- **No raw media committed.** Frames inspected only from gitignored scratch `.factory/muzska-study/iter-3/analyst-3/`.

---

## 1. Exact Quantitative Metrics

### Container & Streams (`ffprobe`)
| Metric | Value |
| --- | --- |
| Container duration | `455.947 s` (`7m 35.9s`, `7.599 min`) |
| Video stream duration | `455.889 s` (`13,663` frames) |
| Audio stream duration | `455.947 s` |
| File size | `152,061,547` bytes (`145.0 MiB`) |
| Video codec & geometry | H.264 (`avc1`), `1920×1080` (`16:9`), `30000/1001` (`29.970 fps`), `2,532.7 kbps` |
| Audio codec & channels | AAC (`mp4a`), `44,100 Hz`, stereo (2 ch), `128.0 kbps` |

### Editing Rhythm (`select='gt(scene,0.32)',showinfo`)
| Metric | Value |
| --- | --- |
| Total detected cuts | **116** (`117` shots) |
| Cuts per minute (CPM) | **15.26 CPM** (container) / **15.27 CPM** (video) — **highest CPM in study so far!** |
| Average shot length | **3.896 s** |
| Median shot length | **2.202 s** |
| P10 / P90 shot length | **0.067 s** / **11.778 s** |
| Min / max unbroken shot | **0.033 s** / **29.696 s** (`270.60s → 300.30s`) |
| Fastest 30 s burst | **33 cuts** in `[245.24s, 275.24s]` (**66.0 CPM** eq., *Dragon Ball* / *"¡Dispárale!"* climax) |
| Cuts per minute bucket | `[14, 15, 25, 7, 33, 7, 11, 4]` |

### Audio & Pacing (`ebur128=peak=true`, `silencedetect=noise=-32dB:d=0.25`)
| Metric | Value |
| --- | --- |
| Integrated loudness (I) | **-12.1 LUFS** (threshold `-22.7 LUFS`) |
| Loudness range (LRA) | **11.5 LU** (`-20.4` to `-8.9 LUFS`) |
| True peak | **+4.2 dBFS** (clipped screams; **all sampled videos clip > 0 dBFS**) |
| Total pauses (`≤ -32 dB`, `≥ 0.25 s`) | **13** (**1.71 pauses/min**) |
| Total silence / silence ratio | **9.763 s** (**2.14%** of total runtime) |
| Avg / median pause length | **0.751 s** / **0.625 s** |
| Min / max pause length | **0.292 s** / **1.730 s** |
| Top 5 longest pauses | `1.73 s` (`48.08–49.81s`, meme cut), `1.17 s` (`156.10–157.27s`), `1.17 s` (`148.99–150.16s`), `0.95 s` (`45.17–46.11s`), `0.80 s` (`278.70–279.50s`) |

---

## 2. Observed Visual Grammar & Iter-2 Checklist (8 PNG Frames)

| Frame | Timestamp | Observed Elements (Zero Guessing) |
| --- | --- | --- |
| `01_boom_47s.png` | `47.0s` | **Extreme PNG cutout close-up** of Hideo Kojima's eyes/glasses over pure black (`"KOJIMA!"` bass-drop sting). |
| `02_zoom_meme_51s.png` | `51.0s` | **Viral Spanish webcam meme clip** (*"Te puedo hacer zoom, eh / ¿Qué te reviento, payaso?"*) — not Muzska facecam. |
| `03_cigar_slowmo_143s.png` | `143.0s` | **Tilted *MGS3* cigar slow-mo shot** with top-left **military stencil chapter banner**: **`"1 KOJIMA ES UN FLIPADO"`**. |
| `04_west_clip_182s.png` | `182.0s` | **4:3 B&W British Pathé archival Stalin footage** with stencil chapter banner **`"2 KOJIMA ES MUY JAPONÉS"`**. |
| `05_dragonball_255s.png` | `255.0s` | **Real *Dragon Ball Z* anime cutaway** (Frieza powering up) inside the `33`-cut (`66 CPM` eq.) climax burst. |
| `06_rage_burst_292s.png` | `292.0s` | Clean *MGS1* PS1 cutscene frame (Liquid Snake) under clipped rage scream — **zero** `rage-red` tint or explosion overlay. |
| `07_fov_comparison_378s.png` | `378.0s` | *MGS3* gameplay with stencil chapter banner **`"3 KOJIMA PARECE UN CINEASTA FRUSTRADO"`** (contrasting cutscene vs. actual PS2 camera). |
| `08_kojima_cameo_435s.png` | `435.0s` | **Meta-text punchline card** over blurred Kojima cameo: **`"EFECTO DE / SONIDO DE / INCEPTION"`** (white bold uppercase, black stroke) mocking the `BRAAAM` SFX! |

### Iter-2 Falsification Checklist
| Element | Observed? | Notes |
| --- | --- | --- |
| **`"¡Muy buenas, rusos!"` greeting** | `0×` | Opens `"¡Bueno! Como muchos de vosotros ya visteis..."` |
| **Visual TV static / glitch** | `0×` | Not present in this episode. |
| **SMPTE color bars** | `0×` | Not present. |
| **Cartoon fireball explosion** | `0×` | Only boom SFX (`00:47`, `04:46`). |
| **`rage-red` tint** | `0×` | Raw PS1 cutscene + clipped voice carry the rage (`06_rage_burst_292s.png`). |
| **Facecam / VTuber avatar** | `0×` | Webcam at `51s` is a viral meme clip, not Muzska. |
| **Burned-in Spanish VO subs** | `0×` | Unsubtitled Spanish VO continues unbroken. |
| **Troll scorecard** | `0×` | Balanced pro/con verdict + callback + funk outro. |
| **Franchise-themed chapter banners** | **CONFIRMED (`3×`)** | Numbered military-stencil banners `1`, `2`, `3` matching *Metal Gear*'s aesthetic! |
| **Meta-SFX text gag** | **CONFIRMED (`1×`)** | Full-screen `"EFECTO DE SONIDO DE INCEPTION"` card (`435s`). |

---

## 3. Narration, Humor & Structural DNA

1. **Opening (`00:00–00:55`):** Callback to a prior console-war video (*"cuál es el único y verdadero dios"*), name-drops Miyamoto & John Carmack, pivots to Hideo Kojima, drops bass boom + extreme cutout + viral Spanish meme (`"¿Qué te reviento, payaso?"`).
2. **Up-front fairness concession (`00:56`):** *"Hideo Kojima seguramente sea un genio... pero no podemos dejar que eso nos estropee la diversión"* before unveiling the thesis: **3 numbered chapters (`1`, `2`, `3`)**.
3. **Chapter 1 — *"Kojima es un flipado"* (`01:17`):** Ocelot spinning pistols against rifles, Cuban Missile Crisis contrast, *MGS3* slow-mo cigar parody.
4. **Chapter 2 — *"Kojima es muy japonés"* (`02:47`):** *"It's like one of my Japanese animes"* meme, Stalin archival clip vs. melodramatic Spanish anime dub (*"la voluntad del guerrero"*), ***Dragon Ball Z* transformation analogy** erupting into *"¡Dispárale! ¡Eres un jodido retrasado mental!"* (`+4.2 dBFS` clipped rage peak inside the `66 CPM` burst!).
5. **Mid-video conscience break (`05:08`):** *"Estuve a punto de no hacer este vídeo, me ablandé..."* right before contrasting *MGS3*'s badass cutscenes against clunky PS2 camera/gameplay (`05:46–06:30`).
6. **Chapter 3 — *"Kojima parece un cineasta frustrado"* & verdict (`06:30–07:36`):** *"15-minute PowerPoint codec presentations"*, *Ground Zeroes* 40€ demo roast, *Inception* `BRAAAM` meta-card over Kojima's self-cameo, `"la voluntad dentro del guerrero"` callback, upbeat funk outro.

---

## 4. Mode Placement & Key Deltas vs. `muzska-factory`

| Metric | Short *PaP* Median (Iter 2, `n=7`) | *Fallout 4* Long *PaP* (Iter 2) | *Metal Gear* (Iter 3) | Current `muzska-factory` |
| --- | ---: | ---: | ---: | --- |
| **Runtime** | `3–5 min` | `11.07 min` | **`7.60 min`** | `≥ 13 min` |
| **CPM** | `7.01 CPM` | `13.55 CPM` | **`15.26 CPM`** | `3.75 cues/min` (`1/16s`) |
| **Median shot** | `4.80 s` | `2.64 s` | **`2.20 s`** | Static timers |
| **Fastest 30s burst** | `16.0 CPM` eq. | `70.0 CPM` eq. | **`66.0 CPM` eq.** | Uniform pacing |
| **LUFS / LRA / Peak** | `-9.9 / 10.2 / +3.0` | `-8.9 / 12.9 / +6.5` | **`-12.1 / 11.5 / +4.2`** | `-14.0` flat, unclipped |
| **Pauses > 550 ms** | Present | `12×` (max `3.5s`) | **Median `625 ms` (max `1.73s`)** | Hard-capped at `550 ms` |

**Big takeaway:** *Metal Gear y Kojima* **confirms Long/Peak *Poniendo a Parir* Mode** (`13.5–15.3 CPM`, `2.2–2.6s` median shots, **`66–70 CPM` burst climaxes**, `1.7–3.5s` dead-air meme beats, **franchise-themed numbered chapter banners `1/2/3`**, and **meta-SFX text cards** like `"EFECTO DE SONIDO DE INCEPTION"`), while reinforcing **`0×` SMPTE/explosions/`rage-red`/VO-subs/scorecards**.
