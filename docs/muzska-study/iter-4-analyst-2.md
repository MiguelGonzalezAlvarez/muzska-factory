# Iteration 4 — Analyst 2 Report: *PONIENDO A PARIR ... CUBEWORLD*

- **Source file:** `~/Vídeos/Muzska89/PONIENDO A PARIR ... CUBEWORLD.mp4`
- **Analyst:** `analyst-2`
- **Scratch artifacts (gitignored):** `.factory/muzska-study/iter-4/analyst-2/` (`ffprobe.json`, `scene.log`, `audio.log`, `audio.mp3`, 8 sampled PNG frames)
- **Role:** Final Validation Batch (`n=20`) — confirms **exact origin of the `"domador de osos a tiempo parcial"` persona line**, tests `€15` store-page receipt grammar, and provides the **slowest hard-cut *Poniendo a Parir*** measured so far (`3.55 CPM`).

---

## 1. Technical Probe (`ffprobe`)

| Metric | Value |
| --- | --- |
| Duration | **253.492 s** (`4m 13.5s` / `4.22 min`) |
| File size | `32,550,471` bytes (`31.0 MB`) |
| Total bitrate | `1.03 Mbps` |
| Video stream | H.264, `1280x720`, `29.97 fps` (`30000/1001`), `0.89 Mbps` |
| Audio stream | AAC stereo (`2 ch`), `44.1 kHz`, `125.6 kbps` |

---

## 2. Editing Rhythm (`ffmpeg select='gt(scene,0.32)'`)

| Metric | *Cube World* | Iter 3 Short *PaP* Median (`n=10`) |
| --- | ---: | ---: |
| Total scene cuts | **15** (`16` shots) | — |
| Cuts per minute (CPM) | **3.55 CPM** (**slowest *PaP* in study!**) | `7.12 CPM` |
| Average shot length | **15.84 s** | — |
| Median shot length | **5.07 s** | `4.64 s` |
| Shortest shot | **1.33 s** | — |
| Longest shot | **120.42 s** (`02:01.7–04:02.1`, continuous segment w/ soft PiP/overlays) | — |
| Fastest 30s burst | **9 cuts** (`00:57.89–01:27.89` = **18.0 CPM eq.**) | `16.0 CPM` eq. |

**Per-minute cut cadence (`4` min + tail):** `[4, 9, 1, 0, 1]` — note the `120.42 s` hard-cut span still uses **soft overlays / PiP / store-page crossfade** below the `0.32` scene threshold, explaining the unusually low hard-cut CPM alongside a typical `5.07 s` median shot.

**Shot length distribution (`16` shots):** `<1 s`: `0` (0%) | `1–3 s`: `6` (37.5%) | `3–6 s`: `3` (18.8%) | `6–15 s`: `3` (18.8%) | `>=15 s`: `4` (25.0%).

---

## 3. Audio & Pacing (`ebur128=peak=true`, `silencedetect=noise=-32dB:d=0.25`)

| Metric | *Cube World* | Iter 3 Short *PaP* Median (`n=10`) |
| --- | ---: | ---: |
| Integrated loudness (`I`) | **-12.5 LUFS** (threshold `-22.9 LUFS`) | `-10.65 LUFS` |
| Loudness Range (`LRA`) | **10.5 LU** (`LRA low -18.6`, `LRA high -8.1 LUFS`) | `10.15 LU` |
| True Peak | **+2.2 dBFS** (clipped peak — **100% invariant!**) | `+2.85 dBFS` |
| Total pauses (`<-32 dB`, `>=0.25 s`) | **16** | — |
| Pauses per minute | **3.79 pauses/min** | — |
| Total silence | **12.61 s** | — |
| Silence ratio | **4.97%** | — |
| Median pause length | **443 ms** (`0.443 s`) | — |
| Mean pause length | **788 ms** (`0.788 s`) | — |
| Longest pause | **4,111 ms** (`01:57.7–02:01.8`, dead-air beat after *"yo me largo de aquí"*) | — |
| Pauses `> 550 ms` | **6** (37.5%) | — |
| Pauses `> 1,000 ms` | **2** (`4.111 s` and `2.271 s` at `01:16–01:18.3`) | — |

---

## 4. Visual Grammar & Iter 3 Validation Check (8 Sampled Frames)

Inspected frames at `00:10`, `00:40`, `01:15`, `01:50`, `02:25`, `03:00`, `03:35`, `04:05`:

| Element Checked | Observed? | Notes |
| --- | :---: | --- |
| **`"¡Muy buenas, rusos!"` spoken greeting** | **NO** | Opens with 25 s silent-VO blue crawl text card; **BUT confirms exact on-screen origin of `"Muzska Targaryen, domador de osos a tiempo parcial, y macho ruso a tiempo completo"` (`00:10`)!** |
| **SMPTE bars / visual TV static / cartoon explosions / `rage-red`** | **NO** | `0/8` frames |
| **Facecam / VTuber avatar** | **NO** | `0/8` frames (`01:50` is top-right **PiP hands-on-mouse B-roll**, NOT a facecam) |
| **Burned-in Spanish VO subtitles** | **NO** | `0/8` frames |
| **Numeric / troll scorecard (`X/10`)** | **NO** | Ends on 4-logo **`PONIENDO A PARIR`** end-card (*Battlefield 3*, *Xbox One*, *Minecraft*, *CoD: MW3*) (`03:35`) + phone-call banter over gameplay |
| **Real receipts / cutaways** | **YES** | **Store checkout screenshot (`€15.00 Buy Now`, `"Buy now for Muzska89"`, `03:00`)**, **top-right live-action mouse PiP (`01:50`)**, **empty NPC speech-bubble joke (`02:25`)**, **blue-glow intro text crawl (`00:10`)** |

---

## 5. Narration & Humor Patterns (100% Audio Listened)

| Time | Segment | Comedic / Structural Device |
| --- | --- | --- |
| `00:00–00:25` | Silent-VO blue crawl intro | Groovy bassline over *Star Wars*-style blue glowing text introducing *"Muzska Targaryen, domador de osos a tiempo parcial, y macho ruso a tiempo completo"*. |
| `00:25–01:18` | Instant blunt roast | *"Lo he probado en profundidad... ¡guau, es que este juego es una puta mierda!"* — fighting moles/crows → `2.27 s` silence beat. |
| `01:18–02:02` | Empty world & combat PiP | Finds a rabbit (*"¡un conejo! ¡es que me niego, yo me largo de aquí!"*) → **`4.11 s` dead-air silence** → deadpan mock-praise over **top-right mouse-clicking PiP** (`01:50`). |
| `02:02–02:30` | Chest & empty NPC gag | Finds a chest (outrage over trivial loot) → approaches NPC expecting lore → **cricket SFX over empty speech bubble** (`02:25`). |
| `02:31–03:19` | `€15.00` price receipt & Dr. Ramiro skit | *"A lo mejor es barato..."* → **`€15.00` checkout screenshot (`03:00`)** → ringtone interrupt → **`"Dígame, Doctor Ramiro" / "Oye, que has pillao sida" / "No, no, si lo he notado"`** deadpan phone call → music smash. |
| `03:20–04:13` | Meta-CTA & friend outro banter | Sarcastic like-begging (*"si no no cuenta, luego te pregunta tu amigo por qué le mientes"*) over 4-logo end-card (`03:35`), ending on unscripted friend/co-host insult phone call (*"¿los dineros mañana aquí en casa, eh?"*). |

---

## 6. Key Deltas vs. `muzska-factory` (Iter 4 Confirmation)

1. **Exact provenance of `"domador de osos a tiempo parcial"`:** It comes from a **silent-VO on-screen parody intro card** (*Cube World*, `00:10`), NOT a spoken catchphrase shouted at the start of every video!
2. **Slowest *PaP* hard-cut rate (`3.55 CPM`) confirms huge range within Short *PaP*:** `3.55–14.28 CPM` across the sub-6-minute cohort depending on whether edits use hard scene cuts vs. soft overlays/PiP.
3. **Audio & silence invariants hold cleanly (`100%` corpus match):** **`-12.5 LUFS`**, **`10.5 LU` LRA**, **`+2.2 dBFS`** clipped peak, and deliberate **`4.11 s` + `2.27 s`** dead-air comedic beats (again proving `maxPauseMs: 550` breaks his pacing).
4. **New receipt type logged:** **Store-page price checkout receipt (`€15.00 Buy Now`)** + **live-action mouse-spamming PiP** + **deadpan cricket SFX over empty NPC UI**.
5. **Still `0/1` synthetic VFX bloat / VO subs / scorecards:** Confirms Iter 1–3 findings hold to the very end of the 20-video study.
