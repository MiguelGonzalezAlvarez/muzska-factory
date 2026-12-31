import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  DiagramSpecSchema,
  EmotionRefSchema,
  FormatModeSchema,
  HyperFramesTemplateIdSchema,
  MIN_PRODUCTION_DURATION_SECONDS,
  MediaPipelineManifestSchema,
  MuzskaStyleDNASchema,
  OverlayEngineSchema,
  OverlayRenderPolicySchema,
  PolaritySchema,
  ReferenceBlueprintSchema,
  ResearchDossierSchema,
  ScriptDocumentSchema,
  ShotBeatSchema,
  TransitionTypeSchema,
  VideoJobRequestSchema,
  VisualEffectSchema,
  VoiceProviderSchema,
  isProductionDurationCompliant,
} from "../src/index.ts";

describe("@muzska/contracts schemas", () => {
  test("VideoJobRequestSchema applies defaults for 13-min 1080p @champion job", () => {
    const parsed = VideoJobRequestSchema.parse({ title: "Dark Souls II" });
    expect(parsed.mediaType).toBe("videogame");
    expect(parsed.minDurationMinutes).toBe(13);
    expect(parsed.previewMinutes).toBeUndefined();
    expect(parsed.resolution).toBe("1080p");
    expect(parsed.styleTag).toBe("@champion");
    expect(parsed.dryRun).toBe(false);
    expect(parsed.language).toBe("es-ES");

    const preview = VideoJobRequestSchema.parse({
      title: "Monster Hunter World",
      previewMinutes: 2,
      voiceProvider: "auto",
    });
    expect(preview.previewMinutes).toBe(2);
    expect(preview.voiceProvider).toBe("auto");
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
    expect(manifest.voiceover.provider).toBe("auto");
    expect(manifest.voiceover.voice).toBe("es-ES-AlvaroNeural");
    expect(manifest.voiceover.maxPauseMs).toBe(2500);
    expect(manifest.captions.enabled).toBe(false);
    expect(manifest.captions.burnIn).toBe(false);
    expect(manifest.captions.engine).toBe("whisperx");
  });

  test("registry/presets/muzska_v1.json conforms to MuzskaStyleDNASchema", () => {
    const presetPath = resolve(import.meta.dir, "../../../registry/presets/muzska_v1.json");
    const raw = JSON.parse(readFileSync(presetPath, "utf8"));
    const dna = MuzskaStyleDNASchema.parse(raw);
    expect(dna.version).toBe("v1");
    expect(dna.pacing.minDurationSeconds).toBeGreaterThanOrEqual(MIN_PRODUCTION_DURATION_SECONDS);
    expect(dna.pacing.minWordCount).toBe(2350);
    expect(dna.pacing.maxPauseMs).toBe(2500);
    expect(dna.voice.forbiddenCliches).toContain("una montaña rusa");
    expect(dna.voice.forbiddenCliches).toContain("es un videojuego de");
    expect(dna.catchphrases).not.toContain("¡Muy buenas, rusos!");
    expect(dna.audioCues.sfxPalette).toContain("censor-beep");
    expect(dna.audioCues.sfxPalette).toContain("static-zap");
    expect(dna.audioCues.musicMoods).toContain("salsa-ironic");
    expect(dna.audioCues.musicMoods).toContain("dead-air");
    expect(dna.visualGagConventions.join(" ").toLowerCase()).toContain("no burned-in");
    expect(dna.actStructure.length).toBe(6);
    const totalPercent = dna.actStructure.reduce(
      (sum, act) => sum + act.targetPercentOfDuration,
      0,
    );
    expect(totalPercent).toBe(100);
  });

  test("iter-1 additive fields are backward-compatible and validate explicitly", () => {
    const legacyDossier = ResearchDossierSchema.parse({
      title: "Dark Souls II",
      mediaType: "videogame",
      collectedAt: new Date().toISOString(),
      sourceEngine: "offline-mock",
      summary: "Secuela polémica con momentos brillantes.",
      facts: ["Dirigido por Tomohiro Shibuya y Yui Tanimura."],
      flaws: ["Hitboxes inconsistentes ligadas a Adaptabilidad."],
      controversies: ["Downgrade de iluminación respecto al E3."],
      memes: ["Ascensor del molino al volcán."],
      footageQueries: ["Dark Souls 2 gameplay"],
      sources: [],
    });
    expect(legacyDossier.redeemingQualities).toEqual([]);

    const enrichedDossier = ResearchDossierSchema.parse({
      ...legacyDossier,
      redeemingQualities: ["Majula tiene una de las mejores atmósferas de la saga."],
    });
    expect(enrichedDossier.redeemingQualities).toHaveLength(1);

    const scriptWithNewFields = ScriptDocumentSchema.parse({
      jobId: "job-002",
      title: "Dark Souls II",
      mediaType: "videogame",
      styleVersion: "v1",
      generatedAt: new Date().toISOString(),
      generationMode: "deterministic-fallback",
      totalWordCount: 2400,
      totalEstimatedSeconds: 740,
      acts: [
        {
          actNumber: 6,
          id: "verdict-troll-score",
          title: "Veredicto",
          estimatedSeconds: 740,
          scenes: [
            {
              sceneId: "act6_scene01",
              actNumber: 6,
              narration: "Te quiero, Dark Souls II, pero me haces daño.",
              ttsNarration: "Te quiero, Dárk Sóuls dos... pero me haces daño.",
              estimatedSeconds: 740,
              wordCount: 2400,
              visualCue: "Final troll scorecard",
              hyperFrameOverlay: {
                type: "scorecard",
                text: "VEREDICTO FINAL",
                score: "6,5 hitboxes fantasmas de 10",
                badge: "VEREDICTO MUZSKA",
                durationSeconds: 4.5,
                animation: "pop",
              },
              sfxCue: "dramatic-choir-hit",
              bRollQuery: "Dark Souls 2 Majula sunset",
              pacingNote: "deadpan-verdict",
            },
          ],
        },
      ],
      trollScore: {
        score: "6,5 hitboxes fantasmas de 10",
        verdictLine: "Te quiero, pero me haces daño.",
      },
    });
    expect(scriptWithNewFields.generationMode).toBe("deterministic-fallback");
    expect(scriptWithNewFields.acts[0]?.scenes[0]?.hyperFrameOverlay.score).toBe(
      "6,5 hitboxes fantasmas de 10",
    );
    expect(scriptWithNewFields.acts[0]?.scenes[0]?.hyperFrameOverlay.badge).toBe(
      "VEREDICTO MUZSKA",
    );
    expect(scriptWithNewFields.acts[0]?.scenes[0]?.hyperFrameOverlay.durationSeconds).toBe(4.5);
    expect(scriptWithNewFields.acts[0]?.scenes[0]?.ttsNarration).toBe(
      "Te quiero, Dárk Sóuls dos... pero me haces daño.",
    );
  });

  test("v4 Muzska transitionIn and visualEffect fields validate on script and manifest scenes", () => {
    expect(TransitionTypeSchema.parse("smpte-cut")).toBe("smpte-cut");
    expect(VisualEffectSchema.parse("explosion")).toBe("explosion");

    const manifest = MediaPipelineManifestSchema.parse({
      jobId: "job-v4",
      title: "Monster Hunter World",
      outputPath: "output/mhw.mp4",
      voiceover: {},
      captions: {},
      audio: {},
      scenes: [
        {
          sceneId: "s1",
          actNumber: 1,
          narration: "Esto va a explotar.",
          ttsNarration: "Esto va a explotar.",
          estimatedSeconds: 8,
          visualCue: "Animated explosion burst",
          bRollQuery: "Monster Hunter World Rathalos",
          sfxCue: "explosion",
          hyperFrameOverlay: {
            type: "title-card",
            text: "PONIENDO A PARIR: MONSTER HUNTER WORLD",
            animation: "shake",
          },
          transitionIn: "smpte-cut",
          visualEffect: "explosion",
        },
      ],
    });

    expect(manifest.scenes[0]?.transitionIn).toBe("smpte-cut");
    expect(manifest.scenes[0]?.visualEffect).toBe("explosion");
  });

  test("v6 empirical Muzska89 overlay types, musicMood, editorialNote, and 2500ms pause default", () => {
    const manifest = MediaPipelineManifestSchema.parse({
      jobId: "job-v6",
      title: "Monster Hunter World",
      outputPath: "output/mhw-v6.mp4",
      voiceover: {},
      captions: {},
      audio: {},
      scenes: [
        {
          sceneId: "s1",
          actNumber: 1,
          narration: "Ey, hola chicos, ¿qué tal?",
          ttsNarration: "Ey, hola chicos, qué tal.",
          estimatedSeconds: 8,
          visualCue: "Evidence receipt over clean gameplay",
          bRollQuery: "Monster Hunter World gameplay",
          sfxCue: "censor-beep",
          musicMood: "salsa-ironic",
          editorialNote: "Nota del editor: sí, de verdad costaba 70 euros.",
          hyperFrameOverlay: {
            type: "receipt-card",
            text: "METACRITIC: 90",
            subtext: "Y el menú sigue en 2004",
          },
          transitionIn: "hard-cut",
          visualEffect: "none",
        },
        {
          sceneId: "s2",
          actNumber: 2,
          narration: "No.",
          estimatedSeconds: 3,
          visualCue: "Full-screen black punchline card",
          bRollQuery: "Monster Hunter World menu",
          sfxCue: "record-scratch",
          musicMood: "dead-air",
          hyperFrameOverlay: {
            type: "punchline-card",
            text: "NO.",
          },
        },
        {
          sceneId: "s3",
          actNumber: 3,
          narration: "Bienvenidos a Viejuno Vision.",
          estimatedSeconds: 6,
          visualCue: "Retro sidebar frame",
          bRollQuery: "Monster Hunter Freedom Unite PSP",
          sfxCue: "static-zap",
          musicMood: "chiptune-arcade",
          hyperFrameOverlay: {
            type: "vision-sidebar",
            text: "VIEJUNO VISION",
          },
        },
      ],
    });

    expect(manifest.voiceover.maxPauseMs).toBe(2500);
    expect(manifest.scenes[0]?.hyperFrameOverlay.type).toBe("receipt-card");
    expect(manifest.scenes[0]?.musicMood).toBe("salsa-ironic");
    expect(manifest.scenes[0]?.editorialNote).toContain("70 euros");
    expect(manifest.scenes[1]?.hyperFrameOverlay.type).toBe("punchline-card");
    expect(manifest.scenes[2]?.hyperFrameOverlay.type).toBe("vision-sidebar");
  });

  test("v7 formatMode, polarity, emotionRef, shotBeats, and structured research fields validate", () => {
    expect(FormatModeSchema.parse("essay")).toBe("essay");
    expect(PolaritySchema.parse("praise")).toBe("praise");
    expect(EmotionRefSchema.parse("sarcastic")).toBe("sarcastic");
    expect(
      ShotBeatSchema.parse({
        query: "Bloodborne Father Gascoigne boss fight no commentary",
        durationSeconds: 3.5,
        purpose: "boss combat highlight",
      }).durationSeconds,
    ).toBe(3.5);

    const dossier = ResearchDossierSchema.parse({
      title: "Bloodborne",
      mediaType: "videogame",
      collectedAt: new Date().toISOString(),
      sourceEngine: "firecrawl",
      summary: "Obra maestra gótica de FromSoftware en Yharnam.",
      facts: ["Lanzado en 2015 en exclusiva para PS4."],
      flaws: ["Frame pacing irregular a 30 fps."],
      controversies: ["Sin parche oficial a 60 fps ni versión de PC."],
      memes: ["Fear the Old Blood."],
      redeemingQualities: ["Combate agresivo con Rally y Trick Weapons."],
      metacriticScore: 92,
      userScore: 8.9,
      releaseYear: 2015,
      priceUsd: 19.99,
      bossesOrCharacters: ["Father Gascoigne", "Lady Maria", "Gehrman"],
      mechanics: ["Rally system", "Trick Weapons", "Quicksilver parry"],
      footageQueries: ["Bloodborne Yharnam gameplay no commentary"],
      sources: [],
    });
    expect(dossier.metacriticScore).toBe(92);
    expect(dossier.bossesOrCharacters).toContain("Father Gascoigne");

    const script = ScriptDocumentSchema.parse({
      jobId: "job-v7",
      title: "Bloodborne",
      mediaType: "videogame",
      styleVersion: "v1",
      generatedAt: new Date().toISOString(),
      formatMode: "essay",
      polarity: "praise",
      totalWordCount: 2500,
      totalEstimatedSeconds: 780,
      acts: [
        {
          actNumber: 1,
          id: "cold-open-hook",
          title: "Cold Open",
          estimatedSeconds: 780,
          scenes: [
            {
              sceneId: "s1",
              actNumber: 1,
              narration: "Yharnam te recibe a hostias.",
              estimatedSeconds: 780,
              wordCount: 2500,
              visualCue: "Fast cut montage",
              hyperFrameOverlay: {
                type: "receipt-card",
                text: "METACRITIC: 92",
              },
              sfxCue: "censor-beep",
              bRollQuery: "Bloodborne Central Yharnam no commentary",
              pacingNote: "essay-praise",
              emotionRef: "hype",
              shotBeats: [
                { query: "Bloodborne Central Yharnam no commentary", durationSeconds: 3.0 },
                {
                  query: "Bloodborne Saw Cleaver trick weapon no commentary",
                  durationSeconds: 3.5,
                },
              ],
              receiptSourceUrl: "https://www.metacritic.com/game/bloodborne/",
              censorBeepAtEnd: true,
            },
          ],
        },
      ],
      trollScore: {
        score: "92 viales de sangre sobre 10",
        verdictLine: "Obra maestra a 30 fps con hipo.",
      },
    });
    expect(script.formatMode).toBe("essay");
    expect(script.polarity).toBe("praise");
    expect(script.acts[0]?.scenes[0]?.emotionRef).toBe("hype");
    expect(script.acts[0]?.scenes[0]?.shotBeats).toHaveLength(2);
    expect(script.acts[0]?.scenes[0]?.censorBeepAtEnd).toBe(true);
  });

  test("joyus22 iter-1 OverlayEngine, ReferenceBlueprint, referenceBlueprintPath, and shortClipCandidate validate", () => {
    expect(OverlayEngineSchema.parse("hyperframes")).toBe("hyperframes");
    expect(OverlayEngineSchema.parse("pillow")).toBe("pillow");
    expect(OverlayEngineSchema.parse("auto")).toBe("auto");

    const blueprint = ReferenceBlueprintSchema.parse({
      sourcePath: "~/Videos/ref.mp4",
      durationSeconds: 240,
      cutsPerMinute: 12.5,
      medianShotSeconds: 3.1,
      lufs: -12.1,
      lra: 10.2,
      shotCount: 50,
      summary: "Fast-paced Poniendo a Parir structure",
      blueprintMarkdownPath: ".factory/runs/r1/VIDEO.md",
    });
    expect(blueprint.cutsPerMinute).toBe(12.5);
    expect(blueprint.shotCount).toBe(50);

    const job = VideoJobRequestSchema.parse({
      title: "Dark Souls II",
      referenceBlueprintPath: ".factory/runs/r1/reference-blueprint.json",
    });
    expect(job.referenceBlueprintPath).toBe(".factory/runs/r1/reference-blueprint.json");

    const manifest = MediaPipelineManifestSchema.parse({
      jobId: "job-j22-1",
      title: "Dark Souls II",
      outputPath: "output/ds2.mp4",
      voiceover: {},
      captions: {},
      audio: {},
      scenes: [
        {
          sceneId: "s1",
          actNumber: 1,
          narration: "Un ascensor que sube a un volcán.",
          estimatedSeconds: 8,
          visualCue: "Hero receipt overlay",
          bRollQuery: "Dark Souls 2 Earthen Peak elevator no commentary",
          sfxCue: "record-scratch",
          shortClipCandidate: true,
          hyperFrameOverlay: {
            type: "receipt-card",
            text: "FÍSICA CUÁNTICA",
            engine: "hyperframes",
          },
        },
      ],
    });
    expect(manifest.scenes[0]?.shortClipCandidate).toBe(true);
    expect(manifest.scenes[0]?.hyperFrameOverlay.engine).toBe("hyperframes");
  });

  test("joyus22 iter-2 HyperFramesTemplateId and OverlayRenderPolicy validate with defaults", () => {
    expect(HyperFramesTemplateIdSchema.parse("receipt-reveal")).toBe("receipt-reveal");
    expect(HyperFramesTemplateIdSchema.parse("essay-timeline")).toBe("essay-timeline");
    expect(HyperFramesTemplateIdSchema.parse("ps2-gag")).toBe("ps2-gag");

    const defaultPolicy = OverlayRenderPolicySchema.parse({});
    expect(defaultPolicy.engine).toBe("auto");
    expect(defaultPolicy.maxHeroOverlays).toBe(8);

    const manifest = MediaPipelineManifestSchema.parse({
      jobId: "job-j22-2",
      title: "Bloodborne",
      outputPath: "output/bb.mp4",
      voiceover: {},
      captions: {},
      audio: {},
      overlayPolicy: { engine: "hyperframes", maxHeroOverlays: 6 },
      scenes: [
        {
          sceneId: "s1",
          actNumber: 1,
          narration: "Mira esta línea temporal.",
          estimatedSeconds: 8,
          visualCue: "Essay timeline hero overlay",
          bRollQuery: "Bloodborne Yharnam no commentary",
          sfxCue: "record-scratch",
          hyperFrameOverlay: {
            type: "receipt-card",
            text: "BLOODBORNE 2015",
            engine: "hyperframes",
            templateId: "essay-timeline",
          },
        },
      ],
    });
    expect(manifest.overlayPolicy?.engine).toBe("hyperframes");
    expect(manifest.overlayPolicy?.maxHeroOverlays).toBe(6);
    expect(manifest.scenes[0]?.hyperFrameOverlay.templateId).toBe("essay-timeline");
  });

  test("joyus22 iter-3 voicebox provider, DiagramSpec (requires sourceUrl), and aceStepPrompt validate", () => {
    expect(VoiceProviderSchema.parse("voicebox")).toBe("voicebox");

    const diagram = DiagramSpecSchema.parse({
      kind: "comparison-bar",
      title: "Metacritic vs User Score",
      labels: ["Critics", "Users"],
      values: [92, 89],
      sourceUrl: "https://www.metacritic.com/game/bloodborne/",
    });
    expect(diagram.kind).toBe("comparison-bar");
    expect(diagram.values).toEqual([92, 89]);

    expect(() =>
      DiagramSpecSchema.parse({
        kind: "timeline",
        title: "Ungrounded Chart",
        labels: ["2014", "2015"],
        values: [1, 2],
      }),
    ).toThrow();

    const manifest = MediaPipelineManifestSchema.parse({
      jobId: "job-j22-3",
      title: "Bloodborne",
      outputPath: "output/bb.mp4",
      voiceover: { provider: "voicebox" },
      captions: {},
      audio: {},
      scenes: [
        {
          sceneId: "s1",
          actNumber: 2,
          narration: "Mira los números reales.",
          estimatedSeconds: 10,
          visualCue: "Grounded comparison bar chart",
          bRollQuery: "Bloodborne Yharnam no commentary",
          sfxCue: "record-scratch",
          diagramSpec: diagram,
          aceStepPrompt: "short gothic brass comedy sting, 120 bpm, stereo",
          hyperFrameOverlay: {
            type: "receipt-card",
            text: "DATOS REALES",
          },
        },
      ],
    });
    expect(manifest.voiceover.provider).toBe("voicebox");
    expect(manifest.scenes[0]?.diagramSpec?.sourceUrl).toBe(
      "https://www.metacritic.com/game/bloodborne/",
    );
    expect(manifest.scenes[0]?.aceStepPrompt).toContain("gothic brass");
  });
});
