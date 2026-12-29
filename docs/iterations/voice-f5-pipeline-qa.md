# Voice Cloning (F5-TTS Spanish) — Step 2: Independent Video Integration & Privacy QA

- **Auditor**: `voice-pipeline-qa`
- **Verdict**: **PASS**
- **Upstream handoff**: `f5-video-ready` (`#80`, commit `4833ab1`)
- **Target artifact**: `~/Descargas/MHW-Mi-Voz-F5-Spanish-Test.mp4` (+ companion `.ass` captions)

## 1. Stream, Container & Decode Integrity (`ffprobe` / `ffmpeg`)

| Check | Measured | Requirement | Status |
| --- | --- | --- | --- |
| File size | `17,218,408` bytes (~17 MB) | Non-empty | PASS |
| Video codec | `h264` (High @ L4.0, `yuv420p`, `bt709`) | H.264 | PASS |
| Resolution / FPS | `1920x1080` @ `30/1` fps (`980` frames) | `1920x1080` | PASS |
| Duration | Video `32.666667s` / Audio `32.652000s` | Valid, A/V aligned | PASS |
| Audio codec | `aac` (LC), `48000 Hz`, stereo (`2` ch), `191.3 kbps` | `48000 Hz` AAC stereo | PASS |
| Full decode | `ffmpeg -v error -i ... -f null -` → exit `0`, 0 errors | Zero corrupt frames | PASS |

## 2. Loudness, Peaks & Voice Clarity (`ebur128` / `volumedetect`)

| Metric | Measured | Target | Status |
| --- | --- | --- | --- |
| Integrated loudness (`I`) | **`-15.5 LUFS`** | `~-14 to -16 LUFS` | PASS |
| Loudness range (`LRA`) | **`4.0 LU`** (`-18.1` to `-14.0 LUFS`) | Broadcast consistent | PASS |
| True peak (`TPK`) | **`-1.5 dBFS`** | `<= -1.0 dBFS` | PASS |
| Overall mean / max | `-18.0 dB` / `-1.5 dB` | No clipping | PASS |
| Voice band (`300–3400 Hz`) | `-20.2 dB` mean | Dominant over BGM | PASS |
| Low/sub-BGM band (`<180 Hz`) | `-24.8 dB` mean (`-4.6 dB` below voice band) | Ducking active | PASS |
| High band (`>4500 Hz`) | `-42.0 dB` mean | Brighter than v1 (`-45.0 dB`) | PASS |

## 3. Visual QA (1080p Frames in `.factory/audit/voice-clone-f5/frames/`)

Extracted and visually inspected 4 frames (directory is gitignored via `.gitignore:14:.factory/`):

- `f5_01_title_02s.png` (`2.0s`): **Title card** HyperFrame (`PONIENDO A PARIR: MONSTER HUNTER WORLD` / `Autopsia jugable sin anestesia`) over real MHW Ancient Forest B-roll — sharp, readable, zero overlap with karaoke ASS caption.
- `f5_02_scene1_08s.png` (`8.5s`): Real MHW Ancient Forest canopy shot with legible karaoke ASS caption (`juego que media internet defendió como`).
- `f5_03_verdict_19s.png` (`19.0s`): **Verdict card** HyperFrame (`NOTA TROLL OFICIAL: VEREDICTO: MONSTER HUNTER WORLD` / `6,5 hitboxes fantasmas y un ascensor imposible de 10`) — sharp, high contrast, zero overlap with ASS caption.
- `f5_04_scene2_28s.png` (`28.5s`): Dark in-game transition frame with crisp, readable ASS karaoke caption (`momentos inspirados que sobrevivieron al caos,`).

## 4. Companion ASS Captions
- `MHW-Mi-Voz-F5-Spanish-Test.ass`: `2.9 KB`, `PlayResX: 1920`, `PlayResY: 1080`, `20` karaoke `Dialogue` events spanning `0:00:00.00` to `0:00:32.67`, aligned cleanly with the audio track.

## 5. Privacy & Repository Hygiene Audit

| Check | Result | Status |
| --- | --- | --- |
| `git status -sb` | `main...origin/main [ahead 2]` (`7b5b3bc`, `4833ab1`); untracked `docs/iterations/voice-v2-ab-comparison.md` | PASS |
| Tracked audio/weights (`git ls-files`) | **0** `.opus`, `.wav`, `.mp3`, `.flac`, `.m4a`, `.ogg`, `.pth`, `.pt`, `.safetensors`, `.bin`, `.ckpt`, `.onnx`, `.gguf` | PASS |
| Git history (`git log --all --name-only`) | **0** audio files or model weights in any commit | PASS |
| Working tree filesystem scan | **0** `.opus`, `.pth`, `.safetensors`, `.bin`, `.ckpt`, personal voice copies, or reference `.txt` transcripts inside repo | PASS |
| `git diff origin/main` | 10 code/test files (`+528 / -18`); **0** `Descargas`, user home directory paths, or personal transcript text | PASS |

## Conclusion
The `f5-spanish` MHW test video passes all stream integrity, loudness/clarity, visual HyperFrames/ASS layout, and strict repository privacy checks. Ready for **Step 3 (`@verifier`)**.
