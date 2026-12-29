# Voice Cloning A/B Audit — v2 Clean Spanish-Only Candidates

- **Auditor**: `voice-audio-qa` (independent read-only audit)
- **Date**: 2026-12-28
- **Recommended Default Winner**: **Candidate A (`voz-v2-xtts-limpio.wav` — Tuned XTTS-v2)** for clean articulation, zero hallucinated syllables, Castilian accuracy, and 5.6× faster CPU synthesis.
- **Acoustic Pitch Runner-Up (Worth User Listening)**: **Candidate B (`voz-v2-f5-spanish.wav` — `jpgallegoar/F5-Spanish`)** achieved an **exact 0.00 Hz median F0 match** (`151.13 Hz` vs `151.13 Hz`) and lower spectral flatness, making it a strong *user-preference* candidate if `¡` stripping and slower pacing are applied.

---

## 1. Objective Acoustic Comparison (24 kHz Mono Analysis)

| Metric | `clip_0001.opus` (raw) | `ref_es_clean_20s.wav` | v1 XTTS (muffled) | **v2A XTTS-v2 Limpio** | **v2B F5-Spanish** |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Duration (s) | 51.06 | 20.50 | 25.54 | **24.10** | **17.98** (rushed) |
| Peak (dBFS) / Clips | -7.83 / 0 | -1.53 / 0 | -4.51 / 0 | **-4.51 / 0** | **-4.51 / 0** |
| RMS (dBFS) | -30.05 | -20.76 | -19.42 | **-19.74** | **-20.44** |
| Silence Ratio (<-35 dB rel) | 0.400 | 0.377 | 0.405 | **0.357** | **0.325** |
| DR p95–p10 (dB) | 22.60 | 28.79 | 28.08 | **25.02** | **25.65** |
| F0 Voiced Ratio | 0.659 | **0.689** | 0.619 | 0.613 | **0.677** |
| F0 Mean (Hz) | 164.06 | **155.95** | 171.45 (+15.5) | 164.77 (+8.8) | **155.42 (-0.53)** |
| F0 Median (Hz) | 159.20 | **151.13** | 165.77 (+14.6) | 156.46 (+5.3) | **151.13 (0.00)** |
| F0 Std (Hz) | 22.12 | **19.94** | 34.86 | 35.65 | **27.42** |
| Spectral Centroid (Hz) | 1095.8 | **1231.0** | **797.4 (muffled)** | **1321.9** | **1308.0** |
| Spectral Rolloff 85% (Hz) | 1846.9 | **2088.0** | **1301.4 (muffled)** | **2187.2** | **2113.4** |
| Spectral Flatness | 0.00115 | **0.00520** | 0.00172 | 0.00796 | **0.00557** |
| MFCC Cosine vs `ref_es_clean_20s` | — | 1.0000 | 0.9918 | 0.9896 | **0.9905** |
| MFCC Cosine vs `clip_0001.opus` | 1.0000 | — | 0.9928 | **0.9925** | 0.9912 |
| CPU RTF (synth) | — | — | 2.36× | **3.16×** (76s) | **17.66×** (317s) |

*Key acoustic takeaways*:
- **Muffling completely eliminated** in both v2A (`1321.9 Hz` centroid) and v2B (`1308.0 Hz` centroid), up from `797.4 Hz` in v1.
- **v2B (`F5-Spanish`)** matches the clean reference's pitch (`155.42 / 151.13 Hz`), voiced ratio (`0.677`), and flatness (`0.00557`) almost identically.
- **v2A (`XTTS-v2 limpio`)** improved F0 substantially over v1 (`+8.8 Hz` mean vs `+15.5 Hz` in v1) while remaining **5.6× faster on CPU**.

---

## 2. Independent Spanish STT (`faster-whisper small`) & Direct Listening

Target script (57 normalized words):
> ¡Muy buenas, rusos! Bienvenidos una vez más a Poniendo a Parir. Hoy vamos a destripar un juego que media internet vende como una obra maestra, y la otra media no sabe ni cómo desinstalarlo. Agarraos el sombrero, que esto va a ser histórico. Y si no os gusta, pues ya sabéis: a llorar a la llorería. ¡Chao!

| Metric | **v2A XTTS-v2 Limpio** | **v2B F5-Spanish** |
| :--- | :---: | :---: |
| Auto-detected language | `es` (**99.43%**) | `es` (**98.46%**) |
| Raw WER | **5.26%** (S=2, D=1, I=0) | **5.26%** (S=1, D=0, I=2) |
| Mean `avg_logprob` | **-0.227** | -0.269 |
| Exact diffs vs target | `("D","a","")`, `("S","obra","hora")`, `("S","agarraos","agarráos")` | `("I","","fue")`, `("S","agarraos","agarrase")`, `("I","","o")` |
| `desinstalarlo` | **Clean & complete** (fixed vs v1!) | **Clean & complete** |
| `histórico` | **Clean & complete** (fixed vs v1!) | **Clean & complete** |
| Hallucinations / glitches | **None** (clean start & end `"Chao."`) | **2 leading artifacts** (`"Fo/Fue muy buenas"`, `"Ho/¡O chao"`) from `¡` tokenization + `"agarrase"` instead of Castilian `"agarraos"` |

Direct multimodal listening (`read_file`) confirmed every single finding above:
- **v2A (`voz-v2-xtts-limpio.wav`)**: Very clean start (`"Muy buenas, rusos"`), complete `"desinstalarlo"` and `"histórico"`, clean `"Chao."` ending with zero stray tail audio. Only tiny softening: `"poniendo parir"` (fast `"a"`), `"hora maestra"` (soft `b` in `"obra"`), and stress mark `"agarráos"` (correct Castilian word!).
- **v2B (`voz-v2-f5-spanish.wav`)**: Audible `"Fo"` prefix on `"¡Muy buenas"`, audible `"Ho"` prefix on `"¡Chao!"`, `"agarrase"` instead of Castilian `"agarraos"`, and fast pacing (`17.98s` vs `24.10s`).

---

## 3. Verdict & Next Steps

**Verdict: PASS — Recommend Candidate A (`voz-v2-xtts-limpio.wav`) as production default, presenting BOTH candidates to the user for ear-check.**

- **If wiring XTTS-v2 limpio (recommended default)**: Update `tts.py` / defaults to use clean un-muffled Spanish-only reference (`highpass=f=65,loudnorm=I=-16:TP=-1.5:LRA=11`, NO lowpass, NO heavy `afftdn`), `temperature=0.55`, `repetition_penalty=2.5`, `top_p=0.80`, `gpt_cond_len=12`, `gpt_cond_chunk_len=4`, `split_sentences=True`, and trailing blip trim.
- **If user prefers F5-Spanish's dead-on pitch/timbre**: Strip Spanish inverted punctuation (`¡`, `¿`) before synthesis (eliminates `"Fo"`/`"Ho"` artifacts), use `speed=0.88` to restore natural `~22–24s` pacing, and keep XTTS-v2 as the fast CPU default while offering `f5-spanish` as an opt-in high-fidelity backend.
