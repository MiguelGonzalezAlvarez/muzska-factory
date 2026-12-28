import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { type EvalScorecard, type ExperimentRun, ExperimentRunSchema } from "@muzska/contracts";

export interface LogExperimentInput {
  runId?: string;
  modelVersion: string;
  title: string;
  latencyMs: number;
  wordCount: number;
  estimatedSeconds: number;
  scorecard: EvalScorecard;
  configSnapshot?: Record<string, unknown>;
  createdAt?: string;
}

export interface ExperimentFilter {
  modelVersion?: string;
  title?: string;
}

export interface RankExperimentsOptions extends ExperimentFilter {
  onlyPassingHardGates?: boolean;
}

export interface ExperimentComparison {
  runA: ExperimentRun;
  runB: ExperimentRun;
  scoreDelta: number;
  latencyDeltaMs: number;
  wordCountDelta: number;
  dimensionDeltas: {
    durationCompliance: number;
    sarcasmAndContrast: number;
    structuralFidelity: number;
    visualCueDensity: number;
    antiSlopPenalty: number;
  };
  winner: string | "tie";
}

function atomicWriteJson(filePath: string, data: unknown): void {
  const tempPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tempPath, `${JSON.stringify(data, null, 2)}\n`, "utf-8");
  renameSync(tempPath, filePath);
}

function parseRunSequence(runId: string): number | null {
  const match = /^run_(\d+)$/.exec(runId);
  if (!match || !match[1]) {
    return null;
  }
  return Number.parseInt(match[1], 10);
}

export class ExperimentTracker {
  public readonly baseDir: string;

  constructor(baseDir: string = resolve(process.cwd(), "registry/experiments")) {
    this.baseDir = baseDir;
    mkdirSync(this.baseDir, { recursive: true });
  }

  private getRunPath(runId: string): string {
    const safeId = runId.replace(/[^a-zA-Z0-9_-]/g, "_");
    return join(this.baseDir, `${safeId}.json`);
  }

  private nextRunId(): string {
    const existing = this.listRuns();
    let maxSeq = 0;
    for (const run of existing) {
      const seq = parseRunSequence(run.runId);
      if (seq !== null && seq > maxSeq) {
        maxSeq = seq;
      }
    }
    const next = maxSeq + 1;
    return `run_${String(next).padStart(2, "0")}`;
  }

  public logRun(input: LogExperimentInput): ExperimentRun {
    mkdirSync(this.baseDir, { recursive: true });
    const runId = input.runId ?? this.nextRunId();
    const run: ExperimentRun = ExperimentRunSchema.parse({
      runId,
      modelVersion: input.modelVersion,
      title: input.title,
      createdAt: input.createdAt ?? new Date().toISOString(),
      latencyMs: input.latencyMs,
      wordCount: input.wordCount,
      estimatedSeconds: input.estimatedSeconds,
      scorecard: {
        ...input.scorecard,
        runId,
      },
      configSnapshot: input.configSnapshot ?? {},
    });

    atomicWriteJson(this.getRunPath(runId), run);
    return run;
  }

  public getRun(runId: string): ExperimentRun | null {
    const filePath = this.getRunPath(runId);
    if (!existsSync(filePath)) {
      return null;
    }
    const raw = JSON.parse(readFileSync(filePath, "utf-8")) as unknown;
    return ExperimentRunSchema.parse(raw);
  }

  public listRuns(filter?: ExperimentFilter): ExperimentRun[] {
    if (!existsSync(this.baseDir)) {
      return [];
    }
    const files = readdirSync(this.baseDir)
      .filter((name) => name.endsWith(".json"))
      .sort();

    const runs: ExperimentRun[] = [];
    for (const file of files) {
      const raw = JSON.parse(readFileSync(join(this.baseDir, file), "utf-8")) as unknown;
      const parsed = ExperimentRunSchema.parse(raw);
      if (filter?.modelVersion && parsed.modelVersion !== filter.modelVersion) {
        continue;
      }
      if (filter?.title && parsed.title.toLowerCase() !== filter.title.toLowerCase()) {
        continue;
      }
      runs.push(parsed);
    }

    return runs.sort((a, b) => {
      const seqA = parseRunSequence(a.runId);
      const seqB = parseRunSequence(b.runId);
      if (seqA !== null && seqB !== null) {
        return seqA - seqB;
      }
      return a.createdAt.localeCompare(b.createdAt);
    });
  }

  public rankRuns(options?: RankExperimentsOptions): ExperimentRun[] {
    let runs = this.listRuns(options);
    if (options?.onlyPassingHardGates) {
      runs = runs.filter((r) => r.scorecard.passedHardGates);
    }

    return [...runs].sort((a, b) => {
      const scoreDiff = b.scorecard.compositeScore - a.scorecard.compositeScore;
      if (Math.abs(scoreDiff) > 1e-9) {
        return scoreDiff;
      }
      return a.latencyMs - b.latencyMs;
    });
  }

  public compareRuns(runIdA: string, runIdB: string): ExperimentComparison {
    const runA = this.getRun(runIdA);
    if (!runA) {
      throw new Error(`Experiment run not found: ${runIdA}`);
    }
    const runB = this.getRun(runIdB);
    if (!runB) {
      throw new Error(`Experiment run not found: ${runIdB}`);
    }

    const round = (n: number): number => Math.round(n * 10000) / 10000;
    const scoreDelta = round(runB.scorecard.compositeScore - runA.scorecard.compositeScore);
    const dimA = runA.scorecard.dimensions;
    const dimB = runB.scorecard.dimensions;

    let winner: string | "tie" = "tie";
    if (scoreDelta > 0) {
      winner = runB.runId;
    } else if (scoreDelta < 0) {
      winner = runA.runId;
    }

    return {
      runA,
      runB,
      scoreDelta,
      latencyDeltaMs: runB.latencyMs - runA.latencyMs,
      wordCountDelta: runB.wordCount - runA.wordCount,
      dimensionDeltas: {
        durationCompliance: round(dimB.durationCompliance.score - dimA.durationCompliance.score),
        sarcasmAndContrast: round(dimB.sarcasmAndContrast.score - dimA.sarcasmAndContrast.score),
        structuralFidelity: round(dimB.structuralFidelity.score - dimA.structuralFidelity.score),
        visualCueDensity: round(dimB.visualCueDensity.score - dimA.visualCueDensity.score),
        antiSlopPenalty: round(dimB.antiSlopPenalty.score - dimA.antiSlopPenalty.score),
      },
      winner,
    };
  }
}
