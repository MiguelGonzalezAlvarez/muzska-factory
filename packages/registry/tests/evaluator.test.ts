import { describe, expect, it } from "bun:test";
import { MuzskaEvaluator, evaluateScript, evaluateScriptWithJudge } from "../src/evaluator.ts";
import { buildTestScript, loadPresetStyleDna } from "./fixtures.ts";

describe("Muzska Fidelity Evaluator", () => {
  const styleDna = loadPresetStyleDna();

  it("scores a compliant >=12-min unique Muzska script high and passes all hard gates", () => {
    const script = buildTestScript({
      narrationStyle: "muzska",
      scenesPerAct: 8,
      secondsPerScene: 16,
      includeOverlays: true,
    });

    const scorecard = evaluateScript(script, { styleDna });
    expect(scorecard.passedHardGates).toBe(true);
    expect(scorecard.hardGateFailures).toHaveLength(0);
    expect(scorecard.estimatedSeconds).toBeGreaterThanOrEqual(720);
    expect(scorecard.wordCount).toBeGreaterThanOrEqual(2350);
    expect(scorecard.compositeScore).toBeGreaterThanOrEqual(0.85);
    expect(scorecard.dimensions.antiSlopPenalty.score).toBeGreaterThanOrEqual(0.85);
    expect(scorecard.dimensions.sarcasmAndContrast.score).toBeGreaterThanOrEqual(0.75);
    expect(scorecard.dimensions.visualCueDensity.score).toBeGreaterThanOrEqual(0.9);
  });

  it("fails hard gates when script duration is under 12 minutes", () => {
    const shortScript = buildTestScript({
      narrationStyle: "muzska",
      scenesPerAct: 2,
      secondsPerScene: 15,
    });

    const scorecard = evaluateScript(shortScript, { styleDna });
    expect(scorecard.passedHardGates).toBe(false);
    expect(scorecard.hardGateFailures.some((f) => f.includes("Duration below hard gate"))).toBe(
      true,
    );
    expect(scorecard.dimensions.durationCompliance.score).toBeLessThan(0.5);
  });

  it("REG-1: fails hard gates and slashes antiSlopPenalty on repeated-paragraph slop", () => {
    const repeatedScript = buildTestScript({
      narrationStyle: "repeated",
      scenesPerAct: 8,
      secondsPerScene: 16,
    });

    const scorecard = evaluateScript(repeatedScript, { styleDna });
    expect(scorecard.passedHardGates).toBe(false);
    expect(scorecard.hardGateFailures.some((f) => f.includes("Repetition hard gate failed"))).toBe(
      true,
    );
    expect(scorecard.dimensions.antiSlopPenalty.score).toBe(0);
  });

  it("REG-2: detects Wikipedia-lead and encyclopedic slop patterns", () => {
    const wikiScript = buildTestScript({
      narrationStyle: "wikipedia",
      scenesPerAct: 8,
      secondsPerScene: 16,
    });

    const scorecard = evaluateScript(wikiScript, { styleDna });
    expect(scorecard.dimensions.antiSlopPenalty.score).toBe(0);
    expect(
      scorecard.dimensions.antiSlopPenalty.notes.some((n) =>
        n.includes("Wikipedia/encyclopedic slop"),
      ),
    ).toBe(true);
  });

  it("REG-3: rejects stop-word gaming ('pero', 'vídeo', 'guion', 'llevo', 'canal', 'peor')", () => {
    const blandScript = buildTestScript({
      narrationStyle: "stopword-bland",
      scenesPerAct: 8,
      secondsPerScene: 16,
    });

    const scorecard = evaluateScript(blandScript, { styleDna });
    expect(scorecard.dimensions.sarcasmAndContrast.score).toBeLessThan(0.4);
  });

  it("REG-4: penalizes plain numeric troll scores ('3.5 / 10') and spammed visual cues", () => {
    const plainNumeric = buildTestScript({
      narrationStyle: "muzska",
      trollScore: "3.5 / 10",
    });
    const absurdTroll = buildTestScript({
      narrationStyle: "muzska",
      trollScore: "6,5 hitboxes fantasmas de 10",
    });

    const numericCard = evaluateScript(plainNumeric, { styleDna });
    const absurdCard = evaluateScript(absurdTroll, { styleDna });

    expect(numericCard.dimensions.structuralFidelity.score).toBeLessThan(
      absurdCard.dimensions.structuralFidelity.score,
    );
    expect(
      numericCard.dimensions.structuralFidelity.notes.some((n) =>
        n.includes("Plain numeric troll score"),
      ),
    ).toBe(true);

    const spammedVisuals = buildTestScript({
      narrationStyle: "muzska",
      spamVisualCues: true,
    });
    const spammedCard = evaluateScript(spammedVisuals, { styleDna });
    expect(spammedCard.dimensions.visualCueDensity.score).toBeLessThan(
      absurdCard.dimensions.visualCueDensity.score,
    );
    expect(
      spammedCard.dimensions.visualCueDensity.notes.some((n) => n.includes("Low overlayText")),
    ).toBe(true);
    expect(
      spammedCard.dimensions.visualCueDensity.notes.some((n) => n.includes("Low sfxCue")),
    ).toBe(true);
    expect(
      spammedCard.dimensions.visualCueDensity.notes.some((n) => n.includes("Low bRollQuery")),
    ).toBe(true);
  });

  it("heavily penalizes generic AI slop clichés", () => {
    const slopScript = buildTestScript({
      narrationStyle: "slop",
      scenesPerAct: 8,
      secondsPerScene: 16,
    });

    const scorecard = evaluateScript(slopScript, { styleDna });
    expect(scorecard.dimensions.antiSlopPenalty.score).toBe(0);
    expect(scorecard.dimensions.antiSlopPenalty.notes[0]).toContain("AI slop cliché");
  });

  it("penalizes static visual pacing (low visual cue density) and missing acts", () => {
    const staticScript = buildTestScript({
      narrationStyle: "muzska",
      actCount: 2,
      scenesPerAct: 3,
      secondsPerScene: 130,
      includeOverlays: false,
    });

    const scorecard = evaluateScript(staticScript, { styleDna });
    expect(scorecard.dimensions.visualCueDensity.score).toBeLessThan(0.35);
    expect(scorecard.dimensions.structuralFidelity.score).toBeLessThan(0.7);
  });

  it("supports optional async LLM judge blending", async () => {
    const script = buildTestScript({ narrationStyle: "muzska" });
    const evaluator = new MuzskaEvaluator({ styleDna });

    const det = evaluator.evaluate(script);
    const blended = await evaluateScriptWithJudge(script, {
      styleDna,
      llmJudge: async () => ({
        score: 0.6,
        blendWeight: 0.5,
        notes: ["LLM judge wanted more Dark Souls callbacks."],
      }),
    });

    expect(blended.compositeScore).toBeCloseTo((det.compositeScore + 0.6) / 2, 3);
    expect(
      blended.dimensions.sarcasmAndContrast.notes.some((n) => n.includes("LLM judge score=0.600")),
    ).toBe(true);
  });
});
