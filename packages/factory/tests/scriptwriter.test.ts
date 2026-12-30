import { describe, expect, test } from "bun:test";
import {
  MIN_PRODUCTION_DURATION_SECONDS,
  ScriptDocumentSchema,
  isProductionDurationCompliant,
} from "@muzska/contracts";
import { evaluateScript } from "@muzska/registry";
import { buildOfflineResearchDossier } from "../src/adapters/firecrawl.ts";
import {
  DEFAULT_MUZSKA_STYLE_DNA,
  MIN_CALIBRATED_WORD_COUNT,
  MuzskaScriptwriter,
  type ScriptFetchLike,
  buildLlmPrompt,
  generateScript,
} from "../src/agents/scriptwriter.ts";

describe("MuzskaScriptwriter", () => {
  test("generates a >= 2350-word, >= 12-min script with zero duplicates, non-numeric troll score, and redeemingQualities (FAC-3, FAC-5)", async () => {
    const dossier = buildOfflineResearchDossier("Dark Souls II", "videogame");
    const script = await generateScript(dossier, DEFAULT_MUZSKA_STYLE_DNA, {
      jobId: "test-ds2-01",
      forceDeterministic: true,
    });

    expect(() => ScriptDocumentSchema.parse(script)).not.toThrow();
    expect(script.generationMode).toBe("deterministic-fallback");
    expect(script.acts.length).toBe(6);
    expect(script.totalEstimatedSeconds).toBeGreaterThanOrEqual(780);
    expect(script.totalEstimatedSeconds).toBeGreaterThanOrEqual(MIN_PRODUCTION_DURATION_SECONDS);
    expect(isProductionDurationCompliant(script)).toBe(true);
    expect(script.totalWordCount).toBeGreaterThanOrEqual(MIN_CALIBRATED_WORD_COUNT);

    const allScenes = script.acts.flatMap((a) => a.scenes);
    expect(allScenes.length).toBeGreaterThanOrEqual(40);

    // Zero verbatim duplicate sentences across the entire script
    const seenSentences = new Set<string>();
    for (const scene of allScenes) {
      const sentences = scene.narration
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.trim().toLowerCase())
        .filter((s) => s.length > 20);
      for (const s of sentences) {
        expect(seenSentences.has(s)).toBe(false);
        seenSentences.add(s);
      }
    }

    // Zero forbidden AI clichés, zero "montaña rusa", zero Wikipedia lead strings
    const fullNarration = allScenes.map((s) => s.narration.toLowerCase()).join(" ");
    for (const cliche of DEFAULT_MUZSKA_STYLE_DNA.voice.forbiddenCliches) {
      expect(fullNarration).not.toContain(cliche.toLowerCase());
    }
    expect(fullNarration).not.toContain("montaña rusa");
    expect(fullNarration).not.toContain("es un videojuego de");

    // Authentic Muzska89 intro appears in Act 1 intro (act1_scene02), NOT after the title card
    const act1 = script.acts[0];
    expect(act1?.scenes[1]?.narration).toContain("Ey, hola chicos");
    expect(act1?.scenes[2]?.narration).not.toContain("Bienvenidos una vez más");

    // Act 5 honest concession uses dossier.redeemingQualities
    const act5Narration = script.acts[4]?.scenes.map((s) => s.narration).join(" ") ?? "";
    expect(act5Narration).toContain(dossier.redeemingQualities[0] ?? "banda sonora");

    // Non-numeric ironic lore tier verdict (zero forced graphic scorecards)
    expect(/^\d+(?:[.,]\d+)?\s*\/\s*10$/.test(script.trollScore.score.trim())).toBe(false);
    expect(allScenes.some((s) => s.hyperFrameOverlay.type === "scorecard")).toBe(false);

    // Phonetic ttsNarration is populated on every scene while display narration keeps proper orthography
    for (const scene of allScenes) {
      expect(scene.ttsNarration).toBeDefined();
      expect(scene.ttsNarration).not.toContain("¡");
      expect(scene.ttsNarration).not.toContain("¿");
    }

    // Empirical n=20 Muzska89 Master Bible invariants (Director v6)
    expect(fullNarration).not.toContain("muy buenas, rusos");
    expect(allScenes.some((s) => s.transitionIn === "smpte-cut")).toBe(false);
    expect(allScenes.some((s) => s.visualEffect === "rage-red")).toBe(false);
    expect(allScenes.some((s) => s.visualEffect === "explosion")).toBe(false);

    // Clean hard-cut dominance (>= 75%) and at most 1 rare static-glitch divider
    const hardCuts = allScenes.filter((s) => s.transitionIn === "hard-cut").length;
    const staticGlitches = allScenes.filter((s) => s.transitionIn === "static-glitch").length;
    expect(hardCuts / allScenes.length).toBeGreaterThanOrEqual(0.75);
    expect(staticGlitches).toBeLessThanOrEqual(1);

    // Authentic visual grammar: receipt-card, punchline-card, vision-sidebar, chapter-banner, none (clean gameplay)
    const overlayTypes = new Set(allScenes.map((s) => s.hyperFrameOverlay.type));
    expect(overlayTypes.has("receipt-card")).toBe(true);
    expect(overlayTypes.has("punchline-card")).toBe(true);
    expect(overlayTypes.has("vision-sidebar")).toBe(true);
    expect(overlayTypes.has("chapter-banner")).toBe(true);
    expect(overlayTypes.has("none")).toBe(true);

    // Rapid genre-switching musicMoods (>= 5 distinct moods, including salsa-ironic, piano-melancholic, dead-air)
    const moods = new Set(allScenes.map((s) => s.musicMood).filter(Boolean));
    expect(moods.size).toBeGreaterThanOrEqual(6);
    expect(moods.has("salsa-ironic")).toBe(true);
    expect(moods.has("piano-melancholic")).toBe(true);
    expect(moods.has("dead-air")).toBe(true);

    // Audio-only censor-beep on profanity peak
    const sfxSet = new Set(allScenes.map((s) => s.sfxCue));
    expect(sfxSet.has("censor-beep")).toBe(true);

    // Authentic deadpan mock-dialogues (—) and zero polite essay syllabus phrases
    expect(allScenes.some((s) => s.narration.includes("—"))).toBe(true);
    expect(fullNarration).not.toContain("domingo tranquilo");
    expect(fullNarration).not.toContain("paso por paso");
    expect(fullNarration).not.toContain("juicio final de este viaje");
    expect(fullNarration).not.toContain("fíjate además");

    // Verify compatibility with @muzska/registry evaluator
    const scorecard = evaluateScript(script, {
      runId: "eval-ds2-01",
      modelVersion: DEFAULT_MUZSKA_STYLE_DNA.version,
      styleDna: DEFAULT_MUZSKA_STYLE_DNA,
    });
    expect(scorecard.passedHardGates).toBe(true);
    expect(scorecard.compositeScore).toBeGreaterThanOrEqual(0.75);
  });

  test("buildLlmPrompt injects full MuzskaStyleDNA persona, toneRules, and comedicStructures (FAC-5)", () => {
    const dossier = buildOfflineResearchDossier("Dark Souls II", "videogame");
    const prompt = buildLlmPrompt(dossier, DEFAULT_MUZSKA_STYLE_DNA, 720, "job-prompt-1");

    expect(prompt).toContain(DEFAULT_MUZSKA_STYLE_DNA.voice.persona);
    expect(prompt).toContain(DEFAULT_MUZSKA_STYLE_DNA.voice.toneRules[0] ?? "");
    expect(prompt).toContain(DEFAULT_MUZSKA_STYLE_DNA.comedicStructures[0]?.name ?? "");
    expect(prompt).toContain("redeemingQualities");
    expect(prompt).toContain("punchline-card");
    expect(prompt).toContain("receipt-card");
  });

  test("falls back cleanly to deterministic script if LLM provider returns invalid or too-short script", async () => {
    const dossier = buildOfflineResearchDossier("The Witcher", "series");
    const badLlmFetch: ScriptFetchLike = async () =>
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  { text: JSON.stringify({ title: "Too short", totalEstimatedSeconds: 10 }) },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );

    const writer = new MuzskaScriptwriter({
      geminiApiKey: "fake-gemini-key",
      fetchImpl: badLlmFetch,
    });

    const script = await writer.generate(dossier, DEFAULT_MUZSKA_STYLE_DNA, {
      jobId: "fallback-llm-test",
    });
    expect(script.generationMode).toBe("deterministic-fallback");
    expect(script.totalEstimatedSeconds).toBeGreaterThanOrEqual(MIN_PRODUCTION_DURATION_SECONDS);
    expect(script.acts.length).toBe(6);
  });

  test("generates series and movie scripts with ZERO videogame vocabulary leakage and natural title-card subtitles (FAC2-3)", async () => {
    const forbiddenGameLeaks = [
      "ser jugada",
      "parche día uno",
      "beta de pago",
      "ediciones coleccionista",
      "reembolso",
      "ventana de devolución",
      "no es un bug",
      "dark souls",
      "seis clics",
      "control de calidad",
      "humo aaa",
    ];

    const seriesDossier = buildOfflineResearchDossier("The Witcher", "series");
    const seriesScript = await generateScript(seriesDossier, DEFAULT_MUZSKA_STYLE_DNA, {
      jobId: "test-series-witcher",
      forceDeterministic: true,
    });
    const seriesText = seriesScript.acts
      .flatMap((a) =>
        a.scenes.map(
          (s) =>
            `${s.narration} ${s.visualCue} ${s.hyperFrameOverlay.text} ${s.hyperFrameOverlay.subtext ?? ""}`,
        ),
      )
      .join(" ")
      .toLowerCase();

    for (const leak of forbiddenGameLeaks) {
      expect(seriesText).not.toContain(leak);
    }
    expect(seriesScript.acts[0]?.scenes[1]?.hyperFrameOverlay.type).toBe("punchline-card");
    const seriesEval = evaluateScript(seriesScript, {
      runId: "eval-series-witcher",
      modelVersion: "v1",
      styleDna: DEFAULT_MUZSKA_STYLE_DNA,
    });
    expect(seriesEval.passedHardGates).toBe(true);

    const movieDossier = buildOfflineResearchDossier("Morbius", "movie");
    const movieScript = await generateScript(movieDossier, DEFAULT_MUZSKA_STYLE_DNA, {
      jobId: "test-movie-morbius",
      forceDeterministic: true,
    });
    const movieText = movieScript.acts
      .flatMap((a) =>
        a.scenes.map(
          (s) =>
            `${s.narration} ${s.visualCue} ${s.hyperFrameOverlay.text} ${s.hyperFrameOverlay.subtext ?? ""}`,
        ),
      )
      .join(" ")
      .toLowerCase();

    for (const leak of forbiddenGameLeaks) {
      expect(movieText).not.toContain(leak);
    }
    expect(movieScript.acts[0]?.scenes[1]?.hyperFrameOverlay.type).toBe("punchline-card");
    const movieEval = evaluateScript(movieScript, {
      runId: "eval-movie-morbius",
      modelVersion: "v1",
      styleDna: DEFAULT_MUZSKA_STYLE_DNA,
    });
    expect(movieEval.passedHardGates).toBe(true);

    // FAC3-2: No flaw string from dossier.flaws repeats across scenes
    const allMovieNarrations = movieScript.acts.flatMap((a) => a.scenes.map((s) => s.narration));
    for (const flaw of movieDossier.flaws) {
      const occurrences = allMovieNarrations.filter((n) => n.includes(flaw)).length;
      expect(occurrences).toBeLessThanOrEqual(1);
    }
  });
});
