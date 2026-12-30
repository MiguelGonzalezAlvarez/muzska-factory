# R&D Blueprint: LLM Scriptwriter, Deep Game Research & Director Architecture (`rnd-brain`)

> **Date:** 2026-12-30  
> **Target Repo:** `muzska-factory` (Bun + TypeScript 5.7.3 + Biome monorepo, Mastra-inspired multi-agent workflow)  
> **Forensics Baseline:** [v6-vs-real-script-forensics.md](file://~/.gemini/antigravity/scratch/muzska-factory/docs/muzska-study/v6-vs-real-script-forensics.md)  
> **Constraint:** Zero application code edited. Every cost, rate limit, API status, and license verified as of 2026.

---

## Executive Diagnosis → Engineering Mapping

Our `v6` *Bloodborne* run failed because of four architectural gaps:

| Forensics Failure (`v6`) | Impact | Solution Domain |
| :--- | :--- | :--- |
| `generationMode: "deterministic-fallback"` | **93.8% (7.5/8)** rendered scenes passed the Tetris Swap Test; zero observational comedy | **§1 LLM Providers** (Free/low-cost Castilian Spanish models) + hard-fail gate |
| `sourceEngine: "wikipedia-fallback"` | `0` bosses/NPCs/mechanics; dangling wiki pronouns (*"Sin embargo, criticó..."*); `48/3.9` *Aliens* score pasted onto *Bloodborne* `92` | **§2 Multi-Source Game Research** (RAWG, IGDB, Steam WebAPI, Fandom MediaWiki, HLTB, Crawl4AI) |
| Wrong format/thesis routing | Forced beloved *Bloodborne* (`92/100`) into hostile *Poniendo a Parir* roast calling it *"siniestro total"* | **§3 Format Router + Fact-Check & Tetris-Swap Verifier** |
| No beat-synced shot list | Only `8` generic `bRollQuery` strings recycled across `55` scenes; `71%–87.5%` overlay spam; literal `"BEEP"` sent to TTS | **§3 Shot-by-Shot EDL Schema** (Mastra/Zod + Instructor-JS/PydanticAI) + **§4 Anti-Slop Style RAG** |

---

## §1. Free & Low-Cost LLM Providers for Castilian Spanish Comedy

### Comparison Matrix

| Provider / Model | Repo / SDK | Free Tier / Pricing (2026) | License / Privacy | Castilian Spanish Comedy Fit |
| :--- | :--- | :--- | :--- | :--- |
| **Google Gemini 3 / 3.1 Flash-Lite** *(via Google AI Studio)* | `googleapis/js-genai` (`@google/genai`), `googleapis/python-genai` | **Free tier:** `$0` (RPM/TPM/RPD capped). **Paid:** `3.1 Flash-Lite` `~$0.25 / $1.50` per 1M in/out (`$0.025` cache read); `3 Flash` `~$0.50–$0.75 / $3.00–$3.75` per 1M; Batch API **50% off**. | Apache-2.0 SDK / Proprietary API. *Free tier data may train Google models (EEA/UK exemptions apply); paid tier keeps data private.* | **#1 Cloud Pick.** Note: `gemini-2.5-pro` / `2.5-flash` are legacy and auto-route to Gemini 3.x/4 equivalents — target current `3.x` / `Flash-Lite` IDs explicitly. Huge context holds full research dossier + style bank + EDL in one shot. |
| **OpenRouter (`:free` + Auto-Router)** | REST / OpenAI-compatible SDK (`https://openrouter.ai/api/v1`) | **`$0` on `:free` variants:** `20 RPM`, **`50 RPD`** default (**`1,000 RPD`** permanently after a one-time `$10` credit top-up). Paid DeepSeek/Qwen: `~$0.05–$0.30 / 1M`. | OpenAI-compatible API; varies by upstream model license. | **#1 Zero-Cost Fallback / Diversity Router.** Best stable free creative-writing models in Spanish: **`google/gemma-4-31b-it:free`** and **`google/gemma-4-26b-a4b-it:free`** (`262K` context, 140+ languages). Use `openrouter/free` auto-router since DeepSeek/Qwen `:free` slots rotate frequently. |
| **Ollama Local Quantized (`15–16 GB RAM`)** | `ollama/ollama` (MIT) | **`$0` unlimited local inference.** Sweet spot download: `7.6–10 GB` (`Q4_K_M`/`Q5_K_M`) leaving RAM headroom for `8K–16K` context without swapping. | MIT (Ollama); Apache-2.0 (Gemma/Qwen weights — check per tag). 100% offline/private. | **#1 Offline Backup & Verifier.** Best picks on 15 GB RAM: **`gemma4:12b`** (`~7.6 GB` download, sharpest intelligence-per-GB & natural Spanish) and **`qwen3:14b`** (strong multilingual instruction-following & JSON tool-calling). For smaller headroom, `qwen3.5:9b` at `Q8_0`. |

> **Architectural Rule:** **Never fall back to `deterministic-fallback` Mad-Libs.** Configure a tiered LLM chain:  
> `Primary: Gemini 3 Flash / 3.1 Flash-Lite (via @google/genai)` → `Secondary: OpenRouter google/gemma-4-31b-it:free` → `Tertiary: Ollama gemma4:12b` → **HARD FAIL** if all 3 are unreachable.

---

## §2. Real Multi-Source Deep Game Research Stack

To eliminate `wikipedia-fallback`, fake `48/3.9` receipts, and invented `48 GB` day-one patches, every claim in `research-dossier.json` must carry a `sourceUrl`, `retrievedAt`, and `verifiedValue`.

| Source / Tool | Repo / Endpoint | Cost / Free Tier & Rate Limits | License | What It Grounds (and 2026 Gotchas) |
| :--- | :--- | :--- | :--- | :--- |
| **RAWG API** | `https://api.rawg.io/api` | **Free:** `20,000 req/month` (non-commercial, visible backlink required). Business: `~$149/mo`. | Proprietary API | Release date, platforms, **real Metacritic score**, genres, tags, screenshots. *Gotcha:* Suggested-game / Twitch / YouTube hooks are paid-only. |
| **IGDB API** *(Twitch)* | `https://api.igdb.com/v4` | **Free** for non-commercial use via Twitch Developer account. **Limit:** `4 req/sec`, `8` concurrent. | Proprietary API | Accurate developer/publisher, DLCs (*The Old Hunters*), release dates, franchises, art/screenshots, aggregated critic ratings. Batch with Apicalypse queries. |
| **Steam WebAPI Reviews** | `https://api.steampowered.com/IUserReviewsService/GetAppReviews/v1/` | **Free** (Steamworks Web API key strongly recommended to avoid anonymous throttling/`null`). | Proprietary API | Real positive vs. negative player sentiment, top memes, performance/bug complaints (`languages=spanish,english`, `filter=all`, `review_type=negative`, `num_per_page=100`). **2026 Gotcha:** Legacy `store.steampowered.com/appreviews/<appid>?json=1` is **deprecated/disabled**. |
| **Fandom MediaWiki API** | `https://<wiki>.fandom.com/api.php?action=parse&format=json` | **Free, no API key.** No hard published read limit; stay polite (`1–2 req/sec`) with custom `User-Agent`. | Public wiki content (CC-BY-SA) | Exact **boss names, NPCs, weapons, zones, mechanics** (e.g., Father Gascoigne, Blood Vials, Rally, Insight, Chalice Dungeons). Eliminates *"0 real Bloodborne terminology"*. |
| **HowLongToBeat Wrappers** | TS: `howlongtobeat-ts` (MIT) · Py: `howlongtobeatpy` (MIT) | **Free** (unofficial wrappers; rate-limit gently). | **MIT** | Real main-story / completionist playtime so the script never invents *"catorce horas"* filler jokes for a 35-hour or 6-hour game. |
| **Crawl4AI** *(vs. Firecrawl)* | `unclecode/crawl4ai` (`87K–89K+` stars) | **Self-hosted: `$0`** (Playwright/Chromium, Docker REST API, BM25 noise stripping → clean Markdown). Managed Crawl4AI Cloud: `1,000 free credits/mo` (`$10/mo` Starter). *(Compare Firecrawl: `1,000 free/mo`, `$19/mo` Hobby, `$99/mo` Standard.)* | **Apache-2.0** *(Firecrawl cloud is proprietary/source-available)* | **Primary scraper** for Metacritic/OpenCritic pages, Digital Foundry articles (30 fps frame-pacing!), patch notes (real `2.69 GB` day-1 patch), and launch-review quotes. |
| **OpenCritic** *(no official API)* | Apify / Piloterr actors or Crawl4AI | No free official API. Third-party actors offer small free tiers (`~5,000` records/mo free on Apify tiers, then `~$1/1K`). | Proprietary / SaaS | Cross-platform critic aggregate fallback when a game is console-exclusive (like *Bloodborne*, absent on Steam!). |
| **Reddit Access** | Official OAuth Data API *(non-commercial)* | Free tier: `100 QPM` OAuth. **2026 Gotcha:** Unauthenticated `.json` URLs are heavily blocked (`403`/`429`), and Reddit stopped accepting new standalone public API requests (shifting to Devvit). | Restricted | Do **not** rely on raw `.json` scraping as a primary dependency. Prefer Steam Reviews + Fandom + Crawl4AI search over forum/Digital Foundry/Eurogamer/Kotaku articles; use Reddit only if you already hold an approved OAuth credential. |

---

## §3. Structured Director Architecture: Shot-by-Shot EDL & Automated QA Gates

### Framework Choice (Matching `muzska-factory`'s TS/Bun Stack)

| Framework | Repo | Language | License | Fit for `muzska-factory` |
| :--- | :--- | :--- | :--- | :--- |
| **Mastra** *(Core)* | `mastra-ai/mastra` | **TypeScript / Node** | **Apache-2.0** core (`ee/` is Enterprise) | **Best primary fit.** `muzska-factory` is *already* a TypeScript/Bun Mastra-inspired workflow! Native Zod schemas, multi-step workflows, RAG, evals, and observability without spinning up a Python microservice for orchestration. |
| **Instructor-JS / Instructor** | `567-labs/instructor-js` · `567-labs/instructor` | TS (Zod) / Python (Pydantic) | **MIT** | **Best lightweight extraction layer.** Validation-error auto-retry loop guarantees 100% schema-valid JSON dossiers and EDLs even from cheaper/local models (`gemma4:12b`, `Flash-Lite`). |
| **PydanticAI** | `pydantic/pydantic-ai` | Python | **MIT** | **Best Python sidecar** if grouping Crawl4AI + `faster-whisper` + fact-checking in one typed Python worker service. Native dependency injection + Gemini/OpenRouter/Ollama switching. |

### Required Pipeline Stages (Replacing `v6` Monolith)

```mermaid
flowchart LR
    A["1. Research Agent\n(RAWG + IGDB + Fandom\n+ Steam + Crawl4AI)"] --> B["2. Format & Thesis Router\n(essay | short_pap |\nlong_pap | dialogue_skit)"]
    B --> C["3. Director / Scriptwriter\n(Shot-by-Shot EDL via Zod\n2-4s beats, Style RAG)"]
    C --> D["4. Fact-Check & Receipt\nVerifier Agent\n(Every claim -> sourceUrl)"]
    D --> E["5. Automated Tetris-Swap\n& Anti-Slop Gate\n(Reject if >=50% generic)"]
    E -->|PASS| F["Render Engine\n(TTS + B-roll + SFX)"]
    E -->|FAIL + diff| C
```

### Target Shot-by-Shot EDL Schema (Every 2–4 Seconds)

Every spoken beat emits an explicit typed record (Zod / Pydantic) — zero recycled `bRollQuery` buckets, zero literal `"BEEP"` in TTS:

```ts
// Core contract for a single 2–4 second beat (never a 22s monologue block)
export interface EdlBeat {
  beatId: string;
  durationSec: number;                 // Target 2.0–4.5 s (essay cold opens may hold 10–30 s)
  voLine: string;                      // Castilian Spanish narration (clean display text)
  ttsText: string;                     // Pronunciation-safe text; NEVER literal "BEEP"
  censorRanges?: { startChar: number; endChar: number; sfx: "bleep-1khz" }[];
  emotionTag: "deadpan" | "sincere" | "whisper" | "exasperated" | "hype" | "scream_clip";
  pauseAfterSec: number;               // Explicit dead-air control (e.g. 0.4s, 1.5s, 3.5s)
  visualSource: {
    kind: "gameplay_clip" | "official_trailer" | "real_screenshot" | "real_quote_clip" | "meme_insert";
    query: string;                     // Hyper-specific: "Bloodborne Father Gascoigne phase 2 transformation"
    screenshotUrl?: string;            // Verified URL from RAWG/IGDB/Fandom/Crawl4AI
    sourceClaimId: string;             // MUST resolve to research-dossier.json claim
  };
  overlay: { type: "none" | "receipt-card" | "punchline-card" | "chapter-banner" | "vision-sidebar"; text?: string };
  musicCue: { trackMood: string; action: "hold" | "switch" | "cut_dead_air" | "duck" };
  sfxCue?: string;
}
```

### Automated QA Gates (Must Block Render on Failure)

1. **Hard Fallback Ban:** Throw immediately if `generationMode !== "llm"` or `sourceEngine === "wikipedia-fallback"`.
2. **Format & Polarity Check:** Compare real critic/user sentiment (e.g., `Metacritic 92/100`) against brief mode. Beloved games default to `essay` (or explicitly framed contrarian `dialogue_skit`), *never* unmotivated *"siniestro total"* roasts.
3. **Fact-Check Verifier Agent:** Verify every numeric receipt (`Metacritic`, `userScore`, `price`, `patchSizeGB`, `playtimeHours`) and quote directly against `research-dossier.json`. Flag dangling pronouns (*"Sin embargo, criticó..."* with no named subject) and self-contradictions (`€60` vs `€69.99`, `48` vs `92`).
4. **Automated Tetris-Swap Test:** Strip `{TITLE}` from each beat and ask a fast verifier (`Gemini 3.1 Flash-Lite` or `gemma4:12b`): *"Could this exact line appear in a review of Tetris, FIFA, or Call of Duty without changing anything else?"*  
   - **Pass threshold:** **≥ 50% of scenes** (and **≥ 70% of punchlines/receipts**) MUST fail the Tetris Swap Test by naming real bosses, mechanics, NPCs, patches, quotes, or verifiable moments.
5. **Anti-Cargo-Cult / Overlay Budget Gate:** Reject drafts containing banned meme corpses (`"Timmy"`, `"Viva Piñata"`, `"tienda de alpargatas"`, `"paella con piña"`) or overlay density exceeding mode caps (`essay`: `≤ 25%`, `short_pap`/`long_pap`: `≤ 45%`, vs `v6`'s `87.5%`).

---

## §4. Anti-Slop Spanish Style Conditioning (Zero Plagiarism, Private Transcripts)

Conditioning an LLM on a creator's voice *without* memorizing catchphrases or leaking private transcripts requires **structural style retrieval**, not verbatim copy-pasting:

| Component | Repo / Tool | License | Cost | Role |
| :--- | :--- | :--- | :--- | :--- |
| **`faster-whisper`** | `SYSTRAN/faster-whisper` | **MIT** | `$0` local (CTranslate2, 4× faster than vanilla Whisper) | Transcribe reference audio locally into timestamped segments (`start`, `end`, `text`). Raw transcripts stay local / `.gitignore`d. |
| **Local Vector Store** | **`sqlite-vec`** (`asg017/sqlite-vec`) or **`LanceDB`** (`lancedb/lancedb`) | **MIT/Apache-2.0** (`sqlite-vec`) · **Apache-2.0** (`LanceDB`) | `$0` local | Store **de-identified cadence/rhythm cards** (sentence length, setup→turn→pause timing, irony pattern, register tags like `essay` vs `pap`), *never* copyrighted quotes or proper nouns from other games. Combine `sqlite-vec` + SQLite `FTS5` in Bun/Node for single-file hybrid search. |
| **Gemini File Search Tool** | `google-genai` (`gemini-embedding-001` / `gemini-embedding-2`) | Proprietary API | Storage & query-time embeddings: **`$0` free**. One-time indexing: **`$0.15 / 1M tokens`**. | Optional cloud RAG for style guidebooks (`MUZSKA89_MASTER_BIBLE.md` distilled rules) + researched game lore docs. Pay only standard LLM tokens on retrieved context. |

**Anti-Plagiarism & Anti-Leak Pattern:**
1. Store **abstracted style descriptors** in the vector DB: `{ mode: "essay", beatPattern: "calm_build -> absurd_real_world_analogy -> deadpan_drop", avgWords: 14, pauseBeforePunchSec: 0.9, forbiddenLiterals: [...] }`.
2. Inject **3–5 dynamic structural few-shots** per act matched by `mode` + `emotionTag` — *not* recycled *BF4*/*GTA V*/*ACM* jokes.
3. Run an **n-gram overlap blocker** against the private transcript corpus: reject any generated line sharing a `≥ 6`-word verbatim span with any source transcript.

---

## §5. Ranked Top 5 Actionable Stack for `muzska-factory`

Ordered by immediate ROI against the `v6` forensics bugs, minimal friction with the existing **Bun + TypeScript** repo, and near-zero cost:

1. **Tiered LLM Brain: `@google/genai` (`Gemini 3.1 Flash-Lite` / `3 Flash`) + OpenRouter `google/gemma-4-31b-it:free` + Ollama `gemma4:12b` (MIT)**  
   *Cost:* `$0` free tier (`$0.25/$1.50` per 1M paid Flash-Lite; one-time `$10` OpenRouter top-up unlocks `1,000 RPD` free).  
   *Why #1:* Immediately kills `deterministic-fallback` and unlocks razor-sharp Castilian Spanish observational comedy + huge context for full dossier grounding. Hard-fail if no LLM responds.

2. **Grounded Multi-Source Research Engine: `RAWG` + `IGDB` + `Fandom MediaWiki API` + `Steam IUserReviewsService` + `howlongtobeat-ts` (MIT) + `Crawl4AI` (Apache-2.0)**  
   *Cost:* `$0` software/free tiers (self-hosted Crawl4AI Docker worker).  
   *Why #2:* Eliminates `wikipedia-fallback`, fake `48/3.9` Metacritic cards, invented `48 GB` patches, and zero-boss/zero-mechanic scripts. Every claim gets a `sourceUrl`.

3. **Mastra Core (Apache-2.0) + `instructor-js` (MIT) Zod Shot-by-Shot EDL Pipeline**  
   *Cost:* `$0` open source.  
   *Why #3:* Native to `muzska-factory`'s existing TypeScript/Bun architecture. Enforces a typed 2–4 s `EdlBeat` schema with unique clip queries, real `screenshotUrl`s, audio-only `censorRanges` (killing spoken `"BEEP"`), explicit `pauseAfterSec`, and `overlay` density budgets.

4. **Automated Verifier & QA Gates (Format Router + Fact-Check Agent + Tetris-Swap Test)**  
   *Cost:* `~$0.001–$0.01`/run on `Gemini 3.1 Flash-Lite` or `$0` on local `gemma4:12b`.  
   *Why #4:* Guarantees *Bloodborne* routes to `essay` (not hostile *Poniendo a Parir*), catches dangling Wikipedia pronouns and self-contradictions (`€60` vs `€69.99`), and blocks any draft where `< 50%` of scenes fail the Tetris Swap Test.

5. **Private Anti-Slop Style RAG: `faster-whisper` (MIT) + `sqlite-vec` (MIT/Apache-2.0) + N-Gram Overlap Blocker** *(optional Gemini File Search for lore)*  
   *Cost:* `$0` local (`$0.15/1M` one-time indexing if using Gemini embeddings).  
   *Why #5:* Captures Muzska89's real pacing, silence, and essay-vs-roast cadence from abstracted structural cards — zero plagiarism, zero leaked private transcripts, zero cargo-culted *"Timmy"* / *"Viva Piñata"* meme corpses.

---

## Key Risks & Mitigations

- **Legacy API traps:** Do **not** call `store.steampowered.com/appreviews` (deprecated) or unauthenticated Reddit `.json` (blocked `403`/`429`). Use `IUserReviewsService/GetAppReviews/v1/` and Fandom/Crawl4AI instead.
- **Free-tier privacy:** Google AI Studio's free tier may use prompts for product improvement (outside EEA/UK). Keep private transcripts local in `sqlite-vec` and send only abstracted style rules.
- **Model ID churn:** Avoid hardcoding deprecated `gemini-2.5-*` or volatile `:free` DeepSeek/Qwen slugs; keep model strings in the registry (`@champion`/`@challenger`) with OpenRouter's `openrouter/free` as the dynamic free fallback.
