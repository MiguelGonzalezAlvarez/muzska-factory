# R&D Report — Voice, Emotion Cloning, Cloud GPU & Vocal Mastering (`rnd-voice`)

> **Author:** `rnd-voice` (read-only R&D; zero application code modified)  
> **Grounded in:** [`docs/muzska-study/v6-vs-real-audio-forensics.md`](../muzska-study/v6-vs-real-audio-forensics.md)  
> **Host constraint:** 8 CPU cores, 15 GB RAM, **no local NVIDIA GPU**  
> **Reference target:** 13-minute Castilian Spanish (`es-ES`) YouTube video essay (~1,800–2,000 words ≈ **11,500–13,000 characters**)

---

## Executive Diagnosis: Exact Voice Gaps to Solve

Every tool below is evaluated against the forensic gaps measured on `Bloodborne-Muzska-V6-2Min.mp4` vs real Muzska89 (*Fallout 4*, *MGS/Kojima*, *Bloodborne No Es Difícil*):

| Forensic Failure | V6 Measured | Real Muzska89 Target | Primary Root Cause |
| --- | ---: | ---: | --- |
| **Flat / monotone acting** | `LRA 6.3 LU`, `S_std 2.19 LU` | **`LRA 10.0–12.9 LU`** (opening 145 s up to **`19.0 LU`**), **`S_std 4.39–6.97 LU`** | Single polite neutral reference clip (`ref_es_f5_best.wav`) fed to `F5-Spanish` for every emotion |
| **Spectral dullness ("blanket")** | Centroid **`635.8 Hz`**, 95% rolloff **`1,394.5 Hz`**, `2–4 kHz` **`1.08%`**, `4–8 kHz` **`0.40%`** | Centroid **`1,007.6–1,174.3 Hz`**, 95% rolloff **`4,183.6–4,429.7 Hz`**, `2–4 kHz` **`6.11–8.13%`**, `4–8 kHz` **`5.01–6.14%`** | Raw TTS output lacking `2–8 kHz` presence/air + `63.4%` energy piled in `60–500 Hz` |
| **Dead dual-mono image** | `corr = 1.0000`, `side/mid = -69.17 dB` | `corr = 0.9160–0.9729`, **`side/mid = -18.62` to `-13.57 dB`** | Mono VO + mono procedural `math.sin()` BGM (addressed separately in BGM R&D, plus stereo mastering here) |
| **Robotic silence cadence** | **`12.41 pauses/min`** (`10.59%`), **`18` voids at `-40 dB`** clustered `0.256–0.284 s` | **`1.53–2.89 pauses/min`** (`1.35–4.06%`), **`0` voids at `-40 dB`** in *Bloodborne* | `ffmpeg-silenceremove` + phrase-level TTS chunk stitching without room tone or intentional `[beat:Xs]` |
| **`es-ES` glitches & literal tokens** | Speaks `"BEEP"` aloud; `"magia"` → `"pesajia"`; `"Bloodborne"` → `"jablodborne"` | Clean Castilian `es-ES` + real `1 kHz` censor tone over muted syllable | No TTS text sanitizer / profanity-beep splicer; fragile phonetic hacks (`"internét"`, `"tréilers"`) |
| **Slow CPU inference** | Minutes per short clip on 8-core CPU | Batch 13-min render in `< 3–5 min` | Zero-shot diffusion/AR models run poorly without CUDA |

---

## 1. Timbre Conversion Game-Changer: RVC v2 / Applio

**Why this matters:** Pure TTS models struggle to jump from **whisper → deadpan sarcasm → desk-slamming rage scream → wheezing laugh** in the same cloned voice without breaking accent or identity. **RVC v2 / Applio decouples *acting* from *timbre*:** you feed ANY expressive source audio (either an expressive cloud TTS like ElevenLabs v3, a cheap Spanish TTS with extreme prosody, or **the user's own quick phone/mic recording** of a 2-second scream/laugh) into the user's RVC v2 model, and RVC converts the timbre while **preserving pitch contour, cadence, breaths, laughs, and screams**.

### Evaluation: `IAHispano/Applio` (RVC v2 / v3 Ecosystem)
- **GitHub:** `https://github.com/IAHispano/Applio` (website: `https://applio.org`)
- **License:** **MIT License** (code) + project Terms of Use prohibiting non-consensual impersonation / malicious deepfakes.
- **Spanish (`es-ES`) quality:** Built by **IA Hispano**; inherits exact phonetic pronunciation (including Castilian `c/z` distinción, `rr`, and slang) from the **source audio**, eliminating LatAm drift as long as the source speaker or TTS is `es-ES`.
- **Emotion fidelity:** **Highest of all local approaches** — RVC v2 changes *who* speaks, not *how* they act. With `RMVPE` pitch extraction, screams, whispers, sarcastic drawls, and chuckles transfer cleanly.
- **Built-in TTS pipeline:** Supports chaining TTS engines (e.g., Edge TTS) or audio-to-audio conversion directly through a custom `.pth` + `.index` model.
- **Compute & Speed:**
  - **Local CPU (8 cores, 15 GB RAM):** Inference takes roughly **~5–30 s per 1 minute of audio** (faster with `rmvpe` on shorter chunks, slower with `crepe`). **Totally viable locally** for inference of a 13-minute video (~1.5–6 min total)!
  - **Training (one-time per user voice):** On an **NVIDIA T4 (16 GB VRAM)** (free Colab/Kaggle), a clean **10-minute dataset at 200 epochs** trains in **~30–60 minutes** (batch size 4–8). A 30-min dataset takes 2–4 hours on T4.
- **Verdict:** **MUST-HAVE** in any serious local/hybrid stack, especially for **scream cues, laugh breaks, and keeping consistent user timbre across mixed sources**.

---

## 2. Open-Weight Expressive TTS Models (2026 Comparison)

| Model | Repo / Weights | License | `es-ES` Quality | Emotion / Prosody Controls | CPU (8c, no GPU) | GPU VRAM & Speed | Verdict for `muzska-factory` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **F5-Spanish** *(current)* | [`jpgallegoar/Spanish-F5`](https://github.com/jpgallegoar/Spanish-F5) (`jpgallegoar/F5-Spanish`) | Open-source (check repo/HF card) | **Good** (218 h incl. VoxPopuli Peninsular Spanish + TEDx + LatAm crowdsourced — **risk of LatAm drift** unless prompt is strictly `es-ES`) | **Zero-shot reference cloning ONLY** (no inline tags); supports multi-style `.toml` scripts | Very slow (minutes per clip) | Fast (`RTF ~0.15`, ~6.7× RT on GPU) | **Keep only if upgraded to multi-ref emotion routing** (`ref_calm.wav`, `ref_whisper.wav`, `ref_sarcasm.wav`, `ref_scream.wav`, `ref_laugh.wav`) + GPU |
| **Chatterbox Multilingual** | [`resemble-ai/chatterbox`](https://github.com/resemble-ai/chatterbox) (`ResembleAI/Chatterbox-Multilingual-es-es`) | **MIT License** *(archived research project; Multilingual V3 final major release w/ PerTh watermark)* | **Very Good** with dedicated **`es-es`** single-language pack (reduces LatAm drift) | **`exaggeration` scalar** (default `0.5`, experimental `0.25–2.0`). *Caveat:* GitHub Issue #355 noted weak scaling on early multilingual V1/V2; V3 stabilized expressiveness | Too slow for batch 13-min renders | ~6–8 GB min (10+ GB rec) | **Strong open-source candidate** for Castilian `es-ES` baseline + exaggeration dial, **test V3 `es-es` on Modal/Colab** before adopting |
| **OpenAudio S1 / Fish Speech** | [`fishaudio/fish-speech`](https://github.com/fishaudio/fish-speech) (`s1-mini`, S2/S3 line) | **Restrictive:** `CC-BY-NC-SA-4.0` (`s1-mini`) / Fish Audio Research License (**non-commercial** self-hosted unless licensed) | **Strong** phoneme-free multilingual Spanish (native `ñ`, `á/é/í/ó/ú`, `¿/¡`) | **Inline natural-language tags:** S1 `(whispering)`, `(angry)`, `(shouting)`, `(laughing)`, `(chuckling)`, `(sighing)`; newer S2/S3 use `[whisper]`, `[angry]`, `[laughing]` | Too slow for batch | ~4B S1 class needs GPU (`8–16+ GB` depending on quantization/version); S2/S3 API avoids local VRAM | **Best inline tag grammar**, *but* non-commercial license blocks monetized YouTube self-hosting without paid Fish Audio API/license |
| **Zonos (v0.1 / Zonos-3-Mini)** | [`Zyphra/Zonos`](https://github.com/Zyphra/Zonos), [`Zyphra/ZONOS3-Mini`](https://github.com/Zyphra/ZONOS3-Mini) | **Apache 2.0** *(MIT on select components — commercial-safe)* | **Good** multilingual Spanish (large multi-hundred-k-hour corpus), though **not `es-ES`-specialized** | **8D emotion vectors** (happiness, sadness, anger, fear, disgust, surprise) + **pitch & speaking rate control** + 2–30 s zero-shot cloning | Sluggish (<1× RT on desktop CPU) | **6–8 GB min / 10–24 GB rec**; **~2–4× RT on RTX 4090**, ~1–2× RT on RTX 4060 | **Best commercial-safe open-weight emotion vector control**, great for controlled sarcasm/anger sweeps if run on GPU |
| **Orpheus TTS** | [`canopyai/Orpheus-TTS`](https://github.com/canopyai/Orpheus-TTS) (`canopylabs/orpheus-3b-0.1-ft`) | Open weights (review repo/HF card terms for commercial & impersonation limits) | Primarily English-strong base; Spanish needs verification/community fine-tune | Inline emotional tags (happiness, fear, sadness, anger) + empathetic Llama-based Speech-LLM prosody | Impractical on CPU | Needs NVIDIA GPU (~8–16 GB VRAM) | **Skip as primary `es-ES` engine** for now; Zonos & Chatterbox `es-es` are stronger out of the box for Spanish |

### Key Tactical Takeaway on `F5-Spanish` Multi-Reference Routing
If staying on `F5-Spanish` temporarily (zero migration cost), the **single biggest immediate win** is replacing the lone polite greeting (`ref_es_f5_best.wav`) with **5–6 emotion-matched, clean Castilian `es-ES` reference WAVs** (6–12 s each, exact transcript verified):
- `ref_deadpan.wav` (dry ironic pacing)
- `ref_whisper.wav` (intimate close-mic dread/setup)
- `ref_mock_hype.wav` (theatrical corporate/trailer sarcasm)
- `ref_anger.wav` (high-energy projected rant)
- `ref_laugh_break.wav` (smiling/chuckling delivery)
- `ref_sincere.wav` (warm grounded outro)

Even with multi-ref routing, `F5-Spanish` **cannot** synthesize reliable clipped desk-slam screams or wheezing laughs — route those cues to **RVC v2 (over real human/actor cue)** or **ElevenLabs v3**.

---

## 3. Cloud & Hybrid TTS / Voice Cloning APIs (Cost for a 13-Min Video)

Assumptions: 13-min Spanish video essay ≈ **12,000 characters** (mid-point of 11,500–13,000 chars), plus ~20% retake margin ≈ **14,400 chars** if iterating once.

| Platform | Model | `es-ES` & Acting Quality | Voice Cloning | Inline Emotion Control | Est. Cost / 13-Min Video (12k chars) | Practical Entry Tier |
| --- | --- | --- | --- | --- | ---: | --- |
| **ElevenLabs** | **Eleven v3** (Standard) / **Flash / Conversational** | **Best-in-class** for Castilian `es-ES` + human acting | **IVC** (10 s audio, Starter+) · **PVC** (30+ min, Creator+) | **Audio tags:** `[whispers]`, `[laughs]`, `[chuckles]`, `[laughs harder]`, `[shouts]`, `[sighs]`, `[gasps]`, `[excited]`, `[tired]`, `[nervous]`, `[pause]` | **~$0.96** API list (`$0.08/1k` chars) · **~$0.48** Flash (`$0.04/1k`) · Plan-effective: **`$2.04–$3.60`** | **Starter $6/mo** (30k chars ≈ 2 videos) · **Creator $22/mo** (121k chars ≈ **10 videos** + PVC) |
| **Cartesia** | **Sonic-3.6** | Very good multilingual Spanish, optimized for **<90 ms latency** (less theatrical than ElevenLabs v3) | Instant (10 s, Pro+) · Pro (30+ min, Startup+) | Speed/emotion API parameters (better for live agents than comedic essays) | **~$0.60** effective on Pro (`$5 / 100k chars` = 133 min!) | **Pro $5/mo** (100k credits ≈ **8–10 videos**) |
| **Fish Audio API** | **S3-Pro** (Commercial API) | Very strong Spanish + expressive acting, phoneme-free | Instant clone via short `reference.wav` | **Bracket tags:** `[whisper]`, `[angry]`, `[laughter]`, `[sigh]` | **~$0.98** effective on Plus (`1,250 credits/min` × 13 min = 16,250 cr out of 250k cr for $15) | **Plus $15/mo** (250k credits ≈ **15 videos**) |
| **Google Gemini TTS** | **Gemini Flash TTS** (Developer API / Vertex AI) | Native LLM-driven prosody; strong Spanish promptability | Voice design / replication (Preview/GA in Vertex AI / Agent Studio) | Natural-language **director prompts** for tone, style, pacing | Token-based (competitive with Batch API **50% off**; free tier in AI Studio for testing) | Free tier (prototyping) → Pay-as-you-go tokens |

**Takeaway:** For a **13-minute video essay**, **ElevenLabs v3 (`~$0.96–$2.20/video`)** and **Fish Audio API (`~$0.98/video`)** are shockingly cheap compared to fighting 8-core CPU inference — and **you only need ElevenLabs v3 for the hero acting or full VO**, optionally passing through RVC v2 if you want the exact custom timbre trained on your own voice.

---

## 4. Free / Cheap Cloud GPU Options (Solving the No-NVIDIA-GPU Constraint)

| Platform | Free Tier | GPU Hardware | Billing / On-Demand Rate | Best Use in `muzska-factory` |
| --- | --- | --- | --- | --- |
| **Modal** | **`$30/mo` free compute** (Starter, card on file) | **T4, L4, H100, B200** | **Per-second, scale-to-zero:** T4 **`~$0.54/hr`** (`$0.00015/s`), L4 **`~$0.80/hr`**. *Watch:* region pinning adds `1.15–1.75×` | **#1 production backend for open-weight TTS** (Chatterbox V3 / Zonos / F5-Spanish). A 13-min render (~2–3 min on T4/L4) costs **`$0.02–$0.04`**, completely covered by the $30/mo free credit (**~750–1,500 renders/mo free!**) |
| **Kaggle Notebooks** | **30 GPU hrs/week free** (phone-verified) | **Dual T4 (`2× 16 GB VRAM`)** | **`$0/hr`** (max 12 h/session; *no* public inference APIs allowed per ToS) | **Best free machine for one-time RVC v2 voice training** (30–60 min on T4 = 0.5–1 hr of weekly quota!) |
| **Google Colab** | Free dynamic tier (T4, no guaranteed quota) | **T4** (free) · **L4 / A100** (Pro `$9.99/mo`) | `$0` free · ~$10–$12 per 100 compute units | Easy backup notebook for RVC v2 training or testing Chatterbox/Zonos |
| **RunPod** | None | **RTX 3090/4090, T4, L4, A100, H100** | **RTX 3090/4090 ~$0.22–$0.89/hr**, T4/L4 ~$0.40–$0.50/hr, persistent storage ~$0.07/GB/mo | Best fallback if exceeding Modal credits or running heavy batch jobs |

---

## 5. Vocal Post-Processing, Mastering & Acoustic QA Libraries

Even a **great** TTS or RVC voice will fail the forensic audit if dumped raw into the mix. To move from V6's **`635.8 Hz` centroid / `-24 dB` brilliance / `6.3 LU` LRA / `-69.17 dB` mono** to real Muzska89 (**`1,008–1,174 Hz` centroid / `-12 dB` brilliance / `10–13 LU` LRA / `-18 to -13 dB` side/mid**):

| Tool | Repo | License | Role in `muzska-factory` |
| --- | --- | --- | --- |
| **Pedalboard** | [`spotify/pedalboard`](https://github.com/spotify/pedalboard) | **GPLv3** *(copyleft — fine for internal pipeline/CLI, note if redistributing closed source)* | **Best Python vocal chain engine** (C++/JUCE speed, up to 300× faster than `pysox`; supports HighPass, LowShelf, Peak/HighShelf EQ, Compressor, Distortion/Soft-Clip, Limiter, and VST3 plugins) |
| **pyloudnorm** | [`csteinmetz1/pyloudnorm`](https://github.com/csteinmetz1/pyloudnorm) | **MIT License** | Lightweight ITU-R BS.1770-4 loudness measurement & normalization (`I`, `LRA`, peak checks) for automated post-render QA gates |
| **Matchering** | [`sergree/matchering`](https://github.com/sergree/matchering) | **GPLv3** | Automated **reference-track mastering** (matches RMS, EQ curve, peak, stereo width to a target reference WAV). *Caution:* do **not** apply blindly over whole mix if it crushes `LRA` — best used lightly on **VO stem** matched to a clean broadcast-bright voice reference |
| **FFmpeg DSP filters** | Built into existing `ffmpeg` | LGPL/GPL (already installed) | Zero-dependency mastering & exciter fallback: `highpass`, `equalizer` (de-mud `250–400 Hz`), `highshelf` (`2.5–6 kHz` presence), **`aexciter`** (harmonic brightness in `2–8 kHz`!), `acompressor` (gentle glue only — preserve `LRA`!), `alimiter` (ceiling `-1.0 dBTP` or controlled soft-clip on screams) |
| **SoX / PySoX** | `pysox` | MIT wrapper / GPL SoX | Legacy CLI effects — largely superseded by `pedalboard` + `ffmpeg` |

### Recommended Concrete VO Mastering Chain (Fixing `635.8 Hz` → `950–1,200 Hz`)
1. **High-pass filter:** `85 Hz` (`12 dB/oct`) — clears sub-bass rumble.
2. **De-mud cut:** `-3.0 dB` to `-4.0 dB` peaking EQ at **`320 Hz` (`Q = 1.2`)** — cuts V6's `63.4%` energy pileup in `60–500 Hz`.
3. **Presence boost:** `+3.5 dB` to `+4.5 dB` peaking/shelf EQ centered at **`3.2 kHz`** — directly attacks V6's **`-7.7 to -8.8 dB`** deficit in `2–4 kHz`.
4. **Brilliance & harmonic exciter:** `+3.5 dB` high-shelf at **`6.0 kHz`** + subtle **`aexciter`** (drive ~`2–3`, freq `3500 Hz`, blend ~`10–15%`) — restores missing `4–8 kHz` air/bite without harsh sibilance (pair with gentle de-esser at `6.5–8 kHz` if needed).
5. **Emotion-aware dynamics (NO flat brickwall!):**
   - Light leveling compressor (`ratio 2.5:1`, slow attack `20 ms`, release `120 ms`) on *calm/deadpan* stems only.
   - **Zero heavy compression on scream cues** — apply light `tanh`/soft-clip saturation + `+3–6 dB` makeup gain so real scream→whisper swings hit **`LRA 10–13 LU`** (`S_std ≥ 4.0 LU`).
6. **Continuous stereo bed (eliminates `-40 dB` dead voids):** Layer subtle stereo room tone / game ambience underneath VO so hard voids drop from `18` (`6.79%`) to **`0–1%`**, and real stereo BGM brings `side/mid` into **`-18 to -13 dB`**.

---

## 6. Eliminating `"BEEP"`, `"pesajia"`, and Robotic Stitching Bugs

Before synthesis ever hits a TTS or RVC engine:
1. **Script / TTS Sanitizer (hard pre-flight gate):** Regex-strip or route inline stage tokens (`"BEEP"`, `"[SFX]"`, `"*risa*"`, `"&%=$"`) **out of `ttsNarration`**.
2. **Real Profanity Censor-Tone Splicer:** Emit a placeholder span (e.g., `censor_word: "puta"`), synthesize or time-align the phrase, mute the target word's timestamp window (`±30 ms` fade), and overlay a **real stereo `1,000 Hz` sine censor tone at `-6 dBFS`** — never pass `"BEEP"` as spoken text.
3. **Pronunciation Dictionary (`es-ES`):** Replace fragile manual accent hacks (`"internét"`, `"tréilers"`) with an explicit engine-aware lexicon tested against known failures (`"Bloodborne"`, `"magia"`, `"DLC"`, `"PS4"`).
4. **Post-Synthesis ASR Verification Gate:** Run a fast Whisper-tiny/base check on each synthesized chunk; auto-retry if WER spikes (catches `"magia" → "pesajia"` and `"Bloodborne" → "jablodborne"` automatically before rendering).
5. **Deliberate Pacing:** Disable metronomic `0.26–0.28 s` stitching gaps; keep **`1.5–3.7 pauses/min`** normally and inject explicit `[beat:1.5s]`–`[beat:3.5s]` silences *only* for comedic/rage setups.

---

## 7. Ranked Top 3 Actionable Stacks for `muzska-factory`

### 🥇 #1 — Best Acting & Lowest Effort (**Hybrid Cloud + Local Mastering**)
**ElevenLabs v3 (`es-ES` + `[whispers]`/`[laughs]`/`[shouts]`) → *(optional)* Local Applio RVC v2 (user timbre) → `pedalboard`/`ffmpeg` VO mastering + censor-tone splicer**
- **Est. Cost:** **`~$0.96–$2.20` per 13-min video** (`$22/mo` Creator plan covers ~10 videos + PVC).
- **Why #1:** Immediately solves **every single voice gap** — theatrical whisper→rage→laugh acting, native Castilian `es-ES` fidelity, zero local GPU dependency, `< 2 min` total generation time. Optional RVC v2 pass (on CPU in ~3–5 min) locks in the user's exact cloned voice even on screams.
- **Trade-off:** Monthly API cost; requires internet and ElevenLabs API key.

### 🥈 #2 — Best Free / Open-Source Stack (**Serverless GPU + RVC v2**)
**Modal (`$30/mo` free T4/L4 credit) running Chatterbox Multilingual V3 (`es-es` pack) *or* Zonos v0.1 (Apache 2.0, 8D emotion vectors) → Local Applio RVC v2 (trained free on Kaggle dual-T4) → `pedalboard`/`ffmpeg` VO mastering**
- **Est. Cost:** **`$0.00/mo` effective** (`~$0.02–$0.04` per 13-min video drawn from Modal's $30/mo free tier; Kaggle T4 training is $0).
- **Why #2:** 100% open-source, commercial-safe licenses (MIT for Chatterbox & Applio, Apache 2.0 for Zonos), **10×–30× faster than 8-core CPU**, real `es-ES` accent control + emotion vectors/exaggeration, plus user-voice timbre lock via RVC v2.
- **Trade-off:** Higher setup effort (Modal function + one-time Kaggle RVC v2 training); extreme laughs/desk-slam screams still benefit from 3–5 short real user-recorded reaction clips spliced in.

### 🥉 #3 — Fastest Drop-In Upgrade to Existing Pipeline (**Zero-Migration Bridge**)
**Existing `F5-Spanish` moved to Modal T4 + 6 distinct `es-ES` emotion reference WAVs (`deadpan`, `whisper`, `mock_hype`, `anger`, `laugh_break`, `sincere`) + `ffmpeg` EQ/`aexciter` chain + pre-TTS `"BEEP"` splicer**
- **Est. Cost:** **`$0.00/mo`** (covered by Modal $30/mo free tier).
- **Why #3:** Smallest diff to current `muzska-factory` code — immediately eliminates slow CPU wait times, `"BEEP"` spoken bugs, `"Blanket"` `635 Hz` dullness, and dead-flat single-reference delivery while evaluating #1 or #2.
- **Trade-off:** `F5-Spanish` still cannot match ElevenLabs v3 or RVC v2 on wild pitch jumps, wheezing laughs, or desk-slam screams.

---

### Recommended Acoustic QA Gates (Replace Blind `0.9305` Self-Grader)
Add these hard pass/fail checks using `pyloudnorm` + `ffmpeg` / FFT:
- `spectral_centroid_hz >= 850` (target `950–1,200 Hz`)
- `presence_2_4khz_pct >= 4.0` (target `6–8%`)
- `brilliance_4_8khz_pct >= 3.0` (target `5–6%`)
- `lra_lu >= 8.5` (target `10–13 LU`) and `short_term_std_lu >= 4.0`
- `silence_ratio_minus40db_pct <= 2.5` (target `0–1.5%`) and `pauses_per_min_minus32db <= 4.5`
- `stereo_corr <= 0.985` (target `0.91–0.97`, `side/mid` `-18 to -13 dB`)
- `tts_token_leak_count == 0` (fail on `"BEEP"`, `"SFX"`, stage tags spoken aloud)
