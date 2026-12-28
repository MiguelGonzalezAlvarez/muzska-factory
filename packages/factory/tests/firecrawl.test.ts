import { describe, expect, test } from "bun:test";
import { ResearchDossierSchema } from "@muzska/contracts";
import {
  type FetchLike,
  FirecrawlResearchAdapter,
  buildOfflineResearchDossier,
  researchTopic,
} from "../src/adapters/firecrawl.ts";

describe("FirecrawlResearchAdapter", () => {
  test("returns deterministic structured offline mock when forceOffline is true", async () => {
    const dossier = await researchTopic("Dark Souls II", "videogame", { forceOffline: true });
    expect(() => ResearchDossierSchema.parse(dossier)).not.toThrow();
    expect(dossier.sourceEngine).toBe("offline-mock");
    expect(dossier.title).toBe("Dark Souls II");
    expect(dossier.mediaType).toBe("videogame");
    expect(dossier.facts.length).toBeGreaterThanOrEqual(4);
    expect(dossier.flaws.length).toBeGreaterThanOrEqual(4);
    expect(dossier.footageQueries.length).toBeGreaterThanOrEqual(5);
  });

  test("uses Firecrawl API when apiKey is set and response succeeds", async () => {
    const mockFetch: FetchLike = async (input) => {
      const url = String(input);
      expect(url).toContain("api.firecrawl.dev/v1/search");
      return new Response(
        JSON.stringify({
          success: true,
          data: [
            {
              title: "Dark Souls II Critique",
              url: "https://example.com/ds2-critique",
              description:
                "Dark Souls II divided players due to uneven level geometry and questionable enemy placement across Drangleic.",
              markdown:
                "Many critics noted that adaptability tied invincibility frames to an obscure stat. Hitboxes drew constant community ridicule.",
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    };

    const adapter = new FirecrawlResearchAdapter({
      apiKey: "fc-test-key",
      fetchImpl: mockFetch,
    });

    const dossier = await adapter.research("Dark Souls II", "videogame");
    expect(dossier.sourceEngine).toBe("firecrawl");
    expect(dossier.sources[0]?.url).toBe("https://example.com/ds2-critique");
    expect(dossier.summary).toContain("Dark Souls II");
  });

  test("falls back to Wikipedia when Firecrawl fails, then offline mock when Wikipedia fails", async () => {
    const wikiFetch: FetchLike = async (input) => {
      const url = String(input);
      if (url.includes("api.firecrawl.dev")) {
        return new Response("Rate limited", { status: 429 });
      }
      if (url.includes("wikipedia.org")) {
        return new Response(
          JSON.stringify({
            title: "Cyberpunk 2077",
            description: "Videojuego de rol de acción de 2020",
            extract:
              "Cyberpunk 2077 es un videojuego de rol de acción desarrollado por CD Projekt RED. Su lanzamiento en consolas generó una enorme polémica técnica y reembolsos masivos.",
            content_urls: {
              desktop: { page: "https://es.wikipedia.org/wiki/Cyberpunk_2077" },
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response("Not found", { status: 404 });
    };

    const wikiDossier = await researchTopic("Cyberpunk 2077", "videogame", {
      apiKey: "fc-test-key",
      fetchImpl: wikiFetch,
    });
    expect(wikiDossier.sourceEngine).toBe("wikipedia-fallback");
    expect(wikiDossier.summary).toContain("CD Projekt RED");

    const alwaysFailFetch: FetchLike = async () => {
      throw new Error("Network offline");
    };
    const offlineDossier = await researchTopic("The Rings of Power", "series", {
      apiKey: "fc-test-key",
      fetchImpl: alwaysFailFetch,
    });
    expect(offlineDossier.sourceEngine).toBe("offline-mock");
    expect(offlineDossier.mediaType).toBe("series");

    const movieMock = buildOfflineResearchDossier("Morbius", "movie");
    expect(movieMock.mediaType).toBe("movie");
    expect(movieMock.flaws.length).toBeGreaterThan(0);
  });
});
