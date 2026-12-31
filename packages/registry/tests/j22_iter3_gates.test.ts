import { describe, expect, it } from "bun:test";
import { detectUngroundedDiagrams, evaluateScript } from "../src/evaluator.ts";
import { buildTestScript, loadPresetStyleDna } from "./fixtures.ts";

describe("joyus22 Iteration 3 Evaluator Gate (Anti-Hallucination diagramSpec)", () => {
  const styleDna = loadPresetStyleDna();

  it("passes and logs a clean verification note for a grounded diagramSpec in essay mode", () => {
    const script = buildTestScript({
      title: "Bloodborne",
      narrationStyle: "muzska",
    });
    script.formatMode = "essay";
    const scene = script.acts[2]?.scenes[0];
    if (scene) {
      scene.diagramSpec = {
        kind: "comparison-bar",
        title: "Metacritic: Bloodborne vs Soulsborne Avg",
        labels: ["Bloodborne", "Genre Avg"],
        values: [92, 81],
        sourceUrl: "https://www.metacritic.com/game/bloodborne/",
      };
    }

    const card = evaluateScript(script, { styleDna });
    expect(card.passedHardGates).toBe(true);
    expect(
      card.dimensions.antiSlopPenalty.notes.some((n) =>
        n.includes("Grounded diagramSpec verified (essay mode): 1 chart(s)"),
      ),
    ).toBe(true);
  });

  it("fails hard gate when diagramSpec has missing or invalid sourceUrl", () => {
    const script = buildTestScript({ narrationStyle: "muzska" });
    const scene = script.acts[2]?.scenes[0];
    if (scene) {
      scene.diagramSpec = {
        kind: "timeline",
        title: "Hallucinated Timeline",
        labels: ["2014", "2015"],
        values: [10, 20],
        sourceUrl: "not-a-valid-url",
      };
    }

    const card = evaluateScript(script, { styleDna });
    expect(card.passedHardGates).toBe(false);
    expect(
      card.hardGateFailures.some((f) => f.includes("Anti-hallucination diagram hard gate failed")),
    ).toBe(true);
    expect(card.hardGateFailures.some((f) => f.includes("missing or invalid https?://"))).toBe(
      true,
    );
  });

  it("fails hard gate when diagramSpec has mismatched labels/values or non-finite values", () => {
    const mismatched = buildTestScript({ narrationStyle: "muzska" });
    const s1 = mismatched.acts[2]?.scenes[0];
    if (s1) {
      s1.diagramSpec = {
        kind: "comparison-bar",
        title: "Mismatched Bars",
        labels: ["A", "B", "C"],
        values: [10, 20],
        sourceUrl: "https://example.com/data",
      };
    }
    const mismatchedCard = evaluateScript(mismatched, { styleDna });
    expect(mismatchedCard.passedHardGates).toBe(false);
    expect(mismatchedCard.hardGateFailures.some((f) => f.includes("mismatched labels (3)"))).toBe(
      true,
    );

    const nonFinite = buildTestScript({ narrationStyle: "muzska" });
    const s2 = nonFinite.acts[2]?.scenes[0];
    if (s2) {
      s2.diagramSpec = {
        kind: "pacing-curve",
        title: "Broken Curve",
        labels: ["Act 1", "Act 2"],
        values: [12, Number.NaN],
        sourceUrl: "https://example.com/pacing",
      };
    }
    const audit = detectUngroundedDiagrams(nonFinite.acts.flatMap((a) => a.scenes));
    expect(audit.failures.some((f) => f.includes("non-finite"))).toBe(true);

    const nonFiniteCard = evaluateScript(nonFinite, { styleDna });
    expect(nonFiniteCard.passedHardGates).toBe(false);
  });
});
