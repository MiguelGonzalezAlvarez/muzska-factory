import { existsSync } from "node:fs";
import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import {
  type EvalScorecard,
  type ExperimentRun,
  type FeedbackMetric,
  type GateDecision,
  MIN_PRODUCTION_DURATION_SECONDS,
  type MediaPipelineManifest,
  type ModelVersion,
  ModelVersionSchema,
  type MuzskaStyleDNA,
  type OverlayEngine,
  type ReferenceBlueprint,
  ReferenceBlueprintSchema,
  type ResearchDossier,
  ResearchDossierSchema,
  type ScriptDocument,
  ScriptDocumentSchema,
  type VideoJobRequest,
  VideoJobRequestSchema,
  isProductionDurationCompliant,
} from "@muzska/contracts";
import {
  ChampionChallengerGate,
  ExperimentTracker,
  FeedbackLoop,
  ModelRegistry,
  evaluateScript,
} from "@muzska/registry";
import { type FirecrawlAdapterOptions, FirecrawlResearchAdapter } from "../adapters/firecrawl.ts";
import {
  type MediaBridgeOptions,
  MediaEngineBridge,
  type MediaRenderResult,
  RenderTimeoutError,
  buildMediaManifest,
} from "../adapters/media-bridge.ts";
import { prepareTtsNarration } from "../agents/phonetics.ts";
import {
  DEFAULT_MUZSKA_STYLE_DNA,
  MuzskaScriptwriter,
  type ScriptwriterOptions,
} from "../agents/scriptwriter.ts";

export const FACTORY_STAGES = [
  "Intake",
  "StyleLoad",
  "DeepResearch",
  "ScriptGeneration",
  "ChampionChallengerEval",
  "AssetProduction",
  "VideoRender",
  "QualityGate",
] as const;

export type FactoryStage = (typeof FACTORY_STAGES)[number];

export type StageStatus =
  | "pending"
  | "running"
  | "awaiting_approval"
  | "completed"
  | "failed"
  | "skipped";

export type RunStatus = "running" | "awaiting_approval" | "completed" | "failed";

export interface StageRecord {
  stage: FactoryStage;
  status: StageStatus;
  attempts: number;
  startedAt?: string;
  completedAt?: string;
  durationMs?: number;
  artifactPath?: string;
  error?: string;
}

export interface QualityGateReport {
  passed: boolean;
  checks: Array<{
    name: string;
    passed: boolean;
    detail: string;
  }>;
  feedbackMetric?: FeedbackMetric;
}

export interface WorkflowArtifacts {
  referenceBlueprint?: ReferenceBlueprint;
  styleVersion?: string;
  styleDna?: MuzskaStyleDNA;
  researchDossier?: ResearchDossier;
  script?: ScriptDocument;
  scorecard?: EvalScorecard;
  experimentRun?: ExperimentRun;
  gateDecision?: GateDecision;
  mediaManifest?: MediaPipelineManifest;
  renderResult?: MediaRenderResult;
  qualityGate?: QualityGateReport;
}

export interface WorkflowRunState {
  runId: string;
  status: RunStatus;
  createdAt: string;
  updatedAt: string;
  request: VideoJobRequest;
  currentStage: FactoryStage | null;
  stages: Record<FactoryStage, StageRecord>;
  artifactPaths: Record<string, string>;
  summary?: {
    title: string;
    styleVersion: string;
    wordCount: number;
    estimatedSeconds: number;
    compositeScore: number;
    outputPath: string;
    qaPassed: boolean;
  };
  error?: string;
}

export type TelemetryEventType =
  | "run:start"
  | "stage:start"
  | "stage:retry"
  | "stage:complete"
  | "stage:failed"
  | "gate:waiting"
  | "gate:approved"
  | "gate:rejected"
  | "run:complete"
  | "run:failed";

export interface TelemetryEvent {
  runId: string;
  timestamp: string;
  type: TelemetryEventType;
  stage?: FactoryStage;
  attempt?: number;
  durationMs?: number;
  metadata?: Record<string, unknown>;
}

export type ApprovalDecision = {
  approved: boolean;
  reason?: string;
};

export type ApprovalHandler = (
  stage: FactoryStage,
  state: WorkflowRunState,
) => Promise<ApprovalDecision> | ApprovalDecision;

export interface FactoryEngineOptions {
  workspaceRoot?: string;
  runsDir?: string;
  outputDir?: string;
  presetPath?: string;
  maxRetries?: number;
  retryDelayMs?: number;
  approvalGates?: FactoryStage[];
  autoApprove?: boolean;
  captions?: boolean;
  overlayEngine?: OverlayEngine;
  scriptFile?: string;
  onApprovalRequired?: ApprovalHandler;
  onEvent?: (event: TelemetryEvent) => void;
  researchAdapter?: FirecrawlResearchAdapter;
  researchOptions?: FirecrawlAdapterOptions;
  scriptwriter?: MuzskaScriptwriter;
  scriptwriterOptions?: ScriptwriterOptions;
  mediaBridge?: MediaEngineBridge;
  mediaBridgeOptions?: MediaBridgeOptions;
  registry?: ModelRegistry;
  experiments?: ExperimentTracker;
  feedbackLoop?: FeedbackLoop;
}

export interface FactoryRunResult {
  runId: string;
  runDir: string;
  state: WorkflowRunState;
  artifacts: WorkflowArtifacts;
  events: TelemetryEvent[];
}

export interface ResumeRunOptions {
  autoApprove?: boolean;
}

function createInitialStages(): Record<FactoryStage, StageRecord> {
  const stages = {} as Record<FactoryStage, StageRecord>;
  for (const stage of FACTORY_STAGES) {
    stages[stage] = {
      stage,
      status: "pending",
      attempts: 0,
    };
  }
  return stages;
}

function slugifyTitle(title: string): string {
  const raw = title
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9]+/g, "-");
  let start = 0;
  let end = raw.length;
  while (start < end && raw[start] === "-") start += 1;
  while (end > start && raw[end - 1] === "-") end -= 1;
  return raw.slice(start, end).slice(0, 48) || "video";
}

function generateRunId(title: string): string {
  const stamp = new Date()
    .toISOString()
    .replace(/[-:.TZ]/g, "")
    .slice(0, 14);
  const rand = Math.random().toString(36).slice(2, 6);
  return `${stamp}-${slugifyTitle(title).slice(0, 20)}-${rand}`;
}

function isNonRetryableError(err: unknown): boolean {
  if (err instanceof RenderTimeoutError) {
    return true;
  }
  if (err && typeof err === "object" && "retryable" in err) {
    return (err as { retryable?: unknown }).retryable === false;
  }
  if (err instanceof Error && /\btimed out\b/i.test(err.message)) {
    return true;
  }
  return false;
}

async function sleep(ms: number): Promise<void> {
  if (ms <= 0) return;
  await new Promise((resolveTimer) => setTimeout(resolveTimer, ms));
}

export async function getRunStatus(
  runId: string,
  runsDir: string = resolve(process.cwd(), ".factory/runs"),
): Promise<WorkflowRunState | null> {
  const statePath = join(runsDir, runId, "state.json");
  if (!existsSync(statePath)) {
    return null;
  }
  const raw = await readFile(statePath, "utf8");
  return JSON.parse(raw) as WorkflowRunState;
}

export class MuzskaFactoryEngine {
  private readonly workspaceRoot: string;
  private readonly runsDir: string;
  private readonly outputDir: string;
  private readonly presetPath: string;
  private readonly maxRetries: number;
  private readonly retryDelayMs: number;
  private readonly approvalGates: Set<FactoryStage>;
  private readonly autoApprove: boolean;
  private readonly captions: boolean;
  private readonly overlayEngine?: OverlayEngine;
  private readonly scriptFile?: string;
  private readonly onApprovalRequired?: ApprovalHandler;
  private readonly onEvent?: (event: TelemetryEvent) => void;

  private readonly registry: ModelRegistry;
  private readonly experiments: ExperimentTracker;
  private readonly feedbackLoop: FeedbackLoop;
  private readonly gate: ChampionChallengerGate;
  private readonly researchAdapter?: FirecrawlResearchAdapter;
  private readonly researchOptions?: FirecrawlAdapterOptions;
  private readonly scriptwriter?: MuzskaScriptwriter;
  private readonly scriptwriterOptions?: ScriptwriterOptions;
  private readonly mediaBridge?: MediaEngineBridge;
  private readonly mediaBridgeOptions?: MediaBridgeOptions;

  constructor(options: FactoryEngineOptions = {}) {
    this.workspaceRoot = resolve(options.workspaceRoot ?? process.cwd());
    this.runsDir = resolve(options.runsDir ?? join(this.workspaceRoot, ".factory/runs"));
    this.outputDir = resolve(options.outputDir ?? join(this.workspaceRoot, "output"));
    this.presetPath = resolve(
      options.presetPath ?? join(this.workspaceRoot, "registry/presets/muzska_v1.json"),
    );
    this.maxRetries = options.maxRetries ?? 2;
    this.retryDelayMs = options.retryDelayMs ?? 25;
    this.approvalGates = new Set<FactoryStage>(options.approvalGates ?? ["AssetProduction"]);
    this.autoApprove = options.autoApprove ?? false;
    this.captions = options.captions ?? false;
    this.overlayEngine = options.overlayEngine;
    this.scriptFile = options.scriptFile ? resolve(options.scriptFile) : undefined;
    this.onApprovalRequired = options.onApprovalRequired;
    this.onEvent = options.onEvent;

    this.registry =
      options.registry ?? new ModelRegistry(join(this.workspaceRoot, "registry/models"));
    this.experiments =
      options.experiments ??
      new ExperimentTracker(join(this.workspaceRoot, "registry/experiments"));
    this.feedbackLoop =
      options.feedbackLoop ?? new FeedbackLoop(join(this.workspaceRoot, "registry/feedback"));
    this.gate = new ChampionChallengerGate(this.registry);

    this.researchAdapter = options.researchAdapter;
    this.researchOptions = options.researchOptions;
    this.scriptwriter = options.scriptwriter;
    this.scriptwriterOptions = options.scriptwriterOptions;
    this.mediaBridge = options.mediaBridge;
    this.mediaBridgeOptions = options.mediaBridgeOptions;
  }

  async run(rawRequest: Partial<VideoJobRequest> & { title: string }): Promise<FactoryRunResult> {
    const request = VideoJobRequestSchema.parse(rawRequest);
    const runId = generateRunId(request.title);
    const runDir = join(this.runsDir, runId);
    await mkdir(runDir, { recursive: true });

    const now = new Date().toISOString();
    const state: WorkflowRunState = {
      runId,
      status: "running",
      createdAt: now,
      updatedAt: now,
      request,
      currentStage: null,
      stages: createInitialStages(),
      artifactPaths: {},
    };

    const artifacts: WorkflowArtifacts = {};
    return this.executeStages(runId, runDir, state, artifacts, {
      isResume: false,
      grantGateApproval: false,
    });
  }

  async resume(runId: string, options: ResumeRunOptions = {}): Promise<FactoryRunResult> {
    const runDir = join(this.runsDir, runId);
    const state = await getRunStatus(runId, this.runsDir);
    if (!state) {
      throw new Error(`Run not found: ${runId}`);
    }
    if (state.status === "completed") {
      return {
        runId,
        runDir,
        state,
        artifacts: await this.loadPersistedArtifacts(runDir),
        events: [],
      };
    }

    const artifacts = await this.loadPersistedArtifacts(runDir);
    state.status = "running";
    state.error = undefined;

    return this.executeStages(runId, runDir, state, artifacts, {
      isResume: true,
      grantGateApproval: options.autoApprove ?? true,
    });
  }

  private async loadPersistedArtifacts(runDir: string): Promise<WorkflowArtifacts> {
    const artifacts: WorkflowArtifacts = {};

    const stylePath = join(runDir, "style-dna.json");
    if (existsSync(stylePath)) {
      const model = ModelVersionSchema.parse(JSON.parse(await readFile(stylePath, "utf8")));
      artifacts.styleVersion = model.version;
      artifacts.styleDna = model.styleDna;
    }

    const dossierPath = join(runDir, "research-dossier.json");
    if (existsSync(dossierPath)) {
      artifacts.researchDossier = ResearchDossierSchema.parse(
        JSON.parse(await readFile(dossierPath, "utf8")),
      );
    }

    const scriptPath = join(runDir, "script.json");
    if (existsSync(scriptPath)) {
      artifacts.script = ScriptDocumentSchema.parse(JSON.parse(await readFile(scriptPath, "utf8")));
    }

    const evalPath = join(runDir, "eval-scorecard.json");
    if (existsSync(evalPath)) {
      const parsed = JSON.parse(await readFile(evalPath, "utf8")) as {
        scorecard?: EvalScorecard;
        experimentRun?: ExperimentRun;
        gateDecision?: GateDecision | null;
      };
      artifacts.scorecard = parsed.scorecard;
      artifacts.experimentRun = parsed.experimentRun;
      if (parsed.gateDecision) {
        artifacts.gateDecision = parsed.gateDecision;
      }
    }

    const manifestPath = join(runDir, "media-manifest.json");
    if (existsSync(manifestPath)) {
      artifacts.mediaManifest = JSON.parse(
        await readFile(manifestPath, "utf8"),
      ) as MediaPipelineManifest;
    }

    const renderPath = join(runDir, "render-result.json");
    if (existsSync(renderPath)) {
      artifacts.renderResult = JSON.parse(await readFile(renderPath, "utf8")) as MediaRenderResult;
    }

    return artifacts;
  }

  private async executeStages(
    runId: string,
    runDir: string,
    state: WorkflowRunState,
    artifacts: WorkflowArtifacts,
    execOpts: { isResume: boolean; grantGateApproval: boolean },
  ): Promise<FactoryRunResult> {
    const request = state.request;
    const events: TelemetryEvent[] = [];

    const emit = async (
      type: TelemetryEventType,
      extra: Omit<TelemetryEvent, "runId" | "timestamp" | "type"> = {},
    ) => {
      const event: TelemetryEvent = {
        runId,
        timestamp: new Date().toISOString(),
        type,
        ...extra,
      };
      events.push(event);
      this.onEvent?.(event);
      await appendFile(join(runDir, "events.jsonl"), `${JSON.stringify(event)}\n`, "utf8");
    };

    const persistState = async () => {
      state.updatedAt = new Date().toISOString();
      await writeFile(join(runDir, "state.json"), `${JSON.stringify(state, null, 2)}\n`, "utf8");
    };

    const persistArtifact = async (filename: string, data: unknown): Promise<string> => {
      const filePath = join(runDir, filename);
      await writeFile(filePath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
      state.artifactPaths[filename] = filePath;
      return filePath;
    };

    await persistState();
    await emit("run:start", {
      metadata: {
        title: request.title,
        mediaType: request.mediaType,
        dryRun: request.dryRun,
        autoApprove: request.autoApprove || this.autoApprove || execOpts.grantGateApproval,
        resumed: execOpts.isResume,
      },
    });

    const stageExecutors: Record<FactoryStage, () => Promise<string | undefined>> = {
      Intake: async () => {
        const validated = VideoJobRequestSchema.parse(request);
        if (validated.referenceBlueprintPath) {
          const bpPath = resolve(this.workspaceRoot, validated.referenceBlueprintPath);
          if (!existsSync(bpPath)) {
            throw new Error(`Reference blueprint not found: ${bpPath}`);
          }
          const parsedBp = ReferenceBlueprintSchema.parse(
            JSON.parse(await readFile(bpPath, "utf8")),
          );
          artifacts.referenceBlueprint = parsedBp;
          await persistArtifact("reference-blueprint.json", parsedBp);
        }
        return persistArtifact("intake-request.json", validated);
      },

      StyleLoad: async () => {
        const model = this.loadOrBootstrapStyle(request.styleTag);
        artifacts.styleVersion = model.version;
        artifacts.styleDna = model.styleDna;
        return persistArtifact("style-dna.json", model);
      },

      DeepResearch: async () => {
        const adapter =
          this.researchAdapter ??
          new FirecrawlResearchAdapter({
            forceOffline: request.dryRun,
            ...this.researchOptions,
          });
        const dossier = await adapter.research(request.title, request.mediaType);
        artifacts.researchDossier = dossier;
        return persistArtifact("research-dossier.json", dossier);
      },

      ScriptGeneration: async () => {
        if (!artifacts.researchDossier || !artifacts.styleDna) {
          throw new Error("Missing researchDossier or styleDna before ScriptGeneration");
        }
        const scriptStart = Date.now();
        let script: ScriptDocument;
        if (this.scriptFile) {
          const rawJson = JSON.parse(await readFile(this.scriptFile, "utf8")) as unknown;
          const parsed = ScriptDocumentSchema.parse(rawJson);
          script = {
            ...parsed,
            jobId: runId,
            acts: parsed.acts.map((act) => ({
              ...act,
              scenes: act.scenes.map((scene) => ({
                ...scene,
                ttsNarration: scene.ttsNarration ?? prepareTtsNarration(scene.narration),
              })),
            })),
          };
        } else {
          const writer =
            this.scriptwriter ??
            new MuzskaScriptwriter({
              forceDeterministic: request.dryRun,
              ...this.scriptwriterOptions,
            });
          script = await writer.generate(artifacts.researchDossier, artifacts.styleDna, {
            jobId: runId,
            minDurationMinutes: request.minDurationMinutes,
            referenceBlueprint: artifacts.referenceBlueprint,
          });
        }
        artifacts.script = script;
        const scriptDurationMs = Date.now() - scriptStart;
        state.artifactPaths.scriptGenerationLatencyMs = String(scriptDurationMs);
        return persistArtifact("script.json", script);
      },

      ChampionChallengerEval: async () => {
        if (!artifacts.script || !artifacts.styleDna || !artifacts.styleVersion) {
          throw new Error("Missing script or style before ChampionChallengerEval");
        }

        const evalStart = Date.now();
        const scorecard = evaluateScript(artifacts.script, {
          runId,
          modelVersion: artifacts.styleVersion,
          styleDna: artifacts.styleDna,
          minDurationSeconds: Math.max(
            request.minDurationMinutes * 60,
            MIN_PRODUCTION_DURATION_SECONDS,
          ),
        });
        artifacts.scorecard = scorecard;

        const latencyMs =
          Number(state.artifactPaths.scriptGenerationLatencyMs ?? 0) + (Date.now() - evalStart);
        const experimentRun = this.experiments.logRun({
          runId: `exp_${runId}`,
          modelVersion: artifacts.styleVersion,
          title: request.title,
          latencyMs,
          wordCount: artifacts.script.totalWordCount,
          estimatedSeconds: artifacts.script.totalEstimatedSeconds,
          scorecard,
          configSnapshot: {
            styleTag: request.styleTag,
            resolution: request.resolution,
            dryRun: request.dryRun,
          },
        });
        artifacts.experimentRun = experimentRun;

        const champion = this.registry.getChampion();
        const challenger = this.registry.getChallenger();
        if (
          champion &&
          challenger &&
          artifacts.styleVersion === challenger.version &&
          champion.version !== challenger.version
        ) {
          const championRuns = this.experiments.listRuns({ modelVersion: champion.version });
          if (championRuns.length > 0) {
            artifacts.gateDecision = this.gate.evaluateScorecards({
              championVersion: champion.version,
              challengerVersion: challenger.version,
              championScorecards: championRuns.map((r) => r.scorecard),
              challengerScorecards: [scorecard],
              autoPromote: false,
            });
          }
        }

        return persistArtifact("eval-scorecard.json", {
          scorecard,
          experimentRun,
          gateDecision: artifacts.gateDecision ?? null,
        });
      },

      AssetProduction: async () => {
        if (!artifacts.script || !artifacts.styleDna) {
          throw new Error("Missing script or styleDna before AssetProduction");
        }
        const outputFilename = `${slugifyTitle(request.title)}-${runId}.mp4`;
        const outputPath = join(this.outputDir, outputFilename);
        const manifest = buildMediaManifest(
          artifacts.script,
          request,
          artifacts.styleDna,
          outputPath,
          { captions: this.captions, overlayEngine: this.overlayEngine },
        );
        artifacts.mediaManifest = manifest;
        return persistArtifact("media-manifest.json", manifest);
      },

      VideoRender: async () => {
        if (!artifacts.mediaManifest) {
          throw new Error("Missing mediaManifest before VideoRender");
        }
        const bridge =
          this.mediaBridge ??
          new MediaEngineBridge({
            mediaEngineDir: join(this.workspaceRoot, "services/media-engine"),
            ...this.mediaBridgeOptions,
          });
        const manifestPath = join(runDir, "media-manifest.json");
        const renderResult = await bridge.render(artifacts.mediaManifest, manifestPath);
        artifacts.renderResult = renderResult;
        return persistArtifact("render-result.json", renderResult);
      },

      QualityGate: async () => {
        if (!artifacts.script || !artifacts.scorecard || !artifacts.renderResult) {
          throw new Error("Missing upstream artifacts before QualityGate");
        }

        const minSeconds = Math.max(
          request.minDurationMinutes * 60,
          MIN_PRODUCTION_DURATION_SECONDS,
        );
        const renderMinSeconds =
          typeof request.previewMinutes === "number" && request.previewMinutes > 0
            ? Math.max(10, Math.round(request.previewMinutes * 60 * 0.5))
            : minSeconds;
        const scriptCompliant = isProductionDurationCompliant(artifacts.script, minSeconds);
        const renderCompliant = artifacts.renderResult.smokeMode
          ? artifacts.renderResult.durationSeconds >= 1
          : artifacts.renderResult.durationSeconds >= renderMinSeconds;

        const checks = [
          {
            name: "script_duration_compliance",
            passed: scriptCompliant,
            detail: `Script estimated ${artifacts.script.totalEstimatedSeconds}s (min ${minSeconds}s, ${artifacts.script.totalWordCount} words).`,
          },
          {
            name: "eval_hard_gates",
            passed: artifacts.scorecard.passedHardGates,
            detail: artifacts.scorecard.passedHardGates
              ? `Composite score ${artifacts.scorecard.compositeScore.toFixed(4)} passed all hard gates.`
              : `Hard gate failures: ${artifacts.scorecard.hardGateFailures.join("; ")}`,
          },
          {
            name: "render_output_valid",
            passed: artifacts.renderResult.success && renderCompliant,
            detail: `Render exit=${artifacts.renderResult.exitCode}, duration=${artifacts.renderResult.durationSeconds}s, smokeMode=${artifacts.renderResult.smokeMode}, output=${artifacts.renderResult.outputPath}.`,
          },
        ];

        const passed = checks.every((c) => c.passed);
        const totalMinutes = Math.max(artifacts.script.totalEstimatedSeconds / 60, 0.1);
        const totalScenes = artifacts.script.acts.reduce((sum, a) => sum + a.scenes.length, 0);
        const editCutDensityPerMin = Number((totalScenes / totalMinutes).toFixed(2));

        const feedbackMetric = this.feedbackLoop.record({
          runId,
          modelVersion: artifacts.styleVersion ?? "v1",
          retentionProxy: artifacts.scorecard.compositeScore,
          editCutDensityPerMin,
          qaPassed: passed,
          notes: checks.map((c) => `${c.name}: ${c.passed ? "PASS" : "FAIL"}`),
        });

        const qaReport: QualityGateReport = {
          passed,
          checks,
          feedbackMetric,
        };
        artifacts.qualityGate = qaReport;

        const artifactPath = await persistArtifact("quality-gate.json", qaReport);
        if (!passed) {
          const failedNames = checks
            .filter((c) => !c.passed)
            .map((c) => `${c.name} (${c.detail})`)
            .join("; ");
          throw new Error(`QualityGate failed: ${failedNames}`);
        }
        return artifactPath;
      },
    };

    try {
      for (const stage of FACTORY_STAGES) {
        const record = state.stages[stage];
        if (execOpts.isResume && record.status === "completed") {
          continue;
        }

        state.currentStage = stage;

        // Human-in-the-loop approval gate check before executing gated stage
        const isGated = this.approvalGates.has(stage);
        const isAutoApproved = Boolean(
          request.autoApprove || this.autoApprove || execOpts.grantGateApproval,
        );

        if (isGated) {
          if (isAutoApproved) {
            await emit("gate:approved", {
              stage,
              metadata: { mode: execOpts.isResume ? "resume" : "auto" },
            });
          } else if (this.onApprovalRequired) {
            record.status = "awaiting_approval";
            state.status = "awaiting_approval";
            await persistState();
            await emit("gate:waiting", { stage });

            const decision = await this.onApprovalRequired(stage, state);
            if (!decision.approved) {
              record.status = "failed";
              record.error = decision.reason ?? "Rejected at human approval gate";
              state.status = "failed";
              state.error = record.error;
              await persistState();
              await emit("gate:rejected", { stage, metadata: { reason: record.error } });
              await emit("run:failed", { stage, metadata: { reason: record.error } });
              return { runId, runDir, state, artifacts, events };
            }

            state.status = "running";
            await emit("gate:approved", { stage, metadata: { mode: "human" } });
          } else {
            record.status = "awaiting_approval";
            state.status = "awaiting_approval";
            await persistState();
            await emit("gate:waiting", {
              stage,
              metadata: {
                message: `Paused awaiting approval. Run 'resume ${runId}' or re-run with --auto.`,
              },
            });
            return { runId, runDir, state, artifacts, events };
          }
        }

        const stageStart = Date.now();
        record.status = "running";
        record.startedAt = new Date().toISOString();
        await persistState();

        let lastError: unknown;
        let succeeded = false;

        for (let attempt = 1; attempt <= this.maxRetries + 1; attempt += 1) {
          record.attempts = attempt;
          await emit(attempt === 1 ? "stage:start" : "stage:retry", { stage, attempt });
          try {
            const artifactPath = await stageExecutors[stage]();
            record.status = "completed";
            record.completedAt = new Date().toISOString();
            record.durationMs = Date.now() - stageStart;
            record.artifactPath = artifactPath;
            record.error = undefined;
            succeeded = true;
            await persistState();
            await emit("stage:complete", {
              stage,
              attempt,
              durationMs: record.durationMs,
              metadata: artifactPath ? { artifactPath } : undefined,
            });
            break;
          } catch (err) {
            lastError = err;
            const message = err instanceof Error ? err.message : String(err);
            record.error = message;
            if (isNonRetryableError(err)) {
              break;
            }
            if (attempt <= this.maxRetries) {
              await sleep(this.retryDelayMs * attempt);
            }
          }
        }

        if (!succeeded) {
          const errorMessage =
            lastError instanceof Error ? lastError.message : String(lastError ?? "Unknown error");
          record.status = "failed";
          record.completedAt = new Date().toISOString();
          record.durationMs = Date.now() - stageStart;
          record.error = errorMessage;
          state.status = "failed";
          state.error = `Stage ${stage} failed: ${errorMessage}`;
          await persistState();
          await emit("stage:failed", {
            stage,
            attempt: record.attempts,
            durationMs: record.durationMs,
            metadata: { error: errorMessage },
          });
          await emit("run:failed", { stage, metadata: { error: errorMessage } });
          return { runId, runDir, state, artifacts, events };
        }
      }

      state.status = "completed";
      state.currentStage = null;
      state.summary = {
        title: request.title,
        styleVersion: artifacts.styleVersion ?? "v1",
        wordCount: artifacts.script?.totalWordCount ?? 0,
        estimatedSeconds: artifacts.script?.totalEstimatedSeconds ?? 0,
        compositeScore: artifacts.scorecard?.compositeScore ?? 0,
        outputPath: artifacts.renderResult?.outputPath ?? "",
        qaPassed: artifacts.qualityGate?.passed ?? false,
      };
      await persistState();
      await emit("run:complete", { metadata: state.summary });

      return { runId, runDir, state, artifacts, events };
    } catch (unexpected) {
      const message = unexpected instanceof Error ? unexpected.message : String(unexpected);
      state.status = "failed";
      state.error = message;
      await persistState();
      await emit("run:failed", { metadata: { error: message } });
      return { runId, runDir, state, artifacts, events };
    }
  }

  private loadOrBootstrapStyle(styleTag: string): ModelVersion {
    const existing = this.registry.getVersion(styleTag);
    if (existing) {
      return existing;
    }

    if (styleTag === "@champion") {
      if (existsSync(this.presetPath)) {
        return this.registry.bootstrapFromPreset(this.presetPath);
      }
      return this.registry.register({
        version: "v1",
        description: "Default Muzska89 Poniendo a Parir Style DNA v1",
        styleDna: DEFAULT_MUZSKA_STYLE_DNA,
        hyperparameters: {
          targetWpm: DEFAULT_MUZSKA_STYLE_DNA.pacing.targetWpm,
          minDurationSeconds: DEFAULT_MUZSKA_STYLE_DNA.pacing.minDurationSeconds,
          minWordCount: DEFAULT_MUZSKA_STYLE_DNA.pacing.minWordCount,
          visualCueIntervalSeconds: DEFAULT_MUZSKA_STYLE_DNA.pacing.visualCueIntervalSeconds,
        },
        tag: "@champion",
      });
    }

    throw new Error(`Style tag or version not found in registry: ${styleTag}`);
  }
}
