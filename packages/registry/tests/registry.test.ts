import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ModelRegistry } from "../src/registry.ts";
import { PRESET_V1_PATH, loadPresetStyleDna } from "./fixtures.ts";

describe("ModelRegistry", () => {
  let tempDir: string;
  let registry: ModelRegistry;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "muzska-registry-test-"));
    registry = new ModelRegistry(tempDir);
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("bootstraps v1 as @champion from muzska_v1.json preset", () => {
    const v1 = registry.bootstrapFromPreset(PRESET_V1_PATH);
    expect(v1.version).toBe("v1");
    expect(v1.tags).toEqual(["@champion"]);
    expect(registry.getChampion()?.version).toBe("v1");
    expect(registry.resolveTag("@champion")).toBe("v1");

    // Calling bootstrap again is idempotent
    const second = registry.bootstrapFromPreset(PRESET_V1_PATH);
    expect(second.version).toBe("v1");
    expect(registry.listVersions()).toHaveLength(1);
  });

  it("registers versioned models, promotes @challenger to @champion, and rolls back atomically", () => {
    const styleV1 = loadPresetStyleDna();
    const v1 = registry.register({
      description: "Baseline Muzska v1",
      styleDna: styleV1,
      hyperparameters: { targetWpm: 165, sarcasmWeight: 1.0 },
    });
    expect(v1.version).toBe("v1");
    expect(v1.tags).toEqual(["@champion"]);

    const styleV2 = {
      ...styleV1,
      name: "Muzska89 v2 — Extra Cynical",
      pacing: { ...styleV1.pacing, visualCueIntervalSeconds: 14 },
    };
    const v2 = registry.register({
      description: "Challenger with tighter visual cadence",
      styleDna: styleV2,
      hyperparameters: { targetWpm: 170, visualCueIntervalSeconds: 14 },
    });
    expect(v2.version).toBe("v2");
    expect(v2.tags).toEqual(["@challenger"]);
    expect(v2.parentVersion).toBe("v1");

    // Promote v2 -> @champion; v1 -> @archived
    const promotion = registry.promote();
    expect(promotion.previousChampion).toBe("v1");
    expect(promotion.newChampion).toBe("v2");
    expect(registry.getChampion()?.version).toBe("v2");
    expect(registry.getChallenger()).toBeNull();
    expect(registry.getVersion("v1")?.tags).toEqual(["@archived"]);

    // Instant rollback to v1
    const rollback = registry.rollback("v1", "Production regression in v2");
    expect(rollback.previousChampion).toBe("v2");
    expect(rollback.restoredChampion).toBe("v1");
    expect(registry.getChampion()?.version).toBe("v1");
    expect(registry.getVersion("v2")?.tags).toEqual(["@archived"]);

    // Persists cleanly across new ModelRegistry instance
    const reloaded = new ModelRegistry(tempDir);
    expect(reloaded.getChampion()?.version).toBe("v1");
    expect(reloaded.listVersions().map((v) => v.version)).toEqual(["v1", "v2"]);
    expect(reloaded.getHistory().map((e) => e.action)).toEqual([
      "register",
      "register",
      "promote",
      "rollback",
    ]);
  });

  it("throws on duplicate versions or rollback to unknown version", () => {
    const style = loadPresetStyleDna();
    registry.register({ version: "v1", description: "First", styleDna: style });

    expect(() =>
      registry.register({ version: "v1", description: "Duplicate", styleDna: style }),
    ).toThrow(/already exists/);

    expect(() => registry.rollback("v99")).toThrow(/unknown model version/);
  });
});
