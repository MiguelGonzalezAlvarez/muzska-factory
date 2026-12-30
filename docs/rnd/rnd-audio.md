# Audio, Real Music, Meme SFX & Mastering R&D (`rnd-audio`)

> **Date:** 2026-12-30  
> **Host Profile Measured:** 8-core CPU, 15 GiB RAM (~9 GiB available), **NO GPU** (`nvidia-smi` absent)  
> **Target Forensic Gaps:** [`docs/muzska-study/v6-vs-real-audio-forensics.md`](../muzska-study/v6-vs-real-audio-forensics.md)  
> **Scope:** Read-only R&D report (no application code modified).

---

## Executive Gap-to-Solution Summary

| V6 Forensic Failure | Measured V6 | Real Muzska89 Target | Recommended Root Fix |
| --- | --- | --- | --- |
| **Mono `math.sin()` BGM** | `side/mid = -69.17 dB`, `corr = 1.0000` | `side/mid = -18.6` to `-13.6 dB`, `corr = 0.916–0.973` | Replace `sfx.py:404–532` procedural beds with real stereo tracks from **Incompetech `pieces.json`**, **Freesound API v2**, and **Jamendo API v3.0** (plus optional **Lyria / serverless ACE-Step** for bespoke genre cues). |
| **Spectral Dullness** | Centroid `635.8 Hz`; `4–8 kHz` **`0.40%`** (**12.5×–15.4× weaker**) | Centroid `1,008–1,174 Hz`; `4–8 kHz` **`5.01–6.14%`** | Real full-bandwidth stereo assets + **VO EQ & exciter chain** (`pedalboard` / FFmpeg) + **reference mastering** via **`sergree/matchering`** directly against real Muzska89 audio. |
| **Flat Dynamics** | `LRA = 6.3 LU`, `S_std = 2.19 LU`, TP `-0.6 dBFS` | `LRA = 10.0–19.0 LU`, `S_std = 4.39–6.82 LU`, TP `+1.2` to `+6.5 dBFS` | Preserve dynamic swing with gentle bus compression + soft-clip scream cues + **no over-limiting**. Measure with **`pyloudnorm`** & two-pass FFmpeg `loudnorm`. |
| **Robotic Silences** | `12.41/min` (`10.59%`), `18` hard `-40 dB` voids | *Bloodborne*: `1.53/min` (`1.35%`), **`0` voids at `-40 dB`** | Continuous stereo **diegetic game ambience bed** extracted offline with **`adefossez/demucs` / `demucs-onnx`** or **`audio-separator[cpu]`** + deliberate `[beat:Xs]` comedic pauses. |
| **Fake / Spoken Meme SFX** | Literal spoken `"BEEP"`, zero punch | Real 1 kHz censor tone, braam, record scratch, slaps | Curated local **CC0 / royalty-free SFX pack** built from **Freesound API v2** + **Sonniss GDC Bundle** (programmatic 1 kHz censor beep splice in Python, never inside `ttsNarration`). |

---

## 1. Real Stereo Music Sources & APIs

For Muzska89's signature rapid genre-switching (**epic brass, salsa, swing/jazz, funk, chiptune, melancholic piano, heavy metal**):

### 1.1 Programmatic Royalty-Free Catalogs (Zero GPU, Best Immediate ROI)

| Source | Endpoint / Repo | License | API Key / Auth | Rate Limits & Automation Notes | CPU Viability |
| --- | --- | --- | --- | --- | --- |
| **Incompetech** (Kevin MacLeod) | Catalog: `https://incompetech.com/music/royalty-free/pieces.json`<br>MP3s: `https://incompetech.com/music/royalty-free/mp3-royaltyfree/` | **CC-BY 4.0** (attribution required; paid standard license optional) | **None** | Direct JSON metadata (`title`, `filename`, `genre`, `instruments`, `bpm`, `feel`, `length`). Polite caching recommended. Covers **brass, swing/jazz, salsa/latin, funk, piano, metal, orchestral, 8-bit** out of the box! | **Excellent** (instant HTTP download + local cache) |
| **Freesound API v2** | `https://freesound.org/apiv2/`<br>(client: `freesound-python`) | **Per-sound CC** (filter `license:"Creative Commons 0"` or `CC-BY`) | **Free API Key** (OAuth2 for original WAV downloads) | Standard: **60 req/min, 2,000/day**. Heavy/downloads: **30 req/min, 500/day**. Free tier is non-commercial by default; check per-asset license & ToS (no full DB mirroring). | **Excellent** |
| **Jamendo API v3.0** | `https://developer.jamendo.com/v3.0` | **CC / Jamendo Pro** (respect `audiodownload_allowed` bool per track) | **Free `client_id`** | Pagination (`limit` max `200`, `offset`). No strict public numeric throttle documented. Huge real stereo indie catalog (rock/metal, funk, jazz, electronic). | **Excellent** |
| **Pixabay Audio** | `https://pixabay.com/api/docs/` | **Pixabay Content License** (commercial OK, no attribution required; no standalone resale) | **Free API Key** | **100 req / 60 s**. **Must cache metadata ≥24 h**; avoid hotlinking CDN URLs in production and avoid mass scraping. | **Excellent** |
| **OpenGameArt (OGA)** | `https://opengameart.org/` | Mixed (**CC0, CC-BY 3.0/4.0, OGA-BY, GPL**) | None (**no official REST API**) | RSS / manual curation only; requires license parsing. Good for **authentic chiptune, retro JRPG, orchestral loops**. | **Good** (manual curation) |
| **Mixkit** | `https://mixkit.co/free-stock-music/` | **Mixkit Free License** (music OK for YouTube/podcasts; **no TV/radio/games**; **SFX license is broader**) | None (**no API; scraping prohibited**) | Envato ToS explicitly forbids bots/scrapers/bulk downloads. **Manual curation only** for a few hero tracks/SFX. | **Manual only** |

**Verdict for Catalogs:** **Incompetech `pieces.json`** is the #1 fastest, cleanest, zero-key programmatic source to immediately eliminate every `math.sin()` music bed across all Muzska89 genres. Pair it with **Freesound API v2** (filtered to CC0/CC-BY) for short stings/ambience and **Jamendo API v3.0** for full-band rock/metal/funk/jazz tracks.

---

### 1.2 AI Music Generators (Local vs Cloud API — 2026 Reality Check)

| Tool / Model | Repo / Endpoint | License | API Key / Cost | Hardware / CPU Viability on This Host (8c / 15 GiB / NO GPU) |
| --- | --- | --- | --- | --- |
| **Google Lyria (`lyria-002` / Lyria 3–3.5 / Lyria 4)** | Vertex AI / Gemini API (`ai.google.dev` / `cloud.google.com/vertex-ai`) | Google Cloud API ToS (commercial OK under standard terms) | **Yes** (`GOOGLE_API_KEY` / Vertex). **`lyria-002`**: **$0.06 / 30 s** (48 kHz WAV instrumental). **Lyria 3/3.5**: **$0.08 / song**. **Lyria 4**: **$0.10 / req**. *(Note: `lyria-realtime` / `lyria-realtime-exp` was **shut down 2026-12-15** — do NOT target it!)* | **Excellent** (cloud 48 kHz stereo; zero local load; ideal for bespoke parody/genre cues on demand). |
| **ACE-Step 1.5** | `https://github.com/ACE-Music/ACE-Step-1.5` (LM planner + DiT) | **MIT License** (commercial-friendly!) | None self-hosted, or serverless APIs (e.g., WaveSpeedAI/Segmind **~$0.0003/s**) | **Local: Poor on NO_GPU** (needs CUDA GPU: `<2 s` on A100, `<10 s` on RTX 3090/4090, `≤4 GB VRAM` quantized w/ offloading; CPU fallback is very slow). **Serverless API: Excellent** (ultra-cheap). |
| **Meta MusicGen (`audiocraft`)** | `https://github.com/facebookresearch/audiocraft` | Code: **MIT**; Weights: **CC-BY-NC-4.0** (non-commercial!) | None | **Not viable on CPU.** `musicgen-small` (300M) runs far slower than real-time on CPU; `medium`/`large` are unusable without GPU. Outpaced by ACE-Step 1.5 & Lyria. |

---

## 2. Real Punchy Meme SFX Libraries & Tools

Target cues needed: **real 1 kHz censor beep (spliced over muted syllable), *Inception* braam, record scratch, sad violin, crickets, boxing bell, bass boom/vine boom, comedic slap, airhorn/whoosh**.

1. **Freesound API v2 (`https://freesound.org/apiv2/`) — Primary Automated Source**
   - Query with `filter=license:"Creative Commons 0" duration:[0.1 TO 8.0]`, prefer high-bitrate WAV/FLAC stereo previews/originals.
   - Great legal hits for: *record scratch, crickets, boxing bell, cinematic braam/sub drop, slap/smack, applause, audience gasp, glass shatter, retro coin/hit*.
   - **Rule:** Download once into a local versioned cache (`assets/audio/sfx/`) with a `manifest.json` storing `source_url`, `license`, `author`, `lufs`, and `duration`.
2. **Sonniss GDC Game Audio Bundle (`https://sonniss.com/gameaudiogdc/`) — Studio-Quality Pack**
   - **7.47+ GB / 347+ uncompressed WAVs** (multi-year archives also available).
   - **License:** Royalty-free commercial use, **no attribution required** (prohibits standalone reselling and AI/ML model training).
   - Ideal for: **cinematic booms/braams, footsteps, metallic hits, gore/visceral SFX (for *Bloodborne*), UI clicks, whooshes, crowd/room tone**.
3. **MyInstants (`https://www.myinstants.com/`) — Reference / Personal-Only Caution**
   - No official public developer API (only embed widgets and unofficial scrapers).
   - **Copyright Warning:** Viral meme clips (*Inception* braam, copyrighted TV/movie lines, Vine boom rips) are mostly **unlicensed third-party rips**. Fine for checking *what* a comedic cue feels like, **NOT recommended** as a commercial/automated pipeline dependency.
4. **Hard Fix for the Spoken `"BEEP"` Bug**
   - Never pass `"BEEP"` inside `ttsNarration`. Mark redacted words in script metadata and **programmatically mute the syllable window + overlay a real `1000 Hz` sine/triangle censor beep** (with `5 ms` fade-in/out at `-6 dBFS`) generated cleanly with `numpy`/`soundfile` — or use a real broadcast censor beep WAV from Freesound.

---

## 3. Diegetic Game Audio Extraction & Separation

Goal: Open *Bloodborne* (and future game essays) with **real, continuous Yharnam ambience, footsteps, viscerals, and choir** underneath VO so `-40 dB` dead voids drop from `18` (`6.79%`) down to **`0–1%`**, just like real Muzska89 (`0.00%` voids in *Bloodborne No Es Difícil*).

| Tool | Repo / Package | License | CPU Viability on 8c / 15 GiB / NO_GPU | Notes |
| --- | --- | --- | --- | --- |
| **Demucs v4.1.0** (`adefossez/demucs`) | `https://github.com/adefossez/demucs`<br>*(Note: `facebookresearch/demucs` was **archived read-only on 2025-01-01** — use `adefossez/demucs`!)* | **MIT License** (code; check pretrained weight terms) | **Viable (offline/cached):** ~`1–1.5×` real-time on modern multi-core CPU for default `htdemucs` (a 3 min clip takes ~2–4.5 min). Avoid `htdemucs_ft` / multi-`--shifts` on CPU. | Separates commentary/vocals from `other`/`drums`/`bass` game stems cleanly. Weights hosted on Hugging Face. |
| **`demucs-onnx`** | `pip install demucs-onnx` | Open source (check PyPI package metadata) | **Best CPU-only option:** Runs Demucs via **ONNX Runtime** without heavy PyTorch overhead. | Ideal lightweight CLI/worker for an 8-core / no-GPU machine. |
| **`python-audio-separator`** | `https://github.com/nomadkaraoke/python-audio-separator`<br>`pip install "audio-separator[cpu]"` | **MIT License** (third-party UVR models retain own licenses) | **Viable with small MDX-Net / `_q` quantized models.** Avoid heavy Mel-Roformer/VR models on pure CPU (very slow). | Clean Python wrapper for UVR models (MDX-Net, Demucs, VR). Best for stripping **YouTube gameplay commentary** to keep clean stereo game SFX & ambience. |

**Recommended Workflow:** Run stem separation **once per source gameplay clip** as a cached ingestion step (never on every video render), storing `game_ambience_stem.flac` (stereo `48 kHz`) in the asset cache. Use it as a low-level (`-26` to `-22 LUFS`) continuous stereo bed beneath VO to kill dead digital voids and add immediate `+15–30 dB` of natural stereo width.

---

## 4. Stereo Mastering, EQ & Reference Matching

These libraries are **100% CPU-native, fast (seconds per 2–10 min video), and directly solve spectral dullness, flat dynamics, and dual-mono output**:

| Tool | Repo / Package | License | Role in Pipeline | CPU Speed |
| --- | --- | --- | --- | --- |
| **Matchering** | `https://github.com/sergree/matchering`<br>`pip install matchering` | **GPL-3.0-or-later** | **Automatic Reference Mastering!** Feed a **Target** (our rendered mix) + **Reference** (real Muzska89 audio stem/clip). Automatically matches **FR (tonal balance / `2–8 kHz` brilliance!)**, **RMS (loudness)**, and **stereo width**. | **Seconds** (NumPy/SciPy FFT) |
| **Spotify Pedalboard** | `https://github.com/spotify/pedalboard`<br>`pip install pedalboard` | **GPL-3.0** | Studio-quality C++/JUCE DSP in Python (GIL-free): `HighpassFilter(85 Hz)`, parametric EQ de-mud (`-3 dB @ 300 Hz`) & presence shelf (`+4 dB @ 3.5 kHz`), `Compressor`, `Distortion`/soft-clip on scream cues, `Reverb` for room glue, `Limiter`, optional VST3 plugins. | **Sub-second** |
| **pyloudnorm** | `https://github.com/csteinmetz1/pyloudnorm`<br>`pip install pyloudnorm` | **MIT License** | Pure-Python **ITU-R BS.1770-4 / EBU R128** loudness measurement & normalization (`integrated_loudness`, LUFS target, peak check). Essential for **post-render QA gating** and preventing fake `0.93` scorecards! | **Sub-second** |
| **FFmpeg Native Filtergraph** | System `ffmpeg` | LGPL/GPL (already installed) | **`sidechaincompress`** (organic ducking of real music under VO), **`stereotools=mlev=1.0:slev=1.35`** (stereo width boost when needed), **`acompressor`**, **`apulsator`** (subtle stereo motion on flat stems), **two-pass `loudnorm`** (transparent linear LUFS targeting). | **Sub-second** |

> [!WARNING]
> **Licensing Note:** Both `spotify/pedalboard` and `sergree/matchering` are **GPL-3.0**. Running them as standalone local CLI tools / subprocesses in your internal pipeline is straightforward; if you ever distribute a closed-source product linking them directly, review GPL-3.0 copyleft obligations or use MIT-licensed `pyloudnorm` + FFmpeg subprocess calls.

### Ready-to-Use Mastering Reference Chain (Python + FFmpeg)

```python
import matchering as mg
import pyloudnorm as pyln
import soundfile as sf
from pedalboard import Pedalboard, HighpassFilter, LowShelfFilter, HighShelfFilter, Compressor, Limiter

# 1. Clean & brighten VO stem (kills 250-400 Hz mud, restores 2-8 kHz presence)
vo, sr = sf.read("vo_raw.wav")
vo_chain = Pedalboard([
    HighpassFilter(cutoff_frequency_hz=85.0),
    LowShelfFilter(cutoff_frequency_hz=320.0, gain_db=-3.0, q=0.9),
    HighShelfFilter(cutoff_frequency_hz=3200.0, gain_db=4.0, q=0.7),
    Compressor(threshold_db=-20.0, ratio=3.0, attack_ms=5.0, release_ms=90.0),
    Limiter(threshold_db=-1.0),
])
sf.write("vo_bright.wav", vo_chain(vo, sr), sr)

# 2. Match final stereo mix (VO + real stereo music + game ambience + SFX)
#    directly to a real Muzska89 reference excerpt (e.g. bloodborne_ref.wav)
mg.process(
    target="mix_raw_stereo.wav",
    reference="references/muzska_bloodborne_excerpt.wav",
    results=[mg.pcm24("mix_mastered.wav")],
)

# 3. Verify EBU R128 loudness in automated QA gate
master, sr = sf.read("mix_mastered.wav")
lufs = pyln.Meter(sr).integrated_loudness(master)
print(f"Master Integrated Loudness: {lufs:.2f} LUFS")
```

```bash
# FFmpeg sidechain ducking + subtle stereo widening + two-pass loudnorm (LRA preserved)
ffmpeg -i music_stereo.wav -i vo_bright.wav -i game_ambience_stereo.wav \
  -filter_complex "
    [1:a]asplit=2[sc][vox];
    [0:a][sc]sidechaincompress=threshold=0.04:ratio=6:attack=15:release=280[ducked];
    [2:a]volume=-14dB,stereotools=mlev=0.9:slev=1.35[amb];
    [ducked][amb][vox]amix=inputs=3:normalize=0:duration=first[mix];
    [mix]loudnorm=I=-14:TP=-0.5:LRA=12[out]
  " -map "[out]" -ar 48000 -c:a pcm_s24le mix_raw_stereo.wav
```

---

## 5. Ranked Top 5 Actionable Stack (Build Order)

1. **Incompetech `pieces.json` + Freesound API v2 + Jamendo API v3.0 (Real Stereo Music & Meme SFX Cache)**
   - *Why #1:* Immediately deletes `math.sin()` BGM and dead dual-mono (`corr = 1.0000` → `≤ 0.97`, `side/mid` jumps **+50 dB**), brings real drums/brass/salsa/funk/piano/metal, and replaces spoken `"BEEP"` with real SFX + programmatic `1 kHz` censor tone.
   - *Cost / Effort:* **$0**, no GPU, **1–2 days** to wire a cached cue selector.
2. **Spotify `pedalboard` + FFmpeg `sidechaincompress`/`stereotools` (VO De-Mud, Brightness & Dynamic Ducking)**
   - *Why #2:* Restores **`+4–6 dB` presence/brilliance (`2–8 kHz`)**, cuts `250–400 Hz` mud, preserves whisper→scream **`LRA = 10–13 LU`** dynamics, and stops music from fighting VO.
   - *Cost / Effort:* **$0**, blazing fast on CPU, **half a day**.
3. **`sergree/matchering` + `pyloudnorm` (Reference Mastering Against Real Muzska89 + Hard QA Gate)**
   - *Why #3:* Automatically locks tonal balance, RMS, and stereo width to real Muzska89 audio profiles; `pyloudnorm` + spectral checks enforce real pass/fail thresholds (`centroid ≥ 850 Hz`, `2–4 kHz ≥ 4%`, `LRA ≥ 8.5 LU`, `corr ≤ 0.985`, `-40 dB silence ≤ 2.5%`).
   - *Cost / Effort:* **$0**, CPU-native, **half a day**.
4. **`demucs-onnx` / `adefossez/demucs` v4.1.0 (or `audio-separator[cpu]`) — Offline Diegetic Game Ambience Extractor**
   - *Why #4:* Strips commentary from gameplay footage to produce cached stereo *Bloodborne* / game ambience stems that run continuously under VO, crushing `-40 dB` digital voids from `18` (`6.79%`) to **`0–1%`**.
   - *Cost / Effort:* **$0**, viable offline on 8-core CPU (~1–1.5× RT), **1 day**.
5. **Google Lyria (`lyria-002` `$0.06/30s` / Lyria 3.5 `$0.08/song`) or Serverless ACE-Step 1.5 (`~$0.0003/s`)**
   - *Why #5:* On-demand bespoke stereo genre cues when the curated CC library doesn't match a very specific parody gag (e.g., *ironic salsa metal boss theme*). Skip local MusicGen/ACE-Step on this no-GPU host.
   - *Cost / Effort:* **Pennies per video**, API key only, **1 day** optional upgrade.

---

### Secondary Note: Acoustic QA Thresholds to Add to `eval-scorecard.json`
- `spectral_centroid_hz >= 850` (V6 was `635.8`)
- `presence_2k_4k_ratio >= 0.04` (V6 was `0.0108`)
- `brilliance_4k_8k_ratio >= 0.03` (V6 was `0.0040`)
- `stereo_correlation <= 0.985` & `side_mid_db >= -24.0` (V6 was `1.0000` / `-69.17 dB`)
- `lra_lu >= 8.5` (V6 was `6.3`)
- `silence_ratio_neg40db <= 0.025` (V6 was `0.0679`)
- Literal token leak regex blocking `"BEEP"`, `"SFX"`, `"[beat:"` in `ttsNarration`.
