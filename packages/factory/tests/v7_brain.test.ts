import { describe, expect, test } from "bun:test";
import { ResearchDossierSchema, VideoJobRequestSchema } from "@muzska/contracts";
import { buildOfflineResearchDossier } from "../src/adapters/firecrawl.ts";
import { fetchGameResearchEnrichment, resolveFandomSlug } from "../src/adapters/game-research.ts";
import { buildMediaManifest } from "../src/adapters/media-bridge.ts";
import { type LlmFetchLike, TieredLlmClient } from "../src/agents/llm-client.ts";
import { prepareTtsNarration, toSpanishPhonetic } from "../src/agents/phonetics.ts";
import {
  DEFAULT_MUZSKA_STYLE_DNA,
  generateScript,
  routeFormatAndPolarity,
} from "../src/agents/scriptwriter.ts";

describe("Director v7 Brain — Format Router, Research, Tiered LLM & ShotBeats", () => {
  test("routes high-acclaim Bloodborne (92) to essay/praise and Aliens (48) to long_pap/roast", async () => {
    const baseBb = buildOfflineResearchDossier("Bloodborne", "videogame");
    const bloodborneDossier = ResearchDossierSchema.parse({
      ...baseBb,
      metacriticScore: 92,
      userScore: 8.9,
      releaseYear: 2015,
      bossesOrCharacters: ["Father Gascoigne", "Vicar Amelia", "Gehrman", "Eileen the Crow"],
      mechanics: ["Blood Vials", "Rally System", "Trick Weapons", "Chalice Dungeons"],
    });

    expect(routeFormatAndPolarity(bloodborneDossier)).toEqual({
      formatMode: "essay",
      polarity: "praise",
    });

    const bbScript = await generateScript(bloodborneDossier, DEFAULT_MUZSKA_STYLE_DNA, {
      jobId: "v7-bloodborne",
      forceDeterministic: true,
    });
    expect(bbScript.formatMode).toBe("essay");
    expect(bbScript.polarity).toBe("praise");

    const allBbScenes = bbScript.acts.flatMap((a) => a.scenes);
    const fullBbNarration = allBbScenes.map((s) => s.narration.toLowerCase()).join(" ");
    expect(fullBbNarration).not.toContain("siniestro total");
    expect(fullBbNarration).not.toContain("un mojón como un piano");
    expect(fullBbNarration).toContain("father gascoigne");

    // Verify NO fake 48/3.9 receipt on Bloodborne (must show real 92/100)
    const receipts = allBbScenes.filter((s) => s.hyperFrameOverlay.type === "receipt-card");
    for (const r of receipts) {
      expect(r.hyperFrameOverlay.text).not.toContain("48");
      expect(r.hyperFrameOverlay.text).not.toContain("3.9");
    }
    expect(receipts.some((r) => r.hyperFrameOverlay.text.includes("92/100"))).toBe(true);

    // Low-acclaim Aliens: Colonial Marines (48) -> long_pap / roast
    const aliensDossier = ResearchDossierSchema.parse({
      ...buildOfflineResearchDossier("Aliens: Colonial Marines", "videogame"),
      metacriticScore: 48,
      userScore: 3.9,
    });
    expect(routeFormatAndPolarity(aliensDossier)).toEqual({
      formatMode: "long_pap",
      polarity: "roast",
    });
  });

  test("strips literal spoken BEEP from ttsNarration and sets censorBeepAtEnd on censored scenes", async () => {
    expect(toSpanishPhonetic("¡Qué hijos de... BEEP! Y otro [BEEP] aquí.")).not.toMatch(
      /\bbeep\b/i,
    );
    expect(prepareTtsNarration("Me da un (BEEP) en directo.")).not.toMatch(/\bbeep\b/i);

    const dossier = buildOfflineResearchDossier("Dark Souls II", "videogame");
    const script = await generateScript(dossier, DEFAULT_MUZSKA_STYLE_DNA, {
      jobId: "v7-no-beep",
      forceDeterministic: true,
    });
    const allScenes = script.acts.flatMap((a) => a.scenes);
    for (const scene of allScenes) {
      expect(scene.ttsNarration ?? "").not.toMatch(/\bbeep\b/i);
    }
    expect(allScenes.some((s) => s.censorBeepAtEnd === true)).toBe(true);
  });

  test("generates distinct bRollQuery (>= 60% unique, no commentary), 3-5s shotBeats, and emotionRef propagated to manifest", async () => {
    const dossier = ResearchDossierSchema.parse({
      ...buildOfflineResearchDossier("Bloodborne", "videogame"),
      metacriticScore: 92,
      bossesOrCharacters: ["Father Gascoigne", "Cleric Beast", "Vicar Amelia", "Rom"],
      mechanics: ["Rally System", "Trick Weapons", "Insight", "Chalice Dungeons"],
    });
    const script = await generateScript(dossier, DEFAULT_MUZSKA_STYLE_DNA, {
      jobId: "v7-shots",
      forceDeterministic: true,
    });
    const allScenes = script.acts.flatMap((a) => a.scenes);
    const uniqueQueries = new Set(allScenes.map((s) => s.bRollQuery));
    expect(uniqueQueries.size / allScenes.length).toBeGreaterThanOrEqual(0.6);

    for (const scene of allScenes) {
      expect(scene.bRollQuery.toLowerCase()).toContain("no commentary");
      expect(scene.emotionRef).toBeDefined();
      expect(scene.shotBeats?.length).toBeGreaterThanOrEqual(2);
      for (const beat of scene.shotBeats ?? []) {
        expect(beat.durationSeconds).toBeGreaterThanOrEqual(1.5);
        expect(beat.durationSeconds).toBeLessThanOrEqual(6.0);
      }
    }

    const req = VideoJobRequestSchema.parse({
      title: "Bloodborne",
      mediaType: "videogame",
      dryRun: true,
    });
    const manifest = buildMediaManifest(script, req, DEFAULT_MUZSKA_STYLE_DNA, "/tmp/bb.mp4");
    expect(manifest.scenes[0]?.emotionRef).toBeDefined();
    expect(manifest.scenes[0]?.shotBeats?.length).toBeGreaterThanOrEqual(2);
    expect(manifest.scenes.some((s) => s.censorBeepAtEnd === true)).toBe(true);
  });

  test("cascades TieredLlmClient across Gemini -> OpenRouter -> Ollama", async () => {
    const calledUrls: string[] = [];
    const mockFetch: LlmFetchLike = async (input) => {
      const url = String(input);
      calledUrls.push(url);
      if (url.includes("generativelanguage.googleapis.com")) {
        return new Response("Quota exceeded", { status: 429 });
      }
      if (url.includes("openrouter.ai")) {
        return new Response("Rate limited", { status: 429 });
      }
      if (url.includes("127.0.0.1:11434/api/chat")) {
        return new Response(
          JSON.stringify({ message: { content: '{"ok":true,"provider":"ollama"}' } }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response("Not found", { status: 404 });
    };

    const client = new TieredLlmClient({
      geminiApiKey: "fake-gem",
      openrouterApiKey: "fake-or",
      ollamaHost: "http://127.0.0.1:11434",
      fetchImpl: mockFetch,
    });

    const result = await client.generateJson("prompt", "system");
    expect(result?.provider).toBe("ollama");
    expect(result?.model).toBe("gemma4:12b");
    expect(calledUrls.length).toBe(3);
    expect(calledUrls[0]).toContain("generativelanguage.googleapis.com");
    expect(calledUrls[1]).toContain("openrouter.ai");
    expect(calledUrls[2]).toContain("127.0.0.1:11434/api/chat");
  });

  test("enriches game dossier from Fandom + RAWG + Steam mocks", async () => {
    expect(resolveFandomSlug("Bloodborne")).toBe("bloodborne");
    expect(resolveFandomSlug("Monster Hunter World")).toBe("monsterhunter");

    const mockFetch: LlmFetchLike = async (input) => {
      const url = String(input);
      if (url.includes("api.rawg.io")) {
        return new Response(
          JSON.stringify({
            results: [
              {
                name: "Bloodborne",
                slug: "bloodborne",
                released: "2015-03-24",
                metacritic: 92,
                rating: 4.5,
                tags: [{ name: "Souls-like" }, { name: "Gothic Horror" }],
                platforms: [{ platform: { name: "PlayStation 4" } }],
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("bloodborne.fandom.com")) {
        return new Response(
          JSON.stringify({
            query: {
              search: [
                {
                  title: "Father Gascoigne",
                  snippet: "Father Gascoigne is the first mandatory boss in Central Yharnam.",
                },
                { title: "Trick Weapons", snippet: "Transforming weapons central to combat." },
              ],
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response("Not found", { status: 404 });
    };

    const enrichment = await fetchGameResearchEnrichment("Bloodborne", "videogame", {
      rawgApiKey: "fake-rawg",
      fetchImpl: mockFetch,
    });
    expect(enrichment.metacriticScore).toBe(92);
    expect(enrichment.releaseYear).toBe(2015);
    expect(enrichment.bossesOrCharacters).toContain("Father Gascoigne");
    expect(enrichment.mechanics.length).toBeGreaterThan(0);
    expect(enrichment.sources.some((s) => s.url.includes("rawg.io"))).toBe(true);
    expect(enrichment.sources.some((s) => s.url.includes("bloodborne.fandom.com"))).toBe(true);
  });
});
