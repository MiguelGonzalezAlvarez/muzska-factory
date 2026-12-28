# Iteration 1 — Muzska89 Essence & Style Audit (`style-critic`)

- **Target Audited:** `"Dark Souls II"` (`--type videogame`)
- **Date:** 2026-12-28
- **Reference Standard:** Real **Muzska89 — *"Poniendo a Parir"*** (`https://www.youtube.com/watch?v=1vQuHvXX550`, *Dark Souls*, *The Order: 1886*, *Fallout 4*, *Battlefield 4*) — Castilian Spanish video-essay satire: acid irony, surgical game-design literacy wrapped in juvenile chaos, deadpan-to-explosive tonal swings, deep subject-specific cuts, running gags & callbacks, sharp visual/audio punchlines, and ZERO generic AI/template filler.
- **Audited Source & Artifacts:**
  - Style DNA & Preset: `docs/MUZSKA_STYLE_DNA.md`, `registry/presets/muzska_v1.json`
  - Research & Scriptwriter: `packages/factory/src/adapters/firecrawl.ts`, `packages/factory/src/agents/scriptwriter.ts`
  - Evaluator Rubric: `packages/registry/src/evaluator.ts`
  - Visuals, Captions & Compositor: `services/media-engine/src/media_engine/hyperframes.py`, `captions.py`, `clip_editor.py`, `renderer.py`, `models.py`
  - Generated Script JSON: `.factory/runs/20261228160502-dark-souls-ii-pkrf/script.json`
  - Rendered 1080p Frames (6 PNGs visually inspected): `.factory/audit/iter-1/frames/01_*.png` .. `06_*.png`

---

## 1. The Verdict: Would a Muzska89 Fan Watch This for 12+ Minutes?

**Hard NO. A Muzska89 fan would click off by 01:45 — and roast *this video* in the comments.**

### What Works (Keep & Build On)
- **Correct macro-structure:** The 6-act arc (Cold Open -> Hype vs. Reality -> Core Dissection -> Rant Climax -> Memes/Callbacks -> Verdict & Troll Score) is genuinely faithful to *Poniendo a Parir*.
- **Occasional authentic Castilian phrasing:** Lines like *"Qué inocencia la tuya, chaval"*, *"¡Muy buenas, rusos!"*, *"oye, Paco, igual esto es un coñazo monumental"*, and *"paella con chorizo, piña y nocilla"* have real Spanish comedic rhythm.
- **Real Castilian TTS (`edge-tts` `es-ES-AlvaroNeural`) + `auto-editor` pause stripping:** The base vocal cadence is a solid foundation once pacing/intonation variation and SFX are layered on top.

### Why It Fails the Muzska89 Test Right Now
1. **The script reads the Spanish Wikipedia lead paragraph THREE TIMES IN A ROW** in Act 2 (`act2_scene01`, `act2_scene02`, `act2_scene03`) and makes a factual gaming blunder (*"un mundo abierto"* for *Dark Souls II*).
2. **Zero subject-specific knowledge:** A *Dark Souls II* roast that never mentions **Adaptabilidad (ADP)**, **el ascensor del molino al volcán (Pico Terrenal -> Torreón de Hierro)**, **Soul Memory**, **el downgrade de iluminación del E3 2013**, **Majula**, **Miyazaki / Equipo B**, or **42 jefes tipo "tío grande con armadura"** is a generic Mad-Libs template with `"Dark Souls II"` find-and-replaced in.
3. **Broken slot insertions & verbatim repetition:** A criticism gets injected into the Act 5 *"Momento de Honestidad"* redeeming-qualities beat; `"Bienvenidos una vez más a Poniendo a Parir..."` fires *after* the intro title card; and the exact same flaw string repeats back-to-back across `act2_scene08` and `act3_scene01`.
4. **Visually, it is a corporate dark-mode SaaS slide deck over a pitch-black void (~85% blank screen):** Flat solid-color backgrounds, polite rounded macOS-style toast notifications pinned to the top-right corner, broken scorecard (`PRENSA: 9.8 / 10` displaying giant red `3.5 / 10`), lower-third colliding with captions, and zero visual gags/B-roll.
5. **Audio is completely lifeless:** Zero SFX (`sfxCue` ignored on all 38 scenes — even when the script explicitly cues crickets/record-scratch!), zero background music bed, and flat uniform TTS energy from Act 1 through Act 4.
6. **The Evaluator (`evaluator.ts`) is completely blind to all of this** and can be gamed to `0.95+` with repeated boilerplate and Wikipedia copy-paste.

---

## 2. Script, Comedy & Authenticity Failures (With Exact Evidence & Rewrites)

### [P0-STYLE-1] Verbatim Wikipedia Copy-Paste Repeated 3x in Act 2 + Gaming Inaccuracy
- **Where:** `.factory/runs/20261228160502-dark-souls-ii-pkrf/script.json` (`act2_scene01`, `act2_scene02`, `act2_scene03`), caused by `packages/factory/src/adapters/firecrawl.ts:340-369` + `packages/factory/src/agents/scriptwriter.ts:304-334`.
- **What happened in the generated script:**
  - `act2_scene01`: *"Dark Souls II es un videojuego de rol de acción que tiene lugar en un mundo abierto, desarrollado para Microsoft Windows, PlayStation 3 y Xbox 360 por From Software."*
  - `act2_scene02` (immediately after!): Repeats the **exact same Wikipedia sentence** + *"From Software también distribuye el juego en Japón, mientras que Namco Bandai Games lo hace para otras regiones."*
  - `act2_scene03` (immediately after!): *"Ahí es donde te golpea la realidad en toda la cara como una puerta giratoria. **From Software también distribuye el juego en Japón, mientras que Namco Bandai Games lo hace para otras regiones.**"*
- **Why it kills Muzska essence:** `registry/presets/muzska_v1.json:15` explicitly forbids sounding like a **Wikipedia summary**. Treating Namco Bandai's regional publishing deal as *"la realidad que te golpea en la cara"* is Peak Unintentional Robot Comedy. Worse, Wikipedia erroneously calls *Dark Souls II* *"un mundo abierto"* — any Souls fan will immediately flag this as AI slop.
- **How Muzska89 would say it instead:**
  > *"Recordemos 2013: tráiler de presentación, iluminación dinámica que parecía sacada de la NASA, antorchas que prometían cambiar cómo jugabas... y luego en 2014 abres el juego y parece que alguien se ha dejado encendidos los fluorescentes del Mercadona en mitad de Drangleic."*

### [P0-STYLE-2] 100% Generic Mad-Libs Research & Expansion Loop Spam
- **Where:** `packages/factory/src/adapters/firecrawl.ts:86-163`, `340-369` and `packages/factory/src/agents/scriptwriter.ts:702-795`.
- **Root causes:**
  1. `tryWikipedia()` only populates `summary` and `facts[0..1]`; `flaws`, `controversies`, and `memes` remain 100% generic boilerplate (*"Diseño de niveles irregular"*, *"No es un bug, es una mecánica avanzada de inmersión"*).
  2. `buildExpansionScene()` (`scriptwriter.ts:702-751`) has only **3 hardcoded templates** (`TROPIEZO #N`, `SOBRAN 5 TORNILLOS`, `COMEDIA FORENSE`). Whenever the script needs extra words to hit the 12-minute mark (especially once calibrated to ~2,400 words for real `edge-tts` + `auto-editor`), the `while` loop pastes these same 3 paragraphs verbatim 3–5 times each, cycling the same 5 generic flaws!
  3. Already in Iteration 1, `act2_scene08` (`TROPIEZO #1`) and `act3_scene01` repeat the exact same flaw string back-to-back: *"Diseño de niveles irregular que confunde cantidad de enemigos con dificultad bien diseñada."*
  4. **Zero real LLM prompt richness:** Even when Gemini/OpenAI *is* configured, `buildLlmPrompt()` (`scriptwriter.ts:836-854`) throws away `style.voice.persona`, `style.voice.toneRules`, `style.comedicStructures`, `style.catchphrases`, and `style.visualGagConventions`.
- **What must change:**
  - Enrich `firecrawl.ts` (and/or a curated subject-knowledge / deep-Wikipedia-section scraper pulling Reception/Criticism/Gameplay sections, not just the 2-sentence lead!) so `flaws`, `controversies`, `memes`, and `redeemingQualities` are actually subject-specific — never generic boilerplate pasted verbatim into narration.
  - Eliminate the 3-template `buildExpansionScene()` spam loop; replace with distinct, non-repeating analytical & comedic beats (e.g., boss/character roast, level-design/pacing dissection, sound/atmosphere check, community lore, Soulsborne benchmark comparison, fourth-wall editor breakdown) with **strict deduplication** so no fact, flaw, or template is ever repeated.
  - Inject full `MuzskaStyleDNA` (persona, toneRules, comedicStructures, catchphrases, visualGagConventions, non-numeric trollScore examples) into `buildLlmPrompt()`.

### [P0-STYLE-3] Broken Slot Mapping & Tonal Whiplash in `scriptwriter.ts`
- **Where:** `packages/factory/src/agents/scriptwriter.ts:194-200`, `253`, `613`, `664`, `672`, `829-831`.
- **Specific bugs observed in `script.json`:**
  1. **Criticism inside the "Redeeming Qualities" slot (`act5_scene05`):** Because `tryWikipedia()` prepended sentences to `facts`, `f(4)` shifted from the redeeming-quality sentence to `facts[2]` (a negative combat critique!). The narrator literally says *"también hay que ser justos"* and immediately roasts the combat system!
  2. **Out-of-order catchphrase (`act1_scene03`):** `scriptwriter.ts:196` assumes `catchphrases[1]` is `"Spoiler: sale regular..."`, but `muzska_v1.json:60` has `catchphrases[1] = "Bienvenidos una vez más a Poniendo a Parir..."`. So Scene 3 ends with *"Bienvenidos una vez más a Poniendo a Parir..."* **after** Scene 2 already did the intro!
  3. **Forbidden AI cliché slip (`act6_scene03`, `scriptwriter.ts:664`):** Uses *"Una montaña rusa donde el carrito se sale de la vía..."* — right next to forbidden cliché *"Una montaña rusa de emociones"*.
  4. **Boring numeric Troll Score (`act6_scene04`, `scriptwriter.ts:672, 829-831`):** Hardcodes `"3.5 / 10"` for every single work! Both `docs/MUZSKA_STYLE_DNA.md:50` and `registry/presets/muzska_v1.json:145` explicitly require an **absurd non-numeric Muzska troll score**!
     - **How Muzska89 would phrase it:** *"Mi nota oficial para Dark Souls II es un glorioso **6,5 hitboxes fantasmas de 10** — o dicho de otro modo: **un ascensor que sube de un molino a un volcán sobre diez**."*
  5. **Divergent `DEFAULT_MUZSKA_STYLE_DNA` (`scriptwriter.ts:46-163`) vs `registry/presets/muzska_v1.json`:** Different act IDs (`cold-open-intro` vs `cold-open-hook`), different `sfxPalette` names (`cricket-chirp` vs `crickets-deadpan`), and `scriptwriter.ts` omits signature DNA elements (Soulsborne benchmark, `"¡Muy buenas, rusos!"`, `"a llorar a la llorería"`).

---

## 3. Visual & Audio Direction Failures (Verified on Rendered 1080p PNGs)

Visual inspection of `.factory/audit/iter-1/frames/01_*.png` through `06_*.png` confirms the rendered video looks like a **dark-mode developer presentation**, NOT a punchy YouTube video essay:

| Frame | What We See | Why It Fails Muzska89 Visual Style |
| --- | --- | --- |
| `01_sarcastic_popup_1s.png` | Dark-navy rounded toast card in top-right (`NOTA DEL EDITOR` / `ERROR FATAL DE DOMINGO`) over a black void. | Looks like a polite macOS/Slack notification. Muzska89 popups should slam in with bold high-contrast yellow/white Impact-style text, thick black stroke, slight dynamic tilt/stamp aesthetic, and varied screen positions (top-right, center-slam, angled sticker). |
| `02_blank_screen_and_caption_overlap_7.68s.png` | **100% black screen** with one subtitle line (after 2.5s overlay disappears). | ~85% of the video is dead black void! Even when real B-roll is unavailable offline, a stylized backdrop MUST have visual motion (subtle animated grid/scanlines, slow Ken Burns zoom/pan, act-colored moody gradient, audio-reactive waveform or kinetic chapter watermark) — NEVER a static black rectangle. |
| `03_title_card_16.2s.png` | Clean Stripe/Vercel-style dark card with thin red border and `Autopsia sin anestesia (videojuego)`. | Too clean/corporate, and literally prints `(videojuego)` like a schema enum. Needs bold gritty *PONIENDO A PARIR* cinema framing (diagonal caution stripes / distressed stamp / bold stacked headline / stronger contrast). |
| `04_chapter_banner_30s.png` | Plain dark horizontal bar with red left strip. | Webinar slide divider. Needs act number watermark, dynamic wipe/punch typography, and text wrapping so long act titles never clip. |
| `05_scorecard_bug_51s.png` | Card titled `PRENSA: 9.8 / 10` with giant red **`3.5 / 10`** underneath. | **P0/P1 Visual Self-Own:** Hardcoded `"3.5 / 10"` fallback in `hyperframes.py:298` contradicts the card's own title! Also needs to support non-numeric troll scores cleanly (e.g. wrapping `"6.5 HITBOXES FANTASMAS / 10"` at an appropriate font size). |
| `06_callback_lower_third_70.5s.png` | News chyron `NO ES UN BUG, ES ARTE` crashing into yellow karaoke captions. | Corporate news aesthetic + direct visual collision with captions. `callback-meme` should look like a punchy meme callout / stamp positioned safely above the caption zone (`y < h - 220`). |

### Additional Media-Engine Style Gaps
- **[P0-STYLE-4] Zero SFX & Zero Background Music (`renderer.py`):**
  - Every scene specifies `sfxCue` (`record-scratch`, `vine-boom`, `metal-gear-alert`, `sad-violin-short`, `crickets-deadpan`, `cash-register`, `dramatic-choir-hit`, `smash-cut-whoosh`), and `renderer.py` ignores it completely! In Muzska89 editing, the comedic timing *lives* in the `record-scratch` smash-cut, the `vine-boom` punchline hit, and the `crickets-deadpan` pause. Even lightweight procedurally-synthesized FFmpeg/NumPy SFX stingers (or bundled CC0/synthesized WAVs) mixed at scene entry / punchline timestamps would transform the comedic punch!
  - Background music (`_mix_background_music` with `sidechaincompress` ducking) is never triggered because no default background bed exists. Generating a subtle procedural dark-synth/chiptune/lo-fi music bed per mood (or looping a bundled CC0 track) ducked at `-18 dB` eliminates the sterile "dry microphone in an empty room" feel.
- **[P1-STYLE-5] Fake Zoom Keyframes & Short Overlay Lifespan (`hyperframes.py:61-77`, `models.py:98`):**
  - `ZOOM_IN` and `PUNCH_ZOOM` only bounce `y` by 12px for 0.18s — no actual scale/zoom punch!
  - Default `duration_seconds = 2.5` on 16–25s scenes leaves 85% of the scene bare. Overlays should stay visible longer (e.g., `4.0–6.0s` or staged at the punchline offset) AND real B-roll (via `MediaIngestor.search_broll()`) should run underneath with punch-zoom/desaturate filters on rant/freeze-frame cues.
- **[P1-STYLE-6] Flat TTS Intonation & Plain Captions (`tts.py`, `captions.py`):**
  - `VoiceoverConfig` uses one flat `rate = "+6%"`, `pitch = "+0Hz"` for all 6 acts. Varying prosody by act (e.g., Act 1 cold open: deadpan `+2%`/`-2Hz`; Act 4 Rant Climax: high-energy `+12%`/`+3Hz`; Act 5 Honest Concession: slower `-2%`/`-1Hz`) dramatically improves comedic contrast!
  - `captions.py`: Add punchline emphasis styling (e.g., bold uppercase / red-gold pop highlight on exclamations `!`, rhetorical questions `?`, or ALL-CAPS words) and fix overlapping timestamps so captions feel sharp like a real YouTube essay.

---

## 4. Evaluator Rubric Blind Spots (`packages/registry/src/evaluator.ts`)

Right now, **`evaluator.ts` CANNOT distinguish an authentic Muzska89 script from repetitive Wikipedia-padded slop.** A script that pastes the same 60-word paragraph 35 times with the word `"pero"` and `"vídeo"` in it scores **~0.95 and passes all hard gates**!

| Blind Spot | Location in `evaluator.ts` | Why It's Gameable | Required Fix |
| --- | --- | --- | --- |
| **Zero repetition / n-gram diversity check** | Missing entirely | `buildExpansionScene()` repeating 3 paragraphs verbatim 4x each gets 0 penalty; back-to-back identical `flaw` strings get 0 penalty. | Add a **Repetition & Diversity** check (or hard-gate/penalty in `antiSlopPenalty`): measure 4-gram/sentence uniqueness across scenes, duplicate `overlayText` ratio, and verbatim repeated sentences. Penalize heavily if uniqueness < 0.85 or any sentence repeats verbatim. |
| **Trivial keyword stuffing in `sarcasmAndContrast`** | `evaluator.ts:98-130` | `"pero"` alone is a contrast marker (every Spanish text has it!); `"vídeo"`, `"video"`, `"guion"`, `"llevo"`, `"canal"` count as fourth-wall self-deprecation; `"peor"` counts as Castilian hyperbole! | Remove ultra-common stop-words (`"pero"`, `"vídeo"`, `"video"`, `"guion"`, `"llevo"`, `"canal"`, `"peor"`). Match multi-word comedic/ironic constructions and genuine fourth-wall/callback phrases instead. |
| **No Wikipedia-lead / encyclopedic slop detector** | `evaluator.ts:39-52` | `"es un videojuego de rol de acción que tiene lugar en..."` and `"desarrollado para Microsoft Windows, PlayStation 3..."` pass with 1.0 anti-slop score! | Add encyclopedic/Wikipedia-lead patterns (`"es un videojuego de"`, `"desarrollado por"`, `"distribuido por"`, `"fue lanzado en"`, `"una montaña rusa"`) to `antiSlopPenalty`. |
| **No non-numeric Troll Score check** | `evaluator.ts:289-293` | Hardcoded `"3.5 / 10"` passes `hasTrollVerdict` with full marks! | Reward/require creative non-numeric or absurdly qualified Muzska troll scores (penalize plain `X / 10` with no absurd unit/gag). |
| **No subject-specificity or SFX/overlay variety check** | `evaluator.ts:323-376` | Checking only `overlayTypes.size >= 3` lets 30 scenes spam `"TROPIEZO #N"` with identical `bRollQuery`. | Check unique `overlayText` ratio (>= 0.85), unique `sfxCue` variety (>= 4 distinct cues), and distinct `bRollQuery` variety. |

---

## 5. Prioritized Style Action List for `@solution-planner`

1. **[P0] Kill Wikipedia copy-paste & generic Mad-Libs (`packages/factory/`):**
   - Scrape/extract actual game/media criticism, mechanics, controversies, and redeeming qualities (e.g., Wikipedia *Gameplay*/*Reception*/*Development* sections or Firecrawl), separate `redeemingQualities` from `facts`, and NEVER paste raw Wikipedia lead sentences into narration.
   - Replace the 3-template `buildExpansionScene()` loop with rich, non-repeating, domain-aware scene beats + strict sentence/fact deduplication, fix `catchphrases` index mismatch, remove `"montaña rusa"`, generate absurd non-numeric Muzska troll scores, and enrich `buildLlmPrompt()` with full `MuzskaStyleDNA`.
   - Unify `DEFAULT_MUZSKA_STYLE_DNA` with `registry/presets/muzska_v1.json`.
2. **[P0] Upgrade `services/media-engine` from "Dark SaaS Slide Deck" to "Muzska89 Video Essay":**
   - Wire real B-roll ingestion (`MediaIngestor.search_broll()`) + upgrade synthetic fallback backdrops with animated visual motion (subtle grid/scanlines/gradient pan) so there is NEVER a blank black void.
   - Wire `sfxCue` playback (synthesized/bundled punchline SFX: record-scratch, vine-boom, crickets, sad-violin, alert, whoosh) + default ducked background music bed + per-act TTS prosody variation (deadpan vs. rant climax).
   - Overhaul `hyperframes.py`: bold YouTube-essay/meme typography with thick black stroke, varied popup positions/angles, fix `scorecard` hardcoded `"3.5 / 10"` bug + support non-numeric troll scores, move `lower_third` above captions, wrap all text, extend overlay visibility (`4–5s`), and implement real scale/zoom keyframes.
   - Fix overlapping ASS caption timestamps and add punchline highlight styling in `captions.py`.
3. **[P1] Harden `packages/registry/src/evaluator.ts` so slop cannot pass:**
   - Add n-gram/sentence repetition penalty, Wikipedia-lead slop detection, remove stop-word gaming (`"pero"`, `"vídeo"`, `"guion"`, `"peor"`), require non-numeric/absurd troll score, and enforce overlay/SFX/B-roll diversity.
