# Iteration 1 — Analyst 3: *PONIENDO A PARIR / Aliens Colonial Marines* (2013)

- **Source file:** `~/Vídeos/Muzska89/PONIENDO A PARIR   Aliens Colonial Marines.mp4`
- **Metadata title:** `PONIENDO A PARIR / Aliens Colonial Marines` (`2013-03-03 08:30:23`)
- **Format role:** Pilot / **Episode 1** of *Poniendo a Parir* (explicitly states at `02:18`: *"esta nueva sección"* and end card *"ESTE ES SOLO EL PRIMER EPISODIO!"*). Structured as an **Honest-Trailer-style parody trailer**, not a long-form video essay.
- **No raw media committed.** Frame samples inspected only from gitignored scratch `.factory/muzska-study/iter-1/analyst-3/`.

---

## 1. Exact Quantitative Metrics

### Container & Streams (`ffprobe`)
| Metric | Value |
| --- | --- |
| Container duration | `157.408 s` (`2m 37.4s`, `2.623 min`) |
| Video stream duration | `157.257 s` (`4,713` frames) |
| Audio stream duration | `157.408 s` (`6,779` frames) |
| File size / overall bitrate | `27,491,168` bytes (`26.2 MiB`) / `1,397.2 kbps` |
| Video codec & geometry | H.264 Main L3.1 (`avc1`), `1280×720` (`16:9`, `1:1` SAR), progressive, `yuv420p`, `bt709` |
| Frame rate / video bitrate | `30000/1001` (`29.970 fps`) / `1,264.6 kbps` |
| Audio codec & channels | AAC LC (`mp4a`), `44,100 Hz`, stereo (2 ch), `125.6 kbps` |

### Editing Rhythm (`select='gt(scene,0.32)',showinfo`)
| Metric | Value |
| --- | --- |
| Total detected cuts | **28** (`29` shots) |
| Cuts per minute (CPM) | **10.67 CPM** (container) / **10.68 CPM** (video) |
| Average shot length | **5.423 s** |
| Median shot length | **3.770 s** |
| P10 / P90 shot length | **0.033 s** / **11.578 s** |
| Min shot length | **0.033 s** (1-frame pairs at `9.54→9.58s`, `24.16→24.19s`, `118.68→118.72s`) |
| Max (longest unbroken) shot | **18.485 s** (`56.12s → 74.61s`, film-vs-game terror comparison) |
| Fastest 30 s burst | **11 cuts** in `[2.47s, 32.47s]` (**22.0 CPM** equivalent) |

Cut timestamps (s): `2.47, 5.77, 9.54, 9.58, 10.91, 14.01, 15.35, 17.35, 24.16, 24.19, 31.26, 40.67, 53.45, 56.12, 74.61, 85.52, 97.10, 101.87, 104.30, 106.27, 114.55, 116.78, 118.68, 118.72, 127.26, 132.37, 137.00, 147.01`.

### Audio & Pacing (`ebur128=peak=true`, `silencedetect=noise=-32dB:d=0.25`)
| Metric | Value |
| --- | --- |
| Integrated loudness (I) | **-12.6 LUFS** (threshold `-23.3 LUFS`) |
| Loudness range (LRA) | **13.7 LU** (`-22.1` to `-8.5 LUFS`) |
| True peak | **+1.7 dBFS** (hot master, slight inter-sample clipping) |
| Total pauses (`≤ -32 dB`, `≥ 0.25 s`) | **2** (**0.76 pauses/min**) |
| Total silence / silence ratio | **0.986 s** (**0.63%** of total runtime) |
| Avg / median pause length | **0.493 s** / **0.493 s** |
| Detected pauses | `0.386 s` at `132.58–132.97s` (pre-*"Sí... claro"* beat); `0.601 s` at `146.50–147.10s` (pre-outro ragtime button) |

> **Why silence ratio is 0.63%:** Unlike pure voiceover essays, the entire 2:37 timeline is packed edge-to-edge with a continuous music/SFX bed (epic trailer score → salsa song → horror stings → Looney Tunes ragtime → trailer score → ragtime outro). Dead air is used strictly as a comedic beat before a dry punchline.

---

## 2. Observed Visual Grammar (8 Inspected Frames)

No facecam, no VTuber/avatar, no SMPTE color bars, no TV static glitches, and no artificial explosion overlays appear in this pilot.

| Frame | Timestamp | Observed Elements (Zero Guessing) |
| --- | --- | --- |
| `01_opening.png` | `03.5s` | Full-bleed 3D metallic-gold `"DUKE NUKEM"` logo over fire/smoke footage (references *Duke Nukem Forever* immediately to set Gearbox context). |
| `02_bleep_cut.png` | `15.8s` | Raw gameplay HUD frame with massive centered **white condensed sans-serif** overlay + thin black stroke: `"QUE HIJOS / DE &%=$"` synced to the bleeped profanity. |
| `03_interview.png` | `21.0s` | Real English developer interview clip (developer on couch with facehugger plush) with **bottom white hand-drawn/comic uppercase** translation subtitles + black stroke. |
| `04_music_gag.png` | `28.0s` | Same interview frame **occluded by a crisp Metacritic screenshot** (`Xbox 360`, Metascore **`48`**, User Score **`3.9`**) while top comic-white text prints the salsa lyrics `"COMO HACES SIEMPRE"`. |
| `05_terror_shot.png` | `65.0s` | Letterboxed 1979 film clip (native black bars preserved) with lower-left white condensed sans-serif label: `"EN LA PELÍCULA (1979)"`. |
| `06_ragtime_gag.png` | `89.0s` | Raw **off-screen phone-recorded TV clip** (monitor bezel visible) showing a glitchy gliding Xenomorph synced to *"Hello! Ma Baby"* ragtime; zero text overlay. |
| `07_title_card.png` | `120.5s` | Gameplay frame with right-aligned tall white condensed sans-serif + black stroke: `"NO / PUEDES / PASAR!"`. |
| `08_outro_cta.png` | `142.0s` | Pure black screen with centered comic-white uppercase CTA (`"ESTE ES SOLO EL PRIMER / EPISODIO! VOSOTROS ELEGIS / EL SIGUIENTE JUEGO"`) and two **hand-drawn yellow downward arrows**. |

**Typography system observed (2 intentional fonts, zero karaoke):**
1. **Condensed bold white sans-serif with black stroke:** punchline slams (`"QUE HIJOS DE &%=$"`, `"NO PUEDES PASAR!"`) and factual source tags (`"EN LA PELÍCULA (1979)"`).
2. **Comic/hand-drawn rounded white uppercase with black stroke:** *only* for translated English interview dialogue, lyrical song punchlines, and the end-card CTA. Spanish narration itself is **unsubtitled**.

---

## 3. Real Narration & Humor DNA

- **Persona shift:** Instead of casual mid-2010s essay ranting, Episode 1 adopts a **deep, deadpan Spanish movie-trailer voiceover** throughout.
- **Exact structural beats observed:**
  1. `00:00–00:17` **Trailer cold open + profanity bleep:** Invokes Gearbox's prior disaster (*Duke Nukem Forever*) with mock grandeur, then spikes straight into `"¡Qué hijos de put[BLEEP]!"`.
  2. `00:17–00:53` **Interview vs. Salsa & Metacritic ping-pong:** Alternates earnest English developer PR quotes with an incongruous upbeat **salsa song** (`"otra vez, como haces siempre / ya no te creo"`), visually dropping the `48 / 3.9` Metacritic page over the speaker's face as a factual receipt.
  3. `00:53–01:36` **Film vs. game terror bait-and-switch:** Builds horror tension (`"Enfréntate al verdadero terror"`), shows the 1979 *Alien* close-up (`18.5s` unbroken stretch inside that arc), then hard-cuts to a goofy screaming/glitchy Xenomorph dancing to Michigan J. Frog's ***"Hello! Ma Baby"*** ragtime.
  4. `01:37–01:55` **Casual-irony mid-pitch:** Briefly drops the epic tone (`"Eh, sí, bueno..."`) to mock fighting humans *"como en Call of Duty"* and dead multiplayer lobbies (*"hasta dentro de un mes cuando ya no queden jugadores"*).
  5. `01:55–02:17` **Mock "starring" credits & price tag sting:** `"Gráficos de mierda"`, `"No puedes pasar"`, followed by the full retail price (`"61,99"`), a **`0.39 s` silence beat**, and a sarcastic whispered `"Sí... claro"`.
  6. `02:17–02:37` **Black-screen CTA + ragtime reprise:** Asks viewers to pick the next game, holds a **`0.60 s` pause**, and reprises *"Hello! Ma Baby"* as a running callback button.
- **Humor mechanics verified:** Contrast of register (epic trailer voice vs. petty insults/bleeps), **evidence-as-punchline** (real Metacritic screenshot + real interview clips), **diegetic music-genre whiplash** (trailer brass ↔ Latin salsa ↔ ragtime), **silence only as comedic timing**, and a **musical callback** at the end.

---

## 4. Deltas vs. Current `muzska-factory`

| Dimension | Pilot *Aliens Colonial Marines* (Measured) | Current `muzska-factory` (`muzska_v1.json` / defaults) |
| --- | --- | --- |
| **Runtime & format** | `2.62 min` (`157 s`) Honest-Trailer parody | `≥ 13 min` (`≥ 720 s`) 6-act essay (`minWordCount: 2350`) |
| **Opening persona** | Mock-epic trailer narrator; no *"¡Muy buenas, rusos!"* catchphrase | Assumes casual veteran critic + catchphrase greetings |
| **Loudness & dynamics** | `-12.6 LUFS`, **`13.7 LU` LRA**, `+1.7 dBFS` peak | Targets `-14 LUFS` normalized, flat `-18 dB` music ducking |
| **Silence / pauses** | `0.76 pauses/min`, `0.63%` silence (continuous music bed; pauses reserved for punchlines) | `maxPauseMs: 550` voiceover-centric pacing |
| **Music comedy** | **Core mechanic:** recognizable vocal songs (salsa, ragtime) carry the joke and return as callbacks | Generic mood beds (`elevator-jazz`, `boss-theme`, `chiptune`) only |
| **External receipts** | Real **English interview clips** + **Metacritic screenshot** (`48` / `3.9`) + **film vs. game comparison** | Relies mainly on AI-scripted claims & generic B-roll |
| **VFX & transitions** | **Zero** SMPTE bars, static glitches, volumetric explosions, or rage-red tints | Heavily defaults to `explosion`, `smpte-cut`, `static-glitch`, `bw-zoom`, `rage-red` |
| **Subtitles** | Unsubtitled Spanish VO; white comic subs **only** for English clips & song lyrics | `captions: { enabled: false, burnIn: false }` (matches VO rule, lacks selective translation-sub layer) |
| **Visual cue density** | `10.67 CPM` overall (`22.0 CPM` burst in opening 30s) | Preset targets 1 cue per `16 s` (`~3.75 cues/min`) — much slower than `10.67 CPM` |

**Actionable note for Iteration 2+:** This video is Episode 1 (trailer-parody era). Compare these metrics directly against `analyst-1` (*Dark Souls*) and `analyst-2` (*Witcher 3*) to separate **pilot-era trailer quirks** from **core cross-era Muzska89 DNA** (e.g., high dynamic range, unsubtitled Spanish VO, evidence screenshots, music-genre whiplash, and burst editing `> 10 CPM`).
