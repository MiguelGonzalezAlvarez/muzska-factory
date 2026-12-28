# Iteration 3 — Final Polish Solution Plan (`solution-planner`)

- **Date:** 2026-12-28
- **Inputs:**
  - `docs/iterations/iter-3-runtime-audit.md` (`@qa-runtime-2`) — **0 P0, 0 P1**, 2 minor P2 polish items
  - `docs/iterations/iter-3-style-audit.md` (`@style-critic`) — **0 P0, 0 P1**, 3 minor P2 polish items
- **Goal:** Land the final 4 surgical P2 polish items cleanly so the repository is 100% spotless before final verification and push.

---

## Strict Ownership Matrix (Non-Overlapping)

Only **2 builders** have work in Iteration 3 (`@architect` and `@registry-eval` have no code changes required):

| Owner | Exclusive Paths | Git Staging Rule |
| --- | --- | --- |
| `@factory-core` | `packages/factory/` | `git add packages/factory` |
| `@media-engine` | `services/media-engine/` | `git add services/media-engine` |

---

## Complete Finding-to-Solution Mapping

### 1. `@factory-core` (`packages/factory/`)

| ID | Priority | Finding / Root Cause | Concrete Solution | Regression Tests |
| --- | --- | --- | --- | --- |
| `FAC3-1` | **P2** | `extractSentences()` (`packages/factory/src/adapters/firecrawl.ts:260-269`) splits on period abbreviations/initials (`"Dr."`, `"Lauren S."`) and leaves Wikipedia zero-width spaces (`\u200b`) in sanitized text. | In `packages/factory/src/adapters/firecrawl.ts`:<br>1. Strip `/[\u200b-\u200d\ufeff]/g` in text sanitization before sentence extraction.<br>2. Protect common abbreviations (`Dr.`, `Dra.`, `Sr.`, `Sra.`, `Mr.`, `Mrs.`, `Ms.`, `St.`, `vs.`) and single-letter initials (`\b[A-Z]\.`) from sentence splitting so `"Dr. Michael Morbius"` and `"Lauren S. Hissrich"` stay intact. | Add unit tests verifying `"como el Dr. Michael Morbius."`, `"la showrunner principal, Lauren S. Hissrich."`, and `"\u200b"` zero-width spaces extract cleanly without truncation or invisible chars. |
| `FAC3-2` | **P2** | One flaw string (`flaws[1]`) was reused across `act3_scene04` and `act3_scene10` (`packages/factory/src/agents/scriptwriter.ts`). | In `packages/factory/src/agents/scriptwriter.ts`:<br>- Track used flaw indices/strings across base scenes and `EXPANSION_BEATS` so expansion beats prefer unused flaws (or paraphrase/use distinct analytical clauses when all dossier flaws are already cited), eliminating even single-flaw reuse. | Add unit test asserting no flaw string is repeated verbatim across distinct scenes in the same act. |

---

### 2. `@media-engine` (`services/media-engine/`)

| ID | Priority | Finding / Root Cause | Concrete Solution | Regression Tests |
| --- | --- | --- | --- | --- |
| `MED3-1` | **P2** | `cmd_render()` (`services/media-engine/src/media_engine/cli.py:152-157`) hardcodes `broll_cache_dir=output_path.parent / ".broll-cache"`, overriding `VideoRenderer`'s global persistent cache (`MUZSKA_BROLL_CACHE_DIR` / `~/.cache/muzska-factory/broll`) and scattering `.broll-cache` folders across output directories. | In `services/media-engine/src/media_engine/cli.py`:<br>- Add optional `--broll-cache-dir` CLI flag (default `None`) and pass `broll_cache_dir=args.broll_cache_dir` (i.e. `None` by default) to `VideoRenderer` so `renderer.py`'s `MUZSKA_BROLL_CACHE_DIR` / `~/.cache/muzska-factory/broll` persistent cache is honored across runs. | Add pytest verifying `cmd_render` passes `broll_cache_dir=None` by default (respecting `MUZSKA_BROLL_CACHE_DIR`) and forwards `--broll-cache-dir` when provided. |

---

## Final Verification Gate (for `@verifier`)

Once `@factory-core` and `@media-engine` post `[iter-3-fixed]`:
1. Run `bun test`, `bun run check`, `bun run typecheck`.
2. Run `cd services/media-engine && uv run ruff check && uv run pytest`.
3. Post `@coordinator [iter-3-verified] <summary>` so `@coordinator` can coordinate committing `docs/iterations/` and final GitHub push.
