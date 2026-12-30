# V6 vs Real Muzska89 — Independent Audio, Voice & Pacing Forensic Audit

> **Auditor:** `forensic-audio` (read-only audit; zero application code modified)
> **Raw artifacts:** `.factory/audit/v6-vs-real/` (gitignored: `audio_metrics.json`, `v6_full.mp3`, `mgs_first3m.mp3`, `fo4_first3m.mp3`, `bb_first3m.mp3`)
> **Files compared:**
> - **OUR V6 render:** `~/Descargas/Bloodborne-Muzska-V6-2Min.mp4` (`145.07 s`, `48 kHz`, AAC stereo)
> - **Real #1:** `~/Vídeos/Muzska89/PONIENDO A PARIR FALLOUT 4.mp4` (`664.18 s`, `44.1 kHz`, AAC stereo)
> - **Real #2:** `~/Vídeos/Muzska89/PONIENDO A PARIR ... METAL GEAR Y KOJIMA.mp4` (`455.95 s`, `44.1 kHz`, AAC stereo)
> - **Real #3:** `~/Vídeos/Muzska89/BLOODBORNE NO ES DIFÍCIL.mp4` (`393.28 s`, `44.1 kHz`, AAC stereo)
> - **Run metadata inspected:** `.factory/runs/20261230070426-bloodborne-ym4c/{render-result.json,media-manifest.json,eval-scorecard.json,quality-gate.json}` and `services/media-engine/src/media_engine/sfx.py`

---

## Executive Verdict

**Our V6 audio does not sound like Muzska89. It does not even sound like a human YouTube video.**
It sounds like a **muffled, mono, flat-reading Spanish TTS bot pasted over pure Python `math.sin()` Flash-game beeps**, stitched together with metronomic `0.26–0.28 s` digital dead-air gaps and **literally reading the word `"BEEP"` aloud** where a censor tone was supposed to go.

The internal self-grader (`eval-scorecard.json`) scored this run **`0.9305` (PASS)** while every objective acoustic measurement and direct side-by-side listening proves a catastrophic authenticity gap.

---

## 1. Objective Acoustic Measurements (`ffmpeg` + Welch PSD FFT)

### 1.1 Loudness, Dynamic Range & True Peak (`ebur128=peak=true`)

| Metric | **OUR V6 (`145 s`)** | **Fallout 4** (full / first `145 s`) | **MGS / Kojima** (full / first `145 s`) | **Bloodborne Real** (full / first `145 s`) |
| --- | ---: | ---: | ---: | ---: |
| **Integrated (`I`)** | **`-14.8 LUFS`** | `-8.9` / `-9.6 LUFS` | `-12.1` / `-12.5 LUFS` | `-14.9` / `-15.6 LUFS` |
| **Loudness Range (`LRA`)** | **`6.3 LU`** | **`12.9` / `19.0 LU`** | **`11.5`** / `7.5 LU` | **`10.0` / `16.2 LU`** |
| `LRA low → high` | `-19.1 → -12.9 LUFS` | `-18.6 → -5.8 LUFS` | `-20.4 → -8.9 LUFS` | `-22.4 → -12.4 LUFS` |
| **True Peak** | **`-0.6 dBFS`** | **`+6.5`** / `+6.5 dBFS` | **`+4.2`** / `+0.6 dBFS` | **`+1.2`** / `+0.5 dBFS` |
| **Momentary `M` (`p10 / p50 / p90 / p99`)** | `-31.6 / -17.8 / -11.8 / -9.3` | `-26.1 / -11.8 / -6.6 / -0.5` | `-25.4 / -14.6 / -9.2 / -5.0` | `-28.3 / -17.0 / -12.0 / -9.2` |
| **Short-Term `S` std dev** | **`2.19 LU`** | **`6.82` / `6.97 LU`** (**3.1×**) | **`4.39` / `3.99 LU`** (**2.0×**) | **`4.42` / `5.73 LU`** (**2.0×**) |
| **Short-Term `S` (`p90 − p10`)** | **`5.4 LU`** | **`13.1` / `16.4 LU`** | **`10.2` / `6.8 LU`** | **`9.5` / `15.7 LU`** |
| **Overall RMS / Crest Factor** | `-18.20 dBFS` / `17.22 dB` | `-13.06 dBFS` / `19.59 dB` | `-16.23 dBFS` / `20.43 dB` | `-18.76 dBFS` / `19.64 dB` |

**Takeaway:** V6 is locked in a narrow `6.3 LU` box (`S_std = 2.19 LU`). Real Muzska89 videos have **2× to 3.1× more short-term dynamic swing** (`S_std = 4.39–6.82 LU`, full `LRA = 10.0–12.9 LU`, opening `145 s` `LRA` up to **`19.0 LU`** in *Fallout 4* and **`16.2 LU`** in *Bloodborne*). In real *Poniendo a Parir*, whisper → desk-slam scream spans ~`30 dB`; in V6, the "scream" (`act4_scene03`) stays flat in the exact same loudness lane.

---

### 1.2 Pacing & Silence Structure (`silencedetect`)

| Metric | **OUR V6 (`145 s`)** | **Fallout 4** (full / first `145 s`) | **MGS / Kojima** (full / first `145 s`) | **Bloodborne Real** (full / first `145 s`) |
| --- | ---: | ---: | ---: | ---: |
| **Pauses (`-32 dB, d ≥ 0.25 s`)** | **`30`** | `32` / `3` | `13` / `9` | `10` / `7` |
| **Pauses / min (`-32 dB`)** | **`12.41 / min`** | `2.89` / `1.24 / min` | `1.71` / `3.72 / min` | `1.53` / `2.90 / min` |
| **Total Silence (`-32 dB`)** | **`15.36 s` (`10.59%`)** | `26.94 s` (`4.06%`) / `3.97%` | `9.76 s` (`2.14%`) / `4.36%` | `5.29 s` (`1.35%`) / `2.66%` |
| **Median / Mean Pause (`-32 dB`)** | `0.381 s` / `0.512 s` | `0.396 s` / `0.842 s` | `0.625 s` / `0.751 s` | `0.360 s` / `0.529 s` |
| **P90 / Max Pause (`-32 dB`)** | `0.843 s` / `1.795 s` | `1.889 s` / **`3.749 s`** | `1.171 s` / `1.730 s` | `0.958 s` / `1.110 s` |
| **Hard Digital Voids (`-40 dB, d ≥ 0.25 s`)** | **`18` (`7.44/min`, `6.79%`)** | `14` (`1.26/min`, `1.97%`) | `8` (`1.05/min`, `1.41%`) | **`0` (`0.00/min`, `0.00%`)** |

**Smoking gun — Robotic Chunk-Stitching Cadence:**
Look at the actual `-40 dB` silence durations inside **OUR V6**:
```text
0.263, 0.259, 0.256, 0.267, 0.274, 0.276, 0.273, 0.280, 0.284 s  ...  (9 near-identical digital voids!)
```
In **real *Bloodborne***, there are **`0` voids below `-40 dB`** across `393.28 s` because gameplay ambience, music beds, room tone, and breaths carry the mix continuously.
In **real *Fallout 4***, pauses are **rare (`1.24–2.89 / min`) and deliberate**: `3.517 s` of tense dead air right before the desk-slamming rage scream, and `3.749 s` for comedic payoff.
In **OUR V6**, we have **`4.3×` to `8.1×` more pauses per minute (`12.41 / min`)** and **`7.8×` higher silence ratio (`10.59%` vs `1.35%`)**, mostly robotic `0.26–0.39 s` gaps inserted mechanically between TTS phrases.

---

### 1.3 Frequency Spectrum Balance & Stereo Image (48 kHz Welch PSD, `n_fft = 4096`)

| Metric | **OUR V6 (`145 s`)** | **Fallout 4** (full / first `145 s`) | **MGS / Kojima** (full / first `145 s`) | **Bloodborne Real** (full / first `145 s`) |
| --- | ---: | ---: | ---: | ---: |
| **Spectral Centroid** | **`635.8 Hz`** | `1,061.4` / `1,259.3 Hz` | `1,174.3` / `1,073.7 Hz` | `1,007.6` / `941.3 Hz` |
| **Rolloff 85%** | **`703.1 Hz`** | `1,511.7` / `1,992.2 Hz` | `1,980.5` / `1,769.5 Hz` | `1,699.2` / `1,640.6 Hz` |
| **Rolloff 95%** | **`1,394.5 Hz`** | `4,183.6` / `4,687.5 Hz` | `4,382.8` / `4,324.2 Hz` | `4,429.7` / `4,546.9 Hz` |
| **Low (`20–250 Hz`)** | **`27.01%`** (`-5.69 dB`) | `12.51%` (`-9.03 dB`) | `11.36%` (`-9.45 dB`) | `22.49%` (`-6.48 dB`) |
| **Low-Mid (`250–500 Hz`)** | **`37.15%`** (`-4.30 dB`) | `23.85%` (`-6.22 dB`) | `20.50%` (`-6.88 dB`) | `26.00%` (`-5.85 dB`) |
| **Mid (`500–2000 Hz`)** | `33.09%` (`-4.80 dB`) | `51.87%` (`-2.85 dB`) | `53.36%` (`-2.73 dB`) | `38.73%` (`-4.12 dB`) |
| **Presence (`2–4 kHz`)** | **`1.08%`** (`-19.67 dB`) | **`6.11%`** (`-12.14 dB`) | **`8.13%`** (`-10.90 dB`) | **`6.37%`** (`-11.96 dB`) |
| **Brilliance (`4–8 kHz`)** | **`0.40%`** (`-24.01 dB`) | **`5.01%`** (`-13.00 dB`) | **`6.14%`** (`-12.12 dB`) | **`5.82%`** (`-12.35 dB`) |
| **Air (`8–20 kHz`)** | `1.28%` (`-18.93 dB`) | `0.64%` (`-21.94 dB`) | `0.51%` (`-22.93 dB`) | `0.59%` (`-22.26 dB`) |
| **Stereo Correlation (`L, R`)** | **`1.0000`** *(dead mono!)* | `0.9729` | `0.9640` | `0.9160` |
| **Side-to-Mid Ratio** | **`-69.17 dB`** | `-18.62 dB` | `-17.37 dB` | `-13.57 dB` |

**Two massive spectral & spatial failures exposed:**
1. **Severe High-Mid Collapse ("Blanket Over the Speaker"):** `95%` of V6's acoustic energy dies below **`1,394.5 Hz`** (vs **`4,184–4,430 Hz`** in real Muzska89 — **3.1× lower**). Presence (`2–4 kHz`) is down **`7.7 to 8.8 dB`** (`5.7×–7.5×` less energy), and brilliance (`4–8 kHz`) is down **`11.0 to 11.9 dB`** (**`12.5×–15.4×` less energy**). Meanwhile, `60–500 Hz` holds **`63.38%`** of all energy (vs `30.53%` in *MGS/Kojima* and `34.91%` in *Fallout 4*), creating muddy, dull, low-mid congestion.
2. **Literal Dead Dual-Mono (`corr = 1.0000`, `side/mid = -69.17 dB`):** Both L and R channels are mathematically identical (`-69.17 dB` side energy = AAC rounding noise only). Real Muzska89 mixes carry **`+50.6 dB` to `+55.6 dB` more stereo width** from real stereo music tracks, game SFX, and cutscene audio.

---

## 2. Direct Listening Notes (Actual Audio Audited)

### 2.1 What I Heard in OUR V6 (`v6_full.mp3`, `00:00–02:25`)
- **`00:00–00:19` (`act1_scene01` — Timmy fable):** Flat, polite narration reading *"Érase una vez un chaval inocente llamado Timmy..."* over sparse, toy-like single-sine electric-piano plinks (`piano-melancholic`). Zero storytelling warmth, zero irony, zero room tone.
- **`00:20–00:36` (`act1_scene02` — `"Va a ser que no"`):** Supposed to be a smash-cut punchline reveal; delivered in the exact same calm voice as the setup. Audio slightly clips/garbles `"Bloodborne"` into `"jablodborne"` (`~00:26`).
- **`00:37–00:53` (`act1_scene03` — Comment receipt):** Flat, unbothered reading of *"Tranquilo, campeón, suelta el teclado..."* — sounds like a customer-service bot reciting sarcasm from a spreadsheet.
- **`00:54–01:11` (`act2_scene01` — `"1 — EL HUMO"`):** Monotone trailer-hype claim (*"cuando los tráilers reventaban los altavoces"*) backed by a flat synthetic brass drone with zero drums, zero impact, zero punch.
- **`01:12–01:40` (`act3_scene05` — Wikipedia splice):** Switches into a **grating 8-bit square-wave arpeggio (`chiptune-arcade`)** that screams "cheap procedural script." TTS **glitches `"magia"` into `"pesajia"`** (`"pociones ligeras, medias, pesadas, pesajia, milagros"`).
- **`01:41–01:51` (`act4_scene01` — `"3 — EL DESPROPÓSITO"`):** Buzzing `tanh`-distorted mono bass chug (`metal-roast`). Zero real guitar, zero percussion, zero energy.
- **`01:51–02:07` (`act4_scene03` — `"QUE HIJOS DE &%=$"`):** **Most embarrassing bug in the video.** The script literally wrote `"QUÉ HIJOS DE... BEEP!"` into `ttsNarration`, so `F5-Spanish` **calmly speaks the word `"BEEP"` aloud** (`"co-ellos-di-beep"`) with zero scream, zero rage, and zero real 1 kHz censor tone masking the profanity!
- **`02:08–02:25` (`act6_scene04` — Outro):** Dead silence (`dead-air`) behind a monotone *"Nivel de imparible, empatado con Viva Piñata"* ending abruptly with zero laugh, zero outro sting, zero emotional resolution.

### 2.2 What I Heard in REAL Muzska89
- **`MGS / Kojima` (`00:00–03:00`):**
  - Immediate recognizable upbeat brass/swing groove (`00:00–00:43`) with lively, winking theatrical pacing.
  - Hard music stop + comedic scream cut (`"¡Hey!"` + explosion boom at `00:44`), instant jump to raw live-action room audio with a friend laughing (`00:49–00:55`).
  - Rapid punchy funk bed (`00:56+`) ducked organically beneath crisp, bright Spanish VO.
  - Real *MGS3* English cutscene audio (`"That's Major Ocelot to you"`, `02:04–02:12`) followed by **Muzska cracking up laughing over it (`02:14–02:16`)**.
  - Slow-motion cigar gag (`02:25–02:45`): pitch-shifted/slowed human groan layered over dramatic synth hits.
  - Authentic Otacon/codec Spanish clip (`02:54`: *"¡Es como uno de mis cómics japoneses!"*).
- **`Fallout 4` (`00:00–02:00`):**
  - Intimate close-mic calm voice over lounge music (`00:00–00:18`), dead-air drop (`~3.5 s`), then **explosive `+6.5 dBFS` clipped desk-slamming rage scream** (`00:22–00:31`: *"¡VETE A TOMAR POR CULO!"*).
  - Instant comedic musical whiplash to **Dion — *"The Wanderer"*** (`00:37–00:50`)!
  - Whispered existential dread (`00:53–01:15`) → fast-forward deadpan corporate brag (`01:20–01:40`) → genuine startled gasp + wheezing laugh break (`01:46–01:55`).
- **`Bloodborne No Es Difícil` (`00:00–02:00`):**
  - **107 seconds of pure atmospheric *Bloodborne* diegetic audio** (footsteps, visceral strikes, beast shrieks, choir, zero VO!) broken by **Hot Chocolate — *"You Sexy Thing"*** disco needle-drops (`00:25`, `00:39`), brief silence-free transitions, and heavy metal/choir stings (`01:28–01:46`).
  - Voice only enters at `01:47`: warm, relaxed, human, smiling through a slight chuckle — zero forced meme shouting.

---

## 3. Root-Cause Code Diagnosis (Why It Sounds "Cutre / IA-Made")

| Symptom | Exact Root Cause Verified in Repo/Run |
| --- | --- |
| **1. Toy MIDI / Flash-game BGM** | `services/media-engine/src/media_engine/sfx.py` (`generate_music_bed_for_mood`, lines `404–532`) synthesizes every mood (`piano-melancholic`, `chiptune-arcade`, `epic-brass`, `swing-jazz`, `metal-roast`, `salsa-ironic`) with pure Python `math.sin()`, `math.tanh()`, and square-wave loops written via `_write_stereo_wav(output_path, samples)` — **no real instruments, no drums, no stereo, no licensed/meme tracks**. |
| **2. Zero vocal acting / flat monotone** | `media-manifest.json` feeds `f5-spanish` a **single polite, neutral reference clip** (`~/.local/share/muzska-factory/voices/user/ref_es_f5_best.wav`, text: *"Hola, buenos días. Mi nombre es Miguel González Álvarez y estoy grabando este vídeo, o bueno, este audio mejor dicho."*). Without emotion-tagged multi-reference clips (`whisper`, `deadpan`, `mock_hype`, `laugh_break`, `scream_clip`, `sincere`), zero-shot cloning can only output one polite voice. |
| **3. Spoken `"BEEP"` & TTS glitches** | `media-manifest.json` (`act4_scene03`) literally passes `ttsNarration: "...QUÉ HIJOS DE... BEEP!"` to F5-Spanish, plus fragile phonetic hacks (`"internét"`, `"tréilers"`), while `act3_scene05` mispronounces `"magia"` as `"pesajia"`. No post-synthesis phoneme/profanity-beep splice exists. |
| **4. Robotic gaps & zero ambience** | `pauseRemoverBackend: "ffmpeg-silenceremove"` leaves 18 hard voids (`-40 dB`, clustered at `0.256–0.284 s`) with zero diegetic game audio bed, zero room tone, and zero intentional comedic `[beat:Xs]` timing. |
| **5. Dull, muddy mono mastering** | Final mix is dual-mono (`corr = 1.0000`, `side/mid = -69.17 dB`), `95%` rolled off at `1.39 kHz` (missing `~8–12 dB` across `2–8 kHz`), with `63.4%` energy piled into `60–500 Hz` and `S_std = 2.19 LU` flat dynamics. |

---

## 4. Top 5 Brutal Audio/Voice Gaps (Quantified Summary)

1. **Procedural Python `math.sin()` BGM vs real iconic music & game audio:** V6 uses dual-mono `math.sin()`/`tanh()` square waves (`sfx.py:404–532`) instead of real stereo music tracks, diegetic *Bloodborne* audio, and recognizable meme cues.
2. **Severe spectral dullness & dead mono (`corr = 1.0000`):** Centroid **`635.8 Hz`** vs **`1,007.6–1,174.3 Hz`**; `95%` rolloff **`1,394.5 Hz`** vs **`4,183.6–4,429.7 Hz`**; `2–4 kHz` presence **`1.08%`** vs **`6.11–8.13%`** (**`5.7×–7.5×` weaker**); `4–8 kHz` brilliance **`0.40%`** vs **`5.01–6.14%`** (**`12.5×–15.4×` weaker**); `side/mid = -69.17 dB` vs **`-18.62` to `-13.57 dB`** (**`50.6–55.6 dB` less stereo width**).
3. **Flat dynamics (`LRA = 6.3 LU`, `S_std = 2.19 LU`):** Real Muzska89 hits **`LRA = 10.0–12.9 LU`** (opening `145 s`: up to **`19.0 LU`** in *Fallout 4* and **`16.2 LU`** in *Bloodborne*) and **`S_std = 4.39–6.82 LU`** (**`2.0×–3.1×` more dynamic**), with aggressive human peaks (`+1.2` to `+6.5 dBFS` original vs `-0.6 dBFS` tame V6).
4. **Monotone `F5-Spanish` prosody + spoken `"BEEP"` bug:** Single polite greeting reference WAV renders every emotion identically; `act4_scene03` literally speaks `"BEEP"` aloud instead of overlaying a real 1 kHz censor tone; `act3_scene05` glitches `"magia"` → `"pesajia"`.
5. **Robotic silence cadence (`12.41 pauses/min`, `10.59%` silence):** **`4.3×–8.1×` more pauses/min** and **`7.8×` more silence** than real *Bloodborne* (`1.53/min`, `1.35%`, **`0` voids at `-40 dB`** vs V6's **`18` voids / `6.79%`** clustered tightly at `0.256–0.284 s`).

---

## 5. Minimum Requirements to Stop Sounding "Cutre / IA-Made"

1. **Delete procedural `math.sin()` BGM for real renders.** Use a real curated stereo royalty-free/meme/OST audio cue library (real drums, bass, brass, salsa, funk, classical, melancholic piano) + subtle stereo diegetic gameplay audio bed underneath VO so `-40 dB` dead voids drop to **`0–1%`**.
2. **Multi-emotion TTS routing (minimum 5–6 distinct reference WAVs):** Separate reference audio clips for `deadpan`, `whisper`, `mock_hype`, `laugh_break`, `scream_clip`, and `sincere`, plus explicit human/real-audio SFX splicing for censor beeps (`1 kHz` tone replacing muted syllable — **never** `"BEEP"` in `ttsNarration`!).
3. **Fix VO EQ, de-mud & stereo mastering:** High-pass VO at `~85 Hz`, cut `-3 dB` around `250–400 Hz` mud, boost `+3–5 dB` presence shelf (`2.5–6 kHz`), add light soft-clip saturation on scream cues, and mix stereo music/game beds so **`side/mid` lands around `-18 to -13 dB`** and **centroid rises to `950–1,200 Hz`**.
4. **Target real Muzska89 dynamic & pause envelopes:** Preserve whisper→scream **`LRA = 10–13 LU`** (`S_std ≥ 4.0 LU`) and drop robotic `0.26–0.28 s` stitching gaps down to **`1.5–3.7 pauses/min`**, reserving **`1.5–3.5 s`** pauses exclusively for deliberate comedic beats.
5. **Kill the fake audio blind-spot in `eval-scorecard.json`:** Add hard post-render acoustic QA gates checking `centroid ≥ 850 Hz`, `2–4 kHz presence ≥ 4%`, `LRA ≥ 8.5 LU`, `stereo_corr ≤ 0.985`, `silence_ratio_(-40dB) ≤ 2.5%`, and TTS-literal-token leak detection (`"BEEP"`, `"SFX"`).
