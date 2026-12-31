import type { MediaType, ResearchSource } from "@muzska/contracts";

export type ResearchFetchLike = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export interface GameResearchOptions {
  rawgApiKey?: string;
  steamApiKey?: string;
  steamAppId?: string;
  fetchImpl?: ResearchFetchLike;
  timeoutMs?: number;
}

export interface GameResearchEnrichment {
  metacriticScore?: number;
  userScore?: number;
  releaseYear?: number;
  priceUsd?: number;
  bossesOrCharacters: string[];
  mechanics: string[];
  facts: string[];
  flaws: string[];
  redeemingQualities: string[];
  sources: ResearchSource[];
}

interface RawgSearchResponse {
  results?: Array<{
    name?: string;
    slug?: string;
    released?: string;
    metacritic?: number | null;
    rating?: number | null;
    genres?: Array<{ name?: string }>;
    tags?: Array<{ name?: string }>;
    platforms?: Array<{ platform?: { name?: string } }>;
  }>;
}

interface FandomSearchResponse {
  query?: {
    search?: Array<{
      title?: string;
      snippet?: string;
    }>;
  };
}

interface SteamReviewsResponse {
  reviews?: Array<{
    review?: string;
    voted_up?: boolean;
  }>;
}

const KNOWN_FANDOM_SLUGS: Array<[RegExp, string]> = [
  [/bloodborne/i, "bloodborne"],
  [/dark souls/i, "darksouls"],
  [/elden ring/i, "eldenring"],
  [/monster hunter/i, "monsterhunter"],
  [/the witcher|witcher/i, "witcher"],
  [/fallout/i, "fallout"],
  [/metal gear/i, "metalgear"],
  [/skyrim|elder scrolls/i, "elderscrolls"],
  [/aliens.*colonial/i, "avp"],
  [/cyberpunk/i, "cyberpunk"],
];

export function resolveFandomSlug(title: string): string {
  for (const [pattern, slug] of KNOWN_FANDOM_SLUGS) {
    if (pattern.test(title)) {
      return slug;
    }
  }
  return (
    title
      .toLowerCase()
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .replace(/[^a-z0-9]/g, "")
      .slice(0, 28) || "gaming"
  );
}

async function fetchJsonWithTimeout<T>(
  fetchImpl: ResearchFetchLike,
  url: string,
  timeoutMs: number,
): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
        "User-Agent":
          "muzska-factory/1.0 (+https://github.com/MiguelGonzalezAlvarez/muzska-factory)",
      },
      signal: controller.signal,
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function stripHtmlTags(input: string): string {
  return input
    .replace(/<[^<>]+>/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function dedupe(items: string[], maxCount: number): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const cleaned = raw.trim();
    const key = cleaned.toLowerCase();
    if (!cleaned || seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= maxCount) break;
  }
  return out;
}

async function queryRawg(
  title: string,
  apiKey: string,
  fetchImpl: ResearchFetchLike,
  timeoutMs: number,
): Promise<Partial<GameResearchEnrichment>> {
  const url = `https://api.rawg.io/api/games?search=${encodeURIComponent(title)}&page_size=3&key=${encodeURIComponent(apiKey)}`;
  const data = await fetchJsonWithTimeout<RawgSearchResponse>(fetchImpl, url, timeoutMs);
  const match = data?.results?.[0];
  if (!match) return {};

  const releaseYear = match.released ? Number.parseInt(match.released.slice(0, 4), 10) : undefined;
  const metacriticScore =
    typeof match.metacritic === "number" && match.metacritic >= 0 && match.metacritic <= 100
      ? match.metacritic
      : undefined;
  const userScore =
    typeof match.rating === "number" && match.rating > 0
      ? Number(Math.min(10, match.rating * 2).toFixed(1))
      : undefined;

  const mechanics = dedupe(
    (match.tags ?? [])
      .map((t) => t.name ?? "")
      .filter((name) => name.length >= 3 && name.length <= 32),
    6,
  );
  const facts: string[] = [];
  if (match.name && releaseYear && Number.isFinite(releaseYear)) {
    const platforms = (match.platforms ?? [])
      .map((p) => p.platform?.name)
      .filter(Boolean)
      .slice(0, 4)
      .join(", ");
    facts.push(
      `${match.name} salió en ${releaseYear}${platforms ? ` para ${platforms}` : ""}${metacriticScore !== undefined ? ` con un ${metacriticScore}/100 en Metacritic` : ""}.`,
    );
  }

  const sources: ResearchSource[] = match.slug
    ? [
        {
          title: `${match.name ?? title} — RAWG`,
          url: `https://rawg.io/games/${match.slug}`,
          snippet:
            metacriticScore !== undefined
              ? `Metacritic ${metacriticScore}/100 (${releaseYear ?? "N/A"})`
              : `Ficha en RAWG (${releaseYear ?? "N/A"})`,
        },
      ]
    : [];

  return {
    metacriticScore,
    userScore,
    releaseYear: releaseYear && Number.isFinite(releaseYear) ? releaseYear : undefined,
    mechanics,
    facts,
    sources,
  };
}

async function queryFandomWiki(
  title: string,
  mediaType: MediaType,
  fetchImpl: ResearchFetchLike,
  timeoutMs: number,
): Promise<Partial<GameResearchEnrichment>> {
  const slug = resolveFandomSlug(title);
  const apiBase = `https://${slug}.fandom.com/api.php`;

  const entityQuery = mediaType === "videogame" ? "Bosses" : "Characters";
  const mechanicQuery = mediaType === "videogame" ? "Gameplay mechanics" : "Episodes plot";

  const [entityRes, mechRes] = await Promise.all([
    fetchJsonWithTimeout<FandomSearchResponse>(
      fetchImpl,
      `${apiBase}?action=query&list=search&srlimit=6&format=json&srsearch=${encodeURIComponent(entityQuery)}`,
      timeoutMs,
    ),
    fetchJsonWithTimeout<FandomSearchResponse>(
      fetchImpl,
      `${apiBase}?action=query&list=search&srlimit=5&format=json&srsearch=${encodeURIComponent(mechanicQuery)}`,
      timeoutMs,
    ),
  ]);

  const bossesOrCharacters = dedupe(
    (entityRes?.query?.search ?? [])
      .map((s) => s.title ?? "")
      .filter((t) => t.length >= 3 && t.length <= 48 && !/^category:/i.test(t)),
    8,
  );

  const mechanics = dedupe(
    (mechRes?.query?.search ?? [])
      .map((s) => s.title ?? "")
      .filter((t) => t.length >= 3 && t.length <= 48 && !/^category:/i.test(t)),
    6,
  );

  const facts: string[] = [];
  for (const hit of (entityRes?.query?.search ?? []).slice(0, 2)) {
    const clean = stripHtmlTags(hit.snippet ?? "");
    if (clean.length >= 30 && clean.length <= 220) {
      facts.push(`${hit.title}: ${clean}`);
    }
  }

  const sources: ResearchSource[] =
    bossesOrCharacters.length > 0 || mechanics.length > 0
      ? [
          {
            title: `${title} Wiki — Fandom`,
            url: `https://${slug}.fandom.com/wiki/${encodeURIComponent(bossesOrCharacters[0] ?? title)}`,
            snippet: `Entidades y mecánicas verificadas: ${[...bossesOrCharacters.slice(0, 3), ...mechanics.slice(0, 2)].join(", ")}`,
          },
        ]
      : [];

  return { bossesOrCharacters, mechanics, facts, sources };
}

async function querySteamReviews(
  appId: string,
  apiKey: string | undefined,
  fetchImpl: ResearchFetchLike,
  timeoutMs: number,
): Promise<Partial<GameResearchEnrichment>> {
  const keyParam = apiKey ? `&key=${encodeURIComponent(apiKey)}` : "";
  const url = `https://api.steampowered.com/IUserReviewsService/GetAppReviews/v1/?appid=${encodeURIComponent(appId)}&language=spanish&num_per_page=10&filter=all${keyParam}`;
  const data = await fetchJsonWithTimeout<SteamReviewsResponse>(fetchImpl, url, timeoutMs);
  const reviews = data?.reviews ?? [];
  if (reviews.length === 0) return {};

  const flaws: string[] = [];
  const redeemingQualities: string[] = [];

  for (const item of reviews) {
    const text = (item.review ?? "").replace(/\s+/g, " ").trim();
    if (text.length < 30 || text.length > 220) continue;
    if (item.voted_up === false) {
      flaws.push(text);
    } else if (item.voted_up === true) {
      redeemingQualities.push(text);
    }
  }

  return {
    flaws: dedupe(flaws, 4),
    redeemingQualities: dedupe(redeemingQualities, 3),
    sources: [
      {
        title: `Steam User Reviews (App ${appId})`,
        url: `https://store.steampowered.com/app/${encodeURIComponent(appId)}/`,
        snippet: `Reseñas de jugadores en Steam (${reviews.length} muestras).`,
      },
    ],
  };
}

export async function fetchGameResearchEnrichment(
  title: string,
  mediaType: MediaType,
  options: GameResearchOptions = {},
): Promise<GameResearchEnrichment> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 6000;
  const rawgApiKey = options.rawgApiKey ?? process.env.RAWG_API_KEY?.trim();
  const steamApiKey = options.steamApiKey ?? process.env.STEAM_API_KEY?.trim();
  const steamAppId = options.steamAppId ?? process.env.STEAM_APP_ID?.trim();

  const tasks: Array<Promise<Partial<GameResearchEnrichment>>> = [
    queryFandomWiki(title, mediaType, fetchImpl, timeoutMs),
  ];

  if (mediaType === "videogame" && rawgApiKey) {
    tasks.push(queryRawg(title, rawgApiKey, fetchImpl, timeoutMs));
  }

  if (mediaType === "videogame" && steamAppId) {
    tasks.push(querySteamReviews(steamAppId, steamApiKey, fetchImpl, timeoutMs));
  }

  const results = await Promise.all(tasks);

  let metacriticScore: number | undefined;
  let userScore: number | undefined;
  let releaseYear: number | undefined;
  let priceUsd: number | undefined;
  const bossesOrCharacters: string[] = [];
  const mechanics: string[] = [];
  const facts: string[] = [];
  const flaws: string[] = [];
  const redeemingQualities: string[] = [];
  const sources: ResearchSource[] = [];

  for (const res of results) {
    if (res.metacriticScore !== undefined && metacriticScore === undefined) {
      metacriticScore = res.metacriticScore;
    }
    if (res.userScore !== undefined && userScore === undefined) {
      userScore = res.userScore;
    }
    if (res.releaseYear !== undefined && releaseYear === undefined) {
      releaseYear = res.releaseYear;
    }
    if (res.priceUsd !== undefined && priceUsd === undefined) {
      priceUsd = res.priceUsd;
    }
    if (res.bossesOrCharacters) bossesOrCharacters.push(...res.bossesOrCharacters);
    if (res.mechanics) mechanics.push(...res.mechanics);
    if (res.facts) facts.push(...res.facts);
    if (res.flaws) flaws.push(...res.flaws);
    if (res.redeemingQualities) redeemingQualities.push(...res.redeemingQualities);
    if (res.sources) sources.push(...res.sources);
  }

  return {
    metacriticScore,
    userScore,
    releaseYear,
    priceUsd,
    bossesOrCharacters: dedupe(bossesOrCharacters, 10),
    mechanics: dedupe(mechanics, 8),
    facts: dedupe(facts, 6),
    flaws: dedupe(flaws, 5),
    redeemingQualities: dedupe(redeemingQualities, 4),
    sources,
  };
}
