import { describe, expect, test } from "bun:test";
import { VideoJobRequestSchema } from "@muzska/contracts";
import { buildOfflineResearchDossier } from "../src/adapters/firecrawl.ts";
import { buildMediaManifest } from "../src/adapters/media-bridge.ts";
import { DEFAULT_MUZSKA_STYLE_DNA, generateScript } from "../src/agents/scriptwriter.ts";
import { parseCliArgs } from "../src/cli.ts";

describe("joyus22 Iteration 3 — Grounded Essay diagramSpec & aceStepPrompt Cues", () => {
  test("emits 1 grounded diagramSpec in essay mode with real sourceUrl and propagates to manifest", async () => {
    const base = buildOfflineResearchDossier("Bloodborne", "videogame");
    const dossier = {
      ...base,
      metacriticScore: 92,
      userScore: 8.9,
      sources: [
        {
          title: "Bloodborne — Wikipedia",
          url: "https://en.wikipedia.org/wiki/Bloodborne",
          provider: "wikipedia" as const,
        },
      ],
    };

    const script = await generateScript(dossier, DEFAULT_MUZSKA_STYLE_DNA, {
      jobId: "j22-iter3-essay",
      forceDeterministic: true,
    });

    expect(script.formatMode).toBe("essay");
    const allScenes = script.acts.flatMap((a) => a.scenes);
    const diagramScenes = allScenes.filter((s) => s.diagramSpec !== undefined);
    expect(diagramScenes.length).toBe(1);

    const spec = diagramScenes[0]?.diagramSpec;
    expect(spec).toBeDefined();
    expect(spec?.kind).toBe("comparison-bar");
    expect(spec?.sourceUrl).toBe("https://en.wikipedia.org/wiki/Bloodborne");
    expect(spec?.labels.length).toBeGreaterThanOrEqual(2);
    expect(spec?.labels.length).toBe(spec?.values.length);
    for (const v of spec?.values ?? []) {
      expect(Number.isFinite(v)).toBe(true);
    }

    const req = VideoJobRequestSchema.parse({
      title: "Bloodborne",
      mediaType: "videogame",
      dryRun: true,
    });
    const manifest = buildMediaManifest(script, req, DEFAULT_MUZSKA_STYLE_DNA, "/tmp/bb-i3.mp4");
    const manifestDiagrams = manifest.scenes.filter((s) => s.diagramSpec !== undefined);
    expect(manifestDiagrams.length).toBe(1);
    expect(manifestDiagrams[0]?.diagramSpec).toEqual(spec);
  });

  test("emits zero diagramSpec in roast mode or when ungrounded (no sourceUrl or no metacriticScore)", async () => {
    const base = buildOfflineResearchDossier("Aliens: Colonial Marines", "videogame");

    // 1. Roast mode (metacriticScore < 65) even with valid sources -> zero diagramSpec
    const roastDossier = {
      ...base,
      metacriticScore: 45,
      userScore: 3.9,
      sources: [
        {
          title: "Aliens: Colonial Marines — Wikipedia",
          url: "https://en.wikipedia.org/wiki/Aliens:_Colonial_Marines",
          provider: "wikipedia" as const,
        },
      ],
    };
    const roastScript = await generateScript(roastDossier, DEFAULT_MUZSKA_STYLE_DNA, {
      jobId: "j22-iter3-roast",
      forceDeterministic: true,
    });
    expect(roastScript.formatMode).toBe("long_pap");
    expect(roastScript.polarity).toBe("roast");
    expect(roastScript.acts.flatMap((a) => a.scenes).filter((s) => s.diagramSpec)).toHaveLength(0);

    // 2. Essay score (>= 85) but zero sources -> ungrounded -> zero diagramSpec
    const ungroundedEssay = {
      ...base,
      title: "Elden Ring",
      metacriticScore: 96,
      userScore: 8.2,
      sources: [],
    };
    const ungroundedScript = await generateScript(ungroundedEssay, DEFAULT_MUZSKA_STYLE_DNA, {
      jobId: "j22-iter3-ungrounded",
      forceDeterministic: true,
    });
    expect(ungroundedScript.formatMode).toBe("essay");
    expect(
      ungroundedScript.acts.flatMap((a) => a.scenes).filter((s) => s.diagramSpec),
    ).toHaveLength(0);
  });

  test("emits 1-2 aceStepPrompt sting cues and propagates them into media-manifest.json", async () => {
    const dossier = buildOfflineResearchDossier("Dark Souls II", "videogame");
    const script = await generateScript(dossier, DEFAULT_MUZSKA_STYLE_DNA, {
      jobId: "j22-iter3-stings",
      forceDeterministic: true,
    });

    const stingScenes = script.acts
      .flatMap((a) => a.scenes)
      .filter((s) => typeof s.aceStepPrompt === "string" && s.aceStepPrompt.length > 0);
    expect(stingScenes.length).toBeGreaterThanOrEqual(1);
    expect(stingScenes.length).toBeLessThanOrEqual(2);

    const req = VideoJobRequestSchema.parse({
      title: "Dark Souls II",
      mediaType: "videogame",
      dryRun: true,
    });
    const manifest = buildMediaManifest(script, req, DEFAULT_MUZSKA_STYLE_DNA, "/tmp/ds2-i3.mp4");
    const manifestStings = manifest.scenes.filter(
      (s) => typeof s.aceStepPrompt === "string" && s.aceStepPrompt.length > 0,
    );
    expect(manifestStings.length).toBe(stingScenes.length);
  });

  test("accepts --voice-provider voicebox in CLI while keeping auto default", () => {
    const parsed = parseCliArgs(["produce", "Bloodborne", "--voice-provider", "voicebox"]);
    expect(parsed.command).toBe("produce");
    if (parsed.command === "produce") {
      expect(parsed.voiceProvider).toBe("voicebox");
    }
  });
});
