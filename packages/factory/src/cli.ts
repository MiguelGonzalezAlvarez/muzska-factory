#!/usr/bin/env bun
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import {
  type MediaType,
  MediaTypeSchema,
  type OverlayEngine,
  OverlayEngineSchema,
  type Resolution,
  ResolutionSchema,
  ScriptDocumentSchema,
  type VoiceProvider,
  VoiceProviderSchema,
} from "@muzska/contracts";
import {
  ChampionChallengerGate,
  ExperimentTracker,
  ModelRegistry,
  evaluateScript,
} from "@muzska/registry";
import { MuzskaFactoryEngine, getRunStatus } from "./workflow/engine.ts";

export interface ProduceCliCommand {
  command: "produce";
  title: string;
  mediaType: MediaType;
  minDurationMinutes: number;
  previewMinutes?: number;
  resolution: Resolution;
  styleTag: string;
  voiceProvider?: VoiceProvider;
  voiceRef?: string;
  voiceRefText?: string;
  scriptFile?: string;
  referenceBlueprintPath?: string;
  overlayEngine?: OverlayEngine;
  captions: boolean;
  autoApprove: boolean;
  dryRun: boolean;
  json: boolean;
}

export interface ResumeCliCommand {
  command: "resume";
  runId: string;
  json: boolean;
}

export interface StatusCliCommand {
  command: "status";
  runId: string;
  json: boolean;
}

export interface RegistryCliCommand {
  command: "registry";
  action: "list" | "eval" | "promote" | "rollback";
  target?: string;
  version?: string;
  minImprovement?: number;
  json: boolean;
}

export interface HelpCliCommand {
  command: "help";
}

export type ParsedCliCommand =
  | ProduceCliCommand
  | ResumeCliCommand
  | StatusCliCommand
  | RegistryCliCommand
  | HelpCliCommand;

export function parseCliArgs(argv: string[]): ParsedCliCommand {
  const args = [...argv];
  const subcommand = args.shift();

  if (!subcommand || subcommand === "--help" || subcommand === "-h" || subcommand === "help") {
    return { command: "help" };
  }

  if (subcommand === "produce") {
    let title = "";
    let mediaType: MediaType = "videogame";
    let minDurationMinutes = 13;
    let previewMinutes: number | undefined;
    let resolution: Resolution = "1080p";
    let styleTag = "@champion";
    let voiceProvider: VoiceProvider | undefined;
    let voiceRef: string | undefined;
    let voiceRefText: string | undefined;
    let scriptFile: string | undefined;
    let referenceBlueprintPath: string | undefined;
    let overlayEngine: OverlayEngine | undefined;
    let captions = false;
    let autoApprove = true;
    let dryRun = false;
    let json = false;

    for (let i = 0; i < args.length; i += 1) {
      const arg = args[i];
      if (!arg) continue;
      if (arg === "--type") {
        const val = args[++i];
        mediaType = MediaTypeSchema.parse(val);
      } else if (arg === "--min-minutes") {
        const val = Number(args[++i]);
        if (!Number.isFinite(val) || val < 1) {
          throw new Error("--min-minutes must be a positive number");
        }
        minDurationMinutes = val;
      } else if (arg === "--preview-minutes") {
        const val = Number(args[++i]);
        if (!Number.isFinite(val) || val <= 0 || val > 60) {
          throw new Error("--preview-minutes must be between 0 and 60");
        }
        previewMinutes = val;
      } else if (arg === "--resolution") {
        const val = args[++i];
        resolution = ResolutionSchema.parse(val);
      } else if (arg === "--style") {
        const val = args[++i];
        if (!val) throw new Error("--style requires a value");
        styleTag = val;
      } else if (arg === "--voice-provider") {
        const val = args[++i];
        voiceProvider = VoiceProviderSchema.parse(val);
      } else if (arg === "--voice-ref") {
        const val = args[++i];
        if (!val) throw new Error("--voice-ref requires a path");
        voiceRef = val;
      } else if (arg === "--voice-ref-text") {
        const val = args[++i];
        if (!val) throw new Error("--voice-ref-text requires text or a file path");
        voiceRefText = val;
      } else if (arg === "--script-file") {
        const val = args[++i];
        if (!val) throw new Error("--script-file requires a path to a ScriptDocument JSON file");
        scriptFile = val;
      } else if (arg === "--reference-blueprint") {
        const val = args[++i];
        if (!val)
          throw new Error(
            "--reference-blueprint requires a path to a ReferenceBlueprint JSON file",
          );
        referenceBlueprintPath = val;
      } else if (arg === "--overlay-engine") {
        const val = args[++i];
        overlayEngine = OverlayEngineSchema.parse(val);
      } else if (arg === "--captions") {
        captions = true;
      } else if (arg === "--auto") {
        autoApprove = true;
      } else if (arg === "--interactive") {
        autoApprove = false;
      } else if (arg === "--dry-run") {
        dryRun = true;
      } else if (arg === "--json") {
        json = true;
      } else if (arg.startsWith("-")) {
        throw new Error(`Unknown option for produce: ${arg}`);
      } else if (!title) {
        title = arg;
      } else {
        title = `${title} ${arg}`;
      }
    }

    if (!title.trim()) {
      throw new Error(
        'Usage: produce "<title>" [--type videogame|series|movie] [--min-minutes 12] [--resolution 1080p|4k] [--auto] [--dry-run]',
      );
    }

    return {
      command: "produce",
      title: title.trim(),
      mediaType,
      minDurationMinutes,
      ...(previewMinutes !== undefined ? { previewMinutes } : {}),
      resolution,
      styleTag,
      ...(voiceProvider ? { voiceProvider } : {}),
      ...(voiceRef ? { voiceRef } : {}),
      ...(voiceRefText ? { voiceRefText } : {}),
      ...(scriptFile ? { scriptFile } : {}),
      ...(referenceBlueprintPath ? { referenceBlueprintPath } : {}),
      ...(overlayEngine ? { overlayEngine } : {}),
      captions,
      autoApprove,
      dryRun,
      json,
    };
  }

  if (subcommand === "resume") {
    let runId = "";
    let json = false;
    for (const arg of args) {
      if (arg === "--json") {
        json = true;
      } else if (arg.startsWith("-")) {
        throw new Error(`Unknown option for resume: ${arg}`);
      } else if (!runId) {
        runId = arg;
      }
    }
    if (!runId) {
      throw new Error("Usage: resume <runId> [--json]");
    }
    return { command: "resume", runId, json };
  }

  if (subcommand === "status") {
    let runId = "";
    let json = false;
    for (const arg of args) {
      if (arg === "--json") {
        json = true;
      } else if (arg.startsWith("-")) {
        throw new Error(`Unknown option for status: ${arg}`);
      } else if (!runId) {
        runId = arg;
      }
    }
    if (!runId) {
      throw new Error("Usage: status <runId> [--json]");
    }
    return { command: "status", runId, json };
  }

  if (subcommand === "registry") {
    const action = args.shift();
    if (action !== "list" && action !== "eval" && action !== "promote" && action !== "rollback") {
      throw new Error("Usage: registry <list|eval|promote|rollback> [args]");
    }

    let target: string | undefined;
    let version: string | undefined;
    let minImprovement: number | undefined;
    let json = false;

    for (let i = 0; i < args.length; i += 1) {
      const arg = args[i];
      if (!arg) continue;
      if (arg === "--version") {
        version = args[++i];
      } else if (arg === "--min-improvement") {
        const val = Number(args[++i]);
        if (!Number.isFinite(val) || val < 0 || val > 1) {
          throw new Error("--min-improvement must be between 0 and 1");
        }
        minImprovement = val;
      } else if (arg === "--json") {
        json = true;
      } else if (arg.startsWith("-")) {
        throw new Error(`Unknown option for registry ${action}: ${arg}`);
      } else if (!target) {
        target = arg;
      }
    }

    return {
      command: "registry",
      action,
      target,
      version,
      minImprovement,
      json,
    };
  }

  throw new Error(`Unknown command: ${subcommand}`);
}

export function formatHelpText(): string {
  return [
    "Muzska89 'Poniendo a Parir' AI Video Software Factory CLI",
    "",
    "Usage:",
    '  produce "<title>" [--type videogame|series|movie] [--min-minutes 13] [--preview-minutes <N>] [--resolution 1080p|4k] [--style @champion] [--voice-provider auto|f5-spanish|local-clone|edge-tts|elevenlabs|gemini|offline] [--voice-ref <path>] [--voice-ref-text <text-or-file>] [--reference-blueprint <path>] [--overlay-engine auto|hyperframes|pillow] [--captions] [--interactive] [--dry-run] [--json]',
    "  resume <runId> [--json]",
    "  status <runId> [--json]",
    "  registry list [--json]",
    "  registry eval <script.json> [--version v1] [--json]",
    "  registry promote [challengerVersion] [--min-improvement 0.02] [--json]",
    "  registry rollback <version> [--json]",
  ].join("\n");
}

export interface RunCliOptions {
  workspaceRoot?: string;
  stdout?: (line: string) => void;
  stderr?: (line: string) => void;
}

export async function runCli(argv: string[], options: RunCliOptions = {}): Promise<number> {
  const workspaceRoot = resolve(options.workspaceRoot ?? process.cwd());
  const out = options.stdout ?? ((line: string) => console.log(line));
  const errOut = options.stderr ?? ((line: string) => console.error(line));

  let parsed: ParsedCliCommand;
  try {
    parsed = parseCliArgs(argv);
  } catch (error) {
    errOut(error instanceof Error ? error.message : String(error));
    return 1;
  }

  if (parsed.command === "help") {
    out(formatHelpText());
    return 0;
  }

  if (parsed.command === "produce") {
    const engine = new MuzskaFactoryEngine({
      workspaceRoot,
      autoApprove: parsed.autoApprove,
      captions: parsed.captions,
      overlayEngine: parsed.overlayEngine,
      scriptFile: parsed.scriptFile,
      onEvent: parsed.json
        ? undefined
        : (event) => {
            if (event.type === "stage:start" && event.stage) {
              out(`[factory] -> ${event.stage} (attempt ${event.attempt ?? 1})`);
            } else if (event.type === "stage:complete" && event.stage) {
              out(`[factory] OK ${event.stage} (${event.durationMs ?? 0}ms)`);
            } else if (event.type === "stage:failed" && event.stage) {
              errOut(`[factory] FAIL ${event.stage}: ${String(event.metadata?.error ?? "")}`);
            }
          },
    });

    const result = await engine.run({
      title: parsed.title,
      mediaType: parsed.mediaType,
      minDurationMinutes: parsed.minDurationMinutes,
      previewMinutes: parsed.previewMinutes,
      resolution: parsed.resolution,
      styleTag: parsed.styleTag,
      voiceProvider: parsed.voiceProvider,
      voiceRef: parsed.voiceRef,
      voiceRefText: parsed.voiceRefText,
      referenceBlueprintPath: parsed.referenceBlueprintPath,
      autoApprove: parsed.autoApprove,
      dryRun: parsed.dryRun,
    });

    if (parsed.json) {
      out(JSON.stringify(result.state, null, 2));
    } else if (result.state.status === "completed" && result.state.summary) {
      const s = result.state.summary;
      out("");
      out(`Run completed: ${result.runId}`);
      out(`  Title:      ${s.title}`);
      out(`  Style:      ${s.styleVersion}`);
      out(`  Script:     ${s.wordCount} words (~${(s.estimatedSeconds / 60).toFixed(1)} min)`);
      out(`  Eval score: ${s.compositeScore.toFixed(4)} (QA: ${s.qaPassed ? "PASS" : "FAIL"})`);
      out(`  Output:     ${s.outputPath}`);
      out(`  Artifacts:  ${result.runDir}`);
    } else if (result.state.status === "awaiting_approval") {
      out(`Run paused awaiting approval: ${result.runId}`);
      out(`  Resume with: bun run packages/factory/src/cli.ts resume ${result.runId}`);
      out("  Or re-run with --auto to auto-approve.");
    } else {
      errOut(`Run failed (${result.runId}): ${result.state.error ?? "Unknown error"}`);
    }

    return result.state.status === "completed" || result.state.status === "awaiting_approval"
      ? 0
      : 1;
  }

  if (parsed.command === "resume") {
    const engine = new MuzskaFactoryEngine({
      workspaceRoot,
      autoApprove: true,
      onEvent: parsed.json
        ? undefined
        : (event) => {
            if (event.type === "stage:start" && event.stage) {
              out(`[factory] -> ${event.stage} (attempt ${event.attempt ?? 1})`);
            } else if (event.type === "stage:complete" && event.stage) {
              out(`[factory] OK ${event.stage} (${event.durationMs ?? 0}ms)`);
            } else if (event.type === "stage:failed" && event.stage) {
              errOut(`[factory] FAIL ${event.stage}: ${String(event.metadata?.error ?? "")}`);
            }
          },
    });

    try {
      const result = await engine.resume(parsed.runId, { autoApprove: true });
      if (parsed.json) {
        out(JSON.stringify(result.state, null, 2));
      } else if (result.state.status === "completed" && result.state.summary) {
        const s = result.state.summary;
        out("");
        out(`Run resumed and completed: ${result.runId}`);
        out(`  Output:     ${s.outputPath}`);
        out(`  Artifacts:  ${result.runDir}`);
      } else {
        errOut(`Resume failed (${result.runId}): ${result.state.error ?? "Unknown error"}`);
      }
      return result.state.status === "completed" ? 0 : 1;
    } catch (error) {
      errOut(error instanceof Error ? error.message : String(error));
      return 1;
    }
  }

  if (parsed.command === "status") {
    const state = await getRunStatus(parsed.runId, join(workspaceRoot, ".factory/runs"));
    if (!state) {
      errOut(`Run not found: ${parsed.runId}`);
      return 1;
    }
    if (parsed.json) {
      out(JSON.stringify(state, null, 2));
    } else {
      out(`Run ${state.runId} — status: ${state.status}`);
      for (const stageRecord of Object.values(state.stages)) {
        out(`  - ${stageRecord.stage}: ${stageRecord.status} (attempts=${stageRecord.attempts})`);
      }
    }
    return 0;
  }

  // registry subcommands
  const registry = new ModelRegistry(join(workspaceRoot, "registry/models"));
  const experiments = new ExperimentTracker(join(workspaceRoot, "registry/experiments"));
  const presetPath = join(workspaceRoot, "registry/presets/muzska_v1.json");
  if (!registry.getChampion() && existsSync(presetPath)) {
    registry.bootstrapFromPreset(presetPath);
  }

  if (parsed.action === "list") {
    const versions = registry.listVersions();
    if (parsed.json) {
      out(JSON.stringify(versions, null, 2));
    } else if (versions.length === 0) {
      out("No model versions registered.");
    } else {
      for (const model of versions) {
        out(`${model.version}\t[${model.tags.join(", ")}]\t${model.description}`);
      }
    }
    return 0;
  }

  if (parsed.action === "eval") {
    if (!parsed.target) {
      errOut("Usage: registry eval <script.json> [--version v1]");
      return 1;
    }
    const scriptPath = resolve(workspaceRoot, parsed.target);
    if (!existsSync(scriptPath)) {
      errOut(`Script file not found: ${scriptPath}`);
      return 1;
    }
    const raw = JSON.parse(await readFile(scriptPath, "utf8")) as unknown;
    const script = ScriptDocumentSchema.parse(raw);
    const model = parsed.version ? registry.getVersion(parsed.version) : registry.getChampion();
    const scorecard = evaluateScript(script, {
      modelVersion: model?.version ?? script.styleVersion,
      styleDna: model?.styleDna,
    });
    if (parsed.json) {
      out(JSON.stringify(scorecard, null, 2));
    } else {
      out(
        `Eval [${scorecard.modelVersion}]: composite=${scorecard.compositeScore.toFixed(4)} hardGates=${scorecard.passedHardGates ? "PASS" : "FAIL"} words=${scorecard.wordCount} duration=${scorecard.estimatedSeconds}s`,
      );
    }
    return scorecard.passedHardGates ? 0 : 1;
  }

  if (parsed.action === "promote") {
    const champion = registry.getChampion();
    const challenger = parsed.target
      ? registry.getVersion(parsed.target)
      : registry.getChallenger();
    if (!challenger) {
      errOut("No challenger version found to promote.");
      return 1;
    }

    if (champion && champion.version !== challenger.version) {
      const champRuns = experiments.listRuns({ modelVersion: champion.version });
      const challRuns = experiments.listRuns({ modelVersion: challenger.version });
      if (champRuns.length > 0 && challRuns.length > 0) {
        const gate = new ChampionChallengerGate(registry, parsed.minImprovement ?? 0.02);
        const decision = gate.evaluateScorecards({
          championVersion: champion.version,
          challengerVersion: challenger.version,
          championScorecards: champRuns.map((r) => r.scorecard),
          challengerScorecards: challRuns.map((r) => r.scorecard),
          minImprovement: parsed.minImprovement,
          autoPromote: true,
        });
        out(parsed.json ? JSON.stringify(decision, null, 2) : decision.reason);
        return decision.promoted ? 0 : 1;
      }
    }

    const promoted = registry.promote(challenger.version, "Manual CLI promotion");
    out(
      parsed.json
        ? JSON.stringify(promoted, null, 2)
        : `Promoted ${promoted.newChampion} to @champion (previous: ${promoted.previousChampion ?? "none"})`,
    );
    return 0;
  }

  if (parsed.action === "rollback") {
    if (!parsed.target) {
      errOut("Usage: registry rollback <version>");
      return 1;
    }
    const rolled = registry.rollback(parsed.target, "Manual CLI rollback");
    out(
      parsed.json
        ? JSON.stringify(rolled, null, 2)
        : `Rolled back @champion to ${rolled.restoredChampion} (previous: ${rolled.previousChampion ?? "none"})`,
    );
    return 0;
  }

  return 1;
}

if (import.meta.main) {
  const exitCode = await runCli(process.argv.slice(2));
  process.exit(exitCode);
}
