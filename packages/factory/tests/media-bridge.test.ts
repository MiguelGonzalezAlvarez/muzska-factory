import { afterEach, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MediaPipelineManifestSchema, VideoJobRequestSchema } from "@muzska/contracts";
import { buildOfflineResearchDossier } from "../src/adapters/firecrawl.ts";
import {
  MediaEngineBridge,
  type SubprocessRunner,
  buildMediaManifest,
} from "../src/adapters/media-bridge.ts";
import { DEFAULT_MUZSKA_STYLE_DNA, generateScript } from "../src/agents/scriptwriter.ts";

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

describe("MediaEngineBridge", () => {
  test("builds valid MediaPipelineManifest and invokes uv run media-engine render", async () => {
    const tmp = createTempDir("muzska-bridge-");
    const fakeMediaDir = join(tmp, "media-engine");
    const manifestPath = join(tmp, "manifest.json");
    const outputPath = join(tmp, "out.mp4");
    const dossier = buildOfflineResearchDossier("Dark Souls II", "videogame");
    const script = await generateScript(dossier, DEFAULT_MUZSKA_STYLE_DNA, {
      jobId: "bridge-job-1",
      forceDeterministic: true,
    });
    const request = VideoJobRequestSchema.parse({
      title: "Dark Souls II",
      mediaType: "videogame",
      resolution: "1080p",
      dryRun: false,
    });

    const manifest = buildMediaManifest(script, request, DEFAULT_MUZSKA_STYLE_DNA, outputPath);
    expect(() => MediaPipelineManifestSchema.parse(manifest)).not.toThrow();
    expect(manifest.targetDurationSeconds).toBeGreaterThanOrEqual(720);
    expect(manifest.scenes.length).toBeGreaterThanOrEqual(35);

    // Create fake media-engine dir so bridge invokes runner
    const { mkdirSync } = await import("node:fs");
    mkdirSync(fakeMediaDir, { recursive: true });

    let capturedCmd: string[] = [];
    const mockRunner: SubprocessRunner = async (cmd) => {
      capturedCmd = cmd;
      writeFileSync(outputPath, "fake-mp4-bytes", "utf8");
      return {
        exitCode: 0,
        stdout: JSON.stringify({ outputPath, durationSeconds: 760.5 }),
        stderr: "",
      };
    };

    const bridge = new MediaEngineBridge({
      mediaEngineDir: fakeMediaDir,
      runner: mockRunner,
    });

    const result = await bridge.render(manifest, manifestPath);
    expect(result.success).toBe(true);
    expect(result.durationSeconds).toBe(760.5);
    expect(existsSync(manifestPath)).toBe(true);
    expect(capturedCmd).toEqual([
      "uv",
      "run",
      "media-engine",
      "render",
      manifestPath,
      "--output",
      outputPath,
    ]);
  });

  test("adds --smoke flag in dry-run mode and rejects under-duration full renders", async () => {
    const tmp = createTempDir("muzska-bridge-smoke-");
    const fakeMediaDir = join(tmp, "media-engine");
    const { mkdirSync } = await import("node:fs");
    mkdirSync(fakeMediaDir, { recursive: true });

    const dossier = buildOfflineResearchDossier("Morbius", "movie");
    const script = await generateScript(dossier, DEFAULT_MUZSKA_STYLE_DNA, {
      jobId: "bridge-job-2",
      forceDeterministic: true,
    });

    // 1. Smoke mode succeeds with short duration and passes --smoke
    const smokeReq = VideoJobRequestSchema.parse({
      title: "Morbius",
      mediaType: "movie",
      dryRun: true,
    });
    const smokeOut = join(tmp, "smoke.mp4");
    const smokeManifest = buildMediaManifest(script, smokeReq, DEFAULT_MUZSKA_STYLE_DNA, smokeOut);

    let smokeCmd: string[] = [];
    const smokeBridge = new MediaEngineBridge({
      mediaEngineDir: fakeMediaDir,
      runner: async (cmd) => {
        smokeCmd = cmd;
        writeFileSync(smokeOut, "smoke-mp4", "utf8");
        return { exitCode: 0, stdout: '{"durationSeconds": 8.2}', stderr: "" };
      },
    });
    const smokeRes = await smokeBridge.render(smokeManifest, join(tmp, "smoke-manifest.json"));
    expect(smokeRes.smokeMode).toBe(true);
    expect(smokeRes.durationSeconds).toBe(8.2);
    expect(smokeCmd).toContain("--smoke");

    // 2. Non-smoke render returning < 720s must fail validation
    const fullReq = VideoJobRequestSchema.parse({
      title: "Morbius",
      mediaType: "movie",
      dryRun: false,
    });
    const fullOut = join(tmp, "full.mp4");
    const fullManifest = buildMediaManifest(script, fullReq, DEFAULT_MUZSKA_STYLE_DNA, fullOut);
    const shortBridge = new MediaEngineBridge({
      mediaEngineDir: fakeMediaDir,
      runner: async () => {
        writeFileSync(fullOut, "too-short-mp4", "utf8");
        return { exitCode: 0, stdout: '{"durationSeconds": 120}', stderr: "" };
      },
    });

    await expect(shortBridge.render(fullManifest, join(tmp, "full-manifest.json"))).rejects.toThrow(
      "below minimum required",
    );
  });
});
