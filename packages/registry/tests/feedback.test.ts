import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FeedbackLoop } from "../src/feedback.ts";

describe("FeedbackLoop", () => {
  let tempDir: string;
  let feedback: FeedbackLoop;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "muzska-feedback-test-"));
    feedback = new FeedbackLoop(tempDir);
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("records production metrics and flags retuning when quality drops", () => {
    feedback.record({
      runId: "run_01",
      modelVersion: "v1",
      retentionProxy: 0.78,
      editCutDensityPerMin: 4.2,
      qaPassed: true,
      notes: ["Strong Act 1 hook"],
    });

    feedback.record({
      runId: "run_02",
      modelVersion: "v2",
      retentionProxy: 0.45,
      editCutDensityPerMin: 1.8,
      qaPassed: false,
      notes: ["Too static in Act 3"],
    });

    expect(feedback.list()).toHaveLength(2);
    expect(feedback.list({ modelVersion: "v1" })).toHaveLength(1);

    const v1Summary = feedback.summarize("v1");
    expect(v1Summary.needsRetuning).toBe(false);
    expect(v1Summary.qaPassRate).toBe(1);

    const v2Summary = feedback.summarize("v2");
    expect(v2Summary.needsRetuning).toBe(true);
    expect(v2Summary.qaPassRate).toBe(0);
    expect(v2Summary.recommendations.length).toBeGreaterThanOrEqual(3);
  });
});
