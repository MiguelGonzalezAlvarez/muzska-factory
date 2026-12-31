import { existsSync, readFileSync, statSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import {
  MIN_PRODUCTION_DURATION_SECONDS,
  type MediaManifestScene,
  type MediaPipelineManifest,
  MediaPipelineManifestSchema,
  type MuzskaStyleDNA,
  type OverlayEngine,
  type ScriptDocument,
  type VideoJobRequest,
  type VoiceProvider,
  VoiceProviderSchema,
} from "@muzska/contracts";
import { prepareTtsNarration } from "../agents/phonetics.ts";

export const DEFAULT_RENDER_TIMEOUT_MS = 900_000;
export const DEFAULT_SMOKE_TIMEOUT_MS = 120_000;

export class RenderTimeoutError extends Error {
  public readonly retryable = false;

  constructor(message: string) {
    super(message);
    this.name = "RenderTimeoutError";
  }
}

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
  smokeTimeoutMs?: number;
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

function parseEnvTimeoutMs(): number | undefined {
  const raw = process.env.MUZSKA_RENDER_TIMEOUT_MS;
  if (!raw) return undefined;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

function parseEnvVoiceProvider(
  env: Record<string, string | undefined> = process.env,
): VoiceProvider | undefined {
  const raw = env.MUZSKA_VOICE_PROVIDER?.trim();
  if (!raw) return undefined;
  const parsed = VoiceProviderSchema.safeParse(raw);
  return parsed.success ? parsed.data : undefined;
}

function resolveVoiceRefText(
  rawValue?: string,
  env: Record<string, string | undefined> = process.env,
): string | undefined {
  const candidate = rawValue?.trim() || env.MUZSKA_VOICE_REF_TEXT?.trim();
  if (!candidate) return undefined;
  try {
    if (existsSync(candidate) && statSync(candidate).isFile()) {
      const content = readFileSync(candidate, "utf8").trim();
      return content.length > 0 ? content : undefined;
    }
  } catch {
    // Treat as inline text if stat/read fails
  }
  return candidate;
}

export interface ResolveAutoVoiceOptions {
  homeDir?: string;
  env?: Record<string, string | undefined>;
  dryRun?: boolean;
  requestedProvider?: VoiceProvider;
  requestedRef?: string;
  requestedRefText?: string;
  defaultVoice: string;
}

export interface ResolvedVoiceConfig {
  provider: VoiceProvider;
  voice: string;
  referenceAudioPath?: string;
  referenceText?: string;
}

/**
 * Resolves the effective TTS provider & reference assets.
 * - In `--dry-run` (when no explicit provider requested), uses `"offline"` for fast smoke tests.
 * - When `"auto"` (default): checks local F5-Spanish -> local XTTS (`local-clone`) -> `"edge-tts"`.
 */
export function resolveAutoVoiceConfig(options: ResolveAutoVoiceOptions): ResolvedVoiceConfig {
  const env = options.env ?? process.env;
  const home = options.homeDir ?? homedir();
  const envVoiceRef = env.MUZSKA_VOICE_REF_WAV?.trim();
  const explicitRef =
    options.requestedRef?.trim() ||
    (envVoiceRef && envVoiceRef.length > 0 ? envVoiceRef : undefined);
  const explicitRefText = resolveVoiceRefText(options.requestedRefText, env);

  const envProvider = parseEnvVoiceProvider(env);
  if (options.dryRun && !options.requestedProvider && !envProvider) {
    return {
      provider: "offline",
      voice: explicitRef ?? options.defaultVoice,
      ...(explicitRef ? { referenceAudioPath: explicitRef } : {}),
      ...(explicitRefText ? { referenceText: explicitRefText } : {}),
    };
  }

  const chosenProvider: VoiceProvider = options.requestedProvider ?? envProvider ?? "auto";

  if (chosenProvider === "auto") {
    const localShare = join(home, ".local", "share", "muzska-factory");
    const f5Python = env.MUZSKA_F5_PYTHON?.trim() || join(localShare, "f5-env", "bin", "python");
    const f5RefWav = explicitRef ?? join(localShare, "voices", "user", "ref_es_f5_best.wav");
    const f5RefTxtPath = join(localShare, "voices", "user", "ref_es_f5_best.txt");
    const f5RefText =
      explicitRefText ??
      (existsSync(f5RefTxtPath) ? resolveVoiceRefText(f5RefTxtPath, env) : undefined);

    if (existsSync(f5Python) && existsSync(f5RefWav) && f5RefText) {
      return {
        provider: "f5-spanish",
        voice: f5RefWav,
        referenceAudioPath: f5RefWav,
        referenceText: f5RefText,
      };
    }

    const xttsPython =
      env.MUZSKA_VOICE_CLONE_PYTHON?.trim() || join(localShare, "voice-env", "bin", "python");
    const xttsRefWav = explicitRef ?? join(localShare, "voices", "user", "ref_es_clean_20s.wav");
    if (existsSync(xttsPython) && existsSync(xttsRefWav)) {
      return {
        provider: "local-clone",
        voice: xttsRefWav,
        referenceAudioPath: xttsRefWav,
      };
    }

    return {
      provider: "edge-tts",
      voice: options.defaultVoice,
    };
  }

  return {
    provider: chosenProvider,
    voice: explicitRef ?? options.defaultVoice,
    ...(explicitRef ? { referenceAudioPath: explicitRef } : {}),
    ...(explicitRefText ? { referenceText: explicitRefText } : {}),
  };
}

/**
 * Selects a balanced multi-act showcase subset of scenes totaling ~previewMinutes * 60s,
 * showcasing empirical n=20 Muzska89 grammar: clean raw gameplay (`none`), `punchline-card`,
 * `receipt-card`, `vision-sidebar`, numbered chapter banner, rapid `musicMood` switches,
 * and the rare 1x `static-glitch` section divider.
 */
export function selectPreviewScenes(
  scenes: MediaManifestScene[],
  previewMinutes: number,
): MediaManifestScene[] {
  if (scenes.length <= 4) {
    return scenes;
  }

  const targetSeconds = Math.max(20, previewMinutes * 60);
  const selectedIndices = new Set<number>();

  const pickFirst = (predicate: (s: MediaManifestScene, idx: number) => boolean) => {
    const idx = scenes.findIndex((s, i) => !selectedIndices.has(i) && predicate(s, i));
    if (idx !== -1) {
      selectedIndices.add(idx);
    }
  };

  // Empirical n=20 Muzska89 showcase anchors across Acts 1-6
  pickFirst((s) => s.actNumber === 1 && s.hyperFrameOverlay.type === "none");
  pickFirst((s) => s.actNumber === 1 && s.hyperFrameOverlay.type === "punchline-card");
  pickFirst((s) => s.actNumber === 2 && s.hyperFrameOverlay.type === "chapter-banner");
  pickFirst((s) => s.hyperFrameOverlay.type === "receipt-card");
  pickFirst((s) => s.hyperFrameOverlay.type === "vision-sidebar");
  pickFirst((s) => s.transitionIn === "static-glitch");
  pickFirst((s) => s.sfxCue === "censor-beep");
  pickFirst((s) => s.actNumber === 6 && s.hyperFrameOverlay.type === "punchline-card");

  if (selectedIndices.size === 0) {
    selectedIndices.add(0);
    if (scenes.length > 1) selectedIndices.add(1);
    selectedIndices.add(scenes.length - 1);
  }

  const currentDuration = () =>
    Array.from(selectedIndices).reduce((sum, idx) => sum + (scenes[idx]?.estimatedSeconds ?? 0), 0);

  // Fill remaining budget while preferring distinct musicMoods
  const seenMoods = new Set<string>(
    Array.from(selectedIndices)
      .map((i) => scenes[i]?.musicMood)
      .filter((m): m is string => Boolean(m)),
  );
  const preferredActs = [2, 3, 5, 4, 6, 1];
  for (const actNum of preferredActs) {
    if (currentDuration() >= targetSeconds * 0.92) break;
    for (let i = 0; i < scenes.length; i += 1) {
      if (selectedIndices.has(i)) continue;
      const scene = scenes[i];
      if (!scene || scene.actNumber !== actNum) continue;
      if (currentDuration() + scene.estimatedSeconds > targetSeconds * 1.15) continue;
      if (scene.musicMood && !seenMoods.has(scene.musicMood)) {
        seenMoods.add(scene.musicMood);
        selectedIndices.add(i);
        if (currentDuration() >= targetSeconds * 0.92) break;
      }
    }
  }

  for (const actNum of preferredActs) {
    if (currentDuration() >= targetSeconds * 0.92) break;
    for (let i = 0; i < scenes.length; i += 1) {
      if (selectedIndices.has(i)) continue;
      const scene = scenes[i];
      if (!scene || scene.actNumber !== actNum) continue;
      if (currentDuration() + scene.estimatedSeconds > targetSeconds * 1.15) continue;
      selectedIndices.add(i);
      if (currentDuration() >= targetSeconds * 0.92) break;
    }
  }

  return Array.from(selectedIndices)
    .sort((a, b) => a - b)
    .map((idx) => scenes[idx])
    .filter((s): s is MediaManifestScene => s !== undefined);
}

export interface BuildMediaManifestOptions {
  captions?: boolean;
  overlayEngine?: OverlayEngine;
  maxHeroOverlays?: number;
  homeDir?: string;
  env?: Record<string, string | undefined>;
}

export function buildMediaManifest(
  script: ScriptDocument,
  request: VideoJobRequest,
  style: MuzskaStyleDNA,
  outputPath: string,
  options: BuildMediaManifestOptions = {},
): MediaPipelineManifest {
  const allScenes: MediaManifestScene[] = script.acts.flatMap((act) =>
    act.scenes.map((scene) => ({
      sceneId: scene.sceneId,
      actNumber: scene.actNumber,
      narration: scene.narration,
      ttsNarration: scene.ttsNarration ?? prepareTtsNarration(scene.narration),
      estimatedSeconds: scene.estimatedSeconds,
      visualCue: scene.visualCue,
      bRollQuery: scene.bRollQuery,
      sfxCue: scene.sfxCue,
      ...(scene.musicMood ? { musicMood: scene.musicMood } : {}),
      ...(scene.transitionIn ? { transitionIn: scene.transitionIn } : {}),
      ...(scene.visualEffect ? { visualEffect: scene.visualEffect } : {}),
      ...(scene.emotionRef ? { emotionRef: scene.emotionRef } : {}),
      ...(scene.shotBeats ? { shotBeats: scene.shotBeats } : {}),
      ...(scene.shortClipCandidate ? { shortClipCandidate: true } : {}),
      ...(scene.receiptSourceUrl ? { receiptSourceUrl: scene.receiptSourceUrl } : {}),
      ...(scene.diagramSpec ? { diagramSpec: scene.diagramSpec } : {}),
      ...(scene.aceStepPrompt ? { aceStepPrompt: scene.aceStepPrompt } : {}),
      ...(scene.censorBeepAtEnd !== undefined ? { censorBeepAtEnd: scene.censorBeepAtEnd } : {}),
      hyperFrameOverlay: scene.hyperFrameOverlay,
    })),
  );

  const isPreview = typeof request.previewMinutes === "number" && request.previewMinutes > 0;
  const scenes = isPreview
    ? selectPreviewScenes(allScenes, request.previewMinutes as number)
    : allScenes;

  const targetDurationSeconds = isPreview
    ? Math.max(10, Math.round(scenes.reduce((sum, s) => sum + s.estimatedSeconds, 0)))
    : Math.max(request.minDurationMinutes * 60, MIN_PRODUCTION_DURATION_SECONDS);

  const resolvedVoice = resolveAutoVoiceConfig({
    homeDir: options.homeDir,
    env: options.env,
    dryRun: request.dryRun,
    requestedProvider: request.voiceProvider,
    requestedRef: request.voiceRef,
    requestedRefText: request.voiceRefText,
    defaultVoice: style.voice.ttsVoice,
  });

  const captionsEnabled = Boolean(options.captions);

  return MediaPipelineManifestSchema.parse({
    jobId: script.jobId,
    title: script.title,
    resolution: request.resolution,
    fps: 30,
    targetDurationSeconds,
    smokeMode: Boolean(request.dryRun),
    outputPath,
    voiceover: {
      provider: resolvedVoice.provider,
      voice: resolvedVoice.voice,
      ...(resolvedVoice.referenceAudioPath
        ? { referenceAudioPath: resolvedVoice.referenceAudioPath }
        : {}),
      ...(resolvedVoice.referenceText ? { referenceText: resolvedVoice.referenceText } : {}),
      language: style.language,
      targetWpm: style.pacing.targetWpm,
      removePauses: true,
      maxPauseMs: Math.max(style.pacing.maxPauseMs, 2500),
    },
    captions: {
      enabled: captionsEnabled,
      engine: captionsEnabled ? (request.dryRun ? "fallback" : "whisperx") : "fallback",
      format: "ass",
      burnIn: captionsEnabled,
    },
    audio: {
      duckingDb: style.audioCues.duckingDb,
      normalizeLufs: -14,
    },
    overlayPolicy: {
      engine: options.overlayEngine ?? "auto",
      maxHeroOverlays: options.maxHeroOverlays ?? 8,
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

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      try {
        proc.kill();
      } catch {
        // Ignore kill error if process already exited
      }
      reject(
        new RenderTimeoutError(
          `Subprocess timed out after ${options.timeoutMs}ms: ${cmd.join(" ")}`,
        ),
      );
    }, options.timeoutMs);
  });

  try {
    const [exitCode, stdout, stderr] = await Promise.race([
      Promise.all([
        proc.exited,
        new Response(proc.stdout).text(),
        new Response(proc.stderr).text(),
      ]),
      timeoutPromise,
    ]);
    return { exitCode, stdout, stderr };
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

function extractDurationFromObject(parsed: unknown): number | null {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return null;
  }
  const record = parsed as Record<string, unknown>;
  const value = record.durationSeconds ?? record.duration_seconds ?? record.duration;
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return value;
  }
  return null;
}

function extractLastJsonObject(text: string): string | null {
  let depth = 0;
  let inString = false;
  let escaped = false;
  let startIdx = -1;
  let lastBlock: string | null = null;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === "{") {
      if (depth === 0) {
        startIdx = i;
      }
      depth += 1;
    } else if (ch === "}" && depth > 0) {
      depth -= 1;
      if (depth === 0 && startIdx !== -1) {
        lastBlock = text.slice(startIdx, i + 1);
        startIdx = -1;
      }
    }
  }

  return lastBlock;
}

export function parseReportedDuration(stdout: string): number | null {
  const trimmed = stdout.trim();
  if (!trimmed) {
    return null;
  }

  // 1. Try parsing full stdout as JSON (handles multi-line pretty-printed RenderReport JSON)
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    try {
      const duration = extractDurationFromObject(JSON.parse(trimmed));
      if (duration !== null) {
        return duration;
      }
    } catch {
      // Fall through to balanced JSON block extraction
    }
  }

  // 2. Extract the last balanced {...} JSON block (handles log-prefixed multi-line JSON)
  const lastJsonBlock = extractLastJsonObject(trimmed);
  if (lastJsonBlock) {
    try {
      const duration = extractDurationFromObject(JSON.parse(lastJsonBlock));
      if (duration !== null) {
        return duration;
      }
    } catch {
      // Fall through to regex fallback
    }
  }

  // 3. Fallback regex supporting both quoted JSON keys and plain key=value / key: value logs
  const match = stdout.match(/"?duration(?:_seconds|Seconds)?"?\s*[:=]\s*(\d+(?:\.\d+)?)/i);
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
  public readonly timeoutMs: number;
  public readonly smokeTimeoutMs: number;
  private readonly runner: SubprocessRunner;
  private readonly verifyOutputExists: boolean;

  constructor(options: MediaBridgeOptions = {}) {
    this.mediaEngineDir = resolve(
      options.mediaEngineDir ?? resolve(process.cwd(), "services/media-engine"),
    );
    const envTimeout = parseEnvTimeoutMs();
    this.timeoutMs = options.timeoutMs ?? envTimeout ?? DEFAULT_RENDER_TIMEOUT_MS;
    this.smokeTimeoutMs = options.smokeTimeoutMs ?? options.timeoutMs ?? DEFAULT_SMOKE_TIMEOUT_MS;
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

    const effectiveTimeoutMs = validated.smokeMode ? this.smokeTimeoutMs : this.timeoutMs;
    const result = await this.runner(args, {
      cwd: this.mediaEngineDir,
      timeoutMs: effectiveTimeoutMs,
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

    if (reportedDuration === null && !validated.smokeMode) {
      throw new Error(
        "media-engine render completed without reporting durationSeconds in stdout; refusing to trust script estimate in non-smoke mode.",
      );
    }

    const durationSeconds = reportedDuration ?? Math.min(estimatedDuration, 30);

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
