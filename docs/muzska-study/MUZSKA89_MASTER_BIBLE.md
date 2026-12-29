# MUZSKA89 MASTER BIBLE — Empirical Builder Specification (`n = 20` Real Videos)

> **Grounded in 4 iterations × 5 parallel reverse-engineering analyses (`20` real Muzska89 videos, `~96 minutes` of footage, `ffprobe` + `select='gt(scene,0.32)'` + `ebur128` + `silencedetect` + `160+` inspected PNG frames + full audio listens).**
> Source reports: `iter-{1..4}-analyst-{1..5}.md` & `iter-{1..4}-director-synthesis.md`.

---

## 1. The 4 Empirical Format Modes (Style-Driven, NOT Filename-Driven)

Do **not** enforce one rigid `>= 12 min` 6-act essay template across all videos. Route generation through one of **4 real Muzska89 profiles**:

| Parameter | **Essay Mode** (`BB`, `DS_ND`; `n=2`) | **Short *Poniendo a Parir*** (`n=13`) | **Long / Peak *Poniendo a Parir*** (`ORD`, `MGS`, `FO4`; `n=3`) | **Dialogue-Skit Parody** (`ME3`, `MGSV¿10?`; `n=2`) |
| --- | --- | --- | --- | --- |
| **Target Runtime** | `6.5 – 10 min` | `2.6 – 5.7 min` | `7.5 – 12 min` | `3.5 – 5.0 min` |
| **Target CPM (`scene > 0.32`)** | **`3.3 – 3.5 CPM`** *(exact `3.36` in both!)* | **`5.0 – 10.7 CPM`** *(med `7.01`)* | **`13.0 – 15.5 CPM`** *(med `13.55`)* | **`8.4 – 14.3 CPM`** |
| **Avg / Median Shot** | `17.2 s` avg / `5–11.5 s` med | `8.3 s` avg / `4.8 s` med | `4.4 s` avg / `2.6 s` med | `4.1–7.0 s` avg / `2.0–3.9 s` med |
| **Unbroken Hold Ceiling** | **`70 – 131 s`** | **`20 – 68 s`** *(up to `120 s` w/ soft PiP)* | **`30 – 58 s`** | **`20 – 45 s`** |
| **Peak 30 s Montage Burst** | `14 – 22 CPM` eq. | `12 – 32 CPM` eq. *(med `16`)* | **`66 – 70 CPM` eq.** | `20 – 28 CPM` eq. |
| **Integrated Loudness** | **`-14.5 to -13.0 LUFS`** | **`-12.5 to -9.0 LUFS`** *(med `-10.7`)* | **`-12.5 to -9.0 LUFS`** | **`-10.6 to -9.1 LUFS`** |
| **Loudness Range (LRA)** | **`10.0 – 10.5 LU`** | **`9.5 – 12.1 LU`** *(med `10.1`)* | **`8.2 – 12.9 LU`** | **`10.1 – 12.1 LU`** |
| **Peak Policy** | Dynamic (`-1 to +3 dBFS` raw feel) | Hot, aggressive scream spikes (`+1.2 to +5.2 dBFS` original) | Hot, aggressive (`+2.8 to +6.5 dBFS` original) | Hot (`+2.9 to +5.7 dBFS` original) |
| **Silence Ratio (`-32 dB`)** | **`1.3 – 1.5%`** | **`0.6 – 3.0%`** *(dry-outro up to `15.8%`)* | **`2.0 – 4.1%`** | **`2.4 – 3.0%`** |
| **Max Deliberate Pause** | `1.1 – 6.8 s` | **`1.0 – 4.1 s`** *(med `1.74 s`)* | **`1.7 – 3.5 s`** | **`2.0 – 4.35 s`** |

> **Builder Note on True Peak:** YouTube/delivery mastering should cap hard digital distortion at `-0.5 dBTP` (or subtle soft-clip saturation on explicit scream cues) **while preserving the huge `10–13 LU` LRA whisper→scream dynamic contrast** instead of flat-normalizing everything to `-14 LUFS / 4 LU LRA`!

---

## 2. Hard Anti-Patterns to REMOVE / Disable Immediately (`0 / 20` Evidence)

These assumptions from early `muzska-factory` (`v1`/`v4`) were **empirically falsified across all 20 real videos**:

1. **NO burned-in Spanish VO subtitles (`0 / 20`).** Keep `captions: { enabled: false, burnIn: false }` locked. Only burn text for **selective non-VO layers** (translations of English clips, parallel sarcastic/factual footnotes, song lyrics, meta-SFX cards, and punchline cards).
2. **NO spoken `"¡Muy buenas, rusos!"` greeting mandate (`0 / 20`).** That line was never spoken in 20 videos! And `"domador de osos a tiempo parcial"` originated as a **silent-VO *Star Wars* blue-glow intro crawl** (*Cube World*, `00:10`).
3. **NO visual SMPTE color bars (`0 / 20`).** Replace with **audio-only censor beeps** (`Battlefield 4`, `2×`) synced to a white black-stroked profanity slam (`"QUE HIJOS DE &%=$"`, *ACM*).
4. **NO cartoon fireball explosion overlays (`0 / 20`).** Use diegetic in-game blasts, audio boom SFX, or at most a **real flame letterbox border** (*The Order: 1886* `00:46`).
5. **NO synthetic `rage-red` full-screen tint / sinusoidal shake (`0 / 20`).** Convey rage with **raw gameplay + whisper→scream dynamic spike**.
6. **NO persistent corner gameplay facecam (`0 / 20`).** Live-action camera is strictly for **hands/disc/prop B-roll** or a rare **full-screen comedic skit** (*Dead Island Riptide*).
7. **NO numeric or troll scorecard graphic (`0 / 20`).** If a verdict is mocked, deliver either a **non-numeric comedic lore tier** (*GTA V*: `"nivel de imparible"` tied with *Viva Piñata*) or a **deadpan spoken sarcastic `"10"`** over a black punchline card (*¿MGSV es un 10?*).
8. **NO `maxPauseMs: 550` auto-stripping.** Every mode preserves **deliberate comedic dead-air beats of `0.8 s – 4.35 s`** (*W3* `1.96 s` pre-Gwent, *FO4* `3.52 s` pre-scream, *ME3* `4.35 s` pre-*"Cállate."*, *BF4* `5.28 s` pre-outro, *Cube World* `4.11 s`).
9. **NO flat `-18 dB` single background music bed (`0 / 20`).**
10. **NO visual TV-static glitch spam (`1 / 20`).** Cap visual static/glitch dividers at **`0–1×` per video** (confirmed *only* once in *Bloodborne no es difícil*, `0.67 s` at `239.04→239.71 s`).

---

## 3. Core Visual Grammar & Evidence-Receipt Taxonomy (`19 / 20` Videos)

Real Muzska89 editing is **lo-fi, clean, and evidence-driven**. Prioritize these authentic visual tools over synthetic VFX:

1. **Social / Viewer Receipts (`4 / 20`):**
   - Pasted **YouTube viewer comment collages** (2–7 screenshots on white cards over gameplay: *Skyrim*, *AC4*, *GTA V*).
   - **PS4 / DM screenshots** (*Bloodborne*: `skatman117: "Sube video joputa"`).
2. **Press / Store / In-Game Evidence Receipts (`6 / 20`):**
   - **Metacritic screenshot** dropped directly over dev interview (*ACM*: `48` / `3.9`).
   - **Store checkout / price tag screenshot** (*Cube World*: `€15.00 Buy Now for Muzska89`).
   - **Wiki crafting chart / loot / killcam / defeat screens** (*BS→MC*, *Blizzard*, *BF4*).
   - **Own-livestream pause-and-roast** (*Fallout 4* Twitch death freeze).
   - **Cross-game comparison footage** (*The Order* → full-bleed *Gears of War* Xbox 360 clip).
3. **Lo-Fi Photoshop / PNG Prop Bathos (`6 / 20`):**
   - Static PNG **sombrero + mustache + maraca** pasted onto a sincere speaker (*ME3*).
   - **Batman PNG** in a cute garden (*VP*), **Kojima eyes cutout** on black (*MGS*), **MS-Paint parody collage** (`GamePOLLAS / PsPollas One / RABOS`, *BF4*), **Andy Samberg** keyed over explosion (*GTA V*), **Supa Hot Fire** PiP meme (*Order*).
4. **Live-Action Hardware / Prop B-Roll (`5 / 20`):**
   - **One-handed Xbox 360 controller + `(B)/(X)` button icons** (*AC4*).
   - Physical **disc/box/console shots** (*GTA V*, *Dead Island Riptide* MW3 disc, *DST* PS4 bundle), **hand-on-mouse** (*DS*, *Cube World* PiP), **Lego / Tyranid figurine** (*BS→MC*).
5. **External Film / Viral / Archival Cutaways (`7 / 20`):**
   - *Bambi* 4:3 (*Blizzard*, *Bloodborne*), *Frankenstein* 4:3 B&W (*DST*), *Dragon Ball Z* (*MGS*), *Dimitri Finds Out* (*ME3*), boxing announcer (*DS*), Stalin archival (*MGS*), horse-climbing-cliff (*SKY*), **mating polar bears** (*VP*, *FO4*, *MGSV*).
6. **Structural & Annotation Graphics (Sparse, Crisp):**
   - **Franchise-themed numbered chapter banners** (`1` / `2` / `3` military stencil in *MGS*).
   - **4-piece white-outlined jigsaw overlay** (*The Order*).
   - **Floating tilted topic cloud** (*Bloodborne*).
   - **`*VISION` vertical glowing sidebars** for 4:3/retro/gag framing (*DS*: magenta `RABOVISION`; *DST*: blue `VIEJUNO VISION`).
   - **Crude hand-drawn yellow arrows** (`4 / 20`: *ACM*, *DST*, *Order*, *DS_ND*).
   - **Targeted UI/HUD punch-in crops** (*W3*, *DST*) — triggered by a gag/proof, NOT blind `>9 s` timers.

---

## 4. Typography Presets (Exact Observed Styles)

Replace bouncing yellow impact popups with **5 authentic presets**:

1. **White Condensed Sans-Serif + Black Stroke:** Punchline slams (`"NO PUEDES PASAR!"`, `"QUE HIJOS DE &%=$"`) and source tags (`"EN LA PELÍCULA (1979)"`).
2. **Red Hand-Drawn / Comic Uppercase + Black Stroke (`2×` confirmed):** Shock/meme punchlines (`"OH MY FUCKING GOD"`, *SKY*; `"ITS A TRAP!"`, *VP*).
3. **White Hand-Drawn / Comic Uppercase + Black Stroke:** **Selective non-VO layers ONLY** — English interview/NPC translations (*ACM*, *BB*), song lyrics (*ACM*), **parallel sarcastic/factual editorial footnotes** (*BS→MC*, *DIR*), and black-screen CTA arrows (*ACM*).
4. **Full-Screen Black Punchline / Meta-SFX Cards:**
   - Plain white sans (`"BUENO ..."`, *BF4*; `"CASI ME QUEDO DORMIDO"`, *MGSV*; `"EFECTO DE SONIDO DE INCEPTION"`, *MGS*).
   - Vintage scratched white serif (`"Va a ser que no."`, *BS→MC*).
   - Green outer glow (`"PUTO ZOMBIE CON LEPRA"`, *DS*) or **Blue-glow *Star Wars* intro crawl** (*Cube World*, *ME3*).
   - **Chrome bevelled metallic font with bottom embers (`2×` confirmed):** Parody title slams (`"MUZSKA COMIENDO RABO"`, *DS*; `"HUEVOS DE ACERO"`, *DIR*).
5. **Branded Series End-Cards:** Glowing blue/cyan `PONIENDO A PARIR` logo + 3–7 past-episode logos (optional pun headline, e.g., `"Es Una ORDER"`, *The Order*), or **Patreon meme-loop credits** (*FO4*).

---

## 5. Audio, Music-Cue Engine & Vocal Prosody Spec

1. **Music as a Comedic Actor (`20 / 20`):**
   - Switch music genre/mood **`6 – 8+` times per `3 – 5 min`** (~1 cue every `25–45 s` in Roast/Skit modes).
   - **Authentic recurring genre palette:**
     - Mock-epic orchestral trailer brass (for fake-PR setups)
     - **Tropical salsa / Latin groove** (`3×` confirmed: *ACM*, *AC4*, *BF4*!)
     - Classical pizzicato / lullaby (*Twinkle Twinkle* in *SKY*, *VP*, *ME3*)
     - Ragtime / *Hello! Ma Baby* (*ACM*) / upbeat game-show jazz (*SKY*) / swing (*AC4*, *VP*)
     - Eurodance / rave / dubstep / heavy metal montage beds
     - Melancholic solo piano / heartbreaking violin (for sincere fairness pivots — *and* ironic bathos!)
     - Upbeat funk / retro chiptune arcade outro
2. **Recurring Audio-Meme Palette (Use Sparingly as Channel Lore):**
   - *Space Jam* (`2×`), Michael Buffer *"Let's get ready to rumble!"* (`2×`), *Duke Nukem "Balls of Steel"* (*DIR*), Admiral Ackbar *"It's a trap!"* (*VP*), *Inception* `BRAAAM` (*MGS*), audio-only censor beep (`2×`, *BF4*), short audio static-zap divider (*BS→MC*), snoring/cricket/doorbell SFX.
3. **Vocal Prosody & Dynamic Contrast (`20 / 20`):**
   - Single flat-tone TTS is the **#1 authenticity gap**. Annotate every script beat with explicit delivery tags:
     - `[whisper]` (slow, sinister close-mic, `-6 dB`)
     - `[deadpan]` (flat mock-PR / BBC documentary)
     - `[mock_hype]` (booming trailer/sports announcer)
     - `[laugh_break]` (unscripted wheezing/choked laugh — never cut the micro-gaps!)
     - `[scream_clip]` (abrupt explosive profanity peak, `+8 to +12 dB` relative to whisper, soft-clipped)
     - `[sincere]` (warm, calm industry-nuance voice)
4. **Preserve Deliberate Dead-Air Beats:**
   - Exempt tagged `[beat:0.8s]`..`[beat:4.0s]` pauses from `auto-editor` / silence-stripping!

---

## 6. Narration & Humor Structures (Proven Templates)

1. **Opening Archetypes (NO forced catchphrase):**
   - *Extended Allegory Cold Open* (*DST*: *Frankenstein*, *Order*: *Pyramids*, *Blizzard*: *Bambi*, *BF4*: *Timmy*, *DS_ND*: *Denis*).
   - *Fake-Out / Bait-and-Switch* (*BS→MC*: `"Va a ser que no."`, *W3*: fake sincerity breaking into laughter).
   - *Mock-Epic Trailer Parody* (*ACM*, *AC4* smash-cut `"¿O no?"`).
   - *Silent-VO Montage / Live-Action / Blue Crawl* (*BB* 107 s, *GTA V* 48 s, *Cube World* 25 s).
   - *Deadpan Anti-Hype* (*DS*, *MGS* `"¡Bueno!"`, *FO4* `"Ey, hola chicos"`).
2. **Core Mid-Video Engines:**
   - Mock-PR corporate diction → abrupt blunt Castilian profanity snap (`puto, coño, hostias, mierda, gilipollas, cago en Dios`).
   - **Preemptive strawman disarm** (*"tú no tienes una PS4"*, *"el listillo de los comentarios"*).
   - **Two-person mock-dialogue / boardroom dub** (*ME3*, *MGSV*, *W3* Geralt/NPC).
   - **Numbered thesis chapters** (*Order* 4 pieces, *MGS* 3 stencil banners).
   - **Cross-game design benchmarks** (*Gears of War*, *Borderlands*, *AC*, *Skyrim*, *Bloodborne*).
3. **Ending Archetypes (NO mandatory numeric scorecard):**
   - *Sincere Fairness Pivot + Act 1 Callback + Upbeat Funk/Laugh Outro* (*DST*, *Order*, *MGS*, *DS_ND*, *BB*).
   - *Abrupt Clipped Scream / Slow-Mo Freeze-Frame* (*DS* `NO / POR / FAVOR`, *W3*, *VP*).
   - *Absurd Lore Tier / Deadpan Spoken "10"* (*GTA V* `"nivel de imparible"`, *MGSV* `"10, ¿por qué no?"*).
   - *Branded Logo-Grid End-Card / Teaser Chain / Polar-Bear Patreon Credits* (*W3*, *SKY*, *Order*, *GTA V→VP*, *FO4*).

---

## 7. Cross-Corpus Lore & Running Gags (Optional Easter Eggs)

- **Mating polar bears** (`3×`): *Viva Piñata* (2013) → *Fallout 4* Patreon credits → *¿MGSV es un 10?*
- ***Bambi*'s mother** (`2×`): *Blizzard* (2013-11) ↔ *Bloodborne no es difícil* (2015-04)
- **Tropical salsa whiplash** (`3×`): *ACM*, *AC4*, *BF4*
- ***Space Jam* + Michael Buffer** (`2×`): *Dark Souls* + *Skyrim*
- **Mock-fable protagonists:** *"Denis"* (*DS_ND*) & *"Timmy"* (*BF4*)

---

## 8. Immediate Implementation Priority Order for `muzska-factory`

1. **Profiles:** Split `muzska_v1.json` into 4 mode presets (`essay`, `short_pap`, `long_pap`, `dialogue_skit`) using the exact ranges in Section 1.
2. **Delete/Disable `0/20` Bloat:** Turn off default SMPTE bars, cartoon fireball explosions, `rage-red` tints, forced `"¡Muy buenas, rusos!"`, and mandatory troll scorecard graphics. Cap visual TV-static glitch at `0–1×` per video.
3. **Pause & Dynamics Fix:** Lift `maxPauseMs: 550` restriction for tagged comedic beats (`0.8–4.0 s`); implement whisper→scream LRA targeting (`10–12 LU`) with soft-clipping instead of flat `-14 LUFS` normalization.
4. **Music-Cue Engine:** Support **`6–8` genre-switching cues per `3–5 min`** (incl. salsa, pizzicato, trailer brass, melancholic piano, funk/chiptune outro) with intentional cut-to-silence drops.
5. **Receipt & Typography Layer:** Add real screenshot/receipt slots (comment collages, Metacritic/store pages, UI crops, PNG cutouts, yellow arrows, `*VISION` sidebars) + the 5 observed typography presets (including selective parallel commentary footnotes & chrome-ember title cards), while keeping **Spanish VO 100% unsubtitled**.
