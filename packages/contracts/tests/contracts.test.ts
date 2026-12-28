import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  MIN_PRODUCTION_DURATION_SECONDS,
  MediaPipelineManifestSchema,
  MuzskaStyleDNASchema,
  ScriptDocumentSchema,
  VideoJobRequestSchema,
  isProductionDurationCompliant,
} from "../src/index.ts";

describe("@muzska/contracts schemas", () => {
  test("VideoJobRequestSchema applies defaults for 12-min 1080p @champion job", () => {
    const parsed = VideoJobRequestSchema.parse({ title: "Dark Souls II" });
    expect(parsed.mediaType).toBe("videogame");
    expect(parsed.minDurationMinutes).toBe(12);
    expect(parsed.resolution).toBe("1080p");
    expect(parsed.styleTag).toBe("@champion");
    expect(parsed.dryRun).toBe(false);
    expect(parsed.language).toBe("es-ES");
  });

  test("ScriptDocumentSchema validates multi-act document and duration helper", () => {
    const script = ScriptDocumentSchema.parse({
      jobId: "job-001",
      title: "Dark Souls II",
      mediaType: "videogame",
      styleVersion: "v1",
      generatedAt: new Date().toISOString(),
      totalWordCount: 2200,
      totalEstimatedSeconds: 800,
      acts: [
        {
          actNumber: 1,
          id: "cold-open",
          title: "Cold Open",
          estimatedSeconds: 800,
          scenes: [
            {
              sceneId: "act1-scene1",
              actNumber: 1,
              narration: "Bienvenidos a Poniendo a Parir Dark Souls II.",
              estimatedSeconds: 800,
              wordCount: 2200,
              visualCue: "Hard cut to Iron Keep elevator",
              hyperFrameOverlay: {
                type: "title-card",
                text: "PONIENDO A PARIR: DARK SOULS II",
                animation: "shake",
              },
              sfxCue: "record-scratch",
              bRollQuery: "Dark Souls 2 Iron Keep elevator gameplay",
              pacingNote: "fast-sarcastic",
            },
          ],
        },
      ],
      trollScore: {
        score: "6.5 hitboxes fantasmas de 10",
        verdictLine: "Te quiero, pero me haces daño.",
      },
    });

    expect(isProductionDurationCompliant(script)).toBe(true);
    expect(
      isProductionDurationCompliant({ totalEstimatedSeconds: MIN_PRODUCTION_DURATION_SECONDS - 1 }),
    ).toBe(false);
  });

  test("MediaPipelineManifestSchema parses valid render manifest with defaults", () => {
    const manifest = MediaPipelineManifestSchema.parse({
      jobId: "job-001",
      title: "Dark Souls II",
      outputPath: "output/dark-souls-ii.mp4",
      voiceover: {},
      captions: {},
      audio: {},
      scenes: [
        {
          sceneId: "s1",
          actNumber: 1,
          narration: "Hola rusos.",
          estimatedSeconds: 10,
          visualCue: "Zoom in",
          bRollQuery: "Dark Souls 2 trailer",
          sfxCue: "vine-boom",
          hyperFrameOverlay: {
            type: "sarcastic-popup",
            text: "ADAPTABILITY = FUN",
          },
        },
      ],
    });

    expect(manifest.resolution).toBe("1080p");
    expect(manifest.targetDurationSeconds).toBe(720);
    expect(manifest.voiceover.voice).toBe("es-ES-AlvaroNeural");
    expect(manifest.captions.engine).toBe("whisperx");
  });

  test("registry/presets/muzska_v1.json conforms to MuzskaStyleDNASchema", () => {
    const presetPath = resolve(import.meta.dir, "../../../registry/presets/muzska_v1.json");
    const raw = JSON.parse(readFileSync(presetPath, "utf8"));
    const dna = MuzskaStyleDNASchema.parse(raw);
    expect(dna.version).toBe("v1");
    expect(dna.pacing.minDurationSeconds).toBeGreaterThanOrEqual(MIN_PRODUCTION_DURATION_SECONDS);
    expect(dna.actStructure.length).toBe(6);
    const totalPercent = dna.actStructure.reduce(
      (sum, act) => sum + act.targetPercentOfDuration,
      0,
    );
    expect(totalPercent).toBe(100);
  });
});
