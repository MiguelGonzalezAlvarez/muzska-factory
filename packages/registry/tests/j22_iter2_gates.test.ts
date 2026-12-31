import { describe, expect, it } from "bun:test";
import type { HyperFramesTemplateId } from "@muzska/contracts";
import { evaluateScript } from "../src/evaluator.ts";
import { buildTestScript, loadPresetStyleDna } from "./fixtures.ts";

const TEMPLATES: HyperFramesTemplateId[] = [
  "receipt-reveal",
  "scorecard-stamp",
  "callout-arrow",
  "essay-timeline",
  "ps2-gag",
];

describe("joyus22 Iteration 2 Evaluator Gate (Hero-Overlay CPU Budget)", () => {
  const styleDna = loadPresetStyleDna();

  it("stays 100% backwards-compatible on legacy scripts with 0 hero overlays", () => {
    const legacyScript = buildTestScript({ narrationStyle: "muzska" });
    const card = evaluateScript(legacyScript, { styleDna });

    expect(card.passedHardGates).toBe(true);
    expect(
      card.dimensions.visualCueDensity.notes.some((n) => n.includes("Hero-overlay CPU budget")),
    ).toBe(false);
  });

  it("rewards disciplined 4 hero overlays and penalizes 10 hero overlays (> 8 CPU cap)", () => {
    const optimalScript = buildTestScript({ narrationStyle: "muzska" });
    let tagged = 0;
    for (const act of optimalScript.acts) {
      for (const scene of act.scenes) {
        if (scene.hyperFrameOverlay.type !== "none" && tagged < 4) {
          scene.hyperFrameOverlay.templateId = TEMPLATES[tagged % TEMPLATES.length];
          scene.hyperFrameOverlay.engine = "auto";
          tagged += 1;
        }
      }
    }

    const bloatedScript = buildTestScript({ narrationStyle: "muzska" });
    let bloatedCount = 0;
    for (const act of bloatedScript.acts) {
      for (const scene of act.scenes) {
        if (scene.hyperFrameOverlay.type !== "none" && bloatedCount < 10) {
          scene.hyperFrameOverlay.templateId = TEMPLATES[bloatedCount % TEMPLATES.length];
          scene.hyperFrameOverlay.engine = "hyperframes";
          bloatedCount += 1;
        }
      }
    }

    const optimalCard = evaluateScript(optimalScript, { styleDna });
    const bloatedCard = evaluateScript(bloatedScript, { styleDna });

    expect(optimalCard.passedHardGates).toBe(true);
    expect(
      optimalCard.dimensions.visualCueDensity.notes.some((n) =>
        n.includes("Hero-overlay CPU budget optimal: 4"),
      ),
    ).toBe(true);

    expect(
      bloatedCard.dimensions.visualCueDensity.notes.some((n) =>
        n.includes("Hero-overlay CPU budget exceeded: 10 hero overlays > cap 8"),
      ),
    ).toBe(true);
    expect(bloatedCard.dimensions.visualCueDensity.score).toBeLessThan(
      optimalCard.dimensions.visualCueDensity.score,
    );
  });
});
