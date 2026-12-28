import { describe, expect, test } from "bun:test";
import { ResearchDossierSchema } from "@muzska/contracts";
import {
  type FetchLike,
  FirecrawlResearchAdapter,
  buildOfflineResearchDossier,
  extractSentences,
  isDisambiguationText,
  isEncyclopedicLead,
  researchTopic,
} from "../src/adapters/firecrawl.ts";

describe("FirecrawlResearchAdapter", () => {
  test("returns deterministic structured offline mock with redeemingQualities when forceOffline is true", async () => {
    const dossier = await researchTopic("Dark Souls II", "videogame", { forceOffline: true });
    expect(() => ResearchDossierSchema.parse(dossier)).not.toThrow();
    expect(dossier.sourceEngine).toBe("offline-mock");
    expect(dossier.title).toBe("Dark Souls II");
    expect(dossier.mediaType).toBe("videogame");
    expect(dossier.facts.length).toBeGreaterThanOrEqual(4);
    expect(dossier.flaws.length).toBeGreaterThanOrEqual(4);
    expect(dossier.redeemingQualities.length).toBeGreaterThanOrEqual(2);
    expect(dossier.footageQueries.length).toBeGreaterThanOrEqual(6);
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
                "Many critics noted that adaptability tied invincibility frames to an obscure stat. Its atmospheric soundtrack and Majula hub stood out as genuine strengths.",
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
    expect(dossier.redeemingQualities.some((r) => r.includes("Majula"))).toBe(true);
  });

  test("extracts Wikipedia sections without raw encyclopedic lead leakage (FAC-4)", async () => {
    const wikiFetch: FetchLike = async (input) => {
      const url = String(input);
      if (url.includes("api.firecrawl.dev")) {
        return new Response("Rate limited", { status: 429 });
      }
      if (url.includes("es.wikipedia.org/w/api.php")) {
        return new Response(
          JSON.stringify({
            query: {
              pages: {
                "12345": {
                  pageid: 12345,
                  title: "Dark Souls II",
                  extract: [
                    "Dark Souls II es un videojuego de rol de acción desarrollado por FromSoftware y distribuido por Bandai Namco. Fue lanzado en 2014 para consolas y PC.",
                    "",
                    "== Desarrollo ==",
                    "El proyecto atravesó un cambio de dirección en mitad del desarrollo que obligó a rehacer gran parte de la iluminación y las conexiones entre zonas.",
                    "",
                    "== Recepción ==",
                    "Varios analistas señalaron problemas de hitboxes irregulares y reciclaje de jefes en la recta final.",
                    "Por otro lado, la banda sonora melancólica y la gran variedad de equipamiento recibieron elogios constantes por su rejugabilidad.",
                  ].join("\n"),
                },
              },
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response("Not found", { status: 404 });
    };

    const wikiDossier = await researchTopic("Dark Souls II", "videogame", {
      apiKey: "fc-test-key",
      fetchImpl: wikiFetch,
    });
    expect(wikiDossier.sourceEngine).toBe("wikipedia-fallback");
    expect(isEncyclopedicLead(wikiDossier.summary)).toBe(false);
    expect(wikiDossier.summary.toLowerCase()).not.toContain("es un videojuego de");
    for (const fact of wikiDossier.facts) {
      expect(fact.toLowerCase()).not.toContain("es un videojuego de");
      expect(fact.toLowerCase()).not.toContain("desarrollado por");
    }
    expect(wikiDossier.flaws.some((f) => f.includes("hitboxes"))).toBe(true);
    expect(wikiDossier.redeemingQualities.some((r) => r.includes("banda sonora"))).toBe(true);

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
    expect(movieMock.redeemingQualities.length).toBeGreaterThan(0);
  });

  test("skips Wikipedia disambiguation pages and resolves media-qualified series article (FAC2-1)", async () => {
    const requestedUrls: string[] = [];
    const wikiFetch: FetchLike = async (input) => {
      const url = String(input);
      requestedUrls.push(decodeURIComponent(url));

      if (url.includes("serie%20de%20televisi") || url.includes("serie+de+televisi")) {
        return new Response(
          JSON.stringify({
            query: {
              pages: {
                "999": {
                  pageid: 999,
                  title: "The Witcher (serie de televisión)",
                  extract: [
                    "The Witcher es una serie de televisión estadounidense de fantasía oscura.",
                    "",
                    "== Recepción ==",
                    "Varios críticos señalaron problemas con las líneas temporales confusas y el ritmo irregular de la primera temporada.",
                    "Por otro lado, la interpretación de Henry Cavill y la fotografía atmosférica recibieron elogios de la audiencia.",
                  ].join("\n"),
                },
              },
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }

      // Bare title returns a disambiguation page
      return new Response(
        JSON.stringify({
          query: {
            pages: {
              "100": {
                pageid: 100,
                title: "The Witcher",
                pageprops: { disambiguation: "" },
                extract:
                  "The Witcher puede hacer referencia a uno de los siguientes artículos: la saga de novelas, la serie de videojuegos o la serie de televisión.",
              },
            },
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    };

    const dossier = await researchTopic("The Witcher", "series", { fetchImpl: wikiFetch });
    expect(dossier.sourceEngine).toBe("wikipedia-fallback");
    expect(isDisambiguationText(dossier.summary)).toBe(false);
    expect(dossier.summary.toLowerCase()).not.toContain("puede hacer referencia a");
    for (const fact of dossier.facts) {
      expect(isDisambiguationText(fact)).toBe(false);
    }
    expect(dossier.flaws.some((f) => f.includes("líneas temporales"))).toBe(true);
    expect(dossier.redeemingQualities.some((r) => r.includes("Henry Cavill"))).toBe(true);
    expect(requestedUrls[0]).toContain("The Witcher (serie de televisión)");
  });

  test("qualifies all footage queries by mediaType and keeps videogame memes out of series/movie (FAC2-2)", () => {
    const seriesDossier = buildOfflineResearchDossier("The Witcher", "series");
    for (const q of seriesDossier.footageQueries) {
      expect(/(tv series|series|show)/i.test(q)).toBe(true);
    }
    const seriesMemesJoined = seriesDossier.memes.join(" ").toLowerCase();
    expect(seriesMemesJoined).not.toContain("no es un bug");
    expect(seriesMemesJoined).not.toContain("control de calidad");

    const movieDossier = buildOfflineResearchDossier("Morbius", "movie");
    for (const q of movieDossier.footageQueries) {
      expect(/(movie|film)/i.test(q)).toBe(true);
    }
    const movieMemesJoined = movieDossier.memes.join(" ").toLowerCase();
    expect(movieMemesJoined).not.toContain("no es un bug");
    expect(movieMemesJoined).not.toContain("control de calidad");
  });

  test("strips zero-width spaces and preserves abbreviations/initials in extractSentences (FAC3-1)", () => {
    const raw =
      "El Dr. Michael Morbius\u200b intenta curar su enfermedad sanguínea con resultados catastróficos. La showrunner Lauren S. Hissrich defendió el cambio de rumbo ante las críticas.";
    const sentences = extractSentences(raw, 5);
    expect(sentences.length).toBe(2);
    expect(sentences[0]).toContain("Dr. Michael Morbius intenta curar");
    expect(sentences[0]).not.toContain("\u200b");
    expect(sentences[1]).toContain("Lauren S. Hissrich defendió");
  });
});
