# v4 Blueprint — Real Muzska89 ("Poniendo a Parir") Humor, Writing & Explosive Editing

- **Author:** `style-critic`
- **Date:** 2026-12-29
- **Trigger:** User feedback on previous renders: *"El guion no sigue el estilo muzska ni su humor, sigue teniendo subtítulos y no hay transiciones ni explosiones siguiendo el estilo muzska."*
- **Reference Standard:** Real **Muzska89 — *"Poniendo a Parir"*** (YouTube Spain 2011–2016: *Dark Souls*, *The Order: 1886*, *Fallout 4*, *Xbox One*, `https://www.youtube.com/watch?v=1vQuHvXX550`; JonTron / AVGN comedic lineage + Castilian street register + sharp game-design literacy).

---

## 1. Brutally Honest Diagnosis: Why Our Current Scripts Still Sound Like a Polite Video Essay

Even after Iterations 1–3 fixed Wikipedia copy-paste and media-type leaks, `packages/factory/src/agents/scriptwriter.ts` STILL reads like an **eloquent FilmAffinity/Jot Down column** rather than **Muzska89**:

| Current Polite-Essay Line (`scriptwriter.ts`) | Why It Fails Muzska89 | Real Muzska89 Replacement |
| --- | --- | --- |
| *"Imagina levantarte un domingo tranquilo, prepararte un café decente y decidir que hoy toca darle una oportunidad seria a..."* (`act1_scene01`) | Soft, cosy, polite essay setup. Muzska NEVER invites you to sip Sunday coffee. | Drop straight into absurd shock or a deadpan mock-dialogue: *"A ver. Que alguien me explique esto porque yo ya no puedo más. Llevo cuarenta minutos mirando una cinemática que no se puede saltar..."* |
| *"Hoy vamos a abrir X en canal paso por paso: primero desmontamos el circo del marketing, luego diseccionamos sus costuras..."* (`act1_scene05`) | **PowerPoint syllabus voice!** Real Muzska NEVER reads an agenda out loud. | Kill the index scene completely! Hard-cut straight into the roast with `[SMPTE-CUT]` or `[STATIC-GLITCH]`: *"Total, que al lío. ¿Qué cojones nos vendieron aquí?"* |
| *"Lo más fascinante de X no es que sea un desastre cutre de serie B... lo que escuece de verdad es ver talento real enterrado..."* (`act1_scene04`) | Polite film-critic phrasing (*"Lo más fascinante..."*). Too diplomatic. | Blunt, visceral, funny: *"Y mira que me jode, ¿eh? Porque si fuera una basura honesta de cinco euros me río un rato y a dormir. Pero no: tiene cosas brutales pegadas con mocos a decisiones de psicópata."* |
| *"Fíjate además en cómo X gestiona su elenco... Cantidad industrial frente a artesanía real, la eterna trampa de las superproducciones sin rumbo."* (`act3_scene12`) | Academic essay prose (*"la eterna trampa de..."*). Zero comedy, zero voice. | Rapid-fire mock-dialogue: *"—Oye, que nos faltan doce jefes para el martes. —Pinta al mismo tío de azul y ponle dos espadas. —¿Y el lore? —Que es su primo. Siguiente."* |
| *"Llegamos al juicio final de este viaje espiritual y toca poner las cartas sobre la mesa. ¿Es X la peor aberración...?"* (`act6_scene01`) | Cliché essay signposting (*"Llegamos al juicio final de este viaje..."*). | Abrupt reality snap: *"Vale, ya, baja la escopeta. Vamos a ponernos serios treinta segundos. ¿Es una mierda pinchada en un palo? No. Pero..."* |
| *"Ahora toca bajarse del pedestal un segundo para ser justos, que aquí tampoco repartimos palos a ciegas."* (`act5_scene05`) | Over-explaining fairness like a cautious YouTuber afraid of dislikes. | Deadpan whiplash: *"A ver, que no todo es quemar contenedores. Hay que decirlo: esto mola un huevo. Ya está, ya lo he dicho. [PAUSA] Ahora volvamos al desastre."* |

### Root Structural Causes in `scriptwriter.ts`
1. **Zero Mock-Dialogues (`—... —...`)**: The #1 comedic engine of *Poniendo a Parir* is acting out deadpan 2-person skits between Muzska and the developer/publisher/game. Current `scriptwriter.ts` has **0** mock-dialogues.
2. **Essay Connectives Everywhere**: *"Además"*, *"Tampoco ayuda que"*, *"Fíjate además en cómo"*, *"Por todo esto"*, *"Llegamos al juicio final"*. Muzska speaks in **short, punchy, spoken Spanish bursts** interrupted by hard cuts.
3. **No Energy Whiplash**: Every scene has the same 45–60 word medium-length paragraph cadence. Real Muzska alternates between a **4-word deadpan line** (`"Pues nada. Fenomenal."`), a **rapid-fire 3-part escalation**, and a **sudden scream cut off mid-sentence by SMPTE color bars**.
4. **Over-polite register**: Needs authentic Castilian street energy (*"chaval"*, *"macho"*, *"colega"*, *"a ver, criatura"*, *"pero vamos a ver"*, *"¿me estás vacilando?"*, *"flipa"*, *"me cago en la leche"*, *"hostia"*, *"un mojón como un piano"*, *"domador de osos a tiempo parcial"*) — irreverent, self-aware, never hateful.

---

## 2. Real Muzska89 Humor & Writing Rules (Mandatory for `scriptwriter.ts`)

1. **NO Syllabus / NO Essay Transitions:** Ban *"Hoy vamos a diseccionar paso por paso"*, *"Fíjate además"*, *"Llegamos al final de este viaje"*, *"Tampoco ayuda que"*, *"En este apartado"*. Use spoken jump-cut pivots: *"Pero espera, que hay más."*, *"Corta, corta, ponme las barras."*, *"¿Sabes qué? Me rindo."*, *"A ver, vamos por partes como dijo Jack."*
2. **At Least 1 Deadpan Mock-Dialogue per Act (Acts 2, 3, 4):**
   - Format: `—Señor desarrollador, ¿por qué no puedo saltar esta cinemática? —Porque te la vas a comer con patatas, chaval. —Ah, vale, gracias.`
   - Always deliver with crisp pauses (`...`) so TTS plays both beats cleanly.
3. **Energy Whiplash (Rule of Contrast):**
   - Pair every high-energy rant (`rage-red` + `explosion`) with an immediate **deadpan drop** (`bw-zoom` + `violin-sad` or `crickets-deadpan`): *"Y ya estaría. Juego del año."*
4. **Abrupt Fourth-Wall Editor Breaks:**
   - Interrupt a rant mid-thought: *"Es que te juro que si veo otro menú de estos yo... [SMPTE-CUT] Perdón, se me ha ido la olla. Sigamos."*
   - Mock own editing/upload schedule/obsessions: *"Sí, llevo diez minutos gritándole a un bicho poligonal. Mi madre está orgullosísima."*
5. **Brutal Comedic Honesty + Genuine Craft Love:**
   - Muzska's superpower is that he **genuinely knows game/film/TV craft**. When he roasts a hitbox, camera, tutorial, or plot hole, the critique must be *technically true* — just wrapped in absurd Castilian hyperbole.
6. **Running Gag Callbacks:**
   - Plant a concrete, ridiculous gag in Act 1 (e.g., an unskippable cutscene, a cursed hitbox, an absurd executive named Paco/Capcom), detonate it in Act 3 & Act 4, and pay it off in the final non-numeric Troll Scorecard.
7. **Phonetic `es-ES` TTS Separation:**
   - Keep `narration` & HyperFrames in crisp Spanish orthography; auto-generate `ttsNarration` with neutral Peninsular Spanish (`es-ES`) phonetics (e.g., `enepecé`, `de-ele-cé`, `érre-ene-jé`, `Mónster Jánter Güorld`, `Cápcom`, `jítbocs`, numbers in Spanish words up to 999, stripped `¡`/`¿`, and `...` breathing beats).

---

## 3. Real Muzska89 Editing & VFX Blueprint (Mandatory for `media-engine` & `scriptwriter.ts`)

### Golden Rule #0: **ZERO Subtitles by Default!**
- Real Muzska89 videos **DO NOT** have burned-in TikTok/karaoke subtitles. Subtitles clutter the screen, kill visual punchlines, and scream "automated AI slop."
- `captions.enabled = false`, `captions.burnIn = false` MUST remain the strict default (`--captions` opt-in only).

### Transitions (`transitionIn`) & Visual Effects (`visualEffect`) Cue Matrix

| Cue | When to Trigger in Script | Visual + Audio Execution (`media-engine`) |
| --- | --- | --- |
| **`explosion`** (`visualEffect`) | Title Card slam (`act1_scene02`), peak outrage punchline (`act4`), final Troll Scorecard drop (`act6`) | **18–24 frame animated RGBA fireball** (white-hot core -> jagged orange/yellow blast -> dark smoke ring + flying sparks, `~0.75s`) + violent camera shake + crunchy layered **`explosion`** SFX! |
| **`smpte-cut`** (`transitionIn`) | After an unhinged rant tangent, abrupt self-censorship, or hard comedic reset (*"Corta, corta..."*) | `0.32s` **SMPTE TV color bars** bumper + classic **`1000 Hz` `smpte-beep`**! |
| **`static-glitch`** (`transitionIn`) | Hype-vs-Reality smash-cut (epic trailer -> broken reality) or abrupt topic whiplash | `0.25s` **TV snow static noise** frames + **`static-zap`** SFX! |
| **`bw-zoom`** (`visualEffect`) | Tragic realization, pathetic bug/design flaw, deadpan silence after a rant | **Grayscale desaturation + slow zoom-in + vignette** + **`violin-sad`** (or `crickets-deadpan`). |
| **`rage-red`** (`visualEffect`) | Act 4 Rant Climax escalation, Strike 1-2-3 outrage | **Crimson red tint + violent sinusoidal camera shake** + **`flash-boom`** / **`explosion`**. |
| **`whip-pan`** / **`flash-white`** / **`zoom-cut`** (`transitionIn`) | Energetic act/scene switches (`whip-pan` = FFmpeg `xfade=smoothleft`, `flash-white` = `xfade=fadewhite`, `zoom-cut` = punch-in) | Keeps pacing fast without repetitive fades. |
| **Mid-Scene Punch-In Jump Cut** | Any scene `> 9s` | Automatic quick `1.0x -> 1.12x` jump cut halfway through so footage NEVER looks static. |
| **Natural Breathing Pauses** | Always | `maxPauseMs=550`, gentle `auto-editor` (`margin=0.22s`), `F5SpanishTTS` `remove_silence=False`, `0.35s` inter-scene / `0.65s` inter-act breathing gaps. |

---

## 4. Concrete Benchmark Opening (~2 Minutes): *Poniendo a Parir: Monster Hunter World*

This is the exact tonal, comedic, and editing bar `scriptwriter.ts` and `media-engine` must hit:

### Scene 1 — Cold Open (Deadpan Mock-Dialogue -> Smash-Cut) `[transitionIn: hard-cut]` `[visualEffect: bw-zoom]` `[sfx: violin-sad]`
- **Narration:**
  > *A ver. Que alguien me explique esto porque yo ya no puedo más. Te compras un juego de cazar dinosaurios gigantes con una espada del tamaño de un Seat Ibiza... [PAUSA] y la primera hora consiste en caminar despacio detrás de una señora que no se calla ni debajo del agua. —Oye, Capcom, ¿puedo pegarle ya al lagarto? —No, chaval, primero cómete quince minutos de cinemática sin botón de saltar. —Ah, vale, fenomenal.*
- **TTS Phonetic (`es-ES`):**
  > `A ver... Que alguien me explique esto porque yo ya no puedo más. Te compras un juego de cazar dinosaurios gigantes con una espada del tamaño de un Séat Ibiza... y la primera hora consiste en caminar despacio detrás de una señora que no se calla ni debajo del agua... Oye, Cápcom, puedo pegarle ya al lagarto?... No, chaval, primero cómete quince minutos de cinemática sin botón de eskíp... Ah, vale, fenomenal.`
- **Overlay:** `sarcastic-popup` — `"SIMULADOR DE PASEO"` / `"15 minutos sin botón de saltar"`

### Scene 2 — Explosive Intro Slam `[transitionIn: flash-white]` `[visualEffect: explosion]` `[sfx: explosion]`
- **Narration:**
  > *¡Muy buenas, rusos! Domador de osos a tiempo parcial, víctima del RNG a tiempo completo. ¡Bienvenidos una vez más a Poniendo a Parir! Hoy le toca pasar por quirófano a Monster Hunter World: ese juego donde te pasas trescientas horas farmeando un colmillo con un cero coma cero cinco por ciento de probabilidad... para hacerte un sombrero feo.*
- **TTS Phonetic (`es-ES`):**
  > `Muy buenas, rusos! Domador de osos a tiempo parcial, víctima del érre-ene-jé a tiempo completo. Bienvenidos una vez más a Poniendo a Parir! Hoy le toca pasar por quirófano a Mónster Jánter Güorld... ese juego donde te pasas trescientas horas farmeando un colmillo con un cero coma cero cinco por ciento de probabilidad... para hacerte un sombrero feo.`
- **Overlay:** `title-card` — `"PONIENDO A PARIR: MONSTER HUNTER WORLD"` / `"Autopsia jugable sin anestesia"`

### Scene 3 — Hype vs Reality Smash-Cut `[transitionIn: static-glitch]` `[visualEffect: shake]` `[sfx: static-zap]`
- **Narration:**
  > *Que sí, que sí, que ya veo venir a los veteranos de PSP con las antorchas en los comentarios: «¡Muzska, que es una obra maestra, que el combate es profundo!». Tranquilo, campeón, suelta el hacha cargada. Si a mí el juego me flipa. [PAUSA] Pero es que cuando Capcom decide tocar los cojones, los toca con orquesta sinfónica. Tú solo quieres cazar un Rathalos con tu colega por internet...*
- **TTS Phonetic (`es-ES`):**
  > `Que sí, que sí, que ya veo venir a los veteranos de pe-ese-pé con las antorchas en los comentarios... Muzska, que es una obra maestra, que el combate es profundo! Tranquilo, campeón, suelta el hacha cargada. Si a mí el juego me flipa... Pero es que cuando Cápcom decide tocar los cojones, los toca con orquesta sinfónica. Tú solo quieres cazar un Rátalos con tu colega por internét...`
- **Overlay:** `sarcastic-popup` — `"COOPERATIVO EN 2018"` / `"Más difícil que pedir cita en la ITV"`

### Scene 4 — Escalating Rant -> Abrupt SMPTE Cut `[transitionIn: zoom-cut]` `[visualEffect: rage-red]` `[sfx: flash-boom]` -> `[SMPTE-CUT]`
- **Narration:**
  > *...y el juego te dice: «No puedes unirte a tu amigo porque todavía no ha visto la cinemática de treinta segundos donde el bicho tose». ¿PERO QUÉ ME ESTÁS CONTANDO, CAPCOM?! Que estamos en dos mil dieciocho, no en Windows noventa y cinco! Te juro que el menú multijugador lo diseñó un becario vendado con... [SMPTE-CUT] Perdón, se me ha ido la olla. Ya estoy tranquilo. Vamos al lío.*
- **TTS Phonetic (`es-ES`):**
  > `...y el juego te dice... No puedes unirte a tu amigo porque todavía no ha visto la cinemática de treinta segundos donde el bicho tose... Pero qué me estás contando, Cápcom?! Que estamos en dos mil dieciocho, no en Güíndous noventa y cinco! Te juro que el menú multijugador lo diseñó un becario vendado con... Perdón, se me ha ido la olla. Ya estoy tranquilo. Vamos al lío.`
- **Overlay:** `sarcastic-popup` — `"MULTIJUGADOR BLOQUEADO"` / `"Ver cinemática obligatoria primero"`

---

## 5. Actionable Handoff Summary

- **`@factory-core` (`scriptwriter.ts` + `media-bridge.ts`):**
  - Rewrite base acts & expansion beats to kill polite essay connectives and the Act 1 syllabus scene.
  - Inject deadpan mock-dialogues (`—... —...`), energy whiplash, fourth-wall SMPTE breaks, and authentic Castilian street register across `videogame`, `series`, and `movie`.
  - Populate `transitionIn` (`hard-cut`, `smpte-cut`, `static-glitch`, `whip-pan`, `flash-white`, `zoom-cut`) and `visualEffect` (`none`, `explosion`, `bw-zoom`, `rage-red`, `shake`, `glitch`) on scenes according to the cue matrix above, and propagate them into `media-manifest.json`.
- **`@media-engine` (`hyperframes.py`, `sfx.py`, `renderer.py`, `models.py`):**
  - Guarantee **ZERO subtitles** by default, real multi-frame animated explosions, SMPTE color-bars + 1000 Hz beep, TV static glitch + zap, `bw-zoom` + `violin-sad`, `rage-red` + violent shake, FFmpeg `xfade` transitions, and mid-scene punch-in jump cuts.
- **`@architect` (`packages/contracts/`, `registry/presets/`, `docs/MUZSKA_STYLE_DNA.md`):**
  - Add `transitionIn` / `visualEffect` schemas, `smpte-beep` / `static-zap` SFX palette entries, and document ZERO default subtitles + animated explosions / SMPTE cuts in `muzska_v1.json`.
