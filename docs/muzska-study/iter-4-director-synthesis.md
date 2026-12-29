# Iteration 4 — Final Director Synthesis (`muzska-study`, `n = 20`)

- **Director:** `director`
- **Iteration 4 Reports Added:** [iter-4-analyst-1.md](./iter-4-analyst-1.md) (*Dead Island Riptide*, `3m 32s`), [iter-4-analyst-2.md](./iter-4-analyst-2.md) (*Cube World*, `4m 14s`), [iter-4-analyst-3.md](./iter-4-analyst-3.md) (*Blizzard*, `3m 51s`), [iter-4-analyst-4.md](./iter-4-analyst-4.md) (*Battlefield 4*, `4m 22s`), [iter-4-analyst-5.md](./iter-4-analyst-5.md) (*¿Metal Gear Solid V es un 10?*, `4m 40s` dialogue-skit parody).
- **Complete 20-Video Corpus:** 15 Short *Poniendo a Parir* / Parody (`2.62–5.70 m`, incl. 2 full 2-person dialogue skits: *ME3*, *MGSV*), 3 Long/Peak *Poniendo a Parir* (`7.60–11.07 m`: *MGS y Kojima*, *The Order: 1886*, *Fallout 4*), 2 Essay Mode (`6.55–9.52 m`: *Bloodborne no es difícil*, *Dark Souls no es difícil*).
- **Definitive Spec:** See **[MUZSKA89_MASTER_BIBLE.md](./MUZSKA89_MASTER_BIBLE.md)** for full Builder implementation rules.

---

## 1. Final `n = 20` Quantitative Convergence

| Metric | All (`n = 20`) Med `[IQR]` | **Short *PaP*/Parody (`n = 15`)** Med `[IQR]` | **Long/Peak *PaP* (`n = 3`)** | **Essay Mode (`n = 2`)** |
| --- | --- | --- | --- | --- |
| **Duration (min)** | `4.32 m` `[3.38–6.34]` | `3.85 m` `[3.17–4.40]` | `7.60, 9.01, 11.07 m` | `6.55, 9.52 m` |
| **CPM (`scene > 0.32`)** | **`6.92`** `[4.96–11.25]` | **`7.01`** `[5.09–10.67]` | **`13.55`** (`5.33–15.26`) | **`3.36` / `3.36`** |
| **Avg shot (s)** | `8.42` `[5.21–11.54]` | `8.33` `[5.42–11.17]` | `4.40` (`3.90–11.04`) | **`17.10` / `17.31`** |
| **Median shot (s)** | `4.90` `[3.07–6.71]` | `4.80` `[3.77–6.72]` | **`2.64`** (`2.20–6.67`) | `5.00 – 11.45` |
| **Longest shot (s)** | `57.24` `[31.15–67.12]` | `49.15` `[21.29–66.00]` | `57.51` (`29.70–57.62`) | **`73.14 – 130.80`** |
| **Fastest 30s burst (CPM eq.)** | `17.0` `[14.0–27.5]` | `16.0` `[12.0–26.0]` | **`66.0`** (`16.0–70.0`) | `14.0 – 22.0` |
| **Loudness (LUFS)** | **`-11.0`** `[-12.7 to -9.3]` | **`-10.7`** `[-12.5 to -9.1]` | `-12.1` (`-12.8 to -8.9`) | **`-14.9` / `-13.2`** |
| **LRA (LU)** | **`10.15`** `[9.53–12.05]` | **`10.10`** `[9.50–12.10]` | `11.5` (`8.2–12.9`) | **`10.0` / `10.5`** |
| **True Peak (dBFS)** | **`+2.85`** `[+1.83 to +4.12]` | **`+2.80`** `[+1.80 to +3.90]` | **`+4.2`** (`+2.8 to +6.5`) | `+1.2 – +3.5` |
| **Silence ratio (%)** | `1.78%` `[0.75–2.85%]` | `1.33%` `[0.61–2.98%]` | `2.14%` (`2.08–4.06%`) | **`1.35%` / `1.48%`** |
| **Max pause (ms)** | **`1,737`** `[831–3,963]` | **`1,744`** `[601–4,111]` | `1,730` (`936–3,517`) | `1,110 – 6,791` |

---

## 2. Four Historic Mysteries Resolved in Iteration 4

1. **Exact origin of `"domador de osos"` (`Cube World`, `00:10`):** It is a **silent-VO *Star Wars*-style blue-glow intro text crawl** (*"Muzska Targaryen, domador de osos a tiempo parcial, y macho ruso a tiempo completo"*), **NOT** a spoken catchphrase greeting (`0 / 20` spoken `"¡Muy buenas, rusos!"`!).
2. **Exact facecam rule (`Dead Island Riptide`, `02:28–03:22`):** **`0 / 20`** persistent corner gameplay facecam; **`1 / 20`** rare **full-screen bedroom live-action prop skit** (€45 5-euro-bills piracy gag).
3. **Exact numeric score rule (`¿MGSV es un 10?`, `04:12`):** **`0 / 20`** visual numeric/troll scorecard graphics; **`1 / 20`** deadpan *spoken* sarcastic `"10, ¿por qué no?"` + **`1 / 20`** non-numeric comedic tier (*GTA V*: `"nivel de imparible"`).
4. **Audio-only censor beeps (`Battlefield 4`, `01:28`, `02:13`):** Confirmed real censor-beep *audio* SFX (`2×`), still **`0 / 20`** visual SMPTE color bars!

---

## 3. Final `n = 20` Invariant Summary

- **`0 / 20` (Remove / Disable by Default):** Burned-in Spanish VO subtitles, spoken `"¡Muy buenas, rusos!"`, visual SMPTE color bars, cartoon fireball explosion overlays, synthetic `rage-red` full-screen tint/shake, persistent corner facecam, visual numeric/troll scorecard graphics.
- **`1 / 20` (Rare Punctuation Only):** Visual TV-static glitch divider (*Bloodborne* `0.67 s`), full-screen bedroom prop skit (*Dead Island Riptide*), comedic non-numeric tier (*GTA V*), deadpan spoken sarcastic `"10"` (*MGSV*).
- **`20 / 20` (`100%` Ironclad DNA):** Clipped dynamic scream/peak spikes (`> 0 dBFS`, `+1.2` to `+6.5 dBFS`, median `+2.85 dBFS`) AND rapid genre-switching music (`6–8+` cues per 3–5 min, never a flat `-18 dB` single bed).
- **`19 / 20` (`95%`):** Real receipts, screenshots, archival/film clips, cross-game comparisons, live-action props, or MS-Paint/PNG bathos cutouts.
- **Cross-video recurring canon confirmed:**
  - **Mating polar bears** (`3×`): *Viva Piñata* (2013) → *Fallout 4* Patreon credits → *MGSV ¿Un 10?*
  - **Tropical salsa music whiplash** (`3×`): *Aliens: Colonial Marines*, *AC4 Black Flag*, *Battlefield 4*
  - ***Bambi*'s mother metaphor** (`2×`): *Blizzard* (2013-11) ↔ *Bloodborne no es difícil* (2015-04)
  - ***Space Jam* + Michael Buffer** (`2×`): *Dark Souls* + *Skyrim*
  - **Chrome bevelled ember title card** (`2×`): *Dark Souls* (`MUZSKA COMIENDO RABO`) + *Dead Island Riptide* (`HUEVOS DE ACERO`)
  - **Red hand-drawn comic + black stroke** (`2×`): *Skyrim* (`OH MY FUCKING GOD`) + *Viva Piñata* (`ITS A TRAP!`)
