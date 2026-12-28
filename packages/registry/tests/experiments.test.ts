import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { evaluateScript } from "../src/evaluator.ts";
import { ExperimentTracker } from "../src/experiments.ts";
import { buildTestScript, loadPresetStyleDna } from "./fixtures.ts";

describe("ExperimentTracker", () => {
  let tempDir: string;
  let tracker: ExperimentTracker;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "muzska-experiments-test-"));
    tracker = new ExperimentTracker(tempDir);
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("logs sequential runs (run_01, run_02, ...) and ranks them by composite score", () => {
    const styleDna = loadPresetStyleDna();

    const dryScript = buildTestScript({
      styleVersion: "v1",
      narrationStyle: "dry",
      includeOverlays: false,
    });
    const muzskaScript = buildTestScript({
      styleVersion: "v2",
      narrationStyle: "muzska",
      includeOverlays: true,
    });
    const shortScript = buildTestScript({
      styleVersion: "v3",
      narrationStyle: "muzska",
      scenesPerAct: 2,
      secondsPerScene: 15,
    });

    const run1 = tracker.logRun({
      modelVersion: "v1",
      title: "Dark Souls II",
      latencyMs: 1200,
      wordCount: dryScript.totalWordCount,
      estimatedSeconds: dryScript.totalEstimatedSeconds,
      scorecard: evaluateScript(dryScript, { modelVersion: "v1", styleDna }),
      configSnapshot: { temperature: 0.4 },
    });

    const run2 = tracker.logRun({
      modelVersion: "v2",
      title: "Dark Souls II",
      latencyMs: 950,
      wordCount: muzskaScript.totalWordCount,
      estimatedSeconds: muzskaScript.totalEstimatedSeconds,
      scorecard: evaluateScript(muzskaScript, { modelVersion: "v2", styleDna }),
      configSnapshot: { temperature: 0.7 },
    });

    const run3 = tracker.logRun({
      modelVersion: "v3",
      title: "Dark Souls II",
      latencyMs: 500,
      wordCount: shortScript.totalWordCount,
      estimatedSeconds: shortScript.totalEstimatedSeconds,
      scorecard: evaluateScript(shortScript, { modelVersion: "v3", styleDna }),
      configSnapshot: { temperature: 0.8 },
    });

    expect(run1.runId).toBe("run_01");
    expect(run2.runId).toBe("run_02");
    expect(run3.runId).toBe("run_03");

    // Reload from disk
    const reloaded = new ExperimentTracker(tempDir);
    expect(reloaded.listRuns()).toHaveLength(3);
    expect(reloaded.listRuns({ modelVersion: "v2" })).toHaveLength(1);

    const rankedAll = reloaded.rankRuns();
    expect(rankedAll[0]?.runId).toBe("run_02");

    const passingOnly = reloaded.rankRuns({ onlyPassingHardGates: true });
    expect(passingOnly.some((r) => r.runId === "run_03")).toBe(false);
    expect(passingOnly[0]?.runId).toBe("run_02");

    const diff = reloaded.compareRuns("run_01", "run_02");
    expect(diff.winner).toBe("run_02");
    expect(diff.scoreDelta).toBeGreaterThan(0);
    expect(diff.latencyDeltaMs).toBe(-250);
  });
});
