import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { type FeedbackMetric, FeedbackMetricSchema } from "@muzska/contracts";

export interface RecordFeedbackInput {
  id?: string;
  runId: string;
  modelVersion: string;
  retentionProxy: number;
  editCutDensityPerMin: number;
  qaPassed: boolean;
  notes?: string[];
  recordedAt?: string;
}

export interface FeedbackFilter {
  modelVersion?: string;
  runId?: string;
}

export interface FeedbackSummary {
  modelVersion: string | "all";
  totalRuns: number;
  avgRetentionProxy: number;
  avgEditCutDensityPerMin: number;
  qaPassRate: number;
  needsRetuning: boolean;
  recommendations: string[];
}

function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

export class FeedbackLoop {
  public readonly baseDir: string;
  private readonly logPath: string;

  constructor(baseDir: string = resolve(process.cwd(), "registry/feedback")) {
    this.baseDir = baseDir;
    this.logPath = join(this.baseDir, "metrics.jsonl");
    mkdirSync(this.baseDir, { recursive: true });
  }

  public record(input: RecordFeedbackInput): FeedbackMetric {
    mkdirSync(this.baseDir, { recursive: true });
    const metric: FeedbackMetric = FeedbackMetricSchema.parse({
      id: input.id ?? `fb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      runId: input.runId,
      modelVersion: input.modelVersion,
      recordedAt: input.recordedAt ?? new Date().toISOString(),
      retentionProxy: input.retentionProxy,
      editCutDensityPerMin: input.editCutDensityPerMin,
      qaPassed: input.qaPassed,
      notes: input.notes ?? [],
    });

    appendFileSync(this.logPath, `${JSON.stringify(metric)}\n`, "utf-8");
    return metric;
  }

  public list(filter?: FeedbackFilter): FeedbackMetric[] {
    if (!existsSync(this.logPath)) {
      return [];
    }
    const content = readFileSync(this.logPath, "utf-8").trim();
    if (!content) {
      return [];
    }

    const metrics: FeedbackMetric[] = [];
    for (const line of content.split("\n")) {
      if (!line.trim()) continue;
      const parsed = FeedbackMetricSchema.parse(JSON.parse(line) as unknown);
      if (filter?.modelVersion && parsed.modelVersion !== filter.modelVersion) {
        continue;
      }
      if (filter?.runId && parsed.runId !== filter.runId) {
        continue;
      }
      metrics.push(parsed);
    }

    return metrics;
  }

  public summarize(modelVersion?: string): FeedbackSummary {
    const metrics = this.list(modelVersion ? { modelVersion } : undefined);
    const totalRuns = metrics.length;

    if (totalRuns === 0) {
      return {
        modelVersion: modelVersion ?? "all",
        totalRuns: 0,
        avgRetentionProxy: 0,
        avgEditCutDensityPerMin: 0,
        qaPassRate: 0,
        needsRetuning: false,
        recommendations: ["No production feedback recorded yet."],
      };
    }

    const avgRetentionProxy = round4(
      metrics.reduce((sum, m) => sum + m.retentionProxy, 0) / totalRuns,
    );
    const avgEditCutDensityPerMin = round4(
      metrics.reduce((sum, m) => sum + m.editCutDensityPerMin, 0) / totalRuns,
    );
    const qaPassRate = round4(metrics.filter((m) => m.qaPassed).length / totalRuns);

    const recommendations: string[] = [];
    if (avgRetentionProxy < 0.65) {
      recommendations.push(
        "Retention proxy below 0.65: tighten Act 1 cold-open hook and increase comedic contrast density.",
      );
    }
    if (avgEditCutDensityPerMin < 3.0) {
      recommendations.push(
        "Edit cut density below 3.0 cuts/min (1 cue every 20s): inject more HyperFrames popups and B-roll cuts.",
      );
    }
    if (qaPassRate < 0.85) {
      recommendations.push(
        "QA pass rate below 85%: review hard-gate failures and tune scriptwriter prompt constraints.",
      );
    }
    if (recommendations.length === 0) {
      recommendations.push(
        "Production metrics healthy; ready to benchmark next @challenger candidate.",
      );
    }

    const needsRetuning =
      avgRetentionProxy < 0.65 || avgEditCutDensityPerMin < 3.0 || qaPassRate < 0.85;

    return {
      modelVersion: modelVersion ?? "all",
      totalRuns,
      avgRetentionProxy,
      avgEditCutDensityPerMin,
      qaPassRate,
      needsRetuning,
      recommendations,
    };
  }
}
