import { describe, expect, it } from "bun:test";
import type { MediaPipelineManifest, ScriptDocument } from "@muzska/contracts";
import { evaluateScript } from "../src/evaluator.ts";
import { buildTestScript, loadPresetStyleDna } from "./fixtures.ts";

function buildManifestFromScript(
  script: ScriptDocument,
  overrides: {
    captionsEnabled?: boolean;
    captionsBurnIn?: boolean;
    maxPauseMs?: number;
  } = {},
): MediaPipelineManifest {
  const scenes = script.acts.flatMap((act) =>
    act.scenes.map((scene) => ({
      sceneId: scene.sceneId,
      actNumber: scene.actNumber,
      narration: scene.narration,
      estimatedSeconds: scene.estimatedSeconds,
      visualCue: scene.visualCue,
      bRollQuery: scene.bRollQuery,
      sfxCue: scene.sfxCue,
      hyperFrameOverlay: scene.hyperFrameOverlay,
      musicMood: scene.musicMood,
      transitionIn: scene.transitionIn,
      visualEffect: scene.visualEffect,
    })),
  );

  return {
    jobId: script.jobId,
    title: script.title,
    resolution: "1080p",
    fps: 30,
    targetDurationSeconds: Math.max(720, Math.round(script.totalEstimatedSeconds)),
    smokeMode: false,
    outputPath: `output/${script.jobId}.mp4`,
    voiceover: {
      provider: "auto",
      voice: "es-ES-AlvaroNeural",
      language: "es-ES",
      targetWpm: 165,
      removePauses: true,
      maxPauseMs: overrides.maxPauseMs ?? 2500,
    },
    captions: {
      enabled: overrides.captionsEnabled ?? false,
      engine: "whisperx",
      format: "ass",
      burnIn: overrides.captionsBurnIn ?? false,
    },
    audio: {
      duckingDb: -18,
      normalizeLufs: -14,
    },
    scenes,
  };
}

function buildRealMuzskaV6Fixture(): {
  script: ScriptDocument;
  manifest: MediaPipelineManifest;
} {
  const script = buildTestScript({
    jobId: "sim-v6-real-muzska",
    title: "Dark Souls II",
    mediaType: "videogame",
    styleVersion: "v6",
    narrationStyle: "muzska",
    scenesPerAct: 8,
    secondsPerScene: 16,
    includeOverlays: true,
  });

  // Ensure authentic cold-open fable/deadpan hook (no "¡Muy buenas, rusos!"),
  // receipts, punchline cards, vision sidebars, 6+ music moods, and 1x static-glitch
  const firstScene = script.acts[0]?.scenes[0];
  if (firstScene) {
    firstScene.narration = `¡Bueno! Imaginad a Timmy en Majula comprando promesas del E3: ${firstScene.narration}`;
    firstScene.hyperFrameOverlay = {
      type: "punchline-card",
      text: "VA A SER QUE NO.",
      animation: "none",
    };
    firstScene.sfxCue = "censor-beep";
    firstScene.transitionIn = "hard-cut";
    firstScene.visualEffect = "none";
  }

  const manifest = buildManifestFromScript(script, {
    captionsEnabled: false,
    captionsBurnIn: false,
    maxPauseMs: 2500,
  });

  return { script, manifest };
}

function buildCartoonVfxV4Fixture(): {
  script: ScriptDocument;
  manifest: MediaPipelineManifest;
} {
  const script = buildTestScript({
    jobId: "sim-v4-cartoon-bloat",
    title: "Dark Souls II",
    mediaType: "videogame",
    styleVersion: "v4",
    narrationStyle: "muzska",
    scenesPerAct: 8,
    secondsPerScene: 16,
    includeOverlays: true,
  });

  let idx = 0;
  for (const act of script.acts) {
    for (const scene of act.scenes) {
      if (idx === 0) {
        scene.narration = `¡Muy buenas, rusos! ${scene.narration}`;
      }
      // Replace empirical receipts/punchline cards with legacy cartoon-VFX bloat
      scene.hyperFrameOverlay = {
        type: idx % 2 === 0 ? "sarcastic-popup" : "scorecard",
        text: `CARTOON POPUP #${idx + 1}`,
        animation: "shake",
      };
      scene.musicMood = "epic-brass"; // Flat single music mood
      scene.transitionIn = idx % 3 === 0 ? "smpte-cut" : "static-glitch";
      scene.visualEffect = idx % 4 === 0 ? "explosion" : idx % 4 === 1 ? "rage-red" : "shake";
      idx += 1;
    }
  }

  const manifest = buildManifestFromScript(script, {
    captionsEnabled: true,
    captionsBurnIn: true,
    maxPauseMs: 550,
  });

  return { script, manifest };
}

function buildGenericAiSlopFixture(): {
  script: ScriptDocument;
  manifest: MediaPipelineManifest;
} {
  const script = buildTestScript({
    jobId: "sim-ai-slop",
    title: "Dark Souls II",
    mediaType: "videogame",
    styleVersion: "v0-slop",
    narrationStyle: "slop",
    scenesPerAct: 8,
    secondsPerScene: 16,
    includeOverlays: false,
    trollScore: "7.5 / 10",
    spamVisualCues: true,
  });

  const manifest = buildManifestFromScript(script, {
    captionsEnabled: true,
    captionsBurnIn: true,
    maxPauseMs: 220,
  });

  return { script, manifest };
}

describe("Empirical n=20 Muzska89 Similarity Rubric", () => {
  const styleDna = loadPresetStyleDna();

  it("strictly ranks Real Muzska v6 > Cartoon-VFX v4 > Generic AI Slop", () => {
    const v6 = buildRealMuzskaV6Fixture();
    const v4 = buildCartoonVfxV4Fixture();
    const aiSlop = buildGenericAiSlopFixture();

    const v6Scorecard = evaluateScript(v6.script, { styleDna, manifest: v6.manifest });
    const v4Scorecard = evaluateScript(v4.script, { styleDna, manifest: v4.manifest });
    const slopScorecard = evaluateScript(aiSlop.script, { styleDna, manifest: aiSlop.manifest });

    expect(v6Scorecard.passedHardGates).toBe(true);
    expect(v4Scorecard.passedHardGates).toBe(false);
    expect(slopScorecard.passedHardGates).toBe(false);

    // Core head-to-head ranking invariant
    expect(v6Scorecard.compositeScore).toBeGreaterThan(v4Scorecard.compositeScore);
    expect(v4Scorecard.compositeScore).toBeGreaterThan(slopScorecard.compositeScore);

    // Meaningful separation between real Muzska v6 and cartoon-VFX bloat v4
    expect(v6Scorecard.compositeScore - v4Scorecard.compositeScore).toBeGreaterThanOrEqual(0.1);
    expect(v6Scorecard.dimensions.visualCueDensity.score).toBeGreaterThan(
      v4Scorecard.dimensions.visualCueDensity.score,
    );
    expect(v6Scorecard.dimensions.antiSlopPenalty.score).toBeGreaterThan(
      v4Scorecard.dimensions.antiSlopPenalty.score,
    );
  });

  it("penalizes falsified 0/20 '¡Muy buenas, rusos!' opening crutch", () => {
    const clean = buildRealMuzskaV6Fixture();
    const withCrutch = buildRealMuzskaV6Fixture();
    const firstScene = withCrutch.script.acts[0]?.scenes[0];
    if (firstScene) {
      firstScene.narration = `¡Muy buenas, rusos! ${firstScene.narration}`;
    }

    const cleanCard = evaluateScript(clean.script, { styleDna, manifest: clean.manifest });
    const crutchCard = evaluateScript(withCrutch.script, {
      styleDna,
      manifest: withCrutch.manifest,
    });

    expect(crutchCard.dimensions.antiSlopPenalty.score).toBeLessThan(
      cleanCard.dimensions.antiSlopPenalty.score,
    );
    expect(
      crutchCard.dimensions.antiSlopPenalty.notes.some((n) => n.includes("muy buenas, rusos")),
    ).toBe(true);
  });

  it("enforces zero-subtitle and >=1000ms comedic pause preservation gates on manifest", () => {
    const v6 = buildRealMuzskaV6Fixture();

    const subtitledManifest = buildManifestFromScript(v6.script, {
      captionsEnabled: true,
      captionsBurnIn: true,
      maxPauseMs: 2500,
    });
    const subtitledCard = evaluateScript(v6.script, { styleDna, manifest: subtitledManifest });
    expect(subtitledCard.passedHardGates).toBe(false);
    expect(
      subtitledCard.hardGateFailures.some((f) => f.includes("burned-in Spanish VO subtitles")),
    ).toBe(true);

    const crushedPauseManifest = buildManifestFromScript(v6.script, {
      captionsEnabled: false,
      captionsBurnIn: false,
      maxPauseMs: 550,
    });
    const crushedCard = evaluateScript(v6.script, { styleDna, manifest: crushedPauseManifest });
    expect(crushedCard.passedHardGates).toBe(false);
    expect(crushedCard.hardGateFailures.some((f) => f.includes("maxPauseMs (550ms)"))).toBe(true);
  });
});
