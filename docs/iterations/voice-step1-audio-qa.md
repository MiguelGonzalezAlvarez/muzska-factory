# Voice Cloning QA — Step 1: Independent Acoustic & Intelligibility Audit

- **Auditor**: `voice-audio-qa` (independent read-only audit)
- **Verdict**: **PASS** (strong speaker similarity, zero clipping, 5.26% raw WER, 99.39% Spanish detection; two minor XTTS-v2 edge artifacts noted for optional future tuning)
- **Cloned Sample**: `~/Descargas/mi-voz-clonada-muestra.wav`
- **Reference Clips**: `~/Descargas/clip_0001.opus`, `~/Descargas/clip_0002.opus`
- **Cleaned Refs Audited**: `~/.local/share/muzska-factory/voices/user/{clip_0001_clean,clip_0002_clean,reference_combined}.wav`

---

## 1. Objective Acoustic Comparison

All F0 (`librosa.pyin`, 55–400 Hz), spectral, silence, and MFCC metrics were computed on 24 kHz mono decoded waveforms for apples-to-apples comparison. Loudness and true peak were measured via `ffmpeg -filter_complex ebur128=peak=true`.

| Metric | `clip_0001.opus` (orig) | `clip_0002.opus` (orig) | `reference_combined.wav` | `mi-voz-clonada-muestra.wav` |
| :--- | :---: | :---: | :---: | :---: |
| Format / Rate | Opus 48 kHz 2ch | Opus 48 kHz 2ch | PCM WAV 24 kHz 1ch | PCM s16le 48 kHz 2ch |
| Duration (s) | 51.067 | 40.087 | 88.512 | 25.540 |
| Loudness (`I`) | -26.8 LUFS | -23.7 LUFS | -17.1 LUFS | **-16.3 LUFS** |
| LRA | 9.1 LU | 9.8 LU | 6.3 LU | **2.7 LU** |
| True Peak | -7.8 dBFS | -5.7 dBFS | -1.5 dBFS | **-4.5 dBFS** |
| Clipped Samples (`|x|>=0.999`) | 0 | 0 | 0 | **0** |
| RMS (dBFS) | -30.05 | -27.07 | -17.15 | **-19.42** |
| Crest Factor (dB) | 22.22 | 21.39 | 15.66 | **14.91** |
| Silence Ratio (<-35 dB rel peak) | 0.400 | 0.328 | 0.325 | **0.405** |
| Silence Ratio (<-40 dBFS abs) | 0.448 | 0.341 | 0.292 | **0.401** |
| Dynamic Range (p95–p10 dB) | 22.60 | 24.58 | 31.87 | **28.08** |
| F0 Voiced Ratio | 0.659 | 0.716 | 0.726 | **0.619** |
| F0 Mean (Hz) | 164.06 | 190.76 | 176.66 | **171.45** |
| F0 Median (Hz) | 159.20 | 172.61 | 164.81 | **165.77** |
| F0 Std (Hz) | 22.12 | 50.85 | 41.39 | **34.86** |
| F0 p10–p90 (Hz) | 137.79–191.52 | 147.68–260.12 | 141.01–220.00 | **133.87–207.65** |
| Spectral Centroid Mean (Hz) | 1095.8 | 1130.6 | 773.5 | **797.4** |
| Spectral Centroid Std (Hz) | 480.5 | 439.6 | 401.6 | **639.4** |
| Spectral Rolloff 85% (Hz) | 1846.9 | 1895.8 | 1133.7 | **1301.4** |
| Spectral Flatness Mean | 0.00115 | 0.00075 | 0.00049 | **0.00172** |

### Timbre Similarity (MFCC `c1..c19` Cosine Similarity, Active Frames)

| Pair | Cosine Similarity |
| :--- | :---: |
| `clip_0001.opus` ↔ `clip_0002.opus` (same-speaker baseline) | **0.9902** |
| `clip_0001.opus` ↔ `mi-voz-clonada-muestra.wav` | **0.9928** |
| `clip_0002.opus` ↔ `mi-voz-clonada-muestra.wav` | **0.9866** |
| `reference_combined.wav` ↔ `mi-voz-clonada-muestra.wav` | **0.9925** |

**Acoustic assessment**:
- **Pitch match**: Clone F0 mean (`171.45 Hz`) is within **5.2 Hz** of the combined reference (`176.66 Hz`), and F0 median (`165.77 Hz`) is within **0.96 Hz** (`164.81 Hz`). F0 spread (`34.86 Hz`) sits comfortably between `clip_0001` (`22.12 Hz`) and `clip_0002` (`50.85 Hz`).
- **Timbre match**: MFCC cosine similarity (`0.9925` vs combined reference) matches or exceeds the user's own inter-clip consistency (`0.9902`).
- **Dynamics / levels**: Zero clipping, `-4.5 dBFS` peak headroom, `-16.3 LUFS` integrated loudness (ideal for a standalone dry VO sample), and natural silence ratio (`0.405`). Note that LRA (`2.7 LU`) is more compressed than the raw clips (`9.1–9.8 LU`), which is typical and desirable for YouTube VO consistency.
- **Spectral observation**: Reference cleaning reduced spectral centroid from `1095.8 / 1130.6 Hz` (raw `.opus`) to `745.3 / 761.4 Hz` (`reference_combined`: `773.5 Hz`). The clone faithfully matched the cleaned reference (`797.4 Hz`).

---

## 2. Independent STT Intelligibility & Accent Check

Tooling: `faster-whisper==1.2.1` (`small`, `int8` CPU, isolated scratch venv outside repo) + direct multimodal audio listening check via `read_file`.

- **Auto-detected language**: `es` (**99.39%** probability)
- **Target script** (57 normalized words):
  > ¡Muy buenas, rusos! Bienvenidos una vez más a Poniendo a Parir. Hoy vamos a destripar un juego que media internet vende como una obra maestra, y la otra media no sabe ni cómo desinstalarlo. Agarraos el sombrero, que esto va a ser histórico. Y si no os gusta, pues ya sabéis: a llorar a la llorería. ¡Chao!
- **Transcript (`faster-whisper small`, `language="es"`)** (56 normalized words):
  > Muy buenas, rusos, bienvenidos una vez más a Poniendo a Parir. Hoy vamos a destripar un juego que MediInternet vende como una obra maestra. Y la otra media no sabe ni cómo desinstalar. Agarraos el sombrero, que esto va a ser histórico. Y si no os gusta, pues ya sabéis, a llorar a la llorería. Chao.
- **WER (exact & accent-insensitive)**: **5.26%** (3 edits / 57 words: `S=2, D=1, I=0`)
  - `("D", "media", "")` + `("S", "internet", "mediinternet")` — minor coarticulation / Whisper tokenization merge (`media internet` spoken smoothly together).
  - `("S", "desinstalarlo", "desinstalar")` — **real minor final syllable drop**, independently corroborated by direct audio listening (`read_file`), with an abrupt RMS drop to `-108.5 dBFS` at `13.8 s`.
- **Segment confidences**: All 6 segments reported `avg_logprob = -0.209`, `no_speech_prob = 0.048` (clean, intelligible Spanish throughout).
- **Accent check**: Castilian Spanish phrasing (`Agarraos`, `no os gusta`, `ya sabéis`, `llorería`) is preserved cleanly without noticeable Latin American accent drift.
- **Tail artifact check** (energy in 0.2 s bins):
  - `24.0–24.2 s`: `-17.0 dBFS` (`"Chao."`)
  - `24.2–24.8 s`: `-40.2` → `-74.7 dBFS` (silence)
  - `24.8–25.0 s`: **`-26.8 dBFS`** (brief stray trailing burst; `read_file` decoded a faint `"mis"`)
  - `25.0–25.54 s`: `-109.9` → `-240.0 dBFS` (digital silence)

---

## 3. Verdict & Optional Future Tuning Recommendations

**Verdict: PASS** — Ready to proceed to Step 2 (`@voice-pipeline-qa`).

Recommended non-blocking improvements for a future polish pass:
1. **End-of-sentence syllable retention (`desinstalarlo`)**: Add brief padding/comma spacing or test slightly lower XTTS `temperature` (e.g. `0.60–0.65`) and `split_sentences=True` with gentle trailing pad so final `-lo` syllables are never clipped at chunk boundaries.
2. **Trailing hallucination trim**: Trim post-speech stray bursts (`> 0.3 s` silence followed by short `< 0.25 s` low-energy blip) on XTTS outputs (seen at `24.8–25.0 s` after `"Chao."`).
3. **Reference brightness**: Relax the reference cleaning low-pass filter so cleaned reference centroid stays closer to the raw microphone clips (`~1050–1150 Hz` instead of `745–773 Hz`), giving the clone slightly crisper sibilance/presence.
