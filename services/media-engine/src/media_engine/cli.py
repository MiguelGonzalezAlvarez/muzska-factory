"""CLI entrypoint for `media-engine`.

Subcommands:
- `study <youtube_url>`: Ingest and transcribe a Muzska89 reference video.
- `render <manifest.json> [--output out.mp4] [--smoke]`: Render a video manifest.
- `check-tools`: Inspect availability of all 8 stack tools + TTS backends.
"""

from __future__ import annotations

import argparse
import importlib.util
import json
import os
import shutil
import sys
from pathlib import Path
from typing import Any

from media_engine.captions import CaptionGenerator
from media_engine.diagram_renderer import DiagramRenderer
from media_engine.hyperframes_cli import HyperFramesCliRenderer
from media_engine.ingestor import MediaIngestor
from media_engine.models import MediaPipelineManifest, VoiceoverConfig
from media_engine.music_library import MusicLibrary
from media_engine.reference_analyzer import ReferenceAnalyzer
from media_engine.renderer import VideoRenderer
from media_engine.shorts_exporter import export_shorts
from media_engine.transcriber import ReferenceTranscriber
from media_engine.tts import F5SpanishTTS, LocalVoiceCloneTTS, VoiceboxTTS, VoiceoverSynthesizer


def collect_tool_status() -> dict[str, dict[str, Any]]:
    """Inspect availability of all media-engine stack tools."""
    f5_spanish = F5SpanishTTS()
    f5_ref = f5_spanish.resolve_reference_wav()
    local_clone = LocalVoiceCloneTTS()
    local_refs = local_clone.resolve_reference_wavs()
    rea_analyzer = ReferenceAnalyzer()
    hf_cli = HyperFramesCliRenderer()
    voicebox = VoiceboxTTS()
    music_lib = MusicLibrary(allow_network=False)
    diagram_renderer = DiagramRenderer()
    resolved_auto = VoiceoverSynthesizer().resolve_auto_provider(VoiceoverConfig(provider="auto"))
    return {
        "auto-voice": {
            "available": True,
            "resolvedProvider": resolved_auto,
            "role": f'Default "auto" voiceover resolves to "{resolved_auto}" on this machine',
        },
        "ffmpeg": {
            "available": shutil.which("ffmpeg") is not None,
            "path": shutil.which("ffmpeg"),
            "role": "Final 1080p/4K H.264/AAC compositor & audio mastering",
        },
        "ffprobe": {
            "available": shutil.which("ffprobe") is not None,
            "path": shutil.which("ffprobe"),
            "role": "Media duration & stream verification",
        },
        "yt-dlp": {
            "available": shutil.which("yt-dlp") is not None
            or importlib.util.find_spec("yt_dlp") is not None,
            "path": shutil.which("yt-dlp"),
            "role": "Reference video study & B-roll search/download",
        },
        "auto-editor": {
            "available": shutil.which("auto-editor") is not None,
            "path": shutil.which("auto-editor"),
            "fallback": "ffmpeg silenceremove",
            "role": "Dead-pause removal & comedic pacing tightening",
        },
        "edge-tts": {
            "available": importlib.util.find_spec("edge_tts") is not None,
            "fallback": "offline-ffmpeg",
            "role": "Castilian Spanish neural TTS (es-ES-AlvaroNeural)",
        },
        "f5-spanish": {
            "available": f5_spanish.is_available(),
            "python": str(f5_spanish.python_bin),
            "hasRefWav": f5_ref is not None,
            "hasRefText": bool(f5_spanish.resolve_reference_text(f5_ref)),
            "fallback": "local-clone / edge-tts / offline-ffmpeg",
            "role": "Local zero-shot Castilian Spanish cloning (jpgallegoar/F5-Spanish)",
        },
        "local-clone": {
            "available": local_clone.is_available(),
            "python": str(local_clone.python_bin),
            "referenceCount": len(local_refs),
            "fallback": "edge-tts / offline-ffmpeg",
            "role": "Local zero-shot Castilian Spanish voice cloning (Coqui XTTS-v2)",
        },
        "elevenlabs": {
            "available": bool(os.environ.get("ELEVENLABS_API_KEY")),
            "role": "Optional premium TTS via ELEVENLABS_API_KEY",
        },
        "faster-whisper": {
            "available": ReferenceTranscriber.is_faster_whisper_available(),
            "optional_extra": "whisper",
            "role": "Reference video transcription to JSON/SRT",
        },
        "whisperx": {
            "available": CaptionGenerator.is_whisperx_available(),
            "optional_extra": "whisperx",
            "fallback": "tts-timings-fallback",
            "role": "Word-level synced ASS/SRT karaoke captions",
        },
        "hyperframes": {
            "available": importlib.util.find_spec("PIL") is not None,
            "role": "Motion graphics, title cards & sarcastic popups (Pillow + SVG)",
        },
        "hyperframes-cli": {
            "available": hf_cli.is_available(),
            "fallback": "pillow-hyperframes",
            "role": "Apache-2.0 HTML/CSS/SVG hero overlays (heygen-com/hyperframes)",
        },
        "video-use": {
            "available": True,
            "role": "Prompt-driven footage selector & FFmpeg scene cutter (built-in)",
        },
        "rea-video": {
            "available": rea_analyzer.is_rea_video_available(),
            "fallback": "ffmpeg-blueprint-analyzer",
            "role": "Shot-by-shot VIDEO.md reference blueprint analyzer (Apache-2.0)",
        },
        "voicebox": {
            "available": voicebox.is_available(),
            "fallback": "f5-spanish / edge-tts",
            "role": "Optional MIT Voicebox HTTP TTS server (VOICEBOX_API_URL)",
        },
        "ace-step-api": {
            "available": music_lib.is_ace_step_available(),
            "fallback": "incompetech-music-library",
            "role": "Optional serverless MIT ACE-Step 1.5 music sting hook (ACE_STEP_API_URL)",
        },
        "manim": {
            "available": diagram_renderer.is_manim_enabled(),
            "fallback": "pillow-chart-renderer",
            "role": "Optional Manim Cairo CPU chart renderer (MUZSKA_ENABLE_MANIM=1)",
        },
    }


def cmd_check_tools(args: argparse.Namespace) -> int:
    status = collect_tool_status()
    core_ok = bool(status["ffmpeg"]["available"] and status["ffprobe"]["available"])
    if args.json:
        print(json.dumps(status, indent=2, ensure_ascii=False))
        return 0 if core_ok else 1
    print("Muzska89 Media Engine — Tool Readiness:")
    for name, info in status.items():
        mark = "OK" if info["available"] else "FALLBACK"
        extra = (
            f" (fallback: {info['fallback']})"
            if (not info["available"] and info.get("fallback"))
            else ""
        )
        print(f"  [{mark:8}] {name:15} — {info['role']}{extra}")
    return 0 if core_ok else 1


def cmd_study(args: argparse.Namespace) -> int:
    out_dir = Path(args.blueprint_out or args.output_dir).resolve()
    target = str(args.youtube_url)
    local_candidate = Path(target).expanduser()
    if local_candidate.is_file():
        analyzer = ReferenceAnalyzer()
        blueprint = analyzer.analyze(local_candidate, output_dir=out_dir)
        print(json.dumps(blueprint.model_dump(by_alias=True), indent=2, ensure_ascii=False))
        return 0
    if not target.startswith(("http://", "https://")):
        print(f"Invalid study input (not a local file or HTTP URL): {target}", file=sys.stderr)
        return 1

    cookies = Path(args.cookies).resolve() if args.cookies else None
    ingestor = MediaIngestor(out_dir / "downloads", cookies_file=cookies)
    if args.metadata_only:
        meta = ingestor.fetch_metadata(target)
        summary = {
            "id": meta.get("id"),
            "title": meta.get("title"),
            "uploader": meta.get("uploader"),
            "duration": meta.get("duration"),
            "view_count": meta.get("view_count"),
        }
        print(json.dumps(summary, indent=2, ensure_ascii=False))
        return 0

    asset = ingestor.download_reference_video(target, audio_only=not args.blueprint_out)
    if args.blueprint_out and asset.local_path.suffix.lower() in {".mp4", ".mkv", ".webm"}:
        blueprint = ReferenceAnalyzer().analyze(asset.local_path, output_dir=out_dir)
        print(json.dumps(blueprint.model_dump(by_alias=True), indent=2, ensure_ascii=False))
        return 0

    transcriber = ReferenceTranscriber(language=args.language)
    transcript = transcriber.transcribe(asset.local_path, output_dir=out_dir / "transcripts")
    print(
        json.dumps(
            {
                "title": asset.title,
                "audioPath": str(asset.local_path),
                "durationSeconds": transcript.duration_seconds,
                "backend": transcript.backend,
                "segmentCount": len(transcript.segments),
            },
            indent=2,
            ensure_ascii=False,
        )
    )
    return 0


def cmd_render(args: argparse.Namespace) -> int:
    manifest_path = Path(args.manifest).resolve()
    if not manifest_path.exists():
        print(f"Error: manifest not found: {manifest_path}", file=sys.stderr)
        return 1

    raw = json.loads(manifest_path.read_text(encoding="utf-8"))
    manifest = MediaPipelineManifest.model_validate(raw)
    if args.voice_provider:
        manifest = manifest.model_copy(
            update={
                "voiceover": manifest.voiceover.model_copy(update={"provider": args.voice_provider})
            }
        )
    if args.voice_ref:
        manifest = manifest.model_copy(
            update={
                "voiceover": manifest.voiceover.model_copy(update={"voice_ref": args.voice_ref})
            }
        )
    if args.voice_ref_text:
        manifest = manifest.model_copy(
            update={
                "voiceover": manifest.voiceover.model_copy(
                    update={"voice_ref_text": args.voice_ref_text}
                )
            }
        )
    if args.captions:
        manifest = manifest.model_copy(
            update={
                "captions": manifest.captions.model_copy(update={"enabled": True, "burn_in": True})
            }
        )
    smoke = bool(args.smoke or manifest.smoke_mode)
    if args.output:
        output_path = Path(args.output).resolve()
    elif manifest.output_path:
        output_path = Path(manifest.output_path).resolve()
    else:
        output_path = manifest_path.parent / f"{manifest.job_id}.mp4"
    footage_pool = [Path(p) for p in (args.footage or [])]

    cache_dir = Path(args.broll_cache_dir).resolve() if args.broll_cache_dir else None
    renderer = VideoRenderer(
        offline_tts=smoke or args.offline_tts,
        footage_pool=footage_pool,
        broll_cache_dir=cache_dir,
    )
    report = renderer.render(manifest, output_path, smoke=smoke)
    print(json.dumps(report.model_dump(by_alias=True), indent=2, ensure_ascii=False))
    return 0


def cmd_export_shorts(args: argparse.Namespace) -> int:
    manifest_path = Path(args.manifest).resolve()
    if not manifest_path.exists():
        print(f"Error: manifest not found: {manifest_path}", file=sys.stderr)
        return 1
    input_video = Path(args.input).resolve()
    if not input_video.exists():
        print(f"Error: input video not found: {input_video}", file=sys.stderr)
        return 1
    raw = json.loads(manifest_path.read_text(encoding="utf-8"))
    manifest = MediaPipelineManifest.model_validate(raw)
    out_dir = Path(args.output_dir).resolve()
    shorts = export_shorts(
        input_video,
        manifest,
        out_dir,
        max_shorts=args.max_shorts,
        burn_captions=bool(args.captions),
    )
    print(
        json.dumps(
            [
                {
                    "sceneId": s.scene_id,
                    "outputPath": str(s.output_path),
                    "startSeconds": s.start_seconds,
                    "durationSeconds": s.duration_seconds,
                    "width": s.width,
                    "height": s.height,
                }
                for s in shorts
            ],
            indent=2,
            ensure_ascii=False,
        )
    )
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="media-engine",
        description="Muzska89 'Poniendo a Parir' Media Production Engine CLI",
    )
    sub = parser.add_subparsers(dest="command", required=True)

    p_check = sub.add_parser("check-tools", help="Check availability of all media tools")
    p_check.add_argument("--json", action="store_true", help="Output JSON report")
    p_check.set_defaults(func=cmd_check_tools)

    p_study = sub.add_parser(
        "study", help="Analyze a local video or download & transcribe a YouTube reference"
    )
    p_study.add_argument("youtube_url", help="Local video path or YouTube URL to study")
    p_study.add_argument(
        "--output-dir",
        default="./study_output",
        help="Directory for downloaded audio, blueprints, and transcripts",
    )
    p_study.add_argument(
        "--blueprint-out",
        default=None,
        help="Output directory for VIDEO.md + reference-blueprint.json",
    )
    p_study.add_argument("--language", default="es", help="Transcription language code")
    p_study.add_argument(
        "--metadata-only",
        action="store_true",
        help="Only fetch video metadata via yt-dlp without downloading audio",
    )
    p_study.add_argument(
        "--cookies",
        help="Optional path to Netscape cookies.txt for age-restricted YouTube videos",
    )
    p_study.set_defaults(func=cmd_study)

    p_render = sub.add_parser("render", help="Render a MediaPipelineManifest JSON to MP4")
    p_render.add_argument("manifest", help="Path to MediaPipelineManifest JSON")
    p_render.add_argument("--output", "-o", help="Output MP4 path")
    p_render.add_argument(
        "--smoke",
        action="store_true",
        help="Fast deterministic smoke render (short offline clips, no network)",
    )
    p_render.add_argument(
        "--offline-tts",
        action="store_true",
        help="Force deterministic offline FFmpeg TTS instead of edge-tts",
    )
    p_render.add_argument(
        "--footage",
        nargs="*",
        help="Optional local B-roll video files for clip_editor matching",
    )
    p_render.add_argument(
        "--broll-cache-dir",
        default=None,
        help="Optional override for persistent B-roll cache directory",
    )
    p_render.add_argument(
        "--voice-provider",
        choices=[
            "auto",
            "f5-spanish",
            "local-clone",
            "xtts",
            "voicebox",
            "edge-tts",
            "elevenlabs",
            "offline",
        ],
        default=None,
        help="Override manifest voiceover provider (e.g. f5-spanish, voicebox, local-clone)",
    )
    p_render.add_argument(
        "--voice-ref",
        default=None,
        help="Optional reference WAV path(s) (comma-separated) for local voice cloning",
    )
    p_render.add_argument(
        "--voice-ref-text",
        default=None,
        help="Optional reference transcript text or .txt file path for f5-spanish",
    )
    p_render.add_argument(
        "--captions",
        action="store_true",
        default=False,
        help="Opt-in: enable and burn in WhisperX/fallback ASS captions (disabled by default)",
    )
    p_render.set_defaults(func=cmd_render)

    p_shorts = sub.add_parser(
        "export-shorts",
        help="Clean-room 9:16 (1080x1920) vertical Shorts exporter from a rendered 16:9 MP4",
    )
    p_shorts.add_argument("manifest", help="Path to MediaPipelineManifest JSON")
    p_shorts.add_argument("--input", "-i", required=True, help="Rendered 16:9 input MP4 path")
    p_shorts.add_argument(
        "--output-dir", "-o", default="./shorts", help="Output directory for 1080x1920 Shorts"
    )
    p_shorts.add_argument(
        "--max-shorts", type=int, default=5, help="Maximum Shorts clips to export (default 5)"
    )
    p_shorts.add_argument(
        "--captions",
        action="store_true",
        default=False,
        help="Opt-in: burn Impact commentary captions on Shorts (disabled by default)",
    )
    p_shorts.set_defaults(func=cmd_export_shorts)

    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    return int(args.func(args))


if __name__ == "__main__":
    raise SystemExit(main())
