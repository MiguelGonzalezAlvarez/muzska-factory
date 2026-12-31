import { afterEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ReferenceBlueprintSchema, VideoJobRequestSchema } from "@muzska/contracts";
import { buildOfflineResearchDossier } from "../src/adapters/firecrawl.ts";
import { MediaEngineBridge, buildMediaManifest } from "../src/adapters/media-bridge.ts";
import {
  DEFAULT_MUZSKA_STYLE_DNA,
  buildLlmPrompt,
  generateScript,
} from "../src/agents/scriptwriter.ts";
import { parseCliArgs } from "../src/cli.ts";
import { MuzskaFactoryEngine } from "../src/workflow/engine.ts";

const tempDirs: string[] = [];

function createTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && existsSync(dir)) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe("joyus22 Iteration 1 — ReferenceBlueprint pacing & shortClipCandidate marks", () => {
  test("parses --reference-blueprint CLI option", () => {
    const parsed = parseCliArgs([
      "produce",
      "Dark Souls II",
      "--reference-blueprint",
      "/tmp/ref-blueprint.json",
    ]);
    expect(parsed.command).toBe("produce");
    if (parsed.command === "produce") {
      expect(parsed.referenceBlueprintPath).toBe("/tmp/ref-blueprint.json");
    }
  });

  test("tunes shotBeats duration from ReferenceBlueprint and injects pacing into LLM prompt", async () => {
    const dossier = buildOfflineResearchDossier("Dark Souls II", "videogame");

    const fastBlueprint = ReferenceBlueprintSchema.parse({
      sourcePath: "peak_pap.mp4",
      durationSeconds: 300,
      cutsPerMinute: 15.0,
      medianShotSeconds: 2.4,
      summary: "Peak Poniendo a Parir rapid-fire montage",
    });

    const slowBlueprint = ReferenceBlueprintSchema.parse({
      sourcePath: "essay_mode.mp4",
      durationSeconds: 400,
      cutsPerMinute: 3.36,
      medianShotSeconds: 7.5,
      summary: "Calm Essay Mode pacing",
    });

    const fastScript = await generateScript(dossier, DEFAULT_MUZSKA_STYLE_DNA, {
      jobId: "bp-fast",
      forceDeterministic: true,
      referenceBlueprint: fastBlueprint,
    });
    const slowScript = await generateScript(dossier, DEFAULT_MUZSKA_STYLE_DNA, {
      jobId: "bp-slow",
      forceDeterministic: true,
      referenceBlueprint: slowBlueprint,
    });

    const avgBeatDuration = (script: typeof fastScript) => {
      const beats = script.acts.flatMap((a) => a.scenes.flatMap((s) => s.shotBeats ?? []));
      return beats.reduce((sum, b) => sum + b.durationSeconds, 0) / Math.max(beats.length, 1);
    };

    expect(avgBeatDuration(fastScript)).toBeLessThan(avgBeatDuration(slowScript));

    const prompt = buildLlmPrompt(
      dossier,
      DEFAULT_MUZSKA_STYLE_DNA,
      780,
      "bp-prompt",
      fastBlueprint,
    );
    expect(prompt).toContain("15.0 CPM");
    expect(prompt).toContain("shortClipCandidate");
  });

  test("marks 3-5 shortClipCandidate scenes and propagates them into media-manifest.json", async () => {
    const dossier = buildOfflineResearchDossier("Monster Hunter World", "videogame");
    const script = await generateScript(dossier, DEFAULT_MUZSKA_STYLE_DNA, {
      jobId: "short-candidates-job",
      forceDeterministic: true,
    });

    const allScenes = script.acts.flatMap((a) => a.scenes);
    const shortCandidates = allScenes.filter((s) => s.shortClipCandidate === true);
    expect(shortCandidates.length).toBeGreaterThanOrEqual(3);
    expect(shortCandidates.length).toBeLessThanOrEqual(5);

    const req = VideoJobRequestSchema.parse({
      title: "Monster Hunter World",
      mediaType: "videogame",
      dryRun: true,
    });
    const manifest = buildMediaManifest(script, req, DEFAULT_MUZSKA_STYLE_DNA, "/tmp/mhw.mp4");
    const manifestShorts = manifest.scenes.filter((s) => s.shortClipCandidate === true);
    expect(manifestShorts.length).toBe(shortCandidates.length);
  });

  test("loads, validates, and persists reference-blueprint.json in MuzskaFactoryEngine", async () => {
    const ws = createTempDir("muzska-j22-engine-");
    mkdirSync(join(ws, "services/media-engine"), { recursive: true });
    const bpPath = join(ws, "blueprint.json");
    writeFileSync(
      bpPath,
      JSON.stringify({
        sourcePath: "sample.mp4",
        durationSeconds: 240,
        cutsPerMinute: 12.5,
        medianShotSeconds: 3.0,
        lufs: -11.2,
        lra: 10.4,
      }),
      "utf8",
    );

    const mockBridge = new MediaEngineBridge({
      mediaEngineDir: join(ws, "services/media-engine"),
      runner: async (cmd) => {
        const outPath = cmd[cmd.indexOf("--output") + 1];
        if (!outPath) throw new Error("Missing --output");
        writeFileSync(outPath, "ok", "utf8");
        return { exitCode: 0, stdout: '{"durationSeconds": 10}', stderr: "" };
      },
    });

    const engine = new MuzskaFactoryEngine({
      workspaceRoot: ws,
      autoApprove: true,
      mediaBridge: mockBridge,
    });

    const result = await engine.run({
      title: "Dark Souls II",
      mediaType: "videogame",
      referenceBlueprintPath: bpPath,
      dryRun: true,
      autoApprove: true,
    });

    expect(result.state.status).toBe("completed");
    expect(existsSync(join(result.runDir, "reference-blueprint.json"))).toBe(true);
    expect(result.artifacts.referenceBlueprint?.cutsPerMinute).toBe(12.5);
  });
});
