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

interface MediaWikiPage {
  pageid?: number;
  title?: string;
  extract?: string;
  missing?: string;
  pageprops?: {
    disambiguation?: string;
  };
}

interface MediaWikiQueryResponse {
  query?: {
    pages?: Record<string, MediaWikiPage>;
    search?: Array<{
      title?: string;
      snippet?: string;
    }>;
  };
}

const MEDIA_TYPE_LABELS: Record<MediaType, { noun: string; plural: string; queryHint: string }> = {
  videogame: {
    noun: "videojuego",
    plural: "videojuegos",
    queryHint: "videogame gameplay boss fight bugs review",
  },
  series: {
    noun: "serie",
    plural: "series",
    queryHint: "TV series trailer scene breakdown",
  },
  movie: {
    noun: "película",
    plural: "películas",
    queryHint: "movie film scene breakdown",
  },
};

const ENCYCLOPEDIC_LEAD_PATTERNS = [
  /\bes un videojuego de\b/i,
  /\bes una serie de\b/i,
  /\bes una película de\b/i,
  /\bdesarrollad[oa] por\b/i,
  /\bdistribuid[oa] por\b/i,
  /\bpublicad[oa] por\b/i,
  /\bfue lanzad[oa] en\b/i,
  /\btiene lugar en un mundo\b/i,
  /\bis a \d{4} action role-playing video game\b/i,
  /\bis a video game developed by\b/i,
  /\bpublished by\b/i,
];

const DISAMBIGUATION_PATTERNS = [
  /\bpuede hacer referencia a\b/i,
  /\bmay refer to\b/i,
  /\buno de los siguientes artículos\b/i,
  /\bdesambiguación\b/i,
  /\brefers to:/i,
];

const CRITICISM_KEYWORDS =
  /(crítica|critic|flaw|problem|fallo|bug|glitch|downgrade|polémic|controvers|mixt|mixed|repetit|irregul|recicl|pacing|ritmo|cámara|camera|hitbox|relleno|filler|decepcion|disappoint|quej|complain|worst|peor|weak|débil)/i;

const REDEEMING_KEYWORDS =
  /(elogio|prais|acclaim|aclamad|banda sonora|soundtrack|music|música|ambientación|atmosphere|art direction|dirección artística|destac|stood out|strength|punto fuerte|build variety|rejugabilidad|replay|actuación|performance|fotografía|cinematography|visuals|excelente|memorable)/i;

export function isEncyclopedicLead(sentence: string): boolean {
  return ENCYCLOPEDIC_LEAD_PATTERNS.some((pattern) => pattern.test(sentence));
}

export function isDisambiguationText(text: string): boolean {
  return DISAMBIGUATION_PATTERNS.some((pattern) => pattern.test(text));
}

const ZERO_WIDTH_PATTERN = /\u200b|\u200c|\u200d|\ufeff/g;
const ABBREVIATION_DOT_PATTERN = /\b(Dr|Dra|Sr|Sra|Mr|Mrs|Ms|St|vs|etc|[A-Z])\./g;

export function sanitizeEncyclopedicText(text: string, fallback: string): string {
  const cleaned = text
    .replace(ZERO_WIDTH_PATTERN, "")
    .replace(/\s+/g, " ")
    .replace(/\[[^\]]*\]/g, "")
    .trim();
  if (!cleaned || isEncyclopedicLead(cleaned) || isDisambiguationText(cleaned)) {
    return fallback;
  }
  return cleaned;
}

function buildDefaultFootageQueries(title: string, mediaType: MediaType): string[] {
  if (mediaType === "videogame") {
    return [
      `${title} videogame official trailer E3 hype`,
      `${title} videogame gameplay combat glitches funny moments`,
      `${title} videogame boss fight hitbox fail gameplay`,
      `${title} videogame cutscene cringe dialogue gameplay`,
      `${title} videogame graphics comparison downgrade gameplay`,
      `${title} videogame level design exploration gameplay`,
      `${title} videogame soundtrack ost atmosphere gameplay`,
      `${title} videogame ending credits review gameplay`,
    ];
  }
  if (mediaType === "series") {
    return [
      `${title} TV series official trailer Netflix show`,
      `${title} TV series worst scene dialogue compilation show`,
      `${title} TV series plot holes explained show`,
      `${title} TV series finale reaction breakdown show`,
      `${title} TV series cgi budget moments show`,
      `${title} TV series cinematography scenes show`,
      `${title} TV series soundtrack theme show`,
      `${title} TV series cast interview behind the scenes show`,
    ];
  }
  return [
    `${title} movie official trailer film hype`,
    `${title} movie bad cgi moments film`,
    `${title} movie plot holes scene breakdown film`,
    `${title} movie villain monologue scene film`,
    `${title} movie climax action sequence film`,
    `${title} movie best cinematography scenes film`,
    `${title} movie soundtrack score theme film`,
    `${title} movie ending scene review film`,
  ];
}

export function buildOfflineResearchDossier(title: string, mediaType: MediaType): ResearchDossier {
  const label = MEDIA_TYPE_LABELS[mediaType];
  const slug = encodeURIComponent(title.trim().replace(/\s+/g, "_"));

  const factsByType: Record<MediaType, string[]> = {
    videogame: [
      `${title} aterrizó en las tiendas envuelto en una campaña de marketing que prometía cambiar el género para siempre.`,
      "Su desarrollo arrastró cambios bruscos de dirección, iluminación recortada y escenarios cosidos con prisas en la recta final.",
      "El sistema de progresión intenta contentar a públicos incompatibles y acaba desconcertando tanto a veteranos como a recién llegados.",
      "Desde la semana de estreno la comunidad documentó colisiones caprichosas, picos de dificultad artificial y decisiones de equilibrio desconcertantes.",
      "La recepción dividió a la parroquia entre defensores a capa y espada y jugadores que todavía recuerdan sus peores pasillos con escalofríos.",
    ],
    series: [
      `${title} se estrenó vendiéndose como el gran evento televisivo de la década con presupuesto mastodóntico.`,
      "El tramo intermedio de la temporada estira con relleno una premisa que pedía a gritos la mitad de episodios.",
      "Varios arcos de personaje cambian de motivación entre capítulos sin una transición dramática que los sostenga.",
      "Los diálogos alternan solemnidad teatral con decisiones tácticas que dejan en evidencia al guion en cada clímax.",
      "La conversación semanal en redes terminó siendo más entretenida que el propio desenlace de la temporada.",
    ],
    movie: [
      `${title} llegó a cartelera con tráilers épicos que básicamente quemaron los tres únicos planos memorables del metraje.`,
      "El primer acto plantea una idea con gancho que el segundo acto dinamita a base de conveniencias de guion.",
      "Las secuencias de acción abusan del montaje picado hasta volver imposible seguir la geografía de la escena.",
      "El antagonista recita su plan maestro con calma mientras los protagonistas se quedan mirando como estatuas.",
      "El tercer acto fía toda la emoción a un giro previsible y a efectos digitales que cantan desde la primera fila.",
    ],
  };

  const flawsByType: Record<MediaType, string[]> = {
    videogame: [
      "Diseño de niveles irregular que confunde amontonar enemigos en pasillos estrechos con dificultad inteligente.",
      "Hitboxes y físicas caprichosas que te castigan incluso cuando esquivas en el fotograma exacto.",
      "Cámara rebelde en espacios cerrados que se convierte en el verdadero jefe secreto de la aventura.",
      "Reciclaje descarado de jefes y animaciones cambiándoles únicamente la iluminación o el color del traje.",
      "Curva de ritmo rota en la segunda mitad con tramos interminables de puro relleno artificial.",
      "Interfaz y menús farragosos que parecen heredados de un prototipo sin terminar.",
    ],
    series: [
      "Síndrome del episodio de relleno donde no ocurre nada relevante hasta los últimos noventa segundos.",
      "Personajes que eligen la peor opción posible únicamente para forzar el cliffhanger del cierre.",
      "Exposición torpe en la que los protagonistas se explican mutuamente datos que ya conocen desde el piloto.",
      "Música épica al máximo volumen para tapar que el conflicto dramático no tiene tensión real.",
      "Final de temporada concebido más como anuncio de la siguiente tanda que como cierre satisfactorio.",
      "Ritmo de montaje irregular que salta de tramas sin respirar ni rematar ninguna.",
    ],
    movie: [
      "Guion en piloto automático repleto de conveniencias que insultan la memoria del espectador.",
      "Ritmo descompensado entre una presentación eterna y un tercer acto resuelto a martillazos.",
      "Humor metido con calzador justo cuando la escena intentaba construir algo de tensión.",
      "CGI irregular en planos clave que te saca de la película de un plumazo.",
      "Secundarios de cartón que aparecen solo para soltar un chiste rápido y desaparecer del metraje.",
      "Clímax ruidoso que confunde explosiones gigantes con peso emocional.",
    ],
  };

  const redeemingByType: Record<MediaType, string[]> = {
    videogame: [
      `La banda sonora y varios rincones atmosféricos de ${title} destilan una melancolía genuina que recuerda la obra brillante que estuvo a punto de ser.`,
      "La variedad de equipamiento, estilos de juego y experimentación en builds ofrece una libertad que muchos rivales modernos ni sueñan.",
      "Cuando el diseño de escenarios acierta por fin con un refugio tranquilo o una vista panorámica, la dirección artística brilla de verdad.",
    ],
    series: [
      `La fotografía y el diseño de producción de ${title} logran planos dignos de pantalla grande cuando el guion les deja respirar.`,
      "Dos interpretaciones secundarias cargan con el peso dramático de la serie y consiguen vender incluso las líneas más torpes.",
      "El tema principal de la banda sonora y la atmósfera de sus mejores episodios demuestran un oficio técnico innegable.",
    ],
    movie: [
      `La partitura musical y el diseño sonoro de ${title} elevan varias secuencias muy por encima de lo que merecía el guion.`,
      "El carisma de parte del reparto y un par de ideas visuales potentes en el primer acto hacen que no todo sea tiempo perdido.",
      "La fotografía en los momentos pausados muestra destellos de personalidad antes de que el tercer acto se entregue al piloto automático.",
    ],
  };

  const memesByType: Record<MediaType, string[]> = {
    videogame: [
      `"Esto en el tráiler se veía distinto" — clásico instantáneo de la comunidad de ${title}.`,
      '"No es un bug, es una mecánica avanzada de inmersión".',
      '"Confía en el proceso, a partir de la hora catorce mejora (spoiler: no)".',
      `"El verdadero enemigo final de ${title} era el departamento de control de calidad".`,
    ],
    series: [
      `"En el tráiler de la primera temporada esto pintaba a clásico histórico" — lema oficial del fandom de ${title}.`,
      '"No es un agujero de guion, es narrativa no lineal incomprendida".',
      '"Aguanta hasta el episodio siete que ahí la temporada arranca (spoiler: no arranca)".',
      `"El verdadero villano de ${title} era la sala de guionistas peleándose por la escaleta".`,
    ],
    movie: [
      `"Los tres únicos planos buenos de ${title} ya salían enteros en el tráiler de dos minutos".`,
      '"No es un fallo de montaje, es ritmo frenético de autor".',
      '"Quédate hasta la escena poscréditos que ahí sí pasa algo (spoiler: tampoco)".',
      `"El verdadero antagonista de ${title} era el comité de ejecutivos recortando el guion".`,
    ],
  };

  const controversies = [
    `Choque frontal entre las promesas de presentación de ${title} y el acabado real que recibió el público el día uno.`,
    `Debate eterno en foros y redes sobre si ${title} es una joya incomprendida o un experimento a medio cocer.`,
    "Contraste bochornoso entre las notas infladas de parte de la prensa especializada y la reacción real de la comunidad.",
  ];

  return ResearchDossierSchema.parse({
    title,
    mediaType,
    collectedAt: new Date().toISOString(),
    sourceEngine: "offline-mock",
    summary: `${title} prometió marcar época como ${label.noun} de referencia, pero dividió a la comunidad entre aciertos puntuales y costuras imposibles de ignorar.`,
    facts: factsByType[mediaType],
    flaws: flawsByType[mediaType],
    controversies,
    memes: memesByType[mediaType],
    redeemingQualities: redeemingByType[mediaType],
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

export function extractSentences(text: string, maxCount: number): string[] {
  const cleaned = text
    .replace(ZERO_WIDTH_PATTERN, "")
    .replace(/\s+/g, " ")
    .replace(/\[[^\]]*\]/g, "");
  const protectedDots = cleaned.replace(ABBREVIATION_DOT_PATTERN, "$1__ABBR_DOT__");
  return protectedDots
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.replace(/__ABBR_DOT__/g, ".").trim())
    .filter(
      (s) =>
        s.length >= 28 && s.length <= 260 && !isEncyclopedicLead(s) && !isDisambiguationText(s),
    )
    .slice(0, maxCount);
}

interface ParsedWikiSections {
  lead: string;
  gameplayOrPlot: string;
  development: string;
  reception: string;
  other: string;
}

export function parseWikipediaSections(extract: string): ParsedWikiSections {
  const sections: ParsedWikiSections = {
    lead: "",
    gameplayOrPlot: "",
    development: "",
    reception: "",
    other: "",
  };

  const parts = extract.split(/\n==+\s*([^=\n]+?)\s*==+\n/g);
  sections.lead = (parts[0] ?? "").trim();

  for (let i = 1; i < parts.length; i += 2) {
    const heading = (parts[i] ?? "").toLowerCase();
    const body = (parts[i + 1] ?? "").trim();
    if (!body) continue;

    if (/(recepci|crítica|reception|criticism|polémic|controvers|legacy|legado)/i.test(heading)) {
      sections.reception += `\n${body}`;
    } else if (
      /(desarroll|producci|development|production|marketing|lanzamiento|release)/i.test(heading)
    ) {
      sections.development += `\n${body}`;
    } else if (
      /(jugabil|mecánic|sinopsis|trama|argumento|gameplay|plot|story|premise)/i.test(heading)
    ) {
      sections.gameplayOrPlot += `\n${body}`;
    } else {
      sections.other += `\n${body}`;
    }
  }

  return sections;
}

function dedupeStrings(items: string[], maxCount: number): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of items) {
    const normalized = item.trim().toLowerCase();
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    result.push(item.trim());
    if (result.length >= maxCount) break;
  }
  return result;
}

function getWikipediaCandidateTitles(
  title: string,
  mediaType: MediaType,
  lang: "es" | "en",
): string[] {
  const clean = title.trim();
  if (lang === "es") {
    if (mediaType === "series") {
      return [`${clean} (serie de televisión)`, `${clean} (serie)`, clean];
    }
    if (mediaType === "movie") {
      return [`${clean} (película)`, clean];
    }
    return [`${clean} (videojuego)`, clean];
  }

  if (mediaType === "series") {
    return [`${clean} (TV series)`, clean];
  }
  if (mediaType === "movie") {
    return [`${clean} (film)`, clean];
  }
  return [`${clean} (video game)`, clean];
}

function getWikipediaSearchQualifier(mediaType: MediaType, lang: "es" | "en"): string {
  if (lang === "es") {
    if (mediaType === "series") return "serie de televisión";
    if (mediaType === "movie") return "película";
    return "videojuego";
  }
  if (mediaType === "series") return "TV series";
  if (mediaType === "movie") return "film";
  return "video game";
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
      const extractedFlaws: string[] = [];
      const extractedRedeeming: string[] = [];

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
        for (const sentence of extractSentences(rawText, 6)) {
          if (CRITICISM_KEYWORDS.test(sentence)) {
            extractedFlaws.push(sentence);
          } else if (REDEEMING_KEYWORDS.test(sentence)) {
            extractedRedeeming.push(sentence);
          } else {
            extractedFacts.push(sentence);
          }
        }
      }

      const facts = dedupeStrings([...extractedFacts, ...baseline.facts], 7);
      const flaws = dedupeStrings([...extractedFlaws, ...baseline.flaws], 7);
      const redeemingQualities = dedupeStrings(
        [...extractedRedeeming, ...baseline.redeemingQualities],
        4,
      );
      const summary = sanitizeEncyclopedicText(extractedFacts[0] ?? "", baseline.summary);

      return ResearchDossierSchema.parse({
        ...baseline,
        collectedAt: new Date().toISOString(),
        sourceEngine: "firecrawl",
        summary,
        facts,
        flaws,
        redeemingQualities,
        sources: sources.length > 0 ? sources : baseline.sources,
      });
    } catch {
      return null;
    }
  }

  private async fetchWikipediaPage(
    apiBase: string,
    pageTitle: string,
  ): Promise<MediaWikiPage | null> {
    const url = `${apiBase}?action=query&prop=extracts|pageprops&ppprop=disambiguation&explaintext=1&redirects=1&format=json&titles=${encodeURIComponent(pageTitle)}`;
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
      return null;
    }

    const data = (await response.json()) as MediaWikiQueryResponse;
    const pages = data.query?.pages ? Object.values(data.query.pages) : [];
    const page = pages.find((p) => p.extract && p.extract.trim().length >= 80 && !p.missing);
    if (!page?.extract) {
      return null;
    }

    // Reject disambiguation pages via pageprops OR text heuristic
    if (
      page.pageprops?.disambiguation !== undefined ||
      isDisambiguationText(page.extract.slice(0, 600))
    ) {
      return null;
    }

    return page;
  }

  private async searchWikipediaTitle(
    apiBase: string,
    title: string,
    mediaType: MediaType,
    lang: "es" | "en",
  ): Promise<string | null> {
    const qualifier = getWikipediaSearchQualifier(mediaType, lang);
    const url = `${apiBase}?action=query&list=search&srlimit=3&format=json&srsearch=${encodeURIComponent(`${title} ${qualifier}`)}`;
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
      return null;
    }

    const data = (await response.json()) as MediaWikiQueryResponse;
    const hits = data.query?.search ?? [];
    for (const hit of hits) {
      if (!hit.title) continue;
      if (isDisambiguationText(hit.title) || isDisambiguationText(hit.snippet ?? "")) {
        continue;
      }
      return hit.title;
    }
    return null;
  }

  private async tryWikipedia(title: string, mediaType: MediaType): Promise<ResearchDossier | null> {
    const languages: Array<{ lang: "es" | "en"; apiBase: string; pageBase: string }> = [
      {
        lang: "es",
        apiBase: "https://es.wikipedia.org/w/api.php",
        pageBase: "https://es.wikipedia.org/wiki/",
      },
      {
        lang: "en",
        apiBase: "https://en.wikipedia.org/w/api.php",
        pageBase: "https://en.wikipedia.org/wiki/",
      },
    ];

    for (const ep of languages) {
      try {
        let resolvedPage: MediaWikiPage | null = null;
        const candidates = getWikipediaCandidateTitles(title, mediaType, ep.lang);

        for (const candidate of candidates) {
          resolvedPage = await this.fetchWikipediaPage(ep.apiBase, candidate);
          if (resolvedPage) {
            break;
          }
        }

        // Fall back to MediaWiki list=search if direct titles missed or hit disambiguation
        if (!resolvedPage) {
          const searchTitle = await this.searchWikipediaTitle(
            ep.apiBase,
            title,
            mediaType,
            ep.lang,
          );
          if (searchTitle) {
            resolvedPage = await this.fetchWikipediaPage(ep.apiBase, searchTitle);
          }
        }

        if (!resolvedPage?.extract) {
          continue;
        }

        const baseline = buildOfflineResearchDossier(title, mediaType);
        const sections = parseWikipediaSections(resolvedPage.extract);

        const devFacts = extractSentences(sections.development, 3);
        const gameplayFacts = extractSentences(sections.gameplayOrPlot, 3);
        const leadSafeFacts = extractSentences(sections.lead, 2);

        const receptionSentences = extractSentences(
          `${sections.reception}\n${sections.development}`,
          12,
        );
        const extractedFlaws = receptionSentences.filter((s) => CRITICISM_KEYWORDS.test(s));
        const extractedRedeeming = receptionSentences.filter(
          (s) => REDEEMING_KEYWORDS.test(s) && !CRITICISM_KEYWORDS.test(s),
        );

        const facts = dedupeStrings(
          [...devFacts, ...gameplayFacts, ...leadSafeFacts, ...baseline.facts],
          7,
        );
        const flaws = dedupeStrings([...extractedFlaws, ...baseline.flaws], 7);
        const redeemingQualities = dedupeStrings(
          [...extractedRedeeming, ...baseline.redeemingQualities],
          4,
        );

        const safeSummary = sanitizeEncyclopedicText(
          leadSafeFacts[0] ?? devFacts[0] ?? "",
          baseline.summary,
        );
        const pageSlug = encodeURIComponent((resolvedPage.title ?? title).replace(/\s+/g, "_"));

        return ResearchDossierSchema.parse({
          ...baseline,
          collectedAt: new Date().toISOString(),
          sourceEngine: "wikipedia-fallback",
          summary: safeSummary,
          facts,
          flaws,
          redeemingQualities,
          sources: [
            {
              title: `${resolvedPage.title ?? title} — Wikipedia (${ep.lang})`,
              url: `${ep.pageBase}${pageSlug}`,
              snippet: safeSummary.slice(0, 220),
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
