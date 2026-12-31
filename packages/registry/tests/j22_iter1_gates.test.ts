import { describe, expect, it } from "bun:test";
import type { ReferenceBlueprint } from "@muzska/contracts";
import { evaluateScript } from "../src/evaluator.ts";
import { buildTestScript, loadPresetStyleDna } from "./fixtures.ts";

const FAST_PAP_BLUEPRINT: ReferenceBlueprint = {
  sourcePath: "samples/order-1886-reference.mp4",
  durationSeconds: 510,
  cutsPerMinute: 13.5,
  medianShotSeconds: 3.1,
  lufs: -11.2,
  lra: 10.4,
  shotCount: 115,
  summary: "Peak Poniendo a Parir fast-cut reference blueprint.",
};

describe("joyus22 Iteration 1 Evaluator Gates (Blueprint Pacing Delta & Short-Candidates)", () => {
  const styleDna = loadPresetStyleDna();

  it("rewards scripts whose shotBeats CPM matches the referenceBlueprint and penalizes wildly slow pacing", () => {
    // 48 scenes x 16s = 768s (12.8 min).
    // With 3-4 shotBeats per scene -> ~168 cuts / 12.8 min = ~13.1 CPM (on-target vs 13.5 CPM!)
    const onTargetScript = buildTestScript({
      narrationStyle: "muzska",
      scenesPerAct: 8,
      secondsPerScene: 16,
      includeOverlays: true,
    });
    for (const act of onTargetScript.acts) {
      for (const scene of act.scenes) {
        scene.shotBeats = [
          { query: `${scene.bRollQuery} beat 1`, durationSeconds: 4.5, purpose: "setup" },
          { query: `${scene.bRollQuery} beat 2`, durationSeconds: 4.0, purpose: "evidence" },
          { query: `${scene.bRollQuery} beat 3`, durationSeconds: 4.0, purpose: "reaction" },
          { query: `${scene.bRollQuery} beat 4`, durationSeconds: 3.5, purpose: "punchline" },
        ];
      }
    }

    // Slow script: no shotBeats (1 cut per 16s = 3.75 CPM vs 13.5 CPM -> >70% off!)
    const wildlySlowScript = buildTestScript({
      narrationStyle: "muzska",
      scenesPerAct: 8,
      secondsPerScene: 16,
      includeOverlays: true,
    });

    const onTargetCard = evaluateScript(onTargetScript, {
      styleDna,
      referenceBlueprint: FAST_PAP_BLUEPRINT,
    });
    const slowCard = evaluateScript(wildlySlowScript, {
      styleDna,
      referenceBlueprint: FAST_PAP_BLUEPRINT,
    });

    expect(onTargetCard.passedHardGates).toBe(true);
    expect(onTargetCard.dimensions.visualCueDensity.score).toBeGreaterThan(
      slowCard.dimensions.visualCueDensity.score,
    );
    expect(
      onTargetCard.dimensions.visualCueDensity.notes.some((n) =>
        n.includes("Blueprint pacing on-target"),
      ),
    ).toBe(true);
    expect(
      slowCard.dimensions.visualCueDensity.notes.some((n) =>
        n.includes("Blueprint pacing off-target"),
      ),
    ).toBe(true);
  });

  it("checks shortClipCandidate counts (healthy 3-5 vs 0 vs >8) while staying backwards-compatible when omitted", () => {
    const legacyScript = buildTestScript({ narrationStyle: "muzska" });
    const legacyCard = evaluateScript(legacyScript, { styleDna });
    expect(
      legacyCard.dimensions.visualCueDensity.notes.some((n) => n.includes("Short-candidate check")),
    ).toBe(false);

    // Healthy: 4 scenes marked shortClipCandidate: true
    const healthyScript = buildTestScript({ narrationStyle: "muzska" });
    for (let i = 0; i < 4; i += 1) {
      const scene = healthyScript.acts[i]?.scenes[0];
      if (scene) scene.shortClipCandidate = true;
    }
    const healthyCard = evaluateScript(healthyScript, { styleDna });
    expect(
      healthyCard.dimensions.visualCueDensity.notes.some((n) =>
        n.includes("Short-candidate check healthy: 4"),
      ),
    ).toBe(true);

    // Zero marked (explicitly false)
    const zeroScript = buildTestScript({ narrationStyle: "muzska" });
    const first = zeroScript.acts[0]?.scenes[0];
    if (first) first.shortClipCandidate = false;
    const zeroCard = evaluateScript(zeroScript, { styleDna });
    expect(
      zeroCard.dimensions.visualCueDensity.notes.some((n) =>
        n.includes("0 shortClipCandidate scenes marked"),
      ),
    ).toBe(true);

    // Excessive: 12 scenes marked (> 8)
    const bloatedScript = buildTestScript({ narrationStyle: "muzska" });
    let marked = 0;
    for (const act of bloatedScript.acts) {
      for (const scene of act.scenes) {
        if (marked < 12) {
          scene.shortClipCandidate = true;
          marked += 1;
        }
      }
    }
    const bloatedCard = evaluateScript(bloatedScript, { styleDna });
    expect(bloatedCard.dimensions.visualCueDensity.score).toBeLessThan(
      healthyCard.dimensions.visualCueDensity.score,
    );
    expect(
      bloatedCard.dimensions.visualCueDensity.notes.some((n) =>
        n.includes("12 shortClipCandidate scenes marked (> 8 max"),
      ),
    ).toBe(true);
  });
});
