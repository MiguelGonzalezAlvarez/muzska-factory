# Iteration 1 — Analyst 2 Report: *PONIENDO A PARIR ... WITCHER 3*

- **Source file:** `~/Vídeos/Muzska89/PONIENDO A PARIR ... WITCHER 3.mp4`
- **Analyst:** `analyst-2`
- **Scratch artifacts (gitignored):** `.factory/muzska-study/iter-1/analyst-2/` (`ffprobe.json`, `scene.log`, `audio.log`, `audio.mp3`, 8 sampled PNG frames)

---

## 1. Technical Probe (`ffprobe`)

| Metric | Value |
| --- | --- |
| Duration | **263.732 s** (`4m 23.7s` / `4.40 min`) |
| File size | `112,741,613` bytes (`107.5 MB`) |
| Total bitrate | `3.42 Mbps` |
| Video stream | H.264, `1920x1080`, `29.97 fps` (`30000/1001`), `3.29 Mbps` |
| Audio stream | AAC stereo (`2 ch`), `44.1 kHz`, `128 kbps` |

---

## 2. Editing Rhythm (`ffmpeg select='gt(scene,0.32)'`)

| Metric | Value |
| --- | --- |
| Total scene cuts | **30** (`31` shots) |
| Cuts per minute (CPM) | **6.83 CPM** |
| Average shot length | **8.51 s** |
| Median shot length | **4.80 s** |
| Shortest shot | **0.23 s** |
| Longest shot | **67.50 s** (`00:00.00–01:07.50`, continuous cold-open + contract setup) |
| Fastest 30s burst | **8 cuts** (`01:07.50–01:37.50` = **16.0 CPM**, negotiation gag escalation) |

**Shot length distribution (`31` shots):**

| Bucket | Count | Share |
| --- | ---: | ---: |
| `< 1 s` | 5 | 16.1% |
| `1–3 s` | 7 | 22.6% |
| `3–6 s` | 5 | 16.1% |
| `6–15 s` | 11 | 35.5% |
| `>= 15 s` | 3 | 9.7% |

Key cut-cluster observations:
- `00:00–01:07.5`: zero hard scene cuts above `0.32`; the joke plays out inside continuous gameplay + in-game dialogue camera angles (note: subtle in-game camera cuts below threshold occur inside the dialogue, around `00:46`).
- `01:07.5–01:33.8`: densest burst (`8` cuts), snapping between quest actions/combat footage and reaction faces as the reward negotiation escalates.
- `02:20.5–03:38.9`: rhythmic skit transitions (`6–15 s` shots) matching each mini-gag (magic bow, HairWorks downgrade, dock glitch curse, Gwent time-skip).
- `04:08.1–04:09.4`: quick cluster leading into the static end-card (`~04:13` onward).

---

## 3. Audio & Pacing (`ebur128=peak=true`, `silencedetect=noise=-32dB:d=0.25`)

| Metric | Value |
| --- | --- |
| Integrated loudness (`I`) | **-7.2 LUFS** (threshold `-18.0 LUFS`) |
| Loudness Range (`LRA`) | **12.9 LU** (`LRA low -15.8 LUFS`, `LRA high -3.0 LUFS`) |
| True Peak | **+5.1 dBFS** (hard clipping on comedic screams) |
| Total pauses (`<-32 dB`, `>=0.25 s`) | **4** |
| Pauses per minute | **0.91 pauses/min** |
| Total silence | **3.51 s** |
| Silence ratio | **1.33%** |
| Median pause length | **642 ms** (`0.642 s`) |
| Mean pause length | **877 ms** (`0.877 s`) |
| Longest pause | **1,960 ms** (`1.960 s`, ending at `03:33.93` before Gwent punchline) |
| Pauses `> 550 ms` | **2** (`1.960 s`, `0.928 s`) |
| Pauses `> 1,000 ms` | **1** (`1.960 s`) |

**Audio interpretation:** Near-zero *absolute* silence (`1.33%`) is **not** because `auto-editor` stripped every breath — it is because continuous **game ambience, orchestral music, and SFX beds** run underneath the narration. The extreme `LRA` (`12.9 LU`) and `+5.1 dBFS` peak come from sudden **deadpan-to-clipped-scream dynamic jumps** (whispered commentary abruptly detonating into shouting).

---

## 4. Visual Grammar (8 Sampled Frames)

Inspected frames at `00:08`, `00:46`, `01:30`, `02:05`, `02:32`, `03:05`, `03:45`, `04:15`:

1. **Predominantly clean raw gameplay / cutscene footage** — 6 of 8 frames carry zero added graphics, memes, or transitions; comedy relies on **in-game framing, NPC glitches, and timing** rather than constant VFX spam:
   - `00:08`: Raw Novigrad/Skellige dock gameplay with native HUD and odd background NPCs.
   - `00:46`: In-game dialogue shot with native Spanish subtitles visible.
   - `01:30`: Deadpan close-up reaction shot on the peasant NPC (holds on blank face for comedic beat).
   - `03:05`: Raw dock gameplay highlighting a girl NPC clipped into the railing during an improvised curse skit.
2. **Targeted punch-in crops for visual proof** (`02:05`): Tight zoom-in onto a `Deserter` enemy + health bar / combat HUD to spotlight a broken mechanic (arrow passing through a tree).
3. **Close-up subject framing for irony** (`02:32`): Geralt profile close-up during sarcastic HairWorks/"downgrade" praise.
4. **Minimal, bold, crisp typography — only when a gag demands it** (`03:45`): One huge centered white uppercase/small-caps overlay with thin black outline (`"NI TE CUENTO"`) dropped directly over the Gwent board. **No yellow impact spam**, no floating popups every 15 seconds, no burned-in narration subtitles.
5. **Minimalist branded end-card** (`04:15`): Solid black background, subtle blue sunburst + faded meme face in corner, glowing cyan-white **`"PONIENDO A PARIR"`** logo at top, and 3 clickable video thumbnails (*E3 2015*, *Destiny*, *The Order: 1886*). **Zero** SMPTE color bars, **zero** TV static glitches, **zero** `rage-red` tint, **zero** explosion VFX sprites in sampled frames.

---

## 5. Narration, Structure & Humor Patterns (Audio Listen)

This entry is **not** a structured 12-minute essay; it is a **4m 24s sketch-driven roast** built from rapid-fire micro-skits over actual gameplay bugs and RPG tropes:

| Timestamp | Segment | Humor / Delivery Pattern |
| --- | --- | --- |
| `00:00–00:40` | Fake-out cold open | Feigns sincerity (*"no lo veo, poniendo a parir... son cosas muy técnicas"*), then **breaks character laughing** (*"falsa alarma, no os preocupéis"*) as epic orchestral music swells. |
| `00:41–01:55` | Contract economy skit | Whispered nature-documentary setup (*"shh, chicos, callad"*), dry math roasting quest rewards (`20` gold vs `43` for water and `70` for sword repair), escalating into clipped screaming over negotiating `23` gold and mocking the NPC's sad daughter story. |
| `01:56–02:20` | Magic bow bug | Deadpan mock-lore rationalization of a glitch (*"es un arco mágico... la flecha abre un portal"*), coaching Geralt as it hits him. |
| `02:21–02:56` | Fake viewer objection & HairWorks | Plays a strawman viewer asking about graphical downgrade; flips into absurd praise of Geralt's hair killing his framerate on zoom. |
| `02:57–03:22` | Glitch/curse improv | Treats a glitched NPC pose as an ancient witch curse, abruptly dropping character to yell at how many mages are everywhere. |
| `03:23–04:13` | Gwent obsession & old-man scream | Mock dialogue between companion urging urgency and Geralt disappearing to play cards; hard comedic hold (`1.96 s` silence) before the Gwent reveal, followed by a deadpan age explanation detonating into an abrupt clipped scream (*"¡Cago en Dios!"*), then calm closing line into upbeat synth/chiptune outro (`04:13–04:24`). |

Key verbal mechanics:
- **Zero thesis/act banners or catchphrase checklist** — no `"¡Muy buenas, rusos!"`, no `"Bienvenidos una vez más..."`, no troll scorecard (`X/10`).
- **Role-played mock dialogues** (narrator voices both Geralt and NPCs / strawman viewer).
- **Dynamic vocal extremes** — switches instantly between whisper, flat sarcastic narration, genuine laughter, and redlining screams.
- **In-game subtitles left intact** when dialogue itself sets up the joke.

---

## 6. Deltas vs. Current `muzska-factory`

| Dimension | Current `muzska-factory` Assumption (`README.md`, `muzska_v1.json`) | Observed in *Witcher 3* (`PONIENDO A PARIR`) | Delta / Risk |
| --- | --- | --- | --- |
| **Runtime & Format** | Mandatory `>= 12 min` (`720 s`), 6-act structured essay, `>= 2,350` words | **4m 24s** (`263.7 s`) skit-compilation roast of gameplay absurdity | Factory assumes *every* "Poniendo a Parir" is a longform essay; misses Muzska's short sketch format. |
| **Cut Rate (CPM)** | Fast relentless pacing implied via auto-cuts | **6.83 CPM** average (`8.51 s` avg / `4.80 s` median shot; `16.0 CPM` peak burst) | Long setups (`up to 67.5 s`) let jokes breathe; constant frantic cutting kills deadpan timing. |
| **Pause Handling** | `auto-editor` strips pauses `>220 ms` (or caps at `maxPauseMs: 550`) | Intentional beats up to **1,960 ms** (`median 642 ms` for true silences) under continuous game audio | Stripping pauses aggressively destroys the silence-before-punchline payoff (`03:32–03:34`). |
| **Loudness & Dynamics** | Normalized to `-14 LUFS`, ducked music `-18 dB` | **-7.2 LUFS**, **12.9 LU LRA**, **+5.1 dBFS** true peak (raw dynamic scream spikes) | Over-compressed flat TTS loudness misses the whisper-to-scream contrast that sells the comedy. |
| **Visual VFX Density** | Overlay/cue every `15–18 s`, explosions, SMPTE bars, static glitches, `bw-zoom`, `rage-red`, yellow impact text | **Mostly clean raw footage** (`6/8` frames), **1 punch-in crop**, **1 crisp white text gag** (`"NI TE CUENTO"`), branded outro card | Factory v4 VFX preset is **massively over-edited** relative to this real video; feels noisy/synthetic instead of deadpan-in-game. |
| **Catchphrases & Ending** | Forced catchphrases + act banners + non-numeric troll scorecard | Organic fake-out intro, **no scorecard**, abrupt comedic punchline straight into synth outro + thumbnail end-card | Formulaic checklists make scripts sound templated compared to Muzska's looser improvisation. |
| **Burned-in Subtitles** | Zero burned-in subtitles by default | **Matches** (no narration subtitles; only native game subtitles kept inside dialogue skits) | Aligned. |
