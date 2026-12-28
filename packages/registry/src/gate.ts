import {
  type EvalScorecard,
  type GateDecision,
  GateDecisionSchema,
  type ScriptDocument,
} from "@muzska/contracts";
import { evaluateScript } from "./evaluator.ts";
import type { ModelRegistry } from "./registry.ts";

export interface GateOptions {
  /** Minimum improvement required for challenger to beat champion (default 0.02) */
  minImprovement?: number;
  /** Whether to automatically promote challenger in the registry on pass (default true) */
  autoPromote?: boolean;
  evaluatedAt?: string;
}

export interface EvaluateGateFromScorecardsInput extends GateOptions {
  championVersion: string;
  challengerVersion: string;
  championScorecards: EvalScorecard[];
  challengerScorecards: EvalScorecard[];
}

export interface EvaluateGateFromScriptsInput extends GateOptions {
  championScripts: ScriptDocument[];
  challengerScripts: ScriptDocument[];
  championVersion?: string;
  challengerVersion?: string;
}

function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function averageScore(scorecards: EvalScorecard[]): number {
  if (scorecards.length === 0) {
    return 0;
  }
  const total = scorecards.reduce((sum, s) => sum + s.compositeScore, 0);
  return round4(total / scorecards.length);
}

export function decideChampionChallenger(input: EvaluateGateFromScorecardsInput): GateDecision {
  const minImprovement = input.minImprovement ?? 0.02;
  const evaluatedAt = input.evaluatedAt ?? new Date().toISOString();

  if (input.championScorecards.length === 0) {
    throw new Error("At least one champion scorecard is required for gate evaluation.");
  }
  if (input.challengerScorecards.length === 0) {
    throw new Error("At least one challenger scorecard is required for gate evaluation.");
  }

  const championScore = averageScore(input.championScorecards);
  const challengerScore = averageScore(input.challengerScorecards);
  const improvement = round4(challengerScore - championScore);

  const hardGateFailures = input.challengerScorecards.flatMap((card) =>
    card.passedHardGates ? [] : card.hardGateFailures.map((f) => `[${card.runId}] ${f}`),
  );

  if (hardGateFailures.length > 0) {
    return GateDecisionSchema.parse({
      evaluatedAt,
      championVersion: input.championVersion,
      challengerVersion: input.challengerVersion,
      championScore,
      challengerScore,
      improvement,
      minImprovement,
      promoted: false,
      reason: `Rejected ${input.challengerVersion}: failed hard gate(s) — ${hardGateFailures.join(" | ")}`,
    });
  }

  if (improvement < minImprovement) {
    return GateDecisionSchema.parse({
      evaluatedAt,
      championVersion: input.championVersion,
      challengerVersion: input.challengerVersion,
      championScore,
      challengerScore,
      improvement,
      minImprovement,
      promoted: false,
      reason: `Rejected ${input.challengerVersion}: improvement (${improvement.toFixed(4)}) below required margin (${minImprovement.toFixed(4)}) vs ${input.championVersion} (${championScore.toFixed(4)} -> ${challengerScore.toFixed(4)}).`,
    });
  }

  return GateDecisionSchema.parse({
    evaluatedAt,
    championVersion: input.championVersion,
    challengerVersion: input.challengerVersion,
    championScore,
    challengerScore,
    improvement,
    minImprovement,
    promoted: true,
    reason: `Promoted ${input.challengerVersion} to @champion: beat ${input.championVersion} by +${improvement.toFixed(4)} (${championScore.toFixed(4)} -> ${challengerScore.toFixed(4)}, margin >= ${minImprovement.toFixed(4)}) with all hard gates passing.`,
  });
}

export class ChampionChallengerGate {
  private readonly registry: ModelRegistry;
  private readonly defaultMinImprovement: number;

  constructor(registry: ModelRegistry, defaultMinImprovement = 0.02) {
    this.registry = registry;
    this.defaultMinImprovement = defaultMinImprovement;
  }

  public evaluateScorecards(input: EvaluateGateFromScorecardsInput): GateDecision {
    const decision = decideChampionChallenger({
      ...input,
      minImprovement: input.minImprovement ?? this.defaultMinImprovement,
    });

    const autoPromote = input.autoPromote ?? true;
    if (decision.promoted && autoPromote) {
      this.registry.promote(input.challengerVersion, decision.reason);
    }

    return decision;
  }

  public evaluateSuite(input: EvaluateGateFromScriptsInput): GateDecision {
    const championModel = input.championVersion
      ? this.registry.getVersion(input.championVersion)
      : this.registry.getChampion();
    if (!championModel) {
      throw new Error("No @champion model found in registry.");
    }

    const challengerModel = input.challengerVersion
      ? this.registry.getVersion(input.challengerVersion)
      : this.registry.getChallenger();
    if (!challengerModel) {
      throw new Error("No @challenger model found in registry.");
    }

    const championScorecards = input.championScripts.map((script) =>
      evaluateScript(script, {
        modelVersion: championModel.version,
        styleDna: championModel.styleDna,
      }),
    );

    const challengerScorecards = input.challengerScripts.map((script) =>
      evaluateScript(script, {
        modelVersion: challengerModel.version,
        styleDna: challengerModel.styleDna,
      }),
    );

    return this.evaluateScorecards({
      championVersion: championModel.version,
      challengerVersion: challengerModel.version,
      championScorecards,
      challengerScorecards,
      minImprovement: input.minImprovement,
      autoPromote: input.autoPromote,
      evaluatedAt: input.evaluatedAt,
    });
  }
}
