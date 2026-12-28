import {
  DEFAULT_TARGET_WPM,
  type EvalDimensionScore,
  type EvalScorecard,
  EvalScorecardSchema,
  MIN_PRODUCTION_DURATION_SECONDS,
  type MuzskaStyleDNA,
  type ScriptDocument,
  type ScriptScene,
} from "@muzska/contracts";

export interface LlmJudgeAdjustment {
  /** Optional 0.0-1.0 LLM rubric score to blend with deterministic score */
  score: number;
  /** Weight of the LLM judge in the final composite (default 0.25) */
  blendWeight?: number;
  notes?: string[];
}

export type LlmJudgeFn = (
  script: ScriptDocument,
  styleDna?: MuzskaStyleDNA,
) => Promise<LlmJudgeAdjustment>;

export interface EvaluateScriptOptions {
  runId?: string;
  modelVersion?: string;
  styleDna?: MuzskaStyleDNA;
  minDurationSeconds?: number;
  minWordCount?: number;
  maxVisualCueIntervalSeconds?: number;
  evaluatedAt?: string;
}

export interface EvaluateScriptWithJudgeOptions extends EvaluateScriptOptions {
  llmJudge?: LlmJudgeFn;
}

const DEFAULT_FORBIDDEN_CLICHES = [
  "en conclusión",
  "en el mundo actual",
  "sin lugar a dudas",
  "cabe destacar que",
  "en resumen",
  "es importante mencionar",
  "una montaña rusa de emociones",
  "en definitiva, podemos decir que",
  "en este sentido",
  "hoy en día",
  "in conclusion",
  "delve into",
];

const SARCASM_AND_IRONY_MARKERS = [
  "claro que sí",
  "por supuesto",
  "obra maestra",
  "revolución",
  "genialidad",
  "qué sorpresa",
  "bravo",
  "aplausos",
  "en fin",
  "sí, hombre",
  "ni de coña",
  "tremendo",
  "maravilloso",
  "espectacular",
  "humo",
  "hype",
  "marketing",
  "prometieron",
  "aparentemente",
  "supuestamente",
  "brillante idea",
];

const HYPERBOLE_AND_CASTILIAN_PUNCH = [
  "arrancarse los ojos",
  "cuchara oxidada",
  "llorería",
  "desastre",
  "calamidad",
  "catástrofe",
  "absurdo",
  "ridículo",
  "esperpento",
  "vergüenza",
  "estafa",
  "infumable",
  "bodrio",
  "coñazo",
  "rusos",
  "poniendo a parir",
  "dark souls",
  "fromsoftware",
  "souls",
  "pasillo gris",
  "pulgares",
  "lunes a las ocho",
  "peor",
  "empeorar",
];

const COMEDIC_CONTRAST_MARKERS = [
  "pero",
  "sin embargo",
  "en realidad",
  "lo que nos dieron",
  "nos prometieron",
  "mientras tanto",
  "en cambio",
  "a cambio",
  "contra",
  "en vez de",
  "en lugar de",
  "spoiler",
];

const SELF_DEPRECATION_AND_CALLBACKS = [
  "os acordáis",
  "minuto uno",
  "llevo",
  "gritándole",
  "presupuesto",
  "editor",
  "guion",
  "vídeo",
  "video",
  "canal",
  "suscriptores",
  "sí, ya sé",
  "¿y qué?",
  "tranquilos",
  "píxeles",
];

const STRUCTURAL_ARCHETYPES: Array<{ name: string; keywords: string[] }> = [
  { name: "intro-hook", keywords: ["intro", "cold", "open", "hook", "bienvenid", "parir"] },
  {
    name: "hype-vs-reality",
    keywords: ["hype", "reality", "realidad", "premise", "premisa", "marketing"],
  },
  {
    name: "deep-dive",
    keywords: ["core", "dissection", "mecánic", "mechanic", "plot", "análisis", "deep"],
  },
  {
    name: "rant-climax",
    keywords: ["rant", "absurd", "climax", "clímax", "desastre", "pico", "peak"],
  },
  {
    name: "verdict",
    keywords: ["verdict", "veredicto", "score", "nota", "troll", "final", "outro"],
  },
];

const WEIGHTS = {
  durationCompliance: 0.25,
  sarcasmAndContrast: 0.25,
  structuralFidelity: 0.2,
  visualCueDensity: 0.2,
  antiSlopPenalty: 0.1,
} as const;

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function normalizeForSearch(text: string): string {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}

function countPatternMatches(normalizedText: string, patterns: string[]): number {
  let count = 0;
  for (const rawPattern of patterns) {
    const pattern = normalizeForSearch(rawPattern);
    if (!pattern) continue;
    let idx = normalizedText.indexOf(pattern);
    while (idx !== -1) {
      count += 1;
      idx = normalizedText.indexOf(pattern, idx + pattern.length);
    }
  }
  return count;
}

function flattenScenes(script: ScriptDocument): ScriptScene[] {
  return script.acts.flatMap((act) => act.scenes);
}

function scoreDurationCompliance(
  script: ScriptDocument,
  minDurationSeconds: number,
  minWordCount: number,
  targetWpm: number,
): { dimension: EvalDimensionScore; failures: string[] } {
  const failures: string[] = [];
  const notes: string[] = [];

  const durationRatio =
    minDurationSeconds > 0 ? script.totalEstimatedSeconds / minDurationSeconds : 1;
  const wordRatio = minWordCount > 0 ? script.totalWordCount / minWordCount : 1;

  if (script.totalEstimatedSeconds < minDurationSeconds) {
    failures.push(
      `Duration below hard gate: ${Math.round(script.totalEstimatedSeconds)}s < ${minDurationSeconds}s (>= ${Math.round(minDurationSeconds / 60)} min required).`,
    );
  } else {
    notes.push(
      `Duration compliant: ${Math.round(script.totalEstimatedSeconds)}s >= ${minDurationSeconds}s.`,
    );
  }

  if (script.totalWordCount < minWordCount) {
    failures.push(
      `Word count below hard gate: ${script.totalWordCount} < ${minWordCount} words at ~${targetWpm} WPM.`,
    );
  } else {
    notes.push(`Word count compliant: ${script.totalWordCount} >= ${minWordCount} words.`);
  }

  const actualWpm =
    script.totalEstimatedSeconds > 0
      ? (script.totalWordCount / script.totalEstimatedSeconds) * 60
      : 0;
  let wpmFactor = 1.0;
  if (actualWpm < 110 || actualWpm > 225) {
    wpmFactor = 0.75;
    notes.push(`Pacing WPM (${Math.round(actualWpm)}) outside Muzska sweet spot (110-225 WPM).`);
  } else {
    notes.push(`Pacing WPM healthy: ${Math.round(actualWpm)} WPM (target ~${targetWpm}).`);
  }

  const baseScore = Math.min(1, durationRatio) * 0.55 + Math.min(1, wordRatio) * 0.45;
  const score = round4(clamp01(baseScore * wpmFactor));

  return {
    dimension: {
      score,
      weight: WEIGHTS.durationCompliance,
      notes,
    },
    failures,
  };
}

function scoreSarcasmAndContrast(fullNarration: string, wordCount: number): EvalDimensionScore {
  const normalized = normalizeForSearch(fullNarration);
  const perThousandScale = Math.max(wordCount / 1000, 0.25);

  const sarcasmHits = countPatternMatches(normalized, SARCASM_AND_IRONY_MARKERS);
  const hyperboleHits = countPatternMatches(normalized, HYPERBOLE_AND_CASTILIAN_PUNCH);
  const contrastHits = countPatternMatches(normalized, COMEDIC_CONTRAST_MARKERS);
  const callbackHits = countPatternMatches(normalized, SELF_DEPRECATION_AND_CALLBACKS);
  const questionHits = (fullNarration.match(/\?/g) ?? []).length;
  const exclamationHits = (fullNarration.match(/!/g) ?? []).length;

  const sarcasmDensity = sarcasmHits / perThousandScale;
  const hyperboleDensity = hyperboleHits / perThousandScale;
  const contrastDensity = contrastHits / perThousandScale;
  const callbackDensity = callbackHits / perThousandScale;
  const rhetoricalDensity = (questionHits + exclamationHits) / perThousandScale;

  // Target densities per 1,000 words for authentic Muzska89 cadence
  const sarcasmScore = clamp01(sarcasmDensity / 8);
  const hyperboleScore = clamp01(hyperboleDensity / 7);
  const contrastScore = clamp01(contrastDensity / 10);
  const callbackScore = clamp01(callbackDensity / 4);
  const rhetoricalScore = clamp01(rhetoricalDensity / 10);

  const composite = round4(
    clamp01(
      sarcasmScore * 0.28 +
        hyperboleScore * 0.24 +
        contrastScore * 0.2 +
        callbackScore * 0.14 +
        rhetoricalScore * 0.14,
    ),
  );

  const notes: string[] = [
    `Rhetorical density (/1k words): sarcasm=${sarcasmDensity.toFixed(1)}, hyperbole=${hyperboleDensity.toFixed(1)}, contrast=${contrastDensity.toFixed(1)}, callbacks=${callbackDensity.toFixed(1)}, punctuation=${rhetoricalDensity.toFixed(1)}.`,
  ];
  if (sarcasmHits === 0) {
    notes.push("Missing Spanish sarcasm/irony markers.");
  }
  if (callbackHits === 0) {
    notes.push("No self-deprecation or fourth-wall callback markers detected.");
  }

  return {
    score: composite,
    weight: WEIGHTS.sarcasmAndContrast,
    notes,
  };
}

function scoreStructuralFidelity(
  script: ScriptDocument,
  styleDna?: MuzskaStyleDNA,
): EvalDimensionScore {
  const notes: string[] = [];
  const expectedActCount = styleDna?.actStructure.length ?? 5;
  const actCountScore = clamp01(script.acts.length / Math.max(expectedActCount, 4));

  const actHeaders = script.acts.map((act) => normalizeForSearch(`${act.id} ${act.title}`));
  let matchedArchetypes = 0;
  for (const archetype of STRUCTURAL_ARCHETYPES) {
    const found = actHeaders.some((header) => archetype.keywords.some((kw) => header.includes(kw)));
    if (found) {
      matchedArchetypes += 1;
    } else {
      notes.push(`Missing structural beat archetype: ${archetype.name}.`);
    }
  }
  const archetypeScore = matchedArchetypes / STRUCTURAL_ARCHETYPES.length;

  const hasTrollVerdict =
    script.trollScore.score.trim().length > 0 && script.trollScore.verdictLine.trim().length > 0;
  if (!hasTrollVerdict) {
    notes.push("Missing Muzska-style troll score or verdict line.");
  }

  // Check pacing balance (no single act > 60% of total runtime)
  let balanceScore = 1.0;
  if (script.totalEstimatedSeconds > 0 && script.acts.length >= 2) {
    const maxActShare = Math.max(
      ...script.acts.map((act) => act.estimatedSeconds / script.totalEstimatedSeconds),
    );
    if (maxActShare > 0.6) {
      balanceScore = 0.6;
      notes.push(
        `Act pacing imbalanced: largest act takes ${Math.round(maxActShare * 100)}% of runtime.`,
      );
    }
  }

  const score = round4(
    clamp01(
      actCountScore * 0.25 +
        archetypeScore * 0.45 +
        (hasTrollVerdict ? 1 : 0) * 0.15 +
        balanceScore * 0.15,
    ),
  );

  notes.unshift(
    `Structure: ${script.acts.length} acts, ${matchedArchetypes}/${STRUCTURAL_ARCHETYPES.length} Muzska archetypes matched.`,
  );

  return {
    score,
    weight: WEIGHTS.structuralFidelity,
    notes,
  };
}

function scoreVisualCueDensity(
  scenes: ScriptScene[],
  totalEstimatedSeconds: number,
  maxIntervalSeconds: number,
): { dimension: EvalDimensionScore; visualCueCount: number } {
  const notes: string[] = [];

  let visualCueCount = 0;
  let hyperFrameCount = 0;
  const overlayTypes = new Set<string>();

  for (const scene of scenes) {
    if (scene.visualCue.trim().length > 0) {
      visualCueCount += 1;
    }
    if (scene.hyperFrameOverlay.type !== "none") {
      hyperFrameCount += 1;
      overlayTypes.add(scene.hyperFrameOverlay.type);
    }
  }

  const avgInterval =
    visualCueCount > 0 ? totalEstimatedSeconds / visualCueCount : Number.POSITIVE_INFINITY;

  let intervalScore = 0;
  if (avgInterval <= maxIntervalSeconds) {
    intervalScore = 1.0;
    notes.push(
      `Visual cadence optimal: 1 cue every ${avgInterval.toFixed(1)}s (target <= ${maxIntervalSeconds}s).`,
    );
  } else if (Number.isFinite(avgInterval)) {
    intervalScore = clamp01(maxIntervalSeconds / avgInterval);
    notes.push(
      `Visual cadence too static: 1 cue every ${avgInterval.toFixed(1)}s (target <= ${maxIntervalSeconds}s).`,
    );
  } else {
    notes.push("No visual cues found; video would be completely static.");
  }

  const overlayRatio = scenes.length > 0 ? hyperFrameCount / scenes.length : 0;
  const overlayCoverageScore = clamp01(overlayRatio / 0.5);
  const varietyScore = clamp01(overlayTypes.size / 3);

  const score = round4(
    clamp01(intervalScore * 0.65 + overlayCoverageScore * 0.2 + varietyScore * 0.15),
  );

  notes.push(
    `HyperFrames overlays: ${hyperFrameCount}/${scenes.length} scenes (${overlayTypes.size} distinct types).`,
  );

  return {
    dimension: {
      score,
      weight: WEIGHTS.visualCueDensity,
      notes,
    },
    visualCueCount,
  };
}

function scoreAntiSlop(fullNarration: string, styleDna?: MuzskaStyleDNA): EvalDimensionScore {
  const normalized = normalizeForSearch(fullNarration);
  const clicheSet = new Set<string>(DEFAULT_FORBIDDEN_CLICHES);
  if (styleDna) {
    for (const c of styleDna.voice.forbiddenCliches) {
      clicheSet.add(normalizeForSearch(c));
    }
  }

  const matchedCliches: string[] = [];
  let totalHits = 0;

  for (const cliche of clicheSet) {
    const hits = countPatternMatches(normalized, [cliche]);
    if (hits > 0) {
      totalHits += hits;
      matchedCliches.push(`"${cliche}" (x${hits})`);
    }
  }

  const score = round4(clamp01(1.0 - totalHits * 0.2));
  const notes =
    matchedCliches.length === 0
      ? ["Zero AI slop clichés detected."]
      : [`Detected ${totalHits} AI slop cliché(s): ${matchedCliches.join(", ")}.`];

  return {
    score,
    weight: WEIGHTS.antiSlopPenalty,
    notes,
  };
}

export function evaluateScript(
  script: ScriptDocument,
  options: EvaluateScriptOptions = {},
): EvalScorecard {
  const styleDna = options.styleDna;
  const minDurationSeconds =
    options.minDurationSeconds ??
    styleDna?.pacing.minDurationSeconds ??
    MIN_PRODUCTION_DURATION_SECONDS;
  const minWordCount = options.minWordCount ?? styleDna?.pacing.minWordCount ?? 1950;
  const targetWpm = styleDna?.pacing.targetWpm ?? DEFAULT_TARGET_WPM;
  const maxVisualCueIntervalSeconds =
    options.maxVisualCueIntervalSeconds ??
    Math.max(styleDna?.pacing.visualCueIntervalSeconds ?? 18, 20);

  const scenes = flattenScenes(script);
  const hardGateFailures: string[] = [];

  if (scenes.length === 0) {
    hardGateFailures.push("Critical error: script has zero scenes.");
  }
  const emptyNarrationScenes = scenes.filter((s) => s.narration.trim().length === 0);
  if (emptyNarrationScenes.length > 0) {
    hardGateFailures.push(
      `Critical error: ${emptyNarrationScenes.length} scene(s) have empty narration.`,
    );
  }

  const fullNarration = scenes.map((s) => s.narration).join(" ");

  const durationResult = scoreDurationCompliance(
    script,
    minDurationSeconds,
    minWordCount,
    targetWpm,
  );
  hardGateFailures.push(...durationResult.failures);

  const sarcasmAndContrast = scoreSarcasmAndContrast(fullNarration, script.totalWordCount);
  const structuralFidelity = scoreStructuralFidelity(script, styleDna);
  const visualResult = scoreVisualCueDensity(
    scenes,
    script.totalEstimatedSeconds,
    maxVisualCueIntervalSeconds,
  );
  const antiSlopPenalty = scoreAntiSlop(fullNarration, styleDna);

  const compositeScore = round4(
    clamp01(
      durationResult.dimension.score * durationResult.dimension.weight +
        sarcasmAndContrast.score * sarcasmAndContrast.weight +
        structuralFidelity.score * structuralFidelity.weight +
        visualResult.dimension.score * visualResult.dimension.weight +
        antiSlopPenalty.score * antiSlopPenalty.weight,
    ),
  );

  return EvalScorecardSchema.parse({
    runId: options.runId ?? script.jobId,
    modelVersion: options.modelVersion ?? script.styleVersion,
    evaluatedAt: options.evaluatedAt ?? new Date().toISOString(),
    compositeScore,
    passedHardGates: hardGateFailures.length === 0,
    hardGateFailures,
    dimensions: {
      durationCompliance: durationResult.dimension,
      sarcasmAndContrast,
      structuralFidelity,
      visualCueDensity: visualResult.dimension,
      antiSlopPenalty,
    },
    wordCount: script.totalWordCount,
    estimatedSeconds: script.totalEstimatedSeconds,
    visualCueCount: visualResult.visualCueCount,
  });
}

export async function evaluateScriptWithJudge(
  script: ScriptDocument,
  options: EvaluateScriptWithJudgeOptions = {},
): Promise<EvalScorecard> {
  const deterministic = evaluateScript(script, options);
  if (!options.llmJudge) {
    return deterministic;
  }

  const adjustment = await options.llmJudge(script, options.styleDna);
  const blendWeight = clamp01(adjustment.blendWeight ?? 0.25);
  const llmScore = clamp01(adjustment.score);
  const blended = round4(
    clamp01(deterministic.compositeScore * (1 - blendWeight) + llmScore * blendWeight),
  );

  return EvalScorecardSchema.parse({
    ...deterministic,
    compositeScore: blended,
    dimensions: {
      ...deterministic.dimensions,
      sarcasmAndContrast: {
        ...deterministic.dimensions.sarcasmAndContrast,
        notes: [
          ...deterministic.dimensions.sarcasmAndContrast.notes,
          `LLM judge score=${llmScore.toFixed(3)} (blend=${blendWeight.toFixed(2)}).`,
          ...(adjustment.notes ?? []),
        ],
      },
    },
  });
}

export class MuzskaEvaluator {
  private readonly defaultOptions: EvaluateScriptWithJudgeOptions;

  constructor(defaultOptions: EvaluateScriptWithJudgeOptions = {}) {
    this.defaultOptions = defaultOptions;
  }

  public evaluate(script: ScriptDocument, overrides: EvaluateScriptOptions = {}): EvalScorecard {
    return evaluateScript(script, { ...this.defaultOptions, ...overrides });
  }

  public async evaluateAsync(
    script: ScriptDocument,
    overrides: EvaluateScriptWithJudgeOptions = {},
  ): Promise<EvalScorecard> {
    return evaluateScriptWithJudge(script, { ...this.defaultOptions, ...overrides });
  }
}
