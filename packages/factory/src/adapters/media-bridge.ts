import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import {
  MIN_PRODUCTION_DURATION_SECONDS,
  type MediaPipelineManifest,
  MediaPipelineManifestSchema,
  type MuzskaStyleDNA,
  type ScriptDocument,
  type VideoJobRequest,
} from "@muzska/contracts";

export interface SubprocessResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

export type SubprocessRunner = (
  cmd: string[],
  options: { cwd: string; timeoutMs: number },
) => Promise<SubprocessResult>;

export interface MediaBridgeOptions {
  mediaEngineDir?: string;
  timeoutMs?: number;
  runner?: SubprocessRunner;
  verifyOutputExists?: boolean;
}

export interface MediaRenderResult {
  success: boolean;
  manifestPath: string;
  outputPath: string;
  durationSeconds: number;
  smokeMode: boolean;
  exitCode: number;
  stdout: string;
  stderr: string;
  simulated: boolean;
}

export function buildMediaManifest(
  script: ScriptDocument,
  request: VideoJobRequest,
  style: MuzskaStyleDNA,
  outputPath: string,
): MediaPipelineManifest {
  const targetDurationSeconds = Math.max(
    request.minDurationMinutes * 60,
    MIN_PRODUCTION_DURATION_SECONDS,
  );

  const scenes = script.acts.flatMap((act) =>
    act.scenes.map((scene) => ({
      sceneId: scene.sceneId,
      actNumber: scene.actNumber,
      narration: scene.narration,
      estimatedSeconds: scene.estimatedSeconds,
      visualCue: scene.visualCue,
      bRollQuery: scene.bRollQuery,
      sfxCue: scene.sfxCue,
      hyperFrameOverlay: scene.hyperFrameOverlay,
    })),
  );

  return MediaPipelineManifestSchema.parse({
    jobId: script.jobId,
    title: script.title,
    resolution: request.resolution,
    fps: 30,
    targetDurationSeconds,
    smokeMode: Boolean(request.dryRun),
    outputPath,
    voiceover: {
      provider: request.dryRun ? "fallback" : "edge-tts",
      voice: style.voice.ttsVoice,
      language: style.language,
      targetWpm: style.pacing.targetWpm,
      removePauses: true,
      maxPauseMs: style.pacing.maxPauseMs,
    },
    captions: {
      enabled: true,
      engine: request.dryRun ? "fallback" : "whisperx",
      format: "ass",
      burnIn: true,
    },
    audio: {
      duckingDb: style.audioCues.duckingDb,
      normalizeLufs: -14,
    },
    scenes,
  });
}

async function defaultSubprocessRunner(
  cmd: string[],
  options: { cwd: string; timeoutMs: number },
): Promise<SubprocessResult> {
  const proc = Bun.spawn(cmd, {
    cwd: options.cwd,
    stdout: "pipe",
    stderr: "pipe",
  });

  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => {
      try {
        proc.kill();
      } catch {
        // Ignore kill error if process already exited
      }
      reject(new Error(`Subprocess timed out after ${options.timeoutMs}ms: ${cmd.join(" ")}`));
    }, options.timeoutMs);
  });

  const [exitCode, stdout, stderr] = await Promise.race([
    Promise.all([proc.exited, new Response(proc.stdout).text(), new Response(proc.stderr).text()]),
    timeoutPromise,
  ]);

  return { exitCode, stdout, stderr };
}

function parseReportedDuration(stdout: string): number | null {
  // Try JSON line with durationSeconds / duration_seconds
  for (const line of stdout.split("\n").reverse()) {
    const trimmed = line.trim();
    if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      try {
        const parsed = JSON.parse(trimmed) as Record<string, unknown>;
        const value = parsed.durationSeconds ?? parsed.duration_seconds ?? parsed.duration;
        if (typeof value === "number" && Number.isFinite(value) && value > 0) {
          return value;
        }
      } catch {
        // Ignore non-JSON lines
      }
    }
  }

  // Fallback regex for "duration: 742.5s" or "duration=742.5"
  const match = stdout.match(/duration(?:_seconds|Seconds)?\s*[:=]\s*(\d+(?:\.\d+)?)/i);
  if (match?.[1]) {
    const num = Number.parseFloat(match[1]);
    if (Number.isFinite(num) && num > 0) {
      return num;
    }
  }

  return null;
}

export class MediaEngineBridge {
  private readonly mediaEngineDir: string;
  private readonly timeoutMs: number;
  private readonly runner: SubprocessRunner;
  private readonly verifyOutputExists: boolean;

  constructor(options: MediaBridgeOptions = {}) {
    this.mediaEngineDir = resolve(
      options.mediaEngineDir ?? resolve(process.cwd(), "services/media-engine"),
    );
    this.timeoutMs = options.timeoutMs ?? 300_000;
    this.runner = options.runner ?? defaultSubprocessRunner;
    this.verifyOutputExists = options.verifyOutputExists ?? true;
  }

  async checkTools(): Promise<SubprocessResult> {
    if (!existsSync(this.mediaEngineDir)) {
      return {
        exitCode: 1,
        stdout: "",
        stderr: `Media engine directory not found: ${this.mediaEngineDir}`,
      };
    }
    return this.runner(["uv", "run", "media-engine", "check-tools"], {
      cwd: this.mediaEngineDir,
      timeoutMs: Math.min(this.timeoutMs, 30_000),
    });
  }

  async render(manifest: MediaPipelineManifest, manifestPath: string): Promise<MediaRenderResult> {
    const validated = MediaPipelineManifestSchema.parse(manifest);
    const absManifestPath = resolve(manifestPath);
    const absOutputPath = resolve(validated.outputPath);

    await mkdir(dirname(absManifestPath), { recursive: true });
    await mkdir(dirname(absOutputPath), { recursive: true });
    await writeFile(absManifestPath, JSON.stringify(validated, null, 2), "utf8");

    // In dry-run/smoke mode, if media-engine service directory isn't present yet,
    // allow a clean simulated manifest validation result so offline smoke tests succeed.
    if (!existsSync(this.mediaEngineDir)) {
      if (validated.smokeMode) {
        return {
          success: true,
          manifestPath: absManifestPath,
          outputPath: absOutputPath,
          durationSeconds: validated.scenes.reduce((acc, s) => acc + s.estimatedSeconds, 0),
          smokeMode: true,
          exitCode: 0,
          stdout: JSON.stringify({
            status: "simulated-smoke",
            outputPath: absOutputPath,
            durationSeconds: 15,
          }),
          stderr: "",
          simulated: true,
        };
      }
      throw new Error(`Media engine directory not found: ${this.mediaEngineDir}`);
    }

    const args = [
      "uv",
      "run",
      "media-engine",
      "render",
      absManifestPath,
      "--output",
      absOutputPath,
    ];
    if (validated.smokeMode) {
      args.push("--smoke");
    }

    const result = await this.runner(args, {
      cwd: this.mediaEngineDir,
      timeoutMs: this.timeoutMs,
    });

    if (result.exitCode !== 0) {
      throw new Error(
        `media-engine render failed (exit ${result.exitCode}): ${result.stderr || result.stdout}`,
      );
    }

    if (this.verifyOutputExists && !existsSync(absOutputPath)) {
      throw new Error(`media-engine reported success but output file is missing: ${absOutputPath}`);
    }

    const estimatedDuration = validated.scenes.reduce((acc, s) => acc + s.estimatedSeconds, 0);
    const reportedDuration = parseReportedDuration(result.stdout);
    const durationSeconds =
      reportedDuration ??
      (validated.smokeMode ? Math.min(estimatedDuration, 30) : estimatedDuration);

    const minRequiredSeconds = validated.smokeMode ? 1 : validated.targetDurationSeconds;
    if (durationSeconds < minRequiredSeconds) {
      throw new Error(
        `Rendered video duration (${durationSeconds}s) is below minimum required (${minRequiredSeconds}s).`,
      );
    }

    return {
      success: true,
      manifestPath: absManifestPath,
      outputPath: absOutputPath,
      durationSeconds,
      smokeMode: validated.smokeMode,
      exitCode: result.exitCode,
      stdout: result.stdout,
      stderr: result.stderr,
      simulated: false,
    };
  }
}
