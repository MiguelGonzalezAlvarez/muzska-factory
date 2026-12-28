# Muzska89 — "Poniendo a Parir" Style DNA

This document codifies the editorial, comedic, rhythmic, and visual DNA of **Muzska89**'s iconic Spanish video essay / roast series ***"Poniendo a Parir"*** (reference: `https://www.youtube.com/watch?v=1vQuHvXX550`, plus canonical entries such as *Dark Souls*, *The Order: 1886*, *Fallout 4*, and *Battlefield 4*).

Machine-readable baseline preset: [`registry/presets/muzska_v1.json`](../registry/presets/muzska_v1.json).

---

## 1. Voice & Persona

- **Language:** Castilian Spanish (`es-ES`), colloquial, direct, and expressive.
- **Persona:** An exasperated veteran critic who genuinely loves good craft (atmosphere, tight mechanics, honest writing) and is driven to theatrical madness by corporate hype, lazy design, and hand-holding.
- **Core Contrast:** The magic of Muzska89 is **not** random shouting — it is **sharp, literate analysis disguised inside juvenile chaos and biting irony**.
- **Anti-Slop Rule:** Never use generic AI transitions (*"En conclusión"*, *"En el mundo actual"*, *"Sin lugar a dudas"*, *"Cabe destacar que"*, *"Una montaña rusa de emociones"*). Every transition must feel spoken, opinionated, and punchy.

---

## 2. Structural Blueprint (>= 12 Minutes / >= 720s)

At ~165 words per minute (post `auto-editor` pause removal), a **12–15 minute** video requires **~2,000–2,500 spoken words** distributed across 6 tightly paced acts:

| Act | ID | % of Runtime | Target Time (12–14m) | Purpose & Required Beats |
| --- | --- | --- | --- | --- |
| 1 | `cold-open-hook` | 10% | ~1m 20s | Abrupt provocative hook, **"PONIENDO A PARIR: <TITLE>"** title card slam, plant running gag #1. |
| 2 | `hype-vs-reality` | 18% | ~2m 20s | Trailer/PR promises vs. actual launch reality; sarcastic popup contrast. |
| 3 | `core-dissection` | 30% | ~4m 00s | Surgical breakdown of gameplay loops / plot / pacing / AI / level design; genre benchmark comparison. |
| 4 | `absurdity-rant-peak` | 22% | ~3m 00s | Escalating rant on the most egregious flaws & controversies; rapid cuts + fourth-wall break. |
| 5 | `gag-callback-montage` | 10% | ~1m 20s | Fair acknowledgment of what actually works, community memes, and Act 1 callback payoff. |
| 6 | `verdict-troll-score` | 10% | ~1m 20s | Honest bottom-line verdict, absurd non-numeric troll scorecard, abrupt smash-to-black outro. |

---

## 3. Comedic Mechanics

1. **Hype vs. Reality Smash-Cut:** Praise a marketing buzzword with dripping sarcasm, then hard-cut to footage showing the exact opposite.
2. **Absurdist Escalation:** Blow a minor logical or mechanical inconsistency into an apocalyptic parody.
3. **The Gold-Standard Stick:** Contrast lazy modern hand-holding against respected classics (*Dark Souls*, *Bloodborne*, or genre equivalents for movies/series).
4. **Self-Deprecation & Fourth-Wall Breaks:** Joke about the narrator's own obsession, the editing timeline, or why the script is still going.
5. **Running Callbacks:** Reference an Act 1 joke during Act 4 and the final scorecard.

---

## 4. Editing, Pacing & Visual Gags

- **Zero Dead Air:** Strip pauses longer than `220ms` via `auto-editor` so delivery feels relentless and snappy.
- **Visual Cue Density:** At least **1 visual cue or HyperFrames overlay every 15–18 seconds** — never leave raw gameplay/trailers running unedited for minutes.
- **HyperFrames Overlays:**
  - `title-card`: Gritty bold `"PONIENDO A PARIR: <TITLE>"` intro banner.
  - `chapter-banner`: Act transition card with punchy subtitle.
  - `sarcastic-popup`: High-contrast yellow/white impact text with `shake` or `pop` animation.
  - `callback-meme`: Visual callout tying back to earlier jokes or community lore.
  - `scorecard`: Absurd troll rating card (e.g., `"6.5 hitboxes fantasmas de 10"`).
- **Audio & Captions:**
  - `WhisperX` word-level synced `.ass`/`.srt` captions highlighting comedic punchlines.
  - Background music ducked to `-18 dB` under voiceover, normalized to `-14 LUFS` for YouTube.
