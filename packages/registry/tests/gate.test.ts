import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { evaluateScript } from "../src/evaluator.ts";
import { ChampionChallengerGate } from "../src/gate.ts";
import { ModelRegistry } from "../src/registry.ts";
import { buildTestScript, loadPresetStyleDna } from "./fixtures.ts";

describe("ChampionChallengerGate", () => {
  let tempDir: string;
  let registry: ModelRegistry;
  let gate: ChampionChallengerGate;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "muzska-gate-test-"));
    registry = new ModelRegistry(tempDir);
    gate = new ChampionChallengerGate(registry, 0.02);

    const styleV1 = loadPresetStyleDna();
    registry.register({
      version: "v1",
      description: "Champion baseline v1",
      styleDna: styleV1,
      tag: "@champion",
    });
    registry.register({
      version: "v2",
      description: "Challenger candidate v2",
      styleDna: { ...styleV1, name: "Muzska v2" },
      tag: "@challenger",
    });
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("promotes @challenger to @champion when it beats @champion by >= minImprovement and passes hard gates", () => {
    const championScript = buildTestScript({
      styleVersion: "v1",
      narrationStyle: "dry",
      includeOverlays: false,
    });
    const challengerScript = buildTestScript({
      styleVersion: "v2",
      narrationStyle: "muzska",
      includeOverlays: true,
    });

    const decision = gate.evaluateSuite({
      championScripts: [championScript],
      challengerScripts: [challengerScript],
    });

    expect(decision.promoted).toBe(true);
    expect(decision.improvement).toBeGreaterThanOrEqual(0.02);
    expect(registry.getChampion()?.version).toBe("v2");
    expect(registry.getVersion("v1")?.tags).toEqual(["@archived"]);
  });

  it("rejects @challenger when it loses to @champion", () => {
    const championScript = buildTestScript({
      styleVersion: "v1",
      narrationStyle: "muzska",
      includeOverlays: true,
    });
    const challengerScript = buildTestScript({
      styleVersion: "v2",
      narrationStyle: "slop",
      includeOverlays: false,
    });

    const decision = gate.evaluateSuite({
      championScripts: [championScript],
      challengerScripts: [challengerScript],
    });

    expect(decision.promoted).toBe(false);
    expect(decision.improvement).toBeLessThan(0);
    expect(registry.getChampion()?.version).toBe("v1");
    expect(registry.getChallenger()?.version).toBe("v2");
  });

  it("rejects @challenger when improvement is positive but below minImprovement margin", () => {
    const styleDna = loadPresetStyleDna();
    const baseCard = evaluateScript(buildTestScript({ narrationStyle: "muzska" }), {
      modelVersion: "v1",
      styleDna,
    });
    const tinyImprovementCard = {
      ...baseCard,
      modelVersion: "v2",
      compositeScore: Math.min(1, baseCard.compositeScore + 0.005),
    };

    const decision = gate.evaluateScorecards({
      championVersion: "v1",
      challengerVersion: "v2",
      championScorecards: [baseCard],
      challengerScorecards: [tinyImprovementCard],
      minImprovement: 0.02,
    });

    expect(decision.promoted).toBe(false);
    expect(decision.reason).toContain("below required margin");
    expect(registry.getChampion()?.version).toBe("v1");
  });

  it("rejects @challenger if any hard gate fails (e.g. duration < 12 min)", () => {
    const championScript = buildTestScript({
      styleVersion: "v1",
      narrationStyle: "dry",
      includeOverlays: false,
    });
    const shortChallenger = buildTestScript({
      styleVersion: "v2",
      narrationStyle: "muzska",
      scenesPerAct: 2,
      secondsPerScene: 15,
    });

    const decision = gate.evaluateSuite({
      championScripts: [championScript],
      challengerScripts: [shortChallenger],
    });

    expect(decision.promoted).toBe(false);
    expect(decision.reason).toContain("failed hard gate");
    expect(registry.getChampion()?.version).toBe("v1");
  });
});
