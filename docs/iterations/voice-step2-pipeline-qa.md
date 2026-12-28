# Voice Cloning — Step 2: Independent Video Integration & Privacy QA

- **Auditor**: `voice-pipeline-qa`
- **Verdict**: **PASS**
- **Upstream gate**: `voice-step1-pass` (`#64`)
- **Target artifact**: `MHW-Mi-Voz-Clonada-Test.mp4` (+ companion `.ass` captions)

## 1. Stream, Container & Decode Integrity (`ffprobe` / `ffmpeg`)

| Check | Measured | Requirement | Status |
| --- | --- | --- | --- |
| File size | `41,910,407` bytes (~40 MB) | Non-empty | PASS |
| Video codec | `h264` (High @ L4.0, `yuv420p`, `bt709`) | H.264 | PASS |
| Resolution / FPS | `1920x1080` @ `30/1` fps (`1940` frames) | `1920x1080` | PASS |
| Duration | Video `64.666667s` / Audio `64.664000s` | Valid, A/V aligned | PASS |
| Audio codec | `aac` (LC), `48000 Hz`, stereo (`2` ch), `191.6 kbps` | `48000 Hz` AAC stereo | PASS |
| Full decode | `ffmpeg -v error -i ... -f null -` → exit `0`, 0 errors | Zero corrupt frames | PASS |

## 2. Loudness, Peaks & Voice Clarity (`ebur128` / `volumedetect`)

| Metric | Measured | Target | Status |
| --- | --- | --- | --- |
| Integrated loudness (`I`) | **`-14.1 LUFS`** | `~-14 LUFS` | PASS |
| Loudness range (`LRA`) | **`2.3 LU`** (`-15.3` to `-13.0 LUFS`) | Broadcast consistent | PASS |
| True peak (`TPK`) | **`-1.5 dBFS`** | `<= -1.0 dBFS` | PASS |
| Overall mean / max | `-16.5 dB` / `-1.5 dB` | No clipping | PASS |
| Voice band (`300–3400 Hz`) | `-19.4 dB` mean | Dominant over BGM | PASS |
| Low/sub-BGM band (`<180 Hz`) | `-22.7 dB` mean (`-3.3 dB` below voice band) | Ducking active | PASS |
| High band (`>4500 Hz`) | `-45.0 dB` mean | Note (matches Step 1 darkened ref) | Non-blocking |

No dead silence gaps (`>=0.3s` below `-30 dB`) were detected across the mixed track, consistent with continuous ducked BGM under the narration.

## 3. Visual QA (1080p Frames in `.factory/audit/voice-clone/frames/`)

Extracted and visually inspected 6 frames (directory is gitignored via `.gitignore:14:.factory/`):

- `frame_01_scene1.png` (`8.0s`), `frame_02_scene2.png` (`32.0s`), `frame_03_scene3.png` (`56.0s`): real Monster Hunter World gameplay/Ancient Forest B-roll, crisp 1080p framing, readable karaoke ASS captions (`DejaVu Sans`, 54 px, yellow/white fill with black outline).
- `hf_scene1_02s.png` (`2.0s`): **Title card** HyperFrame (`PONIENDO A PARIR: MONSTER HUNTER WORLD` / `Autopsia jugable sin anestesia`) — legible, high contrast, zero overlap with ASS caption.
- `hf_scene2_23s.png` (`23.5s`): **Editor note** HyperFrame (`NOTA DEL EDITOR: MUDANZA EN AGOSTO SIN ASCENSOR`) — top-right corner, legible, zero overlap with ASS caption.
- `hf_scene3_46s.png` (`46.0s`): **Verdict card** HyperFrame (`NOTA TROLL OFICIAL: VEREDICTO: MONSTER HUNTER WORLD` / `6,5 hitboxes fantasmas y un ascensor imposible de 10`) — centered, legible, zero overlap with ASS caption.

### Non-blocking visual notes
- In `hf_scene1_02s.png`, faint text from the underlying B-roll shows slightly through the translucent dark card behind `"WORLD"`.
- In scenes 2 and 3, the left edge of the bottom ASS caption touches the edge of the in-game MHW minimap HUD (normal gameplay footage; no collision with HyperFrames overlays).

## 4. Privacy & Repository Hygiene Audit

| Check | Result | Status |
| --- | --- | --- |
| `git status -sb` | `main...origin/main [ahead 2]`; only untracked QA report `docs/iterations/voice-step1-audio-qa.md` | PASS |
| Tracked audio/weights (`git ls-files`) | **0** `.opus`, `.wav`, `.mp3`, `.flac`, `.m4a`, `.ogg`, `.pth`, `.pt`, `.safetensors`, `.bin`, `.ckpt`, `.onnx`, `.gguf` | PASS |
| Git history (`git log --all --name-only`) | **0** audio files or model weights in any commit | PASS |
| Working tree filesystem scan | **0** `.opus`, `.pth`, `.safetensors`, `.bin`, `.ckpt`, or personal voice copies inside repo | PASS |
| `git diff origin/main` | 10 code/test files (`+537 / -16`); **0** `Descargas` or user home directory paths | PASS |

## 5. Companion ASS Caption Check
- `MHW-Mi-Voz-Clonada-Test.ass`: `4.1 KB`, `PlayResX: 1920`, `PlayResY: 1080`, `30` karaoke `Dialogue` events spanning `0:00:00.00` to `0:01:04.73`, matching video duration cleanly.

## Conclusion
Step 2 passes all video integration, audio loudness/clarity, visual HyperFrames/ASS layout, and strict repository privacy checks. Ready for **Step 3 (`@verifier`)**.
