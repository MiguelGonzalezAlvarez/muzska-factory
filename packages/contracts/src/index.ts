import { z } from "zod";

export const MIN_PRODUCTION_DURATION_SECONDS = 720;
export const DEFAULT_TARGET_WPM = 165;

export const MediaTypeSchema = z.enum(["videogame", "series", "movie"]);
export type MediaType = z.infer<typeof MediaTypeSchema>;

export const ResolutionSchema = z.enum(["1080p", "4k"]);
export type Resolution = z.infer<typeof ResolutionSchema>;

export const VoiceProviderSchema = z.enum([
  "auto",
  "edge-tts",
  "elevenlabs",
  "gemini",
  "local-clone",
  "xtts",
  "f5-spanish",
  "voicebox",
  "offline",
  "fallback",
]);
export type VoiceProvider = z.infer<typeof VoiceProviderSchema>;

export const VideoJobRequestSchema = z.object({
  title: z.string().trim().min(1, "Title is required"),
  mediaType: MediaTypeSchema.default("videogame"),
  minDurationMinutes: z.number().min(1).max(180).default(13),
  previewMinutes: z.number().positive().max(60).optional(),
  resolution: ResolutionSchema.default("1080p"),
  styleTag: z.string().trim().min(1).default("@champion"),
  dryRun: z.boolean().optional().default(false),
  autoApprove: z.boolean().optional().default(false),
  language: z.string().trim().min(2).optional().default("es-ES"),
  voiceProvider: VoiceProviderSchema.optional(),
  voiceRef: z.string().trim().min(1).optional(),
  voiceRefText: z.string().trim().min(1).optional(),
  referenceBlueprintPath: z.string().optional(),
});
export type VideoJobRequest = z.infer<typeof VideoJobRequestSchema>;

export const OverlayEngineSchema = z.enum(["auto", "hyperframes", "pillow"]);
export type OverlayEngine = z.infer<typeof OverlayEngineSchema>;

export const HyperFramesTemplateIdSchema = z.enum([
  "receipt-reveal",
  "scorecard-stamp",
  "callout-arrow",
  "essay-timeline",
  "ps2-gag",
]);
export type HyperFramesTemplateId = z.infer<typeof HyperFramesTemplateIdSchema>;

export const OverlayRenderPolicySchema = z.object({
  engine: OverlayEngineSchema.default("auto"),
  maxHeroOverlays: z.number().int().min(0).max(12).default(8),
});
export type OverlayRenderPolicy = z.infer<typeof OverlayRenderPolicySchema>;

export const ReferenceBlueprintSchema = z.object({
  sourcePath: z.string().min(1),
  durationSeconds: z.number().positive(),
  cutsPerMinute: z.number().nonnegative(),
  medianShotSeconds: z.number().positive().optional(),
  lufs: z.number().optional(),
  lra: z.number().optional(),
  shotCount: z.number().int().nonnegative().optional(),
  summary: z.string().optional(),
  blueprintMarkdownPath: z.string().optional(),
});
export type ReferenceBlueprint = z.infer<typeof ReferenceBlueprintSchema>;

export const ComedicStructureSchema = z.object({
  name: z.string().min(1),
  description: z.string().min(1),
  examplePattern: z.string().min(1),
});
export type ComedicStructure = z.infer<typeof ComedicStructureSchema>;

export const ActTemplateSchema = z.object({
  actNumber: z.number().int().positive(),
  id: z.string().min(1),
  title: z.string().min(1),
  role: z.string().min(1),
  targetPercentOfDuration: z.number().positive().max(100),
  requiredBeats: z.array(z.string().min(1)).min(1),
});
export type ActTemplate = z.infer<typeof ActTemplateSchema>;

export const MuzskaStyleDNASchema = z.object({
  id: z.string().min(1),
  version: z.string().min(1),
  name: z.string().min(1),
  description: z.string().min(1),
  language: z.string().default("es-ES"),
  voice: z.object({
    persona: z.string().min(1),
    toneRules: z.array(z.string().min(1)).min(1),
    forbiddenCliches: z.array(z.string().min(1)),
    ttsVoice: z.string().min(1).default("es-ES-AlvaroNeural"),
    speechRateWpm: z.number().int().min(100).max(240).default(DEFAULT_TARGET_WPM),
    energyProfile: z.string().min(1),
  }),
  comedicStructures: z.array(ComedicStructureSchema).min(1),
  catchphrases: z.array(z.string().min(1)).min(1),
  pacing: z.object({
    targetWpm: z.number().int().min(100).max(240).default(DEFAULT_TARGET_WPM),
    minDurationSeconds: z.number().int().min(60).default(MIN_PRODUCTION_DURATION_SECONDS),
    minWordCount: z.number().int().min(100).default(2350),
    maxPauseMs: z.number().int().min(50).max(5000).default(2500),
    visualCueIntervalSeconds: z.number().min(3).max(60).default(16),
  }),
  actStructure: z.array(ActTemplateSchema).min(3),
  visualGagConventions: z.array(z.string().min(1)).min(1),
  audioCues: z.object({
    sfxPalette: z.array(z.string().min(1)).min(1),
    musicMoods: z.array(z.string().min(1)).min(1),
    duckingDb: z.number().min(-40).max(0).default(-18),
  }),
});
export type MuzskaStyleDNA = z.infer<typeof MuzskaStyleDNASchema>;

export const ResearchSourceSchema = z.object({
  title: z.string().min(1),
  url: z.string().url(),
  snippet: z.string().optional(),
});
export type ResearchSource = z.infer<typeof ResearchSourceSchema>;

export const ResearchDossierSchema = z.object({
  title: z.string().min(1),
  mediaType: MediaTypeSchema,
  collectedAt: z.string().min(1),
  sourceEngine: z.enum(["firecrawl", "wikipedia-fallback", "offline-mock"]),
  summary: z.string().min(1),
  facts: z.array(z.string().min(1)).min(1),
  flaws: z.array(z.string().min(1)).min(1),
  controversies: z.array(z.string().min(1)),
  memes: z.array(z.string().min(1)),
  redeemingQualities: z.array(z.string().min(1)).optional().default([]),
  metacriticScore: z.number().min(0).max(100).optional(),
  userScore: z.number().min(0).max(10).optional(),
  releaseYear: z.number().int().optional(),
  priceUsd: z.number().nonnegative().optional(),
  bossesOrCharacters: z.array(z.string()).optional(),
  mechanics: z.array(z.string()).optional(),
  footageQueries: z.array(z.string().min(1)).min(1),
  sources: z.array(ResearchSourceSchema),
});
export type ResearchDossier = z.infer<typeof ResearchDossierSchema>;

export const HyperFrameOverlayTypeSchema = z.enum([
  "title-card",
  "sarcastic-popup",
  "chapter-banner",
  "scorecard",
  "callback-meme",
  "punchline-card",
  "receipt-card",
  "vision-sidebar",
  "none",
]);
export type HyperFrameOverlayType = z.infer<typeof HyperFrameOverlayTypeSchema>;

export const HyperFrameAnimationSchema = z.enum(["zoom", "shake", "pop", "slide", "none"]);
export type HyperFrameAnimation = z.infer<typeof HyperFrameAnimationSchema>;

export const TransitionTypeSchema = z.enum([
  "hard-cut",
  "smpte-cut",
  "static-glitch",
  "whip-pan",
  "flash-white",
  "zoom-cut",
]);
export type TransitionType = z.infer<typeof TransitionTypeSchema>;

export const VisualEffectSchema = z.enum([
  "none",
  "explosion",
  "bw-zoom",
  "rage-red",
  "shake",
  "glitch",
]);
export type VisualEffect = z.infer<typeof VisualEffectSchema>;

export const FormatModeSchema = z.enum(["essay", "short_pap", "long_pap", "dialogue_skit"]);
export type FormatMode = z.infer<typeof FormatModeSchema>;

export const PolaritySchema = z.enum(["praise", "mixed", "roast"]);
export type Polarity = z.infer<typeof PolaritySchema>;

export const EmotionRefSchema = z.enum(["calm", "sarcastic", "hype", "rant", "whisper", "deadpan"]);
export type EmotionRef = z.infer<typeof EmotionRefSchema>;

export const ShotBeatSchema = z.object({
  query: z.string().min(1),
  durationSeconds: z.number().positive(),
  purpose: z.string().optional(),
});
export type ShotBeat = z.infer<typeof ShotBeatSchema>;

export const DiagramSpecSchema = z.object({
  kind: z.enum(["timeline", "comparison-bar", "pacing-curve"]),
  title: z.string().min(1),
  labels: z.array(z.string().min(1)).min(2),
  values: z.array(z.number().finite()).min(2),
  sourceUrl: z.string().url(),
});
export type DiagramSpec = z.infer<typeof DiagramSpecSchema>;

export const HyperFrameOverlaySchema = z.object({
  type: HyperFrameOverlayTypeSchema,
  text: z.string(),
  subtext: z.string().optional(),
  animation: HyperFrameAnimationSchema.optional().default("pop"),
  score: z.string().optional(),
  badge: z.string().optional(),
  durationSeconds: z.number().positive().optional(),
  engine: OverlayEngineSchema.optional(),
  templateId: HyperFramesTemplateIdSchema.optional(),
});
export type HyperFrameOverlay = z.infer<typeof HyperFrameOverlaySchema>;

export const ScriptSceneSchema = z.object({
  sceneId: z.string().min(1),
  actNumber: z.number().int().positive(),
  narration: z.string().min(1),
  ttsNarration: z.string().optional(),
  estimatedSeconds: z.number().positive(),
  wordCount: z.number().int().positive(),
  visualCue: z.string().min(1),
  hyperFrameOverlay: HyperFrameOverlaySchema,
  sfxCue: z.string().min(1),
  bRollQuery: z.string().min(1),
  pacingNote: z.string().min(1),
  musicMood: z.string().optional(),
  emotionRef: EmotionRefSchema.optional(),
  shotBeats: z.array(ShotBeatSchema).optional(),
  receiptSourceUrl: z.string().url().optional(),
  censorBeepAtEnd: z.boolean().optional(),
  shortClipCandidate: z.boolean().optional(),
  diagramSpec: DiagramSpecSchema.optional(),
  aceStepPrompt: z.string().optional(),
  transitionIn: TransitionTypeSchema.optional(),
  visualEffect: VisualEffectSchema.optional(),
});
export type ScriptScene = z.infer<typeof ScriptSceneSchema>;

export const ScriptActSchema = z.object({
  actNumber: z.number().int().positive(),
  id: z.string().min(1),
  title: z.string().min(1),
  estimatedSeconds: z.number().positive(),
  scenes: z.array(ScriptSceneSchema).min(1),
});
export type ScriptAct = z.infer<typeof ScriptActSchema>;

export const ScriptDocumentSchema = z.object({
  jobId: z.string().min(1),
  title: z.string().min(1),
  mediaType: MediaTypeSchema,
  styleVersion: z.string().min(1),
  generatedAt: z.string().min(1),
  generationMode: z.enum(["llm", "deterministic-fallback"]).optional(),
  formatMode: FormatModeSchema.optional(),
  polarity: PolaritySchema.optional(),
  totalWordCount: z.number().int().nonnegative(),
  totalEstimatedSeconds: z.number().nonnegative(),
  acts: z.array(ScriptActSchema).min(1),
  trollScore: z.object({
    score: z.string().min(1),
    verdictLine: z.string().min(1),
  }),
});
export type ScriptDocument = z.infer<typeof ScriptDocumentSchema>;

export const ModelTagSchema = z.enum(["@champion", "@challenger", "@archived"]);
export type ModelTag = z.infer<typeof ModelTagSchema>;

export const ModelVersionSchema = z.object({
  version: z.string().min(1),
  createdAt: z.string().min(1),
  description: z.string().min(1),
  tags: z.array(ModelTagSchema),
  styleDna: MuzskaStyleDNASchema,
  hyperparameters: z.record(z.union([z.string(), z.number(), z.boolean()])),
  parentVersion: z.string().nullable().default(null),
});
export type ModelVersion = z.infer<typeof ModelVersionSchema>;

export const EvalDimensionScoreSchema = z.object({
  score: z.number().min(0).max(1),
  weight: z.number().min(0).max(1),
  notes: z.array(z.string()),
});
export type EvalDimensionScore = z.infer<typeof EvalDimensionScoreSchema>;

export const EvalScorecardSchema = z.object({
  runId: z.string().min(1),
  modelVersion: z.string().min(1),
  evaluatedAt: z.string().min(1),
  compositeScore: z.number().min(0).max(1),
  passedHardGates: z.boolean(),
  hardGateFailures: z.array(z.string()),
  dimensions: z.object({
    durationCompliance: EvalDimensionScoreSchema,
    sarcasmAndContrast: EvalDimensionScoreSchema,
    structuralFidelity: EvalDimensionScoreSchema,
    visualCueDensity: EvalDimensionScoreSchema,
    antiSlopPenalty: EvalDimensionScoreSchema,
  }),
  wordCount: z.number().int().nonnegative(),
  estimatedSeconds: z.number().nonnegative(),
  visualCueCount: z.number().int().nonnegative(),
});
export type EvalScorecard = z.infer<typeof EvalScorecardSchema>;

export const ExperimentRunSchema = z.object({
  runId: z.string().min(1),
  modelVersion: z.string().min(1),
  title: z.string().min(1),
  createdAt: z.string().min(1),
  latencyMs: z.number().nonnegative(),
  wordCount: z.number().int().nonnegative(),
  estimatedSeconds: z.number().nonnegative(),
  scorecard: EvalScorecardSchema,
  configSnapshot: z.record(z.unknown()),
});
export type ExperimentRun = z.infer<typeof ExperimentRunSchema>;

export const GateDecisionSchema = z.object({
  evaluatedAt: z.string().min(1),
  championVersion: z.string().min(1),
  challengerVersion: z.string().min(1),
  championScore: z.number().min(0).max(1),
  challengerScore: z.number().min(0).max(1),
  improvement: z.number(),
  minImprovement: z.number().min(0).max(1),
  promoted: z.boolean(),
  reason: z.string().min(1),
});
export type GateDecision = z.infer<typeof GateDecisionSchema>;

export const FeedbackMetricSchema = z.object({
  id: z.string().min(1),
  runId: z.string().min(1),
  modelVersion: z.string().min(1),
  recordedAt: z.string().min(1),
  retentionProxy: z.number().min(0).max(1),
  editCutDensityPerMin: z.number().nonnegative(),
  qaPassed: z.boolean(),
  notes: z.array(z.string()),
});
export type FeedbackMetric = z.infer<typeof FeedbackMetricSchema>;

export const MediaManifestSceneSchema = z.object({
  sceneId: z.string().min(1),
  actNumber: z.number().int().positive(),
  narration: z.string().min(1),
  ttsNarration: z.string().optional(),
  estimatedSeconds: z.number().positive(),
  visualCue: z.string().min(1),
  bRollQuery: z.string().min(1),
  sfxCue: z.string().min(1),
  hyperFrameOverlay: HyperFrameOverlaySchema,
  musicMood: z.string().optional(),
  editorialNote: z.string().optional(),
  emotionRef: EmotionRefSchema.optional(),
  shotBeats: z.array(ShotBeatSchema).optional(),
  receiptSourceUrl: z.string().url().optional(),
  censorBeepAtEnd: z.boolean().optional(),
  shortClipCandidate: z.boolean().optional(),
  diagramSpec: DiagramSpecSchema.optional(),
  aceStepPrompt: z.string().optional(),
  transitionIn: TransitionTypeSchema.optional(),
  visualEffect: VisualEffectSchema.optional(),
});
export type MediaManifestScene = z.infer<typeof MediaManifestSceneSchema>;

export const MediaPipelineManifestSchema = z.object({
  jobId: z.string().min(1),
  title: z.string().min(1),
  resolution: ResolutionSchema.default("1080p"),
  fps: z.number().int().min(24).max(60).default(30),
  targetDurationSeconds: z.number().positive().default(MIN_PRODUCTION_DURATION_SECONDS),
  smokeMode: z.boolean().default(false),
  outputPath: z.string().min(1),
  voiceover: z.object({
    provider: VoiceProviderSchema.default("auto"),
    voice: z.string().min(1).default("es-ES-AlvaroNeural"),
    referenceAudioPath: z.string().min(1).optional(),
    referenceText: z.string().min(1).optional(),
    language: z.string().min(2).default("es-ES"),
    targetWpm: z.number().int().min(100).max(240).default(DEFAULT_TARGET_WPM),
    removePauses: z.boolean().default(true),
    maxPauseMs: z.number().int().min(50).max(5000).default(2500),
  }),
  captions: z.object({
    enabled: z.boolean().default(false),
    engine: z.enum(["whisperx", "fallback"]).default("whisperx"),
    format: z.enum(["ass", "srt"]).default("ass"),
    burnIn: z.boolean().default(false),
  }),
  audio: z.object({
    backgroundMusicPath: z.string().optional(),
    duckingDb: z.number().min(-40).max(0).default(-18),
    normalizeLufs: z.number().min(-24).max(-6).default(-14),
  }),
  overlayPolicy: OverlayRenderPolicySchema.optional(),
  scenes: z.array(MediaManifestSceneSchema).min(1),
});
export type MediaPipelineManifest = z.infer<typeof MediaPipelineManifestSchema>;

export function isProductionDurationCompliant(
  script: Pick<ScriptDocument, "totalEstimatedSeconds">,
  minSeconds: number = MIN_PRODUCTION_DURATION_SECONDS,
): boolean {
  return script.totalEstimatedSeconds >= minSeconds;
}
