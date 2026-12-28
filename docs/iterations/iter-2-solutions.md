# Iteration 2 — Master Solution Plan (`solution-planner`)

- **Date:** 2026-12-28
- **Inputs:**
  - `docs/iterations/iter-2-runtime-audit.md` (`@qa-runtime-2`)
  - `docs/iterations/iter-2-style-audit.md` (`@style-critic`)
- **Goal for Iteration 2 -> Iteration 3:**
  1. Achieve **100% media-type fidelity** across `videogame`, `series`, and `movie` — zero videogame vocabulary leakage, zero cross-media B-roll contamination, and zero Wikipedia disambiguation poisoning.
  2. Fix the `96000 Hz` AAC sample-rate bug from FFmpeg `loudnorm` (`-ar 48000`), persist & parallelize B-roll caching, and polish `title-card` corner rendering.
  3. Upgrade `@muzska/registry` evaluator with media-type coherence checks, disambiguation slop hard gates, and media-scoped genre benchmarks.

---

## Strict Ownership Matrix (Non-Overlapping)

Only **3 builders** have work in Iteration 2 (`@architect` has no changes required):

| Owner | Exclusive Paths | Git Staging Rule |
| --- | --- | --- |
| `@factory-core` | `packages/factory/` | `git add packages/factory` |
| `@registry-eval` | `packages/registry/` | `git add packages/registry` |
| `@media-engine` | `services/media-engine/` | `git add services/media-engine` |

---

## Complete Finding-to-Solution Mapping

### 1. `@factory-core` (`packages/factory/`)

| ID | Priority | Finding / Root Cause | Concrete Solution | Regression Tests |
| --- | --- | --- | --- | --- |
| `FAC2-1` | **P0** | `tryWikipedia()` (`packages/factory/src/adapters/firecrawl.ts:448-534`) queries bare `<title>` without disambiguation detection or `mediaType` qualification, ingesting Spanish Wikipedia disambiguation pages (`"The Witcher puede hacer referencia a uno de los siguientes artículos:"`) verbatim into `summary`, `facts[0]`, and `sources[0].snippet`. | In `packages/factory/src/adapters/firecrawl.ts`:<br>1. Add `isDisambiguationText(text)` matching `/puede hacer referencia a|may refer to|uno de los siguientes artículos|desambiguación/i` AND check MediaWiki `pageprops.disambiguation` (`prop=extracts|pageprops&ppprop=disambiguation`).<br>2. Build media-qualified candidate titles FIRST before bare `<title>` (e.g. `series`: `${title} (serie de televisión)`, `${title} (serie)`, `${title} (TV series)`; `movie`: `${title} (película)`, `${title} (film)`; `videogame`: `${title} (videojuego)`, `${title} (video game)`).<br>3. If direct title lookups miss or hit disambiguation, fall back to MediaWiki `action=query&list=search&srsearch=<title> <mediaQualifier>` to resolve the right page title before extracting sections.<br>4. Never emit disambiguation text into `summary`, `facts`, or `sources[].snippet`. | Add unit tests mocking a Wikipedia disambiguation response on bare `"The Witcher"` and verifying it skips disambiguation and resolves `"The Witcher (serie de televisión)"` with zero `"puede hacer referencia a"` leakage. |
| `FAC2-2` | **P0** | Cross-media B-roll contamination (`firecrawl.ts:109-119`: 6/8 `series` queries omit `"TV series"`, pulling *The Witcher 3* gameplay with `70 FPS` HUD) AND hardcoded videogame `memes` (`firecrawl.ts:213-218`: `"No es un bug..."`, `"enemigo final... control de calidad"`) leaking into `series`/`movie`. | In `packages/factory/src/adapters/firecrawl.ts`:<br>1. In `buildDefaultFootageQueries()`: qualify **every** `series` query with `"TV series"` / `"Netflix"` / `"show"`, **every** `movie` query with `"movie"` / `"film"`, and `videogame` queries with `"videogame"` / `"gameplay"`.<br>2. Replace hardcoded `memes` array in `buildOfflineResearchDossier()` with `memesByType: Record<MediaType, string[]>` (keep `"No es un bug"` and `"control de calidad"` strictly in `videogame`; write authentic Castilian TV-series memes for `series` and cinema memes for `movie`). | Add unit tests asserting all `series` footage queries include `"series"` / `"TV"` / `"show"`, all `movie` queries include `"movie"` / `"film"`, and `series`/`movie` offline dossiers contain zero videogame memes. |
| `FAC2-3` | **P0** | 14 videogame vocabulary leaks found in `--type series` script (`scriptwriter.ts`: `"ser jugada"`, `"ediciones coleccionista"`, `"reembolso"`, `"ventana de devolución"`, `"HUMO AAA"`, `"CULTURA DE LA RESERVA"`, `"mapas sueltos"`, `"UX de hacienda / seis clics"`, `"IA o física"`, `"Dark Souls"`, `"parche día uno: 48 GB"`, `"beta de pago completo"`, `"NO ES UN BUG, ES ARTE"`, `"control de calidad"`) + robotic `(serie)` parenthetical subtitle on `title-card`. | In `packages/factory/src/agents/scriptwriter.ts`:<br>1. Audit and parameterize **every** base-act scene (`act1`–`act6`) AND **every** `EXPANSION_BEATS` entry by `MediaType` (`videogame` | `series` | `movie`):<br>   - `series`: streaming hype / Netflix cancellation roulette, pilot bait-and-switch, 8-episode filler stretch, showrunner ego, inconsistent writers' room, cheap wigs/CGI, cliffhanger bait, and TV benchmarks (*Breaking Bad*, *Chernobyl*, *Juego de Tronos T1–4*, *Los Soprano*).<br>   - `movie`: 2.5-hour padding, trailer spoiling the only good jokes, studio executive meddling, third-act CGI sky-beam, franchise post-credits bait, and cinema benchmarks (*El Señor de los Anillos*, *Mad Max: Fury Road*, *Blade Runner*).<br>   - `videogame`: keep Soulsborne benchmark, Collector's Editions, Steam refunds, Day-One 48 GB patches, UX menus, hitboxes, and AI/physics jank.<br>2. Replace `Autopsia sin anestesia (${mediaTypeLabel})` on `title-card` with natural Castilian subtitles: `"Autopsia televisiva sin anestesia"` (`series`), `"Autopsia cinematográfica sin anestesia"` (`movie`), `"Autopsia jugable sin anestesia"` (`videogame`). | Add regression tests generating scripts for `series` (`"The Witcher"`) and `movie` (`"Morbius"`) asserting ZERO videogame vocabulary leaks (`ser jugada`, `parche`, `reembolso`, `coleccionista`, `no es un bug`, `dark souls`, `seis clics`, `beta de pago`, `control de calidad`) and verifying natural `title-card` subtitle. |

---

### 2. `@registry-eval` (`packages/registry/`)

| ID | Priority | Finding / Root Cause | Concrete Solution | Regression Tests |
| --- | --- | --- | --- | --- |
| `REG2-1` | **P1** | `evaluator.ts` passes a `series` script with 14 videogame vocabulary leaks without any penalty or hard-gate failure. | In `packages/registry/src/evaluator.ts`:<br>- Add a `MEDIA_TYPE_FORBIDDEN_LEAKS` check in `scoreAntiSlop()` for `series` and `movie` scripts catching videogame-only phrases (`"ser jugada"`, `"gameplay"`, `"parche día uno"`, `"beta de pago"`, `"ediciones coleccionista"`, `"no es un bug"`, `"ventana de devolución"`, `"reembolso"`, `"hitboxes"`, `"framerate"`, `"dlc"`, `"seis clics"`, `"control de calidad"`).<br>- Deduct per hit from `antiSlopPenalty` and fail hard gates when `mediaTypeLeakCount >= 3`. | Add test feeding a `series` script with videogame leaks and asserting `passedHardGates === false` and media-type leak failure note. |
| `REG2-2` | **P1** | `ENCYCLOPEDIC_SLOP_PATTERNS` does not catch Wikipedia disambiguation text (`"puede hacer referencia a"`, `"may refer to"`, `"siguientes artículos"`). | Add disambiguation patterns (`"puede hacer referencia a"`, `"may refer to"`, `"uno de los siguientes artículos"`, `"desambiguación"`) to `ENCYCLOPEDIC_SLOP_PATTERNS` and trigger a hard-gate failure on any disambiguation hit (`>= 1`) or `>= 2` encyclopedic slop hits. | Add test asserting a script containing `"puede hacer referencia a uno de los siguientes artículos"` fails hard gates. |
| `REG2-3` | **P1** | `HYPERBOLE_AND_CASTILIAN_PUNCH` (`evaluator.ts:96-97`) unconditionally rewards `"dark souls"` / `"fromsoftware"` even for `series` and `movie` scripts. | Scope `"dark souls"` / `"fromsoftware"` benchmark markers to `script.mediaType === "videogame"` and add TV/cinema benchmark markers (`"breaking bad"`, `"chernobyl"`, `"los soprano"`, `"juego de tronos"`, `"el señor de los anillos"`, `"mad max"`, `"blade runner"`) for `series` and `movie`. | Add unit test verifying TV benchmark markers score properly for `series` and `"dark souls"` does not award bonus points on `series`. |

---

### 3. `@media-engine` (`services/media-engine/`)

| ID | Priority | Finding / Root Cause | Concrete Solution | Regression Tests |
| --- | --- | --- | --- | --- |
| `MED2-1` | **P1** | FFmpeg `loudnorm` upsamples output AAC audio to non-standard `96000 Hz` because `_mux_final()` (`renderer.py:601-656`) omits `-ar 48000`. | In `services/media-engine/src/media_engine/renderer.py` (`_mux_final()`): explicitly pass `"-ar", "48000"` in both FFmpeg mux branches (with and without ASS burn-in) so every MP4 outputs YouTube-standard `48000 Hz` AAC LC. | Add pytest probing a rendered MP4 with `ffprobe` and asserting `sample_rate == "48000"`. |
| `MED2-2` | **P2** | `broll_cache_dir` (`renderer.py:165`) defaults to ephemeral `TemporaryDirectory` and `search_broll_batch()` (`ingestor.py:211-230`) downloads clips sequentially, wasting ~100–120s per render. | 1. In `renderer.py`: default `broll_cache_dir` to persistent `MUZSKA_BROLL_CACHE_DIR` env var or `Path.home() / ".cache" / "muzska-factory" / "broll"` (created with `mkdir(parents=True, exist_ok=True)`).<br>2. In `ingestor.py`: parallelize `search_broll_batch()` with `ThreadPoolExecutor(max_workers=3)` and attempt fast bounded clip download (`--download-sections "*00:00-00:45"` with automatic fallback to standard download if unsupported/failed). | Add pytest verifying persistent cache reuse (second call skips download) and concurrent `search_broll_batch()` execution. |
| `MED2-3` | **P2** | `title-card` top yellow accent stripe (`hyperframes.py:242-244`) draws sharp square corners protruding over the rounded card border. | In `services/media-engine/src/media_engine/hyperframes.py` (`_draw_intro_card()`): inset the top yellow stripe horizontally inside the card corner radius (or clip to a rounded-rectangle mask) and soften panel alpha slightly (`238` -> `218`) so B-roll breathes behind the card cleanly. | Add/update pytest rendering `INTRO_CARD` and asserting corner pixels outside the rounded border remain transparent (alpha == 0). |

---

## Verification Acceptance Criteria (for `@verifier` & Iteration 3 Audits)

1. `bun test`, `bun run check`, `bun run typecheck` all pass with zero errors.
2. `cd services/media-engine && uv run ruff check && uv run pytest` passes with zero errors.
3. Ready for Iteration 3 final E2E audit on a third target (e.g., `--type movie` or `--type videogame`) to confirm all 3 media types (`videogame`, `series`, `movie`) pass runtime, audio (`48000 Hz`, `-14 LUFS`), visual, and Muzska89 style bars!
