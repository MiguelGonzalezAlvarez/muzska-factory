# Iteration 2 — Muzska89 Essence & Style Audit (`style-critic`)

- **Target Audited:** `"The Witcher"` (`--type series`, `--auto`)
- **Date:** 2026-12-28
- **Reference Standard:** Real **Muzska89 — *"Poniendo a Parir"*** adapted to TV series/movies: sharp Castilian Spanish satire, media-appropriate vocabulary and genre benchmarks, deep subject-specific critique, dynamic B-roll & visual punchlines, crisp audio pacing/SFX/BGM, and ZERO template leakage.
- **Audited Source & Artifacts:**
  - Updated Source: `packages/factory/src/agents/scriptwriter.ts`, `packages/factory/src/adapters/firecrawl.ts`, `packages/registry/src/evaluator.ts`, `services/media-engine/src/media_engine/hyperframes.py`, `sfx.py`, `registry/presets/muzska_v1.json`
  - Generated Script JSON: `.factory/runs/20261228162624-the-witcher-rkma/script.json`
  - Non-Dry-Run Research Dossier: `.factory/runs/20261228162815-the-witcher-4k5c/research-dossier.json`
  - Real 6-Scene Non-Smoke MP4: `.factory/audit/iter-2/real-6scene-witcher.mp4` (`91.067s`, `-14.3 LUFS`, `0` ASS overlaps)
  - Rendered 1080p Frames (6 PNGs visually inspected): `.factory/audit/iter-2/frames/01_*.png` .. `06_*.png`

---

## 1. Iteration 1 -> Iteration 2 Delta: What Leveled Up!

Iteration 1 fixes produced a **dramatic, undeniable leap** in presentation quality and rubric rigor:
- **Zero blank black void:** All 6 rendered frames now have real HD footage underneath instead of a pitch-black screen.
- **Scorecard & Lower-Third visual bugs FIXED:**
  - Frame 2 (`02_act2_scorecard_19.2s.png`): `HUMO CERTIFICADO` / `PRENSA ESPECIALIZADA` / **`9.8 / 10`** renders accurately (hardcoded `3.5 / 10` is gone!).
  - Frame 6 (`06_act6_troll_scorecard_78.5s.png`): **`3 cliffhangers de relleno y medio guion sobre 10`** wraps cleanly in bold gold with thick black stroke — genuinely funny and authentic!
  - Frame 5 (`05_act5_lower_third_65.0s.png`): `lower_third` sits cleanly ~120px ABOVE the ASS captions with zero collision.
- **Audio & pacing overhaul:** Real `-14.3 LUFS` loudnorm, procedural SFX stingers for all 8 palette cues, ducked dark-synth BGM, act-aware `edge-tts` prosody, and `0` ASS timestamp overlaps.
- **Script structure & deduplication:** Zero verbatim sentence repetition, Act 1 catchphrase order fixed (`¡Muy buenas, rusos! Bienvenidos una vez más a Poniendo a Parir...`), Act 5 `redeemingQualities` slot now delivers actual praise instead of a criticism, `"montaña rusa"` removed, and `evaluator.ts` now catches n-gram repetition, Wikipedia leads, stop-word gaming, and numeric troll scores.

---

## 2. The Iteration 2 Verdict: Would a Muzska89 Fan Watch This *The Witcher* Video?

**Not yet — it fails the "TV Series Generalization & Subject Authenticity" test.**

Visually and aurally, it now *feels* 70% like a real Spanish video essay. **Editorial/content-wise, however, it exposes a glaring flaw:** when asked to roast a **TV series** (`"The Witcher"`, `--type series`), the script and footage still talk and look like a **videogame roast**!

A viewer clicking *"PONIENDO A PARIR: THE WITCHER (serie)"* hears the narrator complain about **Collector's Edition pre-orders, Steam refund windows, 48 GB Day-One patches, clunky menus requiring 6 clicks, game physics/AI, and "No es un bug"** — while literally watching ***The Witcher 3* videogame gameplay (`70 FPS` counter in the corner!)** in Frame 5!

---

## 3. Critical Style & Authenticity Failures (Iteration 2)

### [P0-STYLE-1] Massive Videogame Vocabulary Leakage Into `--type series` (and `--type movie`)
- **Where:** `packages/factory/src/agents/scriptwriter.ts` (base acts + `EXPANSION_BEATS`) & `packages/factory/src/adapters/firecrawl.ts:213-218` (memes).
- **Exact leaks found in `.factory/runs/20261228162624-the-witcher-rkma/script.json`:**
  1. `act1_scene02` (`scriptwriter.ts:360`): *"mientras la otra media lo usa como prueba legal para **pedir reembolsos**"* — Netflix is a subscription, not a 70€ Steam purchase!
  2. `act2_scene01` (`scriptwriter.ts:429`): *"la gente reservaba **ediciones coleccionista** a ciegas"* — nobody pre-orders a Collector's Edition of a Netflix show!
  3. `act2_scene02` (`scriptwriter.ts:442`): *"con una premisa oscura y ambiciosa que pedía a gritos **ser jugada** a las tres de la madrugada"* — **literally says "ser jugada" (played) for a TV series!**
  4. `act2_scene04` (`scriptwriter.ts:469`): `visualCue` says `"HUMO AAA"` (videogame AAA tier).
  5. `act2_scene06` (`scriptwriter.ts:496`): *"se cierre la **ventana de devolución**"* + overlay **`REEMBOLSO CADUCADO`**.
  6. `act2_scene07` (`scriptwriter.ts:873`): *"todavía hay quien jura que la **iluminación original** era opcional"* (E3 videogame downgrade joke).
  7. `act2_scene08` (`scriptwriter.ts:998`): *"sacar la cartera... **CULTURA DE LA RESERVA**"* (pre-order culture).
  8. `act3_scene09` (`scriptwriter.ts:887`): *"como si hubiesen cosido **mapas sueltos** con celo transparente"* (level design maps).
  9. `act3_scene10` (`scriptwriter.ts:901`): *"Navegar por sus **opciones y avisos**..."* + overlay **`UX DE HACIENDA EN AGOSTO` / `Seis clics para lo básico`** (UI menus & clicks on a TV series!).
  10. `act3_scene11` (`scriptwriter.ts:914`): *"trayectorias que desafían a Isaac Newton... fallo absurdo de **IA o física**"* (game AI/physics!).
  11. `act3_scene15` (`scriptwriter.ts:624`): *"Si lo pones al lado de referentes clásicos como **Dark Souls**..."* — comparing a Netflix fantasy TV series to *Dark Souls* instead of *Game of Thrones* (T1–4), *Breaking Bad*, *Los Soprano*, or *Chernobyl*!
  12. `act4_scene06` (`scriptwriter.ts:942`): *"arreglos llegarán dentro de seis meses en forma de **parche o edición definitiva**. Qué maravilla **pagar precio completo**..."* + overlay **`BETA DE PAGO COMPLETO`** + `visualCue`: **`"PARCHE DÍA UNO: 48 GB"`**!
  13. `act5_scene02` (`scriptwriter.ts:716`, `firecrawl.ts:215`): **`"No es un bug, es una mecánica avanzada de inmersión"`** + overlay **`NO ES UN BUG, ES ARTE`** (rendered verbatim in Frame 5!).
  14. `act5_scene04` (`firecrawl.ts:217`): **`"El verdadero enemigo final de The Witcher era el departamento de control de calidad"`**.
- **Required Fix:**
  - Make **every** base scene, expansion beat, genre benchmark, and offline meme **strictly media-type-aware** (`videogame` vs `series` vs `movie`).
  - For `series`: roast **streaming hype / Netflix cancelation roulette / pilot bait-and-switch / filler episodes / showrunner ego / season-finale cliffhanger bait / inconsistent writers' room / terrible wigs & CGI / pacing stretched across 8 episodes** — and compare against **TV gold standards** (*Breaking Bad*, *Chernobyl*, *Juego de Tronos T1–4*, *Los Soprano*), NEVER *Dark Souls*!
  - For `movie`: roast **2-hour runtime padding / trailer showing all 3 good jokes / studio executive meddling / third-act CGI sky-beam / franchise-bait post-credits** — and compare against **cinema gold standards** (*El Señor de los Anillos*, *Mad Max: Fury Road*, *Blade Runner*).
  - For `videogame`: keep the Soulsborne benchmark, Collector's Editions, Steam refunds, Day-One 48 GB patches, UX menus, hitboxes, and AI/physics jank!

### [P0-STYLE-2] Wikipedia Disambiguation Poisoning + Wrong-Media B-Roll Footage (`firecrawl.ts`)
- **Where:** `packages/factory/src/adapters/firecrawl.ts:109-119`, `448-534`, verified in `.factory/runs/20261228162815-the-witcher-4k5c/research-dossier.json` and Frames 3, 5, 6.
- **Observed:**
  1. **Disambiguation poisoning:** `tryWikipedia()` fetched `https://es.wikipedia.org/wiki/The_Witcher` and ingested `"The Witcher puede hacer referencia a uno de los siguientes artículos:"` directly into `summary` and `facts[0]`! If fed into the scriptwriter, the narrator reads that Wikipedia disambiguation prompt out loud!
  2. **Zero *The Witcher* series specifics:** Because the disambiguation page had no article body, the dossier fell back to generic series templates — never mentioning **Henry Cavill**, **Geralt de Rivia**, **Yennefer**, **Ciri**, **Nilfgaard**, **Sapkowski**, **Lauren Hissrich**, or the **Season 1 triple timeline**.
  3. **Wrong-media B-roll in 3 of 6 frames:** Because `buildDefaultFootageQueries()` for `series` didn't include `"TV series"` / `"Netflix"` disambiguators, `yt-dlp` pulled ***The Witcher 3* videogame gameplay** (Frame 5 literally shows a **`70 FPS`** counter!) and ***The Witcher* videogame CGI trailers** (Frames 3 & 6) for a TV series roast!
- **Required Fix:**
  - In `firecrawl.ts`, detect disambiguation pages (`puede hacer referencia a`, `may refer to`, `desambiguación`) and **try media-qualified Wikipedia titles first** for `series` / `movie` / `videogame` (e.g., `The Witcher (serie de televisión)`, `The Witcher (TV series)`, `The Witcher (película)`, `The Witcher (film)`, `<title> (videojuego)`), falling back to plain `<title>` only if it is not a disambiguation page.
  - Extract real named entities / specific controversies / production facts from the matched article so the script actually references real characters, actors, seasons, or creators!
  - Qualify **all** `series` footage queries with `"TV series"` / `"show"` and **all** `movie` queries with `"movie"` / `"film"` (and exclude `"gameplay"` / `"walkthrough"` via query wording) so `yt-dlp` never pulls videogame gameplay for a TV series!

### [P1-STYLE-3] Evaluator Blind Spot: Allows Media-Type Vocabulary Leakage & Disambiguation Slop (`evaluator.ts`)
- **Where:** `packages/registry/src/evaluator.ts:54-62`, `84-106`, `310-375`.
- **Observed:**
  1. `evaluator.ts` gave the `"The Witcher"` (`--type series`) script a passing score despite **14 videogame vocabulary leaks** (`ser jugada`, `ediciones coleccionista`, `reembolso`, `parche`, `beta de pago`, `no es un bug`, `dark souls`, `seis clics`, `control de calidad`).
  2. `HYPERBOLE_AND_CASTILIAN_PUNCH` (`evaluator.ts:96-97`) still hardcodes `"dark souls"` and `"fromsoftware"` unconditionally, **incentivizing** TV/movie scripts to mention *Dark Souls*!
  3. `ENCYCLOPEDIC_SLOP_PATTERNS` does not catch Wikipedia disambiguation leaks (`"puede hacer referencia a"`, `"may refer to"`, `"uno de los siguientes artículos"`).
- **Required Fix:**
  - Add a **Media-Type Coherence** check to `scoreAntiSlop()` (or `scoreStructuralFidelity()`): when `script.mediaType === "series"` or `"movie"`, penalize (and fail hard gate on severe leakage >= 3 hits) videogame-only terms (`"ser jugada"`, `"gameplay"`, `"parche día uno"`, `"beta de pago"`, `"ediciones coleccionista"`, `"no es un bug"`, `"ventana de devolución"`, `"reembolso"`, `"hitboxes"`, `"framerate"`, `"dlc"`).
  - Add Wikipedia disambiguation patterns (`"puede hacer referencia a"`, `"may refer to"`, `"siguientes artículos"`) to `ENCYCLOPEDIC_SLOP_PATTERNS` + trigger a hard gate failure when encyclopedic/disambiguation slop >= 2 hits.
  - Make `"dark souls"` / `"fromsoftware"` bonus markers conditional on `script.mediaType === "videogame"` (and add TV/movie benchmark markers for `series`/`movie`).

### [P2-STYLE-4] HyperFrames Visual Polish (`hyperframes.py` & `scriptwriter.ts`)
- **Where:** `services/media-engine/src/media_engine/hyperframes.py:242-244` & `packages/factory/src/agents/scriptwriter.ts:365`.
- **Observed in Frame 1 (`01_act1_title_card_1.8s.png`):**
  - The top gold accent bar (`draw.rectangle`) pokes square corners outside the rounded red card border. Inset it inside the rounded corners (or use `rounded_rectangle` clipped cleanly).
  - Subtitle literally prints `Autopsia sin anestesia (serie)` with the schema enum in parentheses. Replace with natural Muzska subtitles (`"Autopsia televisiva sin anestesia"`, `"Autopsia cinematográfica sin anestesia"`, `"Autopsia jugable sin anestesia"`).
  - Consider slightly reducing `title-card` opacity (`238` -> `215`) or height so the exciting B-roll footage peeks through more dynamically.

---

## 4. Prioritized Action List for `@solution-planner`

1. **[P0] Eliminate videogame leakage across `series`/`movie` in `scriptwriter.ts` & `firecrawl.ts` (`@factory-core`):**
   - Separate `EXPANSION_BEATS`, base-act metaphors/benchmarks/refund jokes, and offline `memes` by `MediaType` (`videogame` | `series` | `movie`).
   - Fix `tryWikipedia()` to try media-qualified titles (`(serie de televisión)` / `(TV series)` / `(película)` / `(film)` / `(videojuego)`) first and reject disambiguation pages (`puede hacer referencia a` / `may refer to`).
   - Qualify all `series` and `movie` `footageQueries` with `"TV series"` / `"movie"` so `yt-dlp` never pulls videogame gameplay for a TV series.
   - Replace robotic `(serie)`/`(videojuego)`/`(película)` subtitle suffix on `title-card` with natural Castilian phrasing.
2. **[P1] Add Media-Type Coherence & Disambiguation Slop Hard Gates to `evaluator.ts` (`@registry-eval`):**
   - Penalize & hard-gate videogame vocabulary leaks in `series`/`movie` scripts.
   - Add Wikipedia disambiguation patterns to `ENCYCLOPEDIC_SLOP_PATTERNS` + hard gate on encyclopedic/disambiguation slop.
   - Scope `dark souls` / `fromsoftware` hyperbole markers to `videogame` and add TV/cinema benchmark markers.
3. **[P2] Visual & Audio Polish (`@media-engine`):**
   - Fix `title-card` top yellow stripe rounded-corner bleed in `hyperframes.py` (+ any audio sample-rate `-ar 48000` / persistent B-roll cache fixes from `@qa-runtime-2`).
