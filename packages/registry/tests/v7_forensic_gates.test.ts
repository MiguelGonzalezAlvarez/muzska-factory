import { describe, expect, it } from "bun:test";
import type { ScriptDocument } from "@muzska/contracts";
import { evaluateScript } from "../src/evaluator.ts";
import { buildTestScript, loadPresetStyleDna } from "./fixtures.ts";

function buildBloodborneSpecificScript(): ScriptDocument {
  const script = buildTestScript({
    jobId: "v7-bloodborne-specific",
    title: "Bloodborne",
    mediaType: "videogame",
    styleVersion: "v7",
    narrationStyle: "muzska",
    scenesPerAct: 8,
    secondsPerScene: 16,
    includeOverlays: true,
  });

  // Ensure clean ttsNarration (no literal BEEP) and authentic Bloodborne Metacritic receipt (92)
  const receiptScene = script.acts[1]?.scenes[1];
  if (receiptScene) {
    receiptScene.hyperFrameOverlay = {
      type: "receipt-card",
      text: "METACRITIC: 92 | USUARIOS: 8.9",
      subtext: "Bloodborne (PS4, 2015)",
      score: "92 / 100",
      animation: "pop",
    };
  }
  const censorScene = script.acts[3]?.scenes[2];
  if (censorScene) {
    censorScene.narration = `${censorScene.narration} ¡Qué hijos de... en Yharnam contra Father Gascoigne!`;
    censorScene.ttsNarration =
      "Qué barbaridad en Yharnam contra Father Gascoigne con los viales de sangre a treinta fps.";
    censorScene.sfxCue = "censor-beep";
  }

  return script;
}

describe("Director v7 Forensic Gates (Tetris-Swap, Fake-Receipt, Spoken-BEEP, bRollQuery)", () => {
  const styleDna = loadPresetStyleDna();

  it("passes a genuinely game-specific Bloodborne script with unique bRollQueries and clean TTS", () => {
    const script = buildBloodborneSpecificScript();
    const scorecard = evaluateScript(script, { styleDna });

    expect(scorecard.passedHardGates).toBe(true);
    expect(scorecard.hardGateFailures).toHaveLength(0);
    expect(scorecard.compositeScore).toBeGreaterThanOrEqual(0.88);
  });

  it("Tetris-Swap Gate: fails hard gate when >65% of scenes are completely game-agnostic Mad-Libs", () => {
    const genericMadLibs = buildTestScript({
      jobId: "v6-bloodborne-madlibs",
      title: "Bloodborne",
      mediaType: "videogame",
      styleVersion: "v6",
      narrationStyle: "muzska",
      scenesPerAct: 8,
      secondsPerScene: 16,
    });

    // Replace narration across all scenes with title-swappable Mad-Libs (zero real game entities)
    let idx = 0;
    for (const act of genericMadLibs.acts) {
      for (const scene of act.scenes) {
        idx += 1;
        scene.narration = `Segmento ${idx}: claro que sí, nos prometieron una obra maestra con Bloodborne y Timmy ahorró sesenta pavos para el lanzamiento número ${idx}, sin embargo la cruda realidad es un esperpento digno de Benidorm y Hacienda! Nota del editor: en el minuto ${idx} esto ya parece Viva Piñata en una tienda de alpargatas sin remedio.`;
      }
    }

    const scorecard = evaluateScript(genericMadLibs, { styleDna });
    expect(scorecard.passedHardGates).toBe(false);
    expect(scorecard.hardGateFailures.some((f) => f.includes("Tetris-Swap hard gate failed"))).toBe(
      true,
    );
    expect(
      scorecard.dimensions.antiSlopPenalty.notes.some((n) => n.includes("Tetris-Swap Test failed")),
    ).toBe(true);
  });

  it("Spoken-BEEP Gate: fails hard gate if ttsNarration contains literal standalone BEEP or [BEEP]", () => {
    const withSpokenBeep = buildBloodborneSpecificScript();
    const targetScene = withSpokenBeep.acts[3]?.scenes[2];
    if (targetScene) {
      targetScene.ttsNarration = "Solo puedo gritar: ¡QUÉ HIJOS DE... BEEP!";
    }

    const scorecard = evaluateScript(withSpokenBeep, { styleDna });
    expect(scorecard.passedHardGates).toBe(false);
    expect(scorecard.hardGateFailures.some((f) => f.includes("Spoken-BEEP hard gate failed"))).toBe(
      true,
    );

    const withBracketBeep = buildBloodborneSpecificScript();
    const targetScene2 = withBracketBeep.acts[3]?.scenes[2];
    if (targetScene2) {
      targetScene2.ttsNarration = "Solo puedo gritar: ¡qué hijos de [BEEP]!";
    }
    const bracketCard = evaluateScript(withBracketBeep, { styleDna });
    expect(bracketCard.passedHardGates).toBe(false);
    expect(
      bracketCard.hardGateFailures.some((f) => f.includes("Spoken-BEEP hard gate failed")),
    ).toBe(true);
  });

  it("Fake-Receipt Gate: rejects hardcoded Aliens 48 / 3.9 receipt on Bloodborne, allows on Aliens", () => {
    const fakeOnBloodborne = buildBloodborneSpecificScript();
    const scene = fakeOnBloodborne.acts[1]?.scenes[1];
    if (scene) {
      scene.hyperFrameOverlay = {
        type: "receipt-card",
        text: "METACRITIC: 48 | USUARIOS: 3.9",
        subtext: "PRUEBA #2",
        animation: "pop",
      };
    }

    const bloodborneCard = evaluateScript(fakeOnBloodborne, { styleDna });
    expect(bloodborneCard.passedHardGates).toBe(false);
    expect(
      bloodborneCard.hardGateFailures.some((f) => f.includes("Fake-receipt hard gate failed")),
    ).toBe(true);

    // Same 48 / 3.9 receipt IS valid on Aliens: Colonial Marines
    const realOnAliens = buildBloodborneSpecificScript();
    realOnAliens.title = "Aliens: Colonial Marines";
    const aliensScene = realOnAliens.acts[1]?.scenes[1];
    if (aliensScene) {
      aliensScene.hyperFrameOverlay = {
        type: "receipt-card",
        text: "METACRITIC: 48 | USUARIOS: 3.9",
        subtext: "Aliens: Colonial Marines (2013)",
        animation: "pop",
      };
    }
    const aliensCard = evaluateScript(realOnAliens, { styleDna });
    expect(
      aliensCard.hardGateFailures.some((f) => f.includes("Fake-receipt hard gate failed")),
    ).toBe(false);
  });

  it("bRollQuery Diversity Gate: penalizes recycling 8 queries across 48 scenes (< 40% uniqueness)", () => {
    const diverse = buildBloodborneSpecificScript();
    const recycled = buildBloodborneSpecificScript();

    const eightGenericQueries = [
      "Bloodborne gameplay combat glitches",
      "Bloodborne boss fight hitbox fail",
      "Bloodborne official trailer E3",
      "Bloodborne cutscene cringe dialogue",
      "Bloodborne ending credits review",
      "Bloodborne graphics comparison",
      "Bloodborne level design exploration",
      "Bloodborne soundtrack ost",
    ];

    let idx = 0;
    for (const act of recycled.acts) {
      for (const scene of act.scenes) {
        scene.bRollQuery = eightGenericQueries[idx % eightGenericQueries.length] ?? "Bloodborne";
        idx += 1;
      }
    }

    const diverseCard = evaluateScript(diverse, { styleDna });
    const recycledCard = evaluateScript(recycled, { styleDna });

    expect(recycledCard.dimensions.visualCueDensity.score).toBeLessThan(
      diverseCard.dimensions.visualCueDensity.score,
    );
    expect(
      recycledCard.dimensions.visualCueDensity.notes.some((n) =>
        n.includes("Low bRollQuery uniqueness"),
      ),
    ).toBe(true);
  });
});
