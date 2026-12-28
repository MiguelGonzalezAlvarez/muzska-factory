import { describe, expect, test } from "bun:test";
import {
  MIN_PRODUCTION_DURATION_SECONDS,
  ScriptDocumentSchema,
  isProductionDurationCompliant,
} from "@muzska/contracts";
import { evaluateScript } from "@muzska/registry";
import { buildOfflineResearchDossier } from "../src/adapters/firecrawl.ts";
import {
  DEFAULT_MUZSKA_STYLE_DNA,
  MuzskaScriptwriter,
  type ScriptFetchLike,
  generateScript,
} from "../src/agents/scriptwriter.ts";

describe("MuzskaScriptwriter", () => {
  test("generates a >= 12-minute multi-act Spanish script passing MuzskaEvaluator hard gates", async () => {
    const dossier = buildOfflineResearchDossier("Dark Souls II", "videogame");
    const script = await generateScript(dossier, DEFAULT_MUZSKA_STYLE_DNA, {
      jobId: "test-ds2-01",
      forceDeterministic: true,
      minDurationMinutes: 12,
    });

    expect(() => ScriptDocumentSchema.parse(script)).not.toThrow();
    expect(script.acts.length).toBe(6);
    expect(script.totalEstimatedSeconds).toBeGreaterThanOrEqual(MIN_PRODUCTION_DURATION_SECONDS);
    expect(isProductionDurationCompliant(script)).toBe(true);
    expect(script.totalWordCount).toBeGreaterThanOrEqual(1950);
    expect(script.totalWordCount).toBeLessThanOrEqual(3200);

    // Ensure every act has visual cues and HyperFrames overlays
    const allScenes = script.acts.flatMap((a) => a.scenes);
    expect(allScenes.length).toBeGreaterThanOrEqual(35);
    for (const scene of allScenes) {
      expect(scene.visualCue.length).toBeGreaterThan(5);
      expect(scene.bRollQuery.length).toBeGreaterThan(3);
      expect(scene.hyperFrameOverlay.type).not.toBe("none");
    }

    // Ensure zero forbidden AI clichés appear
    const fullNarration = allScenes.map((s) => s.narration.toLowerCase()).join(" ");
    for (const cliche of DEFAULT_MUZSKA_STYLE_DNA.voice.forbiddenCliches) {
      expect(fullNarration).not.toContain(cliche.toLowerCase());
    }

    // Verify compatibility with @muzska/registry evaluator
    const scorecard = evaluateScript(script, {
      runId: "eval-ds2-01",
      modelVersion: DEFAULT_MUZSKA_STYLE_DNA.version,
      styleDna: DEFAULT_MUZSKA_STYLE_DNA,
    });
    expect(scorecard.passedHardGates).toBe(true);
    expect(scorecard.compositeScore).toBeGreaterThanOrEqual(0.7);
  });

  test("falls back cleanly to deterministic script if LLM provider returns invalid or too-short script", async () => {
    const dossier = buildOfflineResearchDossier("The Witcher", "series");
    const badLlmFetch: ScriptFetchLike = async () =>
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  { text: JSON.stringify({ title: "Too short", totalEstimatedSeconds: 10 }) },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );

    const writer = new MuzskaScriptwriter({
      geminiApiKey: "fake-gemini-key",
      fetchImpl: badLlmFetch,
    });

    const script = await writer.generate(dossier, DEFAULT_MUZSKA_STYLE_DNA, {
      jobId: "fallback-llm-test",
    });
    expect(script.totalEstimatedSeconds).toBeGreaterThanOrEqual(MIN_PRODUCTION_DURATION_SECONDS);
    expect(script.acts.length).toBe(6);
  });
});
