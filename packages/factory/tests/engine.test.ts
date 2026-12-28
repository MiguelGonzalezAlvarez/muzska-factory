import { afterEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MediaEngineBridge, RenderTimeoutError } from "../src/adapters/media-bridge.ts";
import {
  FACTORY_STAGES,
  MuzskaFactoryEngine,
  type TelemetryEvent,
  getRunStatus,
} from "../src/workflow/engine.ts";

const tempDirs: string[] = [];

function createTempWorkspace(): string {
  const dir = mkdtempSync(join(tmpdir(), "muzska-factory-ws-"));
  tempDirs.push(dir);
  mkdirSync(join(dir, "services/media-engine"), { recursive: true });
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

describe("MuzskaFactoryEngine", () => {
  test("executes all 8 stages, persists artifacts + telemetry, and passes QualityGate", async () => {
    const ws = createTempWorkspace();
    const events: TelemetryEvent[] = [];

    const mockBridge = new MediaEngineBridge({
      mediaEngineDir: join(ws, "services/media-engine"),
      runner: async (cmd) => {
        const outIdx = cmd.indexOf("--output");
        const outPath = cmd[outIdx + 1];
        if (!outPath) throw new Error("Missing --output argument");
        writeFileSync(outPath, "smoke-video-data", "utf8");
        return { exitCode: 0, stdout: '{"durationSeconds": 12.5}', stderr: "" };
      },
    });

    const engine = new MuzskaFactoryEngine({
      workspaceRoot: ws,
      autoApprove: true,
      mediaBridge: mockBridge,
      onEvent: (ev) => events.push(ev),
    });

    const result = await engine.run({
      title: "Dark Souls II",
      mediaType: "videogame",
      minDurationMinutes: 12,
      resolution: "1080p",
      dryRun: true,
      autoApprove: true,
    });

    expect(result.state.status).toBe("completed");
    for (const stage of FACTORY_STAGES) {
      expect(result.state.stages[stage].status).toBe("completed");
    }

    // Verify persisted state and JSON artifacts
    const persisted = await getRunStatus(result.runId, join(ws, ".factory/runs"));
    expect(persisted?.status).toBe("completed");
    expect(persisted?.summary?.qaPassed).toBe(true);
    expect(persisted?.summary?.estimatedSeconds).toBeGreaterThanOrEqual(720);

    expect(existsSync(join(result.runDir, "research-dossier.json"))).toBe(true);
    expect(existsSync(join(result.runDir, "script.json"))).toBe(true);
    expect(existsSync(join(result.runDir, "eval-scorecard.json"))).toBe(true);
    expect(existsSync(join(result.runDir, "media-manifest.json"))).toBe(true);
    expect(existsSync(join(result.runDir, "quality-gate.json"))).toBe(true);
    expect(existsSync(join(result.runDir, "events.jsonl"))).toBe(true);

    const eventLines = readFileSync(join(result.runDir, "events.jsonl"), "utf8").trim().split("\n");
    expect(eventLines.length).toBe(events.length);
    expect(events.some((e) => e.type === "run:start")).toBe(true);
    expect(events.some((e) => e.type === "gate:approved")).toBe(true);
    expect(events.some((e) => e.type === "run:complete")).toBe(true);
  });

  test("retries transient stage failures and succeeds on retry", async () => {
    const ws = createTempWorkspace();
    let renderAttempts = 0;

    const flakyBridge = new MediaEngineBridge({
      mediaEngineDir: join(ws, "services/media-engine"),
      runner: async (cmd) => {
        renderAttempts += 1;
        if (renderAttempts === 1) {
          return { exitCode: 1, stdout: "", stderr: "Transient FFmpeg lock" };
        }
        const outPath = cmd[cmd.indexOf("--output") + 1];
        if (!outPath) throw new Error("Missing --output argument");
        writeFileSync(outPath, "ok", "utf8");
        return { exitCode: 0, stdout: '{"durationSeconds": 10}', stderr: "" };
      },
    });

    const engine = new MuzskaFactoryEngine({
      workspaceRoot: ws,
      autoApprove: true,
      maxRetries: 2,
      retryDelayMs: 5,
      mediaBridge: flakyBridge,
    });

    const result = await engine.run({
      title: "Cyberpunk 2077",
      mediaType: "videogame",
      dryRun: true,
      autoApprove: true,
    });

    expect(result.state.status).toBe("completed");
    expect(result.state.stages.VideoRender.attempts).toBe(2);
    expect(result.events.some((e) => e.type === "stage:retry" && e.stage === "VideoRender")).toBe(
      true,
    );
  });

  test("does NOT retry deterministic RenderTimeoutError (FAC-2)", async () => {
    const ws = createTempWorkspace();
    let runnerCalls = 0;

    const timeoutBridge = new MediaEngineBridge({
      mediaEngineDir: join(ws, "services/media-engine"),
      runner: async () => {
        runnerCalls += 1;
        throw new RenderTimeoutError("Subprocess timed out after 900000ms");
      },
    });

    const engine = new MuzskaFactoryEngine({
      workspaceRoot: ws,
      autoApprove: true,
      maxRetries: 2,
      retryDelayMs: 5,
      mediaBridge: timeoutBridge,
    });

    const result = await engine.run({
      title: "Elden Ring",
      mediaType: "videogame",
      dryRun: true,
      autoApprove: true,
    });

    expect(result.state.status).toBe("failed");
    expect(runnerCalls).toBe(1);
    expect(result.state.stages.VideoRender.attempts).toBe(1);
    expect(result.events.some((e) => e.type === "stage:retry" && e.stage === "VideoRender")).toBe(
      false,
    );
  });

  test("pauses at approval gate and completes cleanly via engine.resume(runId) without re-running upstream stages (FAC-6)", async () => {
    const ws = createTempWorkspace();
    const mockBridge = new MediaEngineBridge({
      mediaEngineDir: join(ws, "services/media-engine"),
      runner: async (cmd) => {
        const outPath = cmd[cmd.indexOf("--output") + 1];
        if (!outPath) throw new Error("Missing --output argument");
        writeFileSync(outPath, "resumed-video", "utf8");
        return { exitCode: 0, stdout: '{"durationSeconds": 14.2}', stderr: "" };
      },
    });

    const engine = new MuzskaFactoryEngine({
      workspaceRoot: ws,
      autoApprove: false,
      mediaBridge: mockBridge,
    });

    const paused = await engine.run({
      title: "Starfield",
      mediaType: "videogame",
      dryRun: true,
      autoApprove: false,
    });

    expect(paused.state.status).toBe("awaiting_approval");
    expect(paused.state.stages.ChampionChallengerEval.status).toBe("completed");
    expect(paused.state.stages.AssetProduction.status).toBe("awaiting_approval");
    expect(paused.state.stages.VideoRender.status).toBe("pending");

    const resumed = await engine.resume(paused.runId, { autoApprove: true });
    expect(resumed.state.status).toBe("completed");
    expect(resumed.state.summary?.qaPassed).toBe(true);
    // Upstream stages were NOT re-run during resume
    expect(resumed.events.some((e) => e.stage === "DeepResearch")).toBe(false);
    expect(resumed.events.some((e) => e.stage === "ScriptGeneration")).toBe(false);
    expect(
      resumed.events.some((e) => e.stage === "AssetProduction" && e.type === "stage:complete"),
    ).toBe(true);
    expect(
      resumed.events.some((e) => e.stage === "VideoRender" && e.type === "stage:complete"),
    ).toBe(true);
  });

  test("fails cleanly when human approval handler rejects the gate", async () => {
    const ws = createTempWorkspace();
    const engine = new MuzskaFactoryEngine({
      workspaceRoot: ws,
      autoApprove: false,
      onApprovalRequired: async () => ({
        approved: false,
        reason: "Needs funnier Act 4 rant",
      }),
    });

    const result = await engine.run({
      title: "Forspoken",
      mediaType: "videogame",
      dryRun: true,
      autoApprove: false,
    });

    expect(result.state.status).toBe("failed");
    expect(result.state.error).toContain("Needs funnier Act 4 rant");
    expect(result.events.some((e) => e.type === "gate:rejected")).toBe(true);
  });
});
