import {
  DEFAULT_TARGET_WPM,
  type EvalDimensionScore,
  type EvalScorecard,
  EvalScorecardSchema,
  MIN_PRODUCTION_DURATION_SECONDS,
  type MediaPipelineManifest,
  type MediaType,
  type MuzskaStyleDNA,
  type ReferenceBlueprint,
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
  /** Optional rendered/planned MediaPipelineManifest for zero-subtitle and pause-preservation checks */
  manifest?: MediaPipelineManifest;
  /** Optional empirical reference blueprint (from `media-engine study`) for pacing-delta validation */
  referenceBlueprint?: ReferenceBlueprint;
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
  "una montaña rusa",
  "en definitiva, podemos decir que",
  "en este sentido",
  "hoy en día",
  "in conclusion",
  "delve into",
];

const WIKIPEDIA_DISAMBIGUATION_PATTERNS = [
  "puede hacer referencia a",
  "may refer to",
  "uno de los siguientes artículos",
  "desambiguación",
];

const ENCYCLOPEDIC_SLOP_PATTERNS = [
  "es un videojuego de",
  "desarrollado por",
  "distribuido por",
  "fue lanzado en",
  "tiene lugar en un mundo",
  "es una película de",
  "es una serie de",
];

const VIDEOGAME_LEAK_PHRASES = [
  "ser jugada",
  "gameplay",
  "parche día uno",
  "beta de pago",
  "ediciones coleccionista",
  "no es un bug",
  "ventana de devolución",
  "reembolso",
  "hitboxes",
  "framerate",
  "seis clics",
  "control de calidad",
];

const MEDIA_TYPE_FORBIDDEN_LEAKS: Record<MediaType, string[]> = {
  videogame: [],
  series: VIDEOGAME_LEAK_PHRASES,
  movie: VIDEOGAME_LEAK_PHRASES,
};

const MEDIA_TYPE_BENCHMARK_MARKERS: Record<MediaType, string[]> = {
  videogame: ["dark souls", "fromsoftware", "bloodborne"],
  series: ["breaking bad", "chernobyl", "los soprano", "juego de tronos"],
  movie: ["el señor de los anillos", "mad max", "blade runner"],
};

const SARCASM_AND_IRONY_MARKERS = [
  "claro que sí",
  "por supuesto",
  "obra maestra",
  "revolución generacional",
  "qué genialidad",
  "qué sorpresa",
  "qué inocencia",
  "bravo, aplausos",
  "en fin",
  "sí, hombre",
  "ni de coña",
  "brillante idea",
  "vaya joya",
  "por si fuera poco",
  "hablando en serio",
  "marketing de diez",
  "nos prometieron",
  "aparentemente",
  "supuestamente",
  "vender humo",
];

const FALSIFIED_OPENING_CRUTCHES = ["muy buenas, rusos", "¡muy buenas, rusos!"];

const HYPERBOLE_AND_CASTILIAN_PUNCH = [
  "arrancarse los ojos",
  "cuchara oxidada",
  "a llorar a la llorería",
  "me cago en",
  "calamidad",
  "catástrofe",
  "absurdo",
  "ridículo",
  "esperpento",
  "vergüenza ajena",
  "estafa",
  "infumable",
  "bodrio",
  "coñazo",
  "poniendo a parir",
  "pasillo gris",
  "pulgares anestesiados",
  "lunes a las ocho",
  "desastre absoluto",
];

const COMEDIC_CONTRAST_MARKERS = [
  "sin embargo",
  "en realidad",
  "lo que nos dieron",
  "mientras tanto",
  "en cambio",
  "a cambio",
  "en vez de",
  "en lugar de",
  "spoilers:",
  "spoiler:",
  "la cruda realidad",
  "el problema es que",
];

const SELF_DEPRECATION_AND_CALLBACKS = [
  "os acordáis",
  "minuto uno",
  "llevo doce minutos",
  "gritándole a píxeles",
  "nota del editor",
  "editor, pon",
  "editor, corta",
  "presupuesto de este canal",
  "sí, ya sé",
  "¿y qué?",
  "tranquilos, que la cosa",
  "romper la cuarta pared",
  "volvamos al tema",
  "dicho esto",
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

const GENERIC_PROPER_NOUN_STOPLIST = new Set<string>([
  // Recycled Muzska meme corpses / Spanish generic tropes
  "timmy",
  "denis",
  "benidorm",
  "hacienda",
  "viva piñata",
  "viva",
  "piñata",
  "youtube",
  "metacritic",
  "opencritic",
  "wikipedia",
  "poniendo a parir",
  "poniendo",
  "parir",
  "internet",
  "netflix",
  "twitch",
  "twitter",
  "reddit",
  "google",
  "spotify",
  "inception",
  "viejuno",
  "viejuno vision",
  "rabovision",
  // Common Spanish capitalized sentence starters / discourse markers
  "bueno",
  "mira",
  "pero",
  "sin",
  "embargo",
  "spoiler",
  "spoilers",
  "tranquilo",
  "tranquilos",
  "claro",
  "bravo",
  "gracias",
  "hola",
  "chicos",
  "dios",
  "dios mío",
  "uno",
  "dos",
  "tres",
  "cuatro",
  "cinco",
  "nota",
  "editor",
  "capítulo",
  "bloque",
  "tramo",
  "acto",
  "escena",
  "resumen",
  "conclusión",
  "veredicto",
  "marketing",
  "tráiler",
  "tráilers",
  "gameplay",
  "hype",
  "humo",
  "caos",
  "cine",
  "serie",
  "película",
  "videojuego",
  "juego",
  "juegos",
  "nivel",
  "imparible",
  "día",
  "parche",
  "españa",
  "europa",
  "américa",
  "lunes",
  "agosto",
  "navidad",
]);

const SPOKEN_BEEP_REGEX = /(?:\[beep\]|\bbeep\b)/i;

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

interface TetrisSwapStats {
  totalScenes: number;
  specificScenes: number;
  agnosticScenes: number;
  agnosticRatio: number;
  detectedEntities: string[];
}

function analyzeTetrisSwap(script: ScriptDocument, scenes: ScriptScene[]): TetrisSwapStats {
  if (scenes.length === 0) {
    return {
      totalScenes: 0,
      specificScenes: 0,
      agnosticScenes: 0,
      agnosticRatio: 0,
      detectedEntities: [],
    };
  }

  const titleNormalized = normalizeForSearch(script.title);
  const titleWords = new Set<string>(tokenizeWords(script.title).filter((w) => w.length >= 2));
  const titleRegex =
    script.title.trim().length > 0 ? new RegExp(escapeRegExp(script.title.trim()), "gi") : null;

  const detectedEntities = new Set<string>();
  let specificScenes = 0;

  for (const scene of scenes) {
    // Strip the subject title (simulating swapping the title for "Tetris")
    const stripped = titleRegex ? scene.narration.replace(titleRegex, " Tetris ") : scene.narration;

    let sceneIsSpecific = false;

    // Split into sentences so sentence-initial capitalization isn't mistaken for a proper noun
    const sentences = stripped.split(/(?:[.!?¡¿…\n]+|—\s*)/);
    for (const rawSentence of sentences) {
      const sentence = rawSentence.trim();
      if (!sentence) continue;

      const normalizedSentence = sentence.replace(/\s+/g, " ");
      // 1. Multi-word capitalized proper noun phrases anywhere (e.g. "Father Gascoigne", "Torre de Heide", "Hunter's Dream")
      const multiWordMatches = normalizedSentence.matchAll(
        /\b(\p{Lu}[\p{Ll}'’]{2,}(?: (?:(?:de|del|la|las|los|el|of|the|and) )?\p{Lu}[\p{Ll}'’]{2,})+)\b/gu,
      );
      for (const match of multiWordMatches) {
        const entity = match[1]?.trim() ?? "";
        const norm = normalizeForSearch(entity);
        if (
          norm &&
          norm !== "tetris" &&
          norm !== titleNormalized &&
          !GENERIC_PROPER_NOUN_STOPLIST.has(norm)
        ) {
          const words = tokenizeWords(norm);
          const nonTitleWords = words.filter(
            (w) => w !== "tetris" && !titleWords.has(w) && !GENERIC_PROPER_NOUN_STOPLIST.has(w),
          );
          if (nonTitleWords.length > 0) {
            sceneIsSpecific = true;
            detectedEntities.add(entity);
          }
        }
      }

      // 2. Mid-sentence capitalized proper nouns (skip the very first word of each sentence)
      const withoutFirstWord = sentence.replace(/^["«“(\s]*[\p{L}\p{N}'’-]+/u, "");
      const singleWordMatches = withoutFirstWord.matchAll(/\b(\p{Lu}\p{Ll}{2,})\b/gu);
      for (const match of singleWordMatches) {
        const entity = match[1]?.trim() ?? "";
        const norm = normalizeForSearch(entity);
        if (
          norm &&
          norm !== "tetris" &&
          norm !== titleNormalized &&
          !titleWords.has(norm) &&
          !GENERIC_PROPER_NOUN_STOPLIST.has(norm)
        ) {
          sceneIsSpecific = true;
          detectedEntities.add(entity);
        }
      }
    }

    // 3. Concrete domain technical measurements (e.g., "30 fps", "2.69 GB", "frame-pacing") excluding fabricated "48 GB"
    const techMatches = stripped.matchAll(
      /\b(\d+(?:[.,]\d+)?\s*(?:fps|hz|gb|mb|ms)|frame-pacing|i-frames)\b/gi,
    );
    for (const match of techMatches) {
      const token = normalizeForSearch(match[1] ?? "");
      if (token && token !== "48 gb") {
        sceneIsSpecific = true;
        detectedEntities.add(match[1] ?? token);
      }
    }

    if (sceneIsSpecific) {
      specificScenes += 1;
    }
  }

  const agnosticScenes = scenes.length - specificScenes;
  const agnosticRatio = round4(agnosticScenes / scenes.length);

  return {
    totalScenes: scenes.length,
    specificScenes,
    agnosticScenes,
    agnosticRatio,
    detectedEntities: [...detectedEntities].slice(0, 20),
  };
}

interface FakeReceiptAndBeepStats {
  spokenBeepScenes: string[];
  fakeAliensReceiptScenes: string[];
}

interface DiagramAuditStats {
  validCount: number;
  failures: string[];
}

const HTTP_URL_REGEX = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;

export function detectUngroundedDiagrams(scenes: ScriptScene[]): DiagramAuditStats {
  let validCount = 0;
  const failures: string[] = [];

  for (const scene of scenes) {
    const spec = scene.diagramSpec;
    if (!spec) {
      continue;
    }

    const sceneErrors: string[] = [];
    const rawUrl = typeof spec.sourceUrl === "string" ? spec.sourceUrl.trim() : "";
    if (!rawUrl || !HTTP_URL_REGEX.test(rawUrl)) {
      sceneErrors.push(`missing or invalid https?:// sourceUrl ("${rawUrl}")`);
    }
    if (!Array.isArray(spec.labels) || !Array.isArray(spec.values)) {
      sceneErrors.push("labels and values must be arrays");
    } else {
      if (spec.labels.length !== spec.values.length) {
        sceneErrors.push(
          `mismatched labels (${spec.labels.length}) vs values (${spec.values.length})`,
        );
      }
      if (spec.labels.length < 2 || spec.values.length < 2) {
        sceneErrors.push("requires at least 2 data points");
      }
      if (spec.values.some((v) => typeof v !== "number" || !Number.isFinite(v))) {
        sceneErrors.push("contains non-finite value(s)");
      }
    }

    if (sceneErrors.length > 0) {
      failures.push(`[${scene.sceneId}] ${sceneErrors.join("; ")}`);
    } else {
      validCount += 1;
    }
  }

  return { validCount, failures };
}

function detectFakeReceiptsAndSpokenBeep(
  script: ScriptDocument,
  scenes: ScriptScene[],
): FakeReceiptAndBeepStats {
  const spokenBeepScenes: string[] = [];
  const fakeAliensReceiptScenes: string[] = [];
  const titleIsAliens = normalizeForSearch(script.title).includes("aliens");

  for (const scene of scenes) {
    if (scene.ttsNarration && SPOKEN_BEEP_REGEX.test(scene.ttsNarration)) {
      spokenBeepScenes.push(scene.sceneId);
    }

    if (!titleIsAliens && scene.hyperFrameOverlay.type === "receipt-card") {
      const combinedReceipt = normalizeForSearch(
        [
          scene.hyperFrameOverlay.text,
          scene.hyperFrameOverlay.subtext ?? "",
          scene.hyperFrameOverlay.score ?? "",
          scene.hyperFrameOverlay.badge ?? "",
        ].join(" "),
      );
      const has48 = /\b48\b/.test(combinedReceipt);
      const has39 = /\b3[.,]9\b/.test(combinedReceipt);
      if (has48 && has39) {
        fakeAliensReceiptScenes.push(scene.sceneId);
      }
    }
  }

  return { spokenBeepScenes, fakeAliensReceiptScenes };
}

const PLAIN_NUMERIC_SCORE_REGEX = /^\s*\d+(?:[.,]\d+)?\s*(?:\/|de|sobre)\s*10\s*$/i;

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

function tokenizeWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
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

interface RepetitionStats {
  totalSentences: number;
  duplicateSentences: number;
  totalFourGrams: number;
  fourGramUniqueness: number;
}

function analyzeRepetition(scenes: ScriptScene[]): RepetitionStats {
  const seenSentences = new Set<string>();
  let totalSentences = 0;
  let duplicateSentences = 0;

  for (const scene of scenes) {
    const sentences = scene.narration
      .split(/[.!?¡¿\n]+/)
      .map((s) => normalizeForSearch(s))
      .filter((s) => tokenizeWords(s).length >= 5);

    for (const sentence of sentences) {
      totalSentences += 1;
      if (seenSentences.has(sentence)) {
        duplicateSentences += 1;
      } else {
        seenSentences.add(sentence);
      }
    }
  }

  const allWords = tokenizeWords(scenes.map((s) => s.narration).join(" "));
  const totalFourGrams = Math.max(0, allWords.length - 3);
  const uniqueFourGrams = new Set<string>();

  for (let i = 0; i < totalFourGrams; i += 1) {
    const gram = `${allWords[i]} ${allWords[i + 1]} ${allWords[i + 2]} ${allWords[i + 3]}`;
    uniqueFourGrams.add(gram);
  }

  const fourGramUniqueness = totalFourGrams > 0 ? uniqueFourGrams.size / totalFourGrams : 1.0;

  return {
    totalSentences,
    duplicateSentences,
    totalFourGrams,
    fourGramUniqueness: round4(fourGramUniqueness),
  };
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

function scoreSarcasmAndContrast(
  fullNarration: string,
  wordCount: number,
  mediaType: MediaType,
): EvalDimensionScore {
  const normalized = normalizeForSearch(fullNarration);
  const perThousandScale = Math.max(wordCount / 1000, 0.25);

  const sarcasmHits = countPatternMatches(normalized, SARCASM_AND_IRONY_MARKERS);
  const hyperboleHits =
    countPatternMatches(normalized, HYPERBOLE_AND_CASTILIAN_PUNCH) +
    countPatternMatches(normalized, MEDIA_TYPE_BENCHMARK_MARKERS[mediaType]);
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
  const sarcasmScore = clamp01(sarcasmDensity / 6);
  const hyperboleScore = clamp01(hyperboleDensity / 6);
  const contrastScore = clamp01(contrastDensity / 6);
  const callbackScore = clamp01(callbackDensity / 3);
  const rhetoricalScore = clamp01(rhetoricalDensity / 10);

  const composite = round4(
    clamp01(
      sarcasmScore * 0.3 +
        hyperboleScore * 0.25 +
        contrastScore * 0.2 +
        callbackScore * 0.15 +
        rhetoricalScore * 0.1,
    ),
  );

  const notes: string[] = [
    `Rhetorical density (/1k words): sarcasm=${sarcasmDensity.toFixed(1)}, hyperbole=${hyperboleDensity.toFixed(1)}, contrast=${contrastDensity.toFixed(1)}, callbacks=${callbackDensity.toFixed(1)}, punctuation=${rhetoricalDensity.toFixed(1)}.`,
  ];
  if (sarcasmHits === 0) {
    notes.push("Missing multi-word Spanish sarcasm/irony markers.");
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

  const rawScore = script.trollScore.score.trim();
  const rawVerdict = script.trollScore.verdictLine.trim();
  let trollVerdictScore = 0;
  if (rawScore.length === 0 || rawVerdict.length === 0) {
    notes.push("Missing Muzska-style troll score or verdict line.");
  } else if (PLAIN_NUMERIC_SCORE_REGEX.test(rawScore)) {
    trollVerdictScore = 0.25;
    notes.push(
      `Plain numeric troll score ("${rawScore}") penalized: Muzska verdicts require an absurd non-numeric gag unit.`,
    );
  } else {
    trollVerdictScore = 1.0;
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
      actCountScore * 0.25 + archetypeScore * 0.4 + trollVerdictScore * 0.2 + balanceScore * 0.15,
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

interface VisualEditingMetrics {
  dimension: EvalDimensionScore;
  visualCueCount: number;
  cartoonBloatCount: number;
  cartoonBloatDetails: string[];
}

function scoreVisualCueDensity(
  scenes: ScriptScene[],
  totalEstimatedSeconds: number,
  maxIntervalSeconds: number,
  referenceBlueprint?: ReferenceBlueprint,
  maxHeroOverlays = 8,
): VisualEditingMetrics {
  const notes: string[] = [];

  let visualCueCount = 0;
  let hyperFrameCount = 0;
  let receiptCardCount = 0;
  let punchlineCardCount = 0;
  let visionSidebarCount = 0;
  let hardOrCleanCutCount = 0;
  let staticGlitchCount = 0;
  let smpteCutCount = 0;
  let explosionCount = 0;
  let rageRedCount = 0;

  const overlayTypes = new Set<string>();
  const uniqueOverlayTexts = new Set<string>();
  const distinctSfx = new Set<string>();
  const distinctBRoll = new Set<string>();
  const distinctMusicMoods = new Set<string>();

  for (const scene of scenes) {
    if (scene.visualCue.trim().length > 0) {
      visualCueCount += 1;
    }
    if (scene.sfxCue.trim().length > 0) {
      distinctSfx.add(normalizeForSearch(scene.sfxCue));
    }
    if (scene.bRollQuery.trim().length > 0) {
      distinctBRoll.add(normalizeForSearch(scene.bRollQuery));
    }
    if (scene.musicMood && scene.musicMood.trim().length > 0) {
      distinctMusicMoods.add(normalizeForSearch(scene.musicMood));
    }

    const transition = scene.transitionIn ?? "hard-cut";
    if (transition === "hard-cut" || transition === "zoom-cut") {
      hardOrCleanCutCount += 1;
    } else if (transition === "static-glitch") {
      staticGlitchCount += 1;
    } else if (transition === "smpte-cut") {
      smpteCutCount += 1;
    }

    if (scene.visualEffect === "explosion") {
      explosionCount += 1;
    } else if (scene.visualEffect === "rage-red") {
      rageRedCount += 1;
    }

    if (scene.hyperFrameOverlay.type !== "none") {
      hyperFrameCount += 1;
      overlayTypes.add(scene.hyperFrameOverlay.type);
      if (scene.hyperFrameOverlay.type === "receipt-card") {
        receiptCardCount += 1;
      } else if (scene.hyperFrameOverlay.type === "punchline-card") {
        punchlineCardCount += 1;
      } else if (scene.hyperFrameOverlay.type === "vision-sidebar") {
        visionSidebarCount += 1;
      }
      const overlayText = normalizeForSearch(scene.hyperFrameOverlay.text);
      if (overlayText.length > 0) {
        uniqueOverlayTexts.add(overlayText);
      }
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
  // Clean raw gameplay (`none`) is authentic Muzska89 grammar; >= 30% overlays is healthy
  const overlayCoverageScore = clamp01(overlayRatio / 0.3);
  const varietyScore = clamp01(overlayTypes.size / 3);

  const overlayTextUniqueness = hyperFrameCount > 0 ? uniqueOverlayTexts.size / hyperFrameCount : 0;
  const overlayTextScore = clamp01(overlayTextUniqueness / 0.8);
  const sfxDiversityScore = clamp01(distinctSfx.size / 4);
  const minDistinctBRoll = totalEstimatedSeconds >= 720 || scenes.length >= 20 ? 8 : 6;
  const bRollUniquenessRatio = scenes.length > 0 ? distinctBRoll.size / scenes.length : 0;
  const bRollCountScore = clamp01(distinctBRoll.size / minDistinctBRoll);
  const bRollUniquenessScore = clamp01(bRollUniquenessRatio / 0.4);
  const bRollDiversityScore = bRollCountScore * 0.5 + bRollUniquenessScore * 0.5;

  // Empirical n=20 Muzska89 editing authenticity sub-score
  const hardCutRatio = scenes.length > 0 ? hardOrCleanCutCount / scenes.length : 0;
  const hardCutDominanceScore = clamp01(hardCutRatio / 0.75);
  const receiptScore = receiptCardCount >= 1 ? 1.0 : 0.0;
  const punchlineScore = punchlineCardCount >= 1 ? 1.0 : 0.0;
  const musicWhiplashScore = clamp01(distinctMusicMoods.size / 4);
  const glitchDisciplineScore =
    staticGlitchCount <= 2 ? 1.0 : clamp01(1.0 - (staticGlitchCount - 2) * 0.25);

  const cartoonBloatCount = smpteCutCount + explosionCount + rageRedCount;
  const cartoonBloatDetails: string[] = [];
  if (smpteCutCount > 0) cartoonBloatDetails.push(`smpte-cut (x${smpteCutCount})`);
  if (explosionCount > 0) cartoonBloatDetails.push(`explosion (x${explosionCount})`);
  if (rageRedCount > 0) cartoonBloatDetails.push(`rage-red (x${rageRedCount})`);

  const authenticEditingScore = clamp01(
    hardCutDominanceScore * 0.25 +
      receiptScore * 0.25 +
      punchlineScore * 0.2 +
      musicWhiplashScore * 0.2 +
      glitchDisciplineScore * 0.1 -
      cartoonBloatCount * 0.15,
  );

  if (hyperFrameCount > 0 && overlayTextUniqueness < 0.8) {
    notes.push(
      `Low overlayText diversity: ${(overlayTextUniqueness * 100).toFixed(0)}% unique (target >= 80%).`,
    );
  }
  if (distinctSfx.size < 4) {
    notes.push(`Low sfxCue diversity: ${distinctSfx.size} distinct cues (target >= 4).`);
  }
  if (distinctBRoll.size < minDistinctBRoll) {
    notes.push(
      `Low bRollQuery diversity: ${distinctBRoll.size} distinct queries (target >= ${minDistinctBRoll}).`,
    );
  }
  if (scenes.length > 0 && bRollUniquenessRatio < 0.4) {
    notes.push(
      `Low bRollQuery uniqueness: ${(bRollUniquenessRatio * 100).toFixed(1)}% (${distinctBRoll.size}/${scenes.length} scenes; target >= 40%).`,
    );
  }
  if (receiptCardCount === 0) {
    notes.push("Missing receipt-card evidence cutaways (present in 19/20 real Muzska89 videos).");
  }
  if (punchlineCardCount === 0) {
    notes.push("Missing full-screen black punchline-card beats.");
  }
  if (distinctMusicMoods.size < 4) {
    notes.push(
      `Low musicMood genre whiplash: ${distinctMusicMoods.size} distinct mood(s) (target >= 4, 20/20 real videos).`,
    );
  }
  if (staticGlitchCount > 2) {
    notes.push(
      `Excessive static-glitch dividers: ${staticGlitchCount} (empirical max <= 1-2 per video).`,
    );
  }
  if (cartoonBloatCount > 0) {
    notes.push(
      `Detected 0/20 cartoon-VFX bloat (${cartoonBloatCount}): ${cartoonBloatDetails.join(", ")}.`,
    );
  }

  // joyus22 Iter-1: Reference Blueprint pacing-delta check (when provided)
  let blueprintDeltaAdjustment = 0;
  if (referenceBlueprint && totalEstimatedSeconds > 0) {
    const totalCuts = scenes.reduce(
      (sum, scene) =>
        sum + (scene.shotBeats && scene.shotBeats.length > 0 ? scene.shotBeats.length : 1),
      0,
    );
    const impliedCpm = totalCuts / (totalEstimatedSeconds / 60);
    const refCpm = referenceBlueprint.cutsPerMinute;
    const cpmDelta = impliedCpm - refCpm;
    const relativeError = refCpm > 0 ? Math.abs(cpmDelta) / refCpm : 0;

    if (relativeError <= 0.35) {
      blueprintDeltaAdjustment = 0.04;
      notes.push(
        `Blueprint pacing on-target: implied ${impliedCpm.toFixed(1)} CPM vs reference ${refCpm.toFixed(1)} CPM (delta ${cpmDelta >= 0 ? "+" : ""}${cpmDelta.toFixed(1)} CPM).`,
      );
    } else if (relativeError > 0.6) {
      blueprintDeltaAdjustment = -Math.min(0.12, (relativeError - 0.5) * 0.2);
      notes.push(
        `Blueprint pacing off-target: implied ${impliedCpm.toFixed(1)} CPM vs reference ${refCpm.toFixed(1)} CPM (delta ${cpmDelta >= 0 ? "+" : ""}${cpmDelta.toFixed(1)} CPM; >60% off).`,
      );
    } else {
      notes.push(
        `Blueprint pacing delta: implied ${impliedCpm.toFixed(1)} CPM vs reference ${refCpm.toFixed(1)} CPM (delta ${cpmDelta >= 0 ? "+" : ""}${cpmDelta.toFixed(1)} CPM).`,
      );
    }
  }

  // joyus22 Iter-1: Short-clip candidate count check (backwards-compatible when omitted)
  let shortCandidateAdjustment = 0;
  const hasExplicitShortFlags = scenes.some((s) => s.shortClipCandidate !== undefined);
  if (hasExplicitShortFlags || referenceBlueprint) {
    const shortCandidateCount = scenes.filter((s) => s.shortClipCandidate === true).length;
    if (shortCandidateCount === 0) {
      notes.push(
        "Short-candidate check: 0 shortClipCandidate scenes marked (target 3-5 high-punch scenes for Shorts export).",
      );
    } else if (shortCandidateCount > 8) {
      shortCandidateAdjustment = -0.05;
      notes.push(
        `Short-candidate check: ${shortCandidateCount} shortClipCandidate scenes marked (> 8 max; keep 3-5 strongest beats).`,
      );
    } else {
      notes.push(
        `Short-candidate check healthy: ${shortCandidateCount} shortClipCandidate scene(s) marked (target 3-5).`,
      );
    }
  }

  // joyus22 Iter-2: Hero-overlay CPU budget check (backwards-compatible when omitted)
  let heroOverlayAdjustment = 0;
  const heroOverlayCount = scenes.filter(
    (s) =>
      s.hyperFrameOverlay.type !== "none" &&
      (s.hyperFrameOverlay.engine === "hyperframes" ||
        s.hyperFrameOverlay.templateId !== undefined),
  ).length;
  if (heroOverlayCount > 0) {
    if (heroOverlayCount > maxHeroOverlays) {
      heroOverlayAdjustment = -Math.min(0.15, (heroOverlayCount - maxHeroOverlays) * 0.04);
      notes.push(
        `Hero-overlay CPU budget exceeded: ${heroOverlayCount} hero overlays > cap ${maxHeroOverlays} (keep 3-6 to avoid Chrome/CPU bloat).`,
      );
    } else if (heroOverlayCount >= 3 && heroOverlayCount <= 6) {
      heroOverlayAdjustment = 0.03;
      notes.push(
        `Hero-overlay CPU budget optimal: ${heroOverlayCount} hero overlay(s) (target 3-6, cap <= ${maxHeroOverlays}).`,
      );
    } else {
      notes.push(
        `Hero-overlay CPU budget within cap: ${heroOverlayCount} hero overlay(s) (cap <= ${maxHeroOverlays}).`,
      );
    }
  }

  const score = round4(
    clamp01(
      intervalScore * 0.35 +
        overlayCoverageScore * 0.1 +
        varietyScore * 0.1 +
        overlayTextScore * 0.08 +
        sfxDiversityScore * 0.07 +
        bRollDiversityScore * 0.05 +
        authenticEditingScore * 0.25 +
        blueprintDeltaAdjustment +
        shortCandidateAdjustment +
        heroOverlayAdjustment,
    ),
  );

  notes.push(
    `HyperFrames: ${hyperFrameCount}/${scenes.length} (${overlayTypes.size} types, receipts=${receiptCardCount}, punchlines=${punchlineCardCount}, vision=${visionSidebarCount}); hardCuts=${Math.round(hardCutRatio * 100)}%; musicMoods=${distinctMusicMoods.size}; SFX=${distinctSfx.size}; B-roll=${distinctBRoll.size}.`,
  );

  return {
    dimension: {
      score,
      weight: WEIGHTS.visualCueDensity,
      notes,
    },
    visualCueCount,
    cartoonBloatCount,
    cartoonBloatDetails,
  };
}

function scoreAntiSlop(
  fullNarration: string,
  repetition: RepetitionStats,
  tetrisSwap: TetrisSwapStats,
  forensicBugs: FakeReceiptAndBeepStats,
  diagramAudit: DiagramAuditStats,
  scriptTitle: string,
  mediaType: MediaType,
  formatMode: ScriptDocument["formatMode"],
  cartoonBloatCount: number,
  cartoonBloatDetails: string[],
  manifest?: MediaPipelineManifest,
  styleDna?: MuzskaStyleDNA,
): { dimension: EvalDimensionScore; failures: string[] } {
  const normalized = normalizeForSearch(fullNarration);
  const clicheSet = new Set<string>(DEFAULT_FORBIDDEN_CLICHES);
  if (styleDna) {
    for (const c of styleDna.voice.forbiddenCliches) {
      clicheSet.add(normalizeForSearch(c));
    }
  }

  const matchedCliches: string[] = [];
  let clicheHits = 0;

  for (const cliche of clicheSet) {
    const hits = countPatternMatches(normalized, [cliche]);
    if (hits > 0) {
      clicheHits += hits;
      matchedCliches.push(`"${cliche}" (x${hits})`);
    }
  }

  let openingCrutchHits = 0;
  for (const crutch of FALSIFIED_OPENING_CRUTCHES) {
    const hits = countPatternMatches(normalized, [crutch]);
    if (hits > 0) {
      openingCrutchHits = Math.max(openingCrutchHits, hits);
    }
  }

  const matchedDisambiguation: string[] = [];
  let disambiguationHits = 0;
  for (const pattern of WIKIPEDIA_DISAMBIGUATION_PATTERNS) {
    const hits = countPatternMatches(normalized, [pattern]);
    if (hits > 0) {
      disambiguationHits += hits;
      matchedDisambiguation.push(`"${pattern}" (x${hits})`);
    }
  }

  const matchedEncyclopedic: string[] = [];
  let encyclopedicHits = 0;
  for (const pattern of ENCYCLOPEDIC_SLOP_PATTERNS) {
    const hits = countPatternMatches(normalized, [pattern]);
    if (hits > 0) {
      encyclopedicHits += hits;
      matchedEncyclopedic.push(`"${pattern}" (x${hits})`);
    }
  }

  const matchedMediaLeaks: string[] = [];
  let mediaTypeLeakCount = 0;
  for (const leak of MEDIA_TYPE_FORBIDDEN_LEAKS[mediaType]) {
    const hits = countPatternMatches(normalized, [leak]);
    if (hits > 0) {
      mediaTypeLeakCount += hits;
      matchedMediaLeaks.push(`"${leak}" (x${hits})`);
    }
  }
  if (mediaType !== "videogame") {
    const dlcMatches = normalized.match(/\bdlc\b/g);
    if (dlcMatches && dlcMatches.length > 0) {
      mediaTypeLeakCount += dlcMatches.length;
      matchedMediaLeaks.push(`"dlc" (x${dlcMatches.length})`);
    }
  }

  const notes: string[] = [];
  const failures: string[] = [];
  let penalty =
    clicheHits * 0.2 +
    openingCrutchHits * 0.25 +
    disambiguationHits * 0.35 +
    encyclopedicHits * 0.25 +
    mediaTypeLeakCount * 0.15 +
    cartoonBloatCount * 0.12;

  if (matchedCliches.length > 0) {
    notes.push(`Detected ${clicheHits} AI slop cliché(s): ${matchedCliches.join(", ")}.`);
  }
  if (openingCrutchHits > 0) {
    notes.push(
      `Detected falsified 0/20 opening crutch "muy buenas, rusos" (x${openingCrutchHits}); use varied Muzska89 hooks instead.`,
    );
  }
  if (cartoonBloatCount > 0) {
    notes.push(
      `Anti-cartoon-bloat penalty (${cartoonBloatCount} hits): ${cartoonBloatDetails.join(", ")}.`,
    );
    if (cartoonBloatCount >= 3) {
      failures.push(
        `Anti-cartoon-bloat hard gate failed: ${cartoonBloatCount} forbidden 0/20 VFX/transitions (${cartoonBloatDetails.join(", ")}).`,
      );
    }
  }
  if (forensicBugs.spokenBeepScenes.length > 0) {
    penalty += forensicBugs.spokenBeepScenes.length * 0.3;
    notes.push(
      `Spoken-"BEEP" defect in ttsNarration on scene(s): ${forensicBugs.spokenBeepScenes.join(", ")}.`,
    );
    failures.push(
      `Spoken-BEEP hard gate failed: literal "BEEP" in ttsNarration (${forensicBugs.spokenBeepScenes.join(", ")}); strip from TTS and use audio-only censorBeepAtEnd.`,
    );
  }
  if (forensicBugs.fakeAliensReceiptScenes.length > 0) {
    penalty += forensicBugs.fakeAliensReceiptScenes.length * 0.35;
    notes.push(
      `Fake-receipt defect: hardcoded Aliens: Colonial Marines score (48 / 3.9) on "${scriptTitle}" in ${forensicBugs.fakeAliensReceiptScenes.join(", ")}.`,
    );
    failures.push(
      `Fake-receipt hard gate failed: receipt-card shows 48 / 3.9 on non-Aliens title "${scriptTitle}" (${forensicBugs.fakeAliensReceiptScenes.join(", ")}).`,
    );
  }
  if (diagramAudit.failures.length > 0) {
    penalty += diagramAudit.failures.length * 0.3;
    notes.push(`Ungrounded diagramSpec defect(s): ${diagramAudit.failures.join(" | ")}.`);
    failures.push(
      `Anti-hallucination diagram hard gate failed: ${diagramAudit.failures.join(" | ")}.`,
    );
  } else if (diagramAudit.validCount > 0) {
    const modeLabel = formatMode === "essay" ? " (essay mode)" : "";
    notes.push(
      `Grounded diagramSpec verified${modeLabel}: ${diagramAudit.validCount} chart(s) cite valid sourceUrl with matching finite labels/values.`,
    );
  }
  if (tetrisSwap.totalScenes >= 4 && tetrisSwap.agnosticRatio > 0.65) {
    penalty += (tetrisSwap.agnosticRatio - 0.65) * 1.5;
    notes.push(
      `Tetris-Swap Test failed: ${(tetrisSwap.agnosticRatio * 100).toFixed(1)}% of scenes (${tetrisSwap.agnosticScenes}/${tetrisSwap.totalScenes}) are game-agnostic (> 65% threshold).`,
    );
    failures.push(
      `Tetris-Swap hard gate failed: ${(tetrisSwap.agnosticRatio * 100).toFixed(1)}% of scenes remain title-agnostic (> 65% allowed).`,
    );
  }
  if (manifest) {
    if (manifest.captions.enabled || manifest.captions.burnIn) {
      penalty += 0.3;
      notes.push(
        "Manifest violates 0/20 zero-subtitle rule: Spanish VO captions/burnIn must be disabled.",
      );
      failures.push(
        "Manifest hard gate failed: burned-in Spanish VO subtitles enabled (0/20 real Muzska89 videos).",
      );
    }
    if (manifest.voiceover.removePauses && manifest.voiceover.maxPauseMs < 1000) {
      penalty += 0.2;
      notes.push(
        `Manifest maxPauseMs=${manifest.voiceover.maxPauseMs}ms < 1000ms crushes real Muzska89 0.6-4.3s comedic dead-air beats.`,
      );
      failures.push(
        `Manifest hard gate failed: maxPauseMs (${manifest.voiceover.maxPauseMs}ms) < 1000ms destroys comedic dead-air beats.`,
      );
    }
  }
  if (matchedDisambiguation.length > 0) {
    notes.push(
      `Detected ${disambiguationHits} Wikipedia disambiguation leak(s): ${matchedDisambiguation.join(", ")}.`,
    );
    failures.push(
      `Wikipedia disambiguation hard gate failed: ${matchedDisambiguation.join(", ")}.`,
    );
  }
  if (matchedEncyclopedic.length > 0) {
    notes.push(
      `Detected ${encyclopedicHits} Wikipedia/encyclopedic slop pattern(s): ${matchedEncyclopedic.join(", ")}.`,
    );
    if (encyclopedicHits >= 2) {
      failures.push(
        `Encyclopedic slop hard gate failed: ${encyclopedicHits} Wikipedia-lead pattern(s) detected (>= 2).`,
      );
    }
  }
  if (matchedMediaLeaks.length > 0) {
    notes.push(
      `Detected ${mediaTypeLeakCount} videogame vocabulary leak(s) in ${mediaType} script: ${matchedMediaLeaks.join(", ")}.`,
    );
    if (mediaTypeLeakCount >= 3) {
      failures.push(
        `Media-type coherence hard gate failed: ${mediaTypeLeakCount} videogame leak(s) in ${mediaType} script (${matchedMediaLeaks.join(", ")}).`,
      );
    }
  }

  if (repetition.duplicateSentences > 0) {
    penalty += repetition.duplicateSentences * 0.25;
    notes.push(
      `Detected ${repetition.duplicateSentences} verbatim duplicate sentence(s) out of ${repetition.totalSentences}.`,
    );
  }
  if (repetition.fourGramUniqueness < 0.85) {
    penalty += (0.85 - repetition.fourGramUniqueness) * 2.5;
    notes.push(
      `Low 4-gram uniqueness: ${(repetition.fourGramUniqueness * 100).toFixed(1)}% (target >= 85%).`,
    );
  }

  if (repetition.duplicateSentences > 1) {
    failures.push(
      `Repetition hard gate failed: ${repetition.duplicateSentences} verbatim duplicate sentences (> 1 allowed).`,
    );
  }
  if (repetition.fourGramUniqueness < 0.78) {
    failures.push(
      `Repetition hard gate failed: 4-gram uniqueness ${(repetition.fourGramUniqueness * 100).toFixed(1)}% < 78%.`,
    );
  }

  if (notes.length === 0) {
    notes.push(
      `Zero AI/encyclopedic slop detected; 4-gram uniqueness ${(repetition.fourGramUniqueness * 100).toFixed(1)}%.`,
    );
  }

  return {
    dimension: {
      score: round4(clamp01(1.0 - penalty)),
      weight: WEIGHTS.antiSlopPenalty,
      notes,
    },
    failures,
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
  const repetition = analyzeRepetition(scenes);
  const tetrisSwap = analyzeTetrisSwap(script, scenes);
  const forensicBugs = detectFakeReceiptsAndSpokenBeep(script, scenes);
  const diagramAudit = detectUngroundedDiagrams(scenes);

  const durationResult = scoreDurationCompliance(
    script,
    minDurationSeconds,
    minWordCount,
    targetWpm,
  );
  hardGateFailures.push(...durationResult.failures);

  const sarcasmAndContrast = scoreSarcasmAndContrast(
    fullNarration,
    script.totalWordCount,
    script.mediaType,
  );
  const structuralFidelity = scoreStructuralFidelity(script, styleDna);
  const maxHeroOverlays = options.manifest?.overlayPolicy?.maxHeroOverlays ?? 8;
  const visualResult = scoreVisualCueDensity(
    scenes,
    script.totalEstimatedSeconds,
    maxVisualCueIntervalSeconds,
    options.referenceBlueprint,
    maxHeroOverlays,
  );
  const antiSlopResult = scoreAntiSlop(
    fullNarration,
    repetition,
    tetrisSwap,
    forensicBugs,
    diagramAudit,
    script.title,
    script.mediaType,
    script.formatMode,
    visualResult.cartoonBloatCount,
    visualResult.cartoonBloatDetails,
    options.manifest,
    styleDna,
  );
  hardGateFailures.push(...antiSlopResult.failures);

  const compositeScore = round4(
    clamp01(
      durationResult.dimension.score * durationResult.dimension.weight +
        sarcasmAndContrast.score * sarcasmAndContrast.weight +
        structuralFidelity.score * structuralFidelity.weight +
        visualResult.dimension.score * visualResult.dimension.weight +
        antiSlopResult.dimension.score * antiSlopResult.dimension.weight,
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
      antiSlopPenalty: antiSlopResult.dimension,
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
