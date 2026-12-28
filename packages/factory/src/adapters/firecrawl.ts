import {
  type MediaType,
  type ResearchDossier,
  ResearchDossierSchema,
  type ResearchSource,
} from "@muzska/contracts";

export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export interface FirecrawlAdapterOptions {
  apiKey?: string;
  forceOffline?: boolean;
  fetchImpl?: FetchLike;
  timeoutMs?: number;
}

interface FirecrawlSearchItem {
  title?: string;
  url?: string;
  description?: string;
  markdown?: string;
}

interface FirecrawlSearchResponse {
  success?: boolean;
  data?: FirecrawlSearchItem[];
}

interface WikipediaSummaryResponse {
  title?: string;
  extract?: string;
  description?: string;
  content_urls?: {
    desktop?: {
      page?: string;
    };
  };
}

const MEDIA_TYPE_LABELS: Record<MediaType, { noun: string; plural: string; queryHint: string }> = {
  videogame: {
    noun: "videojuego",
    plural: "videojuegos",
    queryHint: "gameplay boss fight bugs review",
  },
  series: {
    noun: "serie",
    plural: "series",
    queryHint: "trailer scene breakdown plot hole",
  },
  movie: {
    noun: "película",
    plural: "películas",
    queryHint: "trailer scene cgi critique",
  },
};

function buildDefaultFootageQueries(title: string, mediaType: MediaType): string[] {
  const hint = MEDIA_TYPE_LABELS[mediaType].queryHint;
  if (mediaType === "videogame") {
    return [
      `${title} official trailer E3 hype`,
      `${title} gameplay combat glitches funny moments`,
      `${title} boss fight hitbox fail`,
      `${title} cutscene cringe dialogue`,
      `${title} graphics comparison downgrade`,
      `${title} ending credits review ${hint}`,
    ];
  }
  if (mediaType === "series") {
    return [
      `${title} official trailer season 1`,
      `${title} worst scene dialogue compilation`,
      `${title} plot holes explained`,
      `${title} finale reaction breakdown`,
      `${title} cgi budget moments`,
      `${title} cast interview hype ${hint}`,
    ];
  }
  return [
    `${title} official trailer hype`,
    `${title} bad cgi moments`,
    `${title} plot holes scene breakdown`,
    `${title} villain monologue scene`,
    `${title} climax action sequence`,
    `${title} ending scene review ${hint}`,
  ];
}

export function buildOfflineResearchDossier(title: string, mediaType: MediaType): ResearchDossier {
  const label = MEDIA_TYPE_LABELS[mediaType];
  const slug = encodeURIComponent(title.trim().replace(/\s+/g, "_"));

  const factsByType: Record<MediaType, string[]> = {
    videogame: [
      `${title} llegó rodeado de una campaña de marketing que prometía revolucionar el género para siempre.`,
      `El desarrollo de ${title} sufrió recortes visibles de dirección artística y reciclaje de escenarios en la segunda mitad.`,
      "Su sistema de combate y progresión intenta contentar a todos los públicos a la vez y acaba frustrando tanto a veteranos como a novatos.",
      "La comunidad recopiló decenas de fallos de colisión, hitboxes cuestionables y picos de dificultad artificial desde la semana de lanzamiento.",
      `A pesar de sus tropiezos, ${title} conserva momentos puntuales de banda sonora y ambientación que muestran el juego que pudo haber sido.`,
    ],
    series: [
      `${title} se estrenó vendiéndose como el gran evento televisivo de la década con presupuesto mastodóntico.`,
      "El ritmo de los episodios intermedios abusa del relleno para estirar una premisa que funcionaba mejor en la mitad de duración.",
      "Varios arcos de personaje cambian de motivación de un capítulo a otro sin justificación narrativa coherente.",
      "Los diálogos alternan frases pomposas con decisiones de guion que obligan a los protagonistas a perder media neurona por escena.",
      "Su apartado técnico tiene picos espectaculares que contrastan con efectos y montajes resueltos con prisas.",
    ],
    movie: [
      `${title} aterrizó en cartelera con tráilers épicos que básicamente enseñaban los tres únicos planos buenos del metraje.`,
      "El primer acto plantea una premisa interesante que el segundo acto dinamita a base de conveniencias de guion.",
      "El montaje en las escenas de acción abusa de cortes frenéticos que impiden distinguir quién está golpeando a quién.",
      "El villano repite el manual clásico de explicar su plan maestro durante cinco minutos mientras nadie hace absolutamente nada.",
      "El clímax depende de un giro predecible y de efectos digitales que envejecieron antes de salir del cine.",
    ],
  };

  const flawsByType: Record<MediaType, string[]> = {
    videogame: [
      "Diseño de niveles irregular que confunde cantidad de enemigos con dificultad bien diseñada.",
      "Hitboxes y físicas caprichosas que castigan al jugador incluso cuando esquiva correctamente.",
      "Cámara rebelde en espacios cerrados que se convierte en el verdadero jefe final.",
      "Reciclaje descarado de jefes y animaciones con un simple cambio de color.",
      "Curva de ritmo rota en el tramo final con tramos de puro relleno artificial.",
    ],
    series: [
      "Síndrome del episodio de relleno donde no ocurre nada relevante hasta los últimos noventa segundos.",
      "Personajes que toman la peor decisión posible solo para que el guion llegue al cliffhanger.",
      "Exposición torpe donde los personajes se explican entre sí cosas que ya deberían saber.",
      "Subir la épica musical al máximo para disimular que la escena no tiene tensión real.",
      "Cierre de temporada diseñado más para vender la siguiente que para resolver la actual.",
    ],
    movie: [
      "Guion escrito con piloto automático y conveniencias que insultan la memoria del espectador.",
      "Ritmo descompensado entre una introducción eterna y un tercer acto resuelto a martillazos.",
      "Humor forzado que rompe cualquier intento de construir tensión dramática.",
      "CGI irregular en momentos clave que saca completamente de la inmersión.",
      "Personajes secundarios planos que existen únicamente para soltar una frase graciosa y desaparecer.",
    ],
  };

  const controversies = [
    `Promesas de lanzamiento de ${title} frente al resultado real que recibieron los fans el día uno.`,
    `Debate interminable en foros y redes sobre si ${title} es una obra incomprendida o un desastre con buen envoltorio.`,
    "Polémica por el contraste entre las notas infladas de cierta prensa especializada y la reacción real del público.",
  ];

  const memes = [
    `"Esto en el tráiler se veía distinto" — clásico instantáneo de la comunidad de ${title}.`,
    `"No es un bug, es una mecánica avanzada de inmersión".`,
    `"Confía en el proceso, a partir de la hora catorce mejora (spoiler: no)".`,
    `"El verdadero enemigo final de ${title} era el departamento de control de calidad".`,
  ];

  return ResearchDossierSchema.parse({
    title,
    mediaType,
    collectedAt: new Date().toISOString(),
    sourceEngine: "offline-mock",
    summary: `${title} es un ${label.noun} que generó expectativas desmedidas y una polarización brutal entre quienes defienden sus aciertos puntuales y quienes señalan sus costuras de diseño, ritmo y ejecución.`,
    facts: factsByType[mediaType],
    flaws: flawsByType[mediaType],
    controversies,
    memes,
    footageQueries: buildDefaultFootageQueries(title, mediaType),
    sources: [
      {
        title: `${title} — Referencia enciclopédica`,
        url: `https://es.wikipedia.org/wiki/${slug}`,
        snippet: `Ficha base y recepción crítica de ${title}.`,
      },
      {
        title: `${title} — Análisis de comunidad y recepción`,
        url: `https://www.metacritic.com/search/${slug}/`,
        snippet: `Contraste entre prensa y usuarios respecto a ${title}.`,
      },
    ],
  });
}

async function fetchWithTimeout(
  fetchImpl: FetchLike,
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function extractSentences(text: string, maxCount: number): string[] {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 25 && s.length <= 280)
    .slice(0, maxCount);
}

export class FirecrawlResearchAdapter {
  private readonly apiKey?: string;
  private readonly forceOffline: boolean;
  private readonly fetchImpl: FetchLike;
  private readonly timeoutMs: number;

  constructor(options: FirecrawlAdapterOptions = {}) {
    this.apiKey = options.apiKey ?? process.env.FIRECRAWL_API_KEY;
    this.forceOffline = options.forceOffline ?? false;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.timeoutMs = options.timeoutMs ?? 8000;
  }

  async research(title: string, mediaType: MediaType): Promise<ResearchDossier> {
    if (this.forceOffline) {
      return buildOfflineResearchDossier(title, mediaType);
    }

    if (this.apiKey && this.apiKey.trim().length > 0) {
      const firecrawlResult = await this.tryFirecrawl(title, mediaType, this.apiKey.trim());
      if (firecrawlResult) {
        return firecrawlResult;
      }
    }

    const wikiResult = await this.tryWikipedia(title, mediaType);
    if (wikiResult) {
      return wikiResult;
    }

    return buildOfflineResearchDossier(title, mediaType);
  }

  private async tryFirecrawl(
    title: string,
    mediaType: MediaType,
    apiKey: string,
  ): Promise<ResearchDossier | null> {
    try {
      const query = `${title} ${mediaType} review criticism flaws controversies reception`;
      const response = await fetchWithTimeout(
        this.fetchImpl,
        "https://api.firecrawl.dev/v1/search",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            query,
            limit: 5,
            scrapeOptions: { formats: ["markdown"] },
          }),
        },
        this.timeoutMs,
      );

      if (!response.ok) {
        return null;
      }

      const payload = (await response.json()) as FirecrawlSearchResponse;
      const items = payload.data ?? [];
      if (items.length === 0) {
        return null;
      }

      const baseline = buildOfflineResearchDossier(title, mediaType);
      const sources: ResearchSource[] = [];
      const extractedFacts: string[] = [];

      for (const item of items) {
        if (item.url) {
          try {
            new URL(item.url);
            sources.push({
              title: item.title?.trim() || `${title} source`,
              url: item.url,
              snippet: item.description?.trim().slice(0, 220),
            });
          } catch {
            // Skip invalid URLs returned by external search
          }
        }
        const rawText = [item.description, item.markdown].filter(Boolean).join(" ");
        extractedFacts.push(...extractSentences(rawText, 2));
      }

      const uniqueFacts = Array.from(new Set([...extractedFacts, ...baseline.facts])).slice(0, 7);
      const summary =
        extractedFacts[0] && extractedFacts[0].length > 40 ? extractedFacts[0] : baseline.summary;

      return ResearchDossierSchema.parse({
        ...baseline,
        collectedAt: new Date().toISOString(),
        sourceEngine: "firecrawl",
        summary,
        facts: uniqueFacts.length > 0 ? uniqueFacts : baseline.facts,
        sources: sources.length > 0 ? sources : baseline.sources,
      });
    } catch {
      return null;
    }
  }

  private async tryWikipedia(title: string, mediaType: MediaType): Promise<ResearchDossier | null> {
    const encoded = encodeURIComponent(title.trim().replace(/\s+/g, "_"));
    const endpoints = [
      `https://es.wikipedia.org/api/rest_v1/page/summary/${encoded}`,
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encoded}`,
    ];

    for (const url of endpoints) {
      try {
        const response = await fetchWithTimeout(
          this.fetchImpl,
          url,
          {
            method: "GET",
            headers: {
              Accept: "application/json",
              "User-Agent":
                "muzska-factory/1.0 (+https://github.com/MiguelGonzalezAlvarez/muzska-factory)",
            },
          },
          this.timeoutMs,
        );

        if (!response.ok) {
          continue;
        }

        const data = (await response.json()) as WikipediaSummaryResponse;
        if (!data.extract || data.extract.trim().length < 30) {
          continue;
        }

        const baseline = buildOfflineResearchDossier(title, mediaType);
        const wikiSentences = extractSentences(data.extract, 4);
        const pageUrl = data.content_urls?.desktop?.page ?? url;

        return ResearchDossierSchema.parse({
          ...baseline,
          collectedAt: new Date().toISOString(),
          sourceEngine: "wikipedia-fallback",
          summary: data.extract.trim(),
          facts: Array.from(new Set([...wikiSentences, ...baseline.facts])).slice(0, 7),
          sources: [
            {
              title: `${data.title ?? title} — Wikipedia`,
              url: pageUrl,
              snippet: data.description ?? wikiSentences[0],
            },
            ...baseline.sources.slice(1),
          ],
        });
      } catch {
        // Try next Wikipedia language endpoint
      }
    }

    return null;
  }
}

export async function researchTopic(
  title: string,
  mediaType: MediaType,
  options?: FirecrawlAdapterOptions,
): Promise<ResearchDossier> {
  const adapter = new FirecrawlResearchAdapter(options);
  return adapter.research(title, mediaType);
}
