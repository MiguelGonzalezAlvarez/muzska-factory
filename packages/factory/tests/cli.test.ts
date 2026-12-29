import { afterEach, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseCliArgs, runCli } from "../src/cli.ts";

const tempDirs: string[] = [];

function createTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "muzska-cli-"));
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

describe("Factory CLI", () => {
  test("parses produce command with all flags", () => {
    const parsed = parseCliArgs([
      "produce",
      "Dark Souls II",
      "--type",
      "videogame",
      "--min-minutes",
      "14",
      "--resolution",
      "4k",
      "--style",
      "@challenger",
      "--auto",
      "--dry-run",
      "--json",
    ]);

    expect(parsed).toEqual({
      command: "produce",
      title: "Dark Souls II",
      mediaType: "videogame",
      minDurationMinutes: 14,
      resolution: "4k",
      styleTag: "@challenger",
      captions: false,
      autoApprove: true,
      dryRun: true,
      json: true,
    });

    const cloned = parseCliArgs([
      "produce",
      "Monster Hunter World",
      "--voice-provider",
      "f5-spanish",
      "--voice-ref",
      "/tmp/ref.wav",
      "--voice-ref-text",
      "Hola, buenos días.",
      "--preview-minutes",
      "2",
      "--captions",
      "--interactive",
    ]);
    expect(cloned).toEqual({
      command: "produce",
      title: "Monster Hunter World",
      mediaType: "videogame",
      minDurationMinutes: 13,
      previewMinutes: 2,
      resolution: "1080p",
      styleTag: "@champion",
      voiceProvider: "f5-spanish",
      voiceRef: "/tmp/ref.wav",
      voiceRefText: "Hola, buenos días.",
      captions: true,
      autoApprove: false,
      dryRun: false,
      json: false,
    });

    // Zero-flag produce defaults: 13 min, autoApprove=true, captions=false
    const zeroFlag = parseCliArgs(["produce", "Monster Hunter World"]);
    expect(zeroFlag).toEqual({
      command: "produce",
      title: "Monster Hunter World",
      mediaType: "videogame",
      minDurationMinutes: 13,
      resolution: "1080p",
      styleTag: "@champion",
      captions: false,
      autoApprove: true,
      dryRun: false,
      json: false,
    });
  });

  test("parses resume, status, and registry subcommands (FAC-6)", () => {
    expect(parseCliArgs(["resume", "run-123", "--json"])).toEqual({
      command: "resume",
      runId: "run-123",
      json: true,
    });

    expect(parseCliArgs(["status", "run-123", "--json"])).toEqual({
      command: "status",
      runId: "run-123",
      json: true,
    });

    expect(parseCliArgs(["registry", "list"])).toEqual({
      command: "registry",
      action: "list",
      target: undefined,
      version: undefined,
      minImprovement: undefined,
      json: false,
    });

    expect(
      parseCliArgs(["registry", "promote", "v2", "--min-improvement", "0.05", "--json"]),
    ).toEqual({
      command: "registry",
      action: "promote",
      target: "v2",
      version: undefined,
      minImprovement: 0.05,
      json: true,
    });

    expect(parseCliArgs(["registry", "rollback", "v1"])).toEqual({
      command: "registry",
      action: "rollback",
      target: "v1",
      version: undefined,
      minImprovement: undefined,
      json: false,
    });
  });

  test("rejects invalid arguments cleanly", () => {
    expect(() => parseCliArgs(["produce"])).toThrow("Usage: produce");
    expect(() => parseCliArgs(["produce", "Test", "--type", "podcast"])).toThrow();
    expect(() => parseCliArgs(["resume"])).toThrow("Usage: resume");
    expect(() => parseCliArgs(["status"])).toThrow("Usage: status");
    expect(() => parseCliArgs(["registry", "unknown"])).toThrow("Usage: registry");
    expect(() => parseCliArgs(["bogus"])).toThrow("Unknown command");
  });

  test("runs help, registry list, and status commands via runCli", async () => {
    const ws = createTempDir();
    const lines: string[] = [];
    const errors: string[] = [];

    const helpCode = await runCli(["--help"], {
      workspaceRoot: ws,
      stdout: (l) => lines.push(l),
      stderr: (l) => errors.push(l),
    });
    expect(helpCode).toBe(0);
    expect(lines.join("\n")).toContain("produce");
    expect(lines.join("\n")).toContain("resume");

    const listLines: string[] = [];
    const listCode = await runCli(["registry", "list", "--json"], {
      workspaceRoot: ws,
      stdout: (l) => listLines.push(l),
      stderr: (l) => errors.push(l),
    });
    expect(listCode).toBe(0);
    expect(JSON.parse(listLines.join("\n"))).toEqual([]);

    const statusErrs: string[] = [];
    const statusCode = await runCli(["status", "missing-run"], {
      workspaceRoot: ws,
      stdout: () => {},
      stderr: (l) => statusErrs.push(l),
    });
    expect(statusCode).toBe(1);
    expect(statusErrs.join("\n")).toContain("Run not found");
  });
});
