import {
  DEFAULT_TARGET_WPM,
  type DiagramSpec,
  type EmotionRef,
  type FormatMode,
  type HyperFrameAnimation,
  type HyperFrameOverlayType,
  type HyperFramesTemplateId,
  MIN_PRODUCTION_DURATION_SECONDS,
  type MediaType,
  type MuzskaStyleDNA,
  type OverlayEngine,
  type Polarity,
  type ReferenceBlueprint,
  type ResearchDossier,
  type ScriptAct,
  type ScriptDocument,
  ScriptDocumentSchema,
  type ScriptScene,
  type ShotBeat,
  type TransitionType,
  type VisualEffect,
} from "@muzska/contracts";
import { TieredLlmClient, type TieredLlmOptions } from "./llm-client.ts";
import { prepareTtsNarration } from "./phonetics.ts";

/**
 * Calibrates script word count against real TTS + gentle pause preservation,
 * ensuring a >= 13-min full script renders >= 780s with natural dead-air beats.
 */
export const EFFECTIVE_WPM_FACTOR = 1.18;
export const MIN_CALIBRATED_WORD_COUNT = 2500;
export const DEFAULT_MIN_DURATION_MINUTES = 13;
export const DEFAULT_MAX_PAUSE_MS = 2500;

export type ScriptFetchLike = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export interface ScriptwriterOptions extends TieredLlmOptions {
  jobId?: string;
  minDurationMinutes?: number;
  referenceBlueprint?: ReferenceBlueprint;
  forceDeterministic?: boolean;
}

export function routeFormatAndPolarity(dossier: ResearchDossier): {
  formatMode: FormatMode;
  polarity: Polarity;
} {
  if (dossier.metacriticScore !== undefined) {
    if (dossier.metacriticScore >= 85) {
      const polarity: Polarity =
        dossier.userScore !== undefined && dossier.userScore < 7.0 ? "mixed" : "praise";
      return { formatMode: "essay", polarity };
    }
    if (dossier.metacriticScore >= 65) {
      return { formatMode: "long_pap", polarity: "mixed" };
    }
    return { formatMode: "long_pap", polarity: "roast" };
  }
  return { formatMode: "long_pap", polarity: "mixed" };
}

interface SceneBlueprint {
  narration: string;
  visualCue: string;
  overlayType: HyperFrameOverlayType;
  overlayText: string;
  overlaySubtext?: string;
  overlayScore?: string;
  overlayBadge?: string;
  overlayTemplateId?: HyperFramesTemplateId;
  overlayEngine?: OverlayEngine;
  animation: HyperFrameAnimation;
  sfxCue: string;
  musicMood: string;
  emotionRef?: EmotionRef;
  censorBeepAtEnd?: boolean;
  shortClipCandidate?: boolean;
  receiptSourceUrl?: string;
  diagramSpec?: DiagramSpec;
  aceStepPrompt?: string;
  transitionIn: TransitionType;
  visualEffect: VisualEffect;
  bRollQuery: string;
  pacingNote: string;
}

interface ActBlueprint {
  actNumber: number;
  id: string;
  title: string;
  scenes: SceneBlueprint[];
}

interface MediaProfile {
  mediaType: MediaType;
  singular: string;
  article: string;
  verbAction: string;
  titleCardSubtext: string;
  coldOpenFable: (title: string) => string;
  act1ExitPenalty: string;
  act2HypeAction: string;
  act2PremiseAction: string;
  act2ReceiptHeader: string;
  act2ReceiptSubtext: string;
  act2HookTrapNarration: string;
  act2HookTrapCard: string;
  act3MockDialogue: (title: string) => string;
  act3BenchmarkLine: string;
  act5MemeOverlay: string;
  trollScore: string;
  trollVerdict: string;
}

export const DEFAULT_MUZSKA_STYLE_DNA: MuzskaStyleDNA = {
  id: "muzska-poniendo-a-parir",
  version: "v1",
  name: "Muzska89 — Poniendo a Parir (Empirical n=20 Castilian DNA)",
  description:
    "Empirical Style DNA grounded in 20 real Muzska89 videos (MUZSKA89_MASTER_BIBLE.md): clean hard-cuts, evidence receipts, full-screen black punchline cards, *VISION sidebars, 6-8+ music genre switches, audio-only censor beeps, preserved 0.8-4.0s comedic dead-air, and zero burned-in Spanish VO subtitles.",
  language: "es-ES",
  voice: {
    persona:
      "Cynical, game-literate Castilian Spanish critic who opens with deadpan allegories or dry anti-hype, switches from whisper/sincere craft analysis to abrupt profanity bursts, and lets real receipts and silence land the punchline.",
    toneRules: [
      "Castilian Spanish (es-ES) colloquial cadence with sharp irony, deadpan mock-dialogues, and whisper-to-scream dynamic contrast.",
      "Alternate between genuine design literacy (pacing, level design, hitboxes, atmosphere, narrative coherence) and absurd comedic hyperbole.",
      "Open with authentic varied hooks (allegory/fable cold open, abrupt '¡Bueno!', deadpan 'Ey, hola chicos, ¿qué tal?') — NEVER use forced catchphrase greetings.",
      "Preserve deliberate comedic dead-air beats (0.8-4.0s) and switch music genres (epic-brass, salsa-ironic, swing-jazz, piano-melancholic, chiptune-arcade, synth-funk, dead-air).",
      "Never sound like a corporate press release, Wikipedia summary, or polite AI video essay.",
    ],
    forbiddenCliches: [
      "En conclusión",
      "En el mundo actual",
      "Sin lugar a dudas",
      "Cabe destacar que",
      "En resumen",
      "Es importante mencionar",
      "Una montaña rusa de emociones",
      "Una montaña rusa",
      "En definitiva, podemos decir que",
      "es un videojuego de",
    ],
    ttsVoice: "es-ES-AlvaroNeural",
    speechRateWpm: DEFAULT_TARGET_WPM,
    energyProfile: "high-contrast-whisper-to-scream-with-deadpan-beats",
  },
  comedicStructures: [
    {
      name: "Allegory Cold Open -> Punchline Card",
      description:
        "Open with a deadpan fable/allegory (Frankenstein, Bambi, Timmy) and smash-cut into a pure black punchline card ('VA A SER QUE NO.').",
      examplePattern:
        "Érase una vez un chaval llamado Timmy que pensaba que esto saldría bien... Va a ser que no.",
    },
    {
      name: "Evidence Receipt Drop",
      description:
        "Quote a pompous marketing promise over clean footage, then drop a crisp Metacritic/store/comment receipt card directly over it.",
      examplePattern:
        "Nos juraron que era una obra maestra generacional... Metacritic: 48, usuarios: 3.9.",
    },
    {
      name: "Deadpan Mock-Dialogue",
      description:
        "Act out a rapid 2-person skit between Muzska and the developer/executive exposing an absurd design choice.",
      examplePattern:
        "—Oye, ¿puedo saltar esta cinemática? —No, chaval, te la vas a comer con patatas. —Ah, vale, fenomenal.",
    },
    {
      name: "Music Genre Whiplash",
      description:
        "Cut abruptly from epic orchestral brass to ironic tropical salsa or dead-air silence before a blunt Castilian roast.",
      examplePattern:
        "Suena la épica al máximo... [salsa-ironic] y el bicho se queda atascado contra una pared.",
    },
    {
      name: "Sincere Fairness Pivot + Act 1 Callback",
      description:
        "Switch to melancholic piano for genuine praise, then detonate the Act 1 fable callback and close with an ironic lore tier.",
      examplePattern:
        "A ver, esto mola un huevo... pero sigue empatado en el nivel de imparible con Viva Piñata.",
    },
  ],
  catchphrases: [
    "¡Bueno!",
    "Ey, hola chicos, ¿qué tal?",
    "Bienvenidos una vez más a Poniendo a Parir...",
    "Va a ser que no.",
    "Esto es para arrancarse los ojos con una cuchara oxidada.",
    "Tranquilos, que la cosa todavía puede empeorar.",
  ],
  pacing: {
    targetWpm: DEFAULT_TARGET_WPM,
    minDurationSeconds: MIN_PRODUCTION_DURATION_SECONDS,
    minWordCount: MIN_CALIBRATED_WORD_COUNT,
    maxPauseMs: DEFAULT_MAX_PAUSE_MS,
    visualCueIntervalSeconds: 16,
  },
  actStructure: [
    {
      actNumber: 1,
      id: "cold-open-hook",
      title: "Cold Open Allegory & Anti-Hype Intro",
      role: "Open with a deadpan fable/allegory, smash-cut to a black punchline card, and introduce the subject without forced greetings.",
      targetPercentOfDuration: 10,
      requiredBeats: [
        "Allegory cold open",
        "Black punchline card ('VA A SER QUE NO.')",
        "Clean hard-cut into Act 2",
      ],
    },
    {
      actNumber: 2,
      id: "hype-vs-reality",
      title: "1 — El Humo: Marketing vs Realidad",
      role: "Contrast promotional claims with real receipts (Metacritic, store checkout, viewer comments) and salsa/brass music whiplash.",
      targetPercentOfDuration: 18,
      requiredBeats: [
        "Numbered stencil chapter banner (1)",
        "Evidence receipt card",
        "Dead-air comedic beat",
      ],
    },
    {
      actNumber: 3,
      id: "core-dissection",
      title: "2 — El Núcleo: Mecánicas, Trama y Costuras",
      role: "Clean raw gameplay dissection alternating mock-dialogues, *VISION retro sidebars, and sharp genre benchmarks.",
      targetPercentOfDuration: 30,
      requiredBeats: [
        "Numbered stencil chapter banner (2)",
        "Mock-dialogue executive skit",
        "*VISION retro sidebar gag",
        "Genre gold-standard benchmark",
      ],
    },
    {
      actNumber: 4,
      id: "absurdity-rant-peak",
      title: "3 — El Despropósito: Clímax y Pitido",
      role: "Single rare static-glitch divider into peak outrage with audio-only censor-beep, dead-air drop, and raw delivery.",
      targetPercentOfDuration: 22,
      requiredBeats: [
        "Rare 1x static-glitch divider",
        "Audio-only censor-beep peak",
        "Dead-air drop to deadpan punchline card",
      ],
    },
    {
      actNumber: 5,
      id: "gag-callback-montage",
      title: "4 — Memes, Recibos y Justicia",
      role: "Viewer receipts, community memes, Act 1 allegory callback, and a sincere melancholic-piano fairness concession.",
      targetPercentOfDuration: 10,
      requiredBeats: [
        "Viewer comment receipt card",
        "Act 1 fable callback payoff",
        "Sincere piano-melancholic concession",
      ],
    },
    {
      actNumber: 6,
      id: "verdict-troll-score",
      title: "5 — Veredicto y Nivel de Imparible",
      role: "Honest bottom-line takeaway followed by a deadpan spoken non-numeric lore tier over a black punchline card (zero numeric scorecard graphics).",
      targetPercentOfDuration: 10,
      requiredBeats: [
        "Blunt verdict (zero AI clichés)",
        "Ironic lore tier on black punchline card",
        "Upbeat chiptune/funk sign-off",
      ],
    },
  ],
  visualGagConventions: [
    "Clean hard-cuts (~80%+) over raw footage letting timing and audio carry the comedy.",
    "Evidence receipts (Metacritic, store checkout, YouTube comments) pasted cleanly over footage.",
    "Full-screen pure-black punchline cards with bold white text ('VA A SER QUE NO.', 'CASI ME QUEDO DORMIDO').",
    "*VISION vertical sidebars ('VIEJUNO VISION' / 'RABOVISION') for retro/comparison gags.",
    "Audio-only censor-beep on peak profanity (zero fake SMPTE bars, zero cartoon fireballs, zero rage-red tints, zero burned-in Spanish VO subtitles).",
  ],
  audioCues: {
    sfxPalette: [
      "censor-beep",
      "record-scratch",
      "vine-boom",
      "static-zap",
      "violin-sad",
      "metal-gear-alert",
      "cash-register",
      "crickets-deadpan",
      "dramatic-choir-hit",
      "smash-cut-whoosh",
    ],
    musicMoods: [
      "epic-brass",
      "salsa-ironic",
      "swing-jazz",
      "chiptune-arcade",
      "piano-melancholic",
      "synth-funk",
      "metal-roast",
      "dead-air",
    ],
    duckingDb: -18,
  },
};

export function countWords(text: string): number {
  return text
    .trim()
    .split(/\s+/)
    .filter((token) => token.length > 0).length;
}

export function getEffectiveWpm(targetWpm: number): number {
  return Math.round((targetWpm || DEFAULT_TARGET_WPM) * EFFECTIVE_WPM_FACTOR);
}

function estimateSecondsForWords(wordCount: number, effectiveWpm: number): number {
  return Number(((wordCount / effectiveWpm) * 60).toFixed(2));
}

function pickAt<T>(items: readonly T[], index: number, fallback: T): T {
  if (items.length === 0) {
    return fallback;
  }
  return items[index % items.length] ?? fallback;
}

function getMediaProfile(mediaType: MediaType): MediaProfile {
  if (mediaType === "videogame") {
    return {
      mediaType,
      singular: "videojuego",
      article: "este juego",
      verbAction: "jugar",
      titleCardSubtext: "Autopsia jugable sin anestesia",
      coldOpenFable: (title) =>
        `Érase una vez un chaval inocente llamado Timmy. Timmy ahorró sesenta pavos, llegó a casa con ${title} bajo el brazo y le dijo a su madre: «Mamá, hoy por fin voy a disfrutar de una obra maestra terminada el día uno». —Oye, Timmy, ¿y esa actualización obligatoria y esa cinemática que no se puede saltar? —Pues...`,
      act1ExitPenalty: "pedir reembolsos",
      act2HypeAction: "reservaba ediciones coleccionista a ciegas",
      act2PremiseAction: "ser jugada a las tres de la madrugada",
      act2ReceiptHeader: "RECEPCIÓN DE CRÍTICA Y PÚBLICO",
      act2ReceiptSubtext: "Contraste verificado frente a la campaña",
      act2HookTrapNarration:
        "Es el truco rastrero para que se te cierre la ventana de devolución antes de que descubras el pastel.",
      act2HookTrapCard: "REEMBOLSO CADUCADO.",
      act3MockDialogue: (title) =>
        `Me imagino la reunión de diseño de ${title} tal cual: —Oye, Paco, que nos faltan doce jefes para el martes. —Pinta al mismo tío de azul y ponle dos espadas. —¿Y el lore? —Diles que es su primo. Siguiente.`,
      act3BenchmarkLine:
        "Si lo pones al lado de referentes clásicos como Dark Souls o los grandes hitos hechos con la mitad de presupuesto y el triple de oficio, te dan ganas de llorar.",
      act5MemeOverlay: "NO ES UN BUG, ES ARTE",
      trollScore: "Nivel de imparible, empatado con Viva Piñata",
      trollVerdict:
        "Te prometieron el santo grial del género y te colaron un festival de parches Día Uno con chispazos brutales.",
    };
  }
  if (mediaType === "series") {
    return {
      mediaType,
      singular: "serie",
      article: "esta serie",
      verbAction: "ver",
      titleCardSubtext: "Autopsia televisiva sin anestesia",
      coldOpenFable: (title) =>
        `Érase una vez un espectador inocente llamado Timmy. Timmy se puso ${title} un viernes por la noche convencido de que por fin habían adaptado bien el material original. —Oye, guionista, ¿por qué estos dos personajes no saben en qué año viven? —Cállate, Timmy, mira qué cara de intenso pone el protagonista.`,
      act1ExitPenalty: "cancelar la suscripción",
      act2HypeAction: "se preparaba para el maratón definitivo de madrugada",
      act2PremiseAction: "ser devorada de un tirón un fin de semana",
      act2ReceiptHeader: "CRÍTICA: 92% | AUDIENCIA: 38%",
      act2ReceiptSubtext: "Recibo de realidad frente al algoritmo",
      act2HookTrapNarration:
        "Es el clásico piloto trampa para engancharte al algoritmo antes de desinflarse por completo en el episodio tres.",
      act2HookTrapCard: "PILOTO TRAMPA ACTIVADO.",
      act3MockDialogue: (title) =>
        `Me imagino la sala de guionistas de ${title} tal cual: —Oye, que esta historia da para tres episodios y nos piden ocho. —Mete cuatro capítulos de gente caminando por el bosque hablando en acertijos. —¿Y la trama principal? —Que avance en los últimos dos minutos. Siguiente.`,
      act3BenchmarkLine:
        "Si la pones al lado de referentes televisivos como Breaking Bad, Chernobyl o las primeras temporadas de Juego de Tronos, te dan ganas de llorar.",
      act5MemeOverlay: "NO ES RELLENO, ES LORE",
      trollScore: "Nivel de relleno legendario, empatado con un anuncio de tres horas",
      trollVerdict:
        "Presupuesto de superproducción quemado en diálogos de ascensor y giros que se ven venir desde Marte.",
    };
  }
  return {
    mediaType,
    singular: "película",
    article: "esta película",
    verbAction: "aguantar",
    titleCardSubtext: "Autopsia cinematográfica sin anestesia",
    coldOpenFable: (title) =>
      `Érase una vez un espectador inocente llamado Timmy. Timmy pagó diez pavos por la entrada de ${title} después de ver un tráiler épico, convencido de que iba a presenciar historia del cine. —Oye, ejecutivo de Hollywood, ¿dónde está el guion? —No hace falta, Timmy, ponle otro rayo azul al cielo.`,
    act1ExitPenalty: "reclamar dos horas de su vida",
    act2HypeAction: "hacía cola en el cine el viernes del estreno",
    act2PremiseAction: "ser disfrutada en pantalla grande con palomitas",
    act2ReceiptHeader: "TAQUILLA PROMETIDA VS NOTA REAL: 3.9",
    act2ReceiptSubtext: "Recibo de realidad tras salir del cine",
    act2HookTrapNarration:
      "Es el anzuelo clásico del primer acto para que ya hayas pagado la entrada cuando el guion decide estrellarse contra un muro.",
    act2HookTrapCard: "ENTRADA YA PAGADA.",
    act3MockDialogue: (title) =>
      `Me imagino el despacho de los productores de ${title} tal cual: —Oye, que el segundo acto no tiene sentido ninguno. —Corta cada plano cada medio segundo y sube la música épica al máximo. —¿Y el villano? —Que grite mucho mientras explica su plan. Siguiente.`,
    act3BenchmarkLine:
      "Si la comparas con referentes del cine como El Señor de los Anillos, Mad Max o Blade Runner hechos con oficio de verdad, te dan ganas de llorar.",
    act5MemeOverlay: "NO ES UN FALLO, ES CINE",
    trollScore: "Nivel de humo en cartelera, empatado con un tráiler en bucle",
    trollVerdict:
      "Un tráiler glorioso pegado con celo a dos horas de conveniencias narrativas y humo en pantalla gigante.",
  };
}

function normalizeClause(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

function buildDeterministicActs(
  dossier: ResearchDossier,
  _style: MuzskaStyleDNA,
): {
  acts: ActBlueprint[];
  formatMode: FormatMode;
  polarity: Polarity;
  trollScore: { score: string; verdictLine: string };
} {
  const { title, mediaType, facts, flaws, controversies, memes, footageQueries } = dossier;
  const redeemingQualities = dossier.redeemingQualities ?? [];
  const bosses = dossier.bossesOrCharacters ?? [];
  const mechanics = dossier.mechanics ?? [];
  const { formatMode, polarity } = routeFormatAndPolarity(dossier);
  const isPraiseEssay = polarity === "praise";
  const primarySourceUrl = dossier.sources[0]?.url;
  const validHttpSourceUrl = dossier.sources.find((s) => /^https?:\/\//i.test(s.url))?.url;
  const essayDiagramSpec: DiagramSpec | undefined =
    formatMode === "essay" && dossier.metacriticScore !== undefined && validHttpSourceUrl
      ? dossier.userScore !== undefined
        ? {
            kind: "comparison-bar",
            title: `${title} — Recepción verificada (escala 0–100)`,
            labels: ["Metacritic (Prensa)", "Usuarios (×10)", "Umbral Ensayo"],
            values: [dossier.metacriticScore, Number((dossier.userScore * 10).toFixed(1)), 85],
            sourceUrl: validHttpSourceUrl,
          }
        : {
            kind: "comparison-bar",
            title: `${title} — Nota verificada vs umbral ensayo`,
            labels: [`${title} (Metacritic)`, "Umbral Ensayo"],
            values: [dossier.metacriticScore, 85],
            sourceUrl: validHttpSourceUrl,
          }
      : undefined;
  const media = getMediaProfile(mediaType);

  const entityRef = bosses[0] ?? (mediaType === "videogame" ? "el primer jefe" : "el protagonista");
  const mechRef =
    mechanics[0] ?? (mediaType === "videogame" ? "el sistema central" : "el ritmo central");

  const verifiedReceiptHeader =
    dossier.metacriticScore !== undefined
      ? `METACRITIC: ${dossier.metacriticScore}/100${dossier.userScore !== undefined ? ` | USUARIOS: ${dossier.userScore}` : ""}`
      : media.act2ReceiptHeader;
  const verifiedPriceHeader =
    dossier.priceUsd !== undefined
      ? `PRECIO VERIFICADO: $${dossier.priceUsd.toFixed(2)}`
      : dossier.releaseYear !== undefined
        ? `${title.toUpperCase()} (${dossier.releaseYear})`
        : `${title.toUpperCase()} — LANZAMIENTO`;

  const factAt = (idx: number, fallback: string) => facts[idx] ?? fallback;
  const flawAt = (idx: number, fallback: string) => flaws[idx] ?? fallback;
  const contAt = (idx: number, fallback: string) => controversies[idx] ?? fallback;
  const memeAt = (idx: number, fallback: string) => memes[idx] ?? fallback;
  const redeemingAt = (idx: number, fallback: string) => redeemingQualities[idx] ?? fallback;
  const q = (idx: number) => pickAt(footageQueries, idx, `${title} ${mediaType} critique ${idx}`);

  const act1: ActBlueprint = {
    actNumber: 1,
    id: "cold-open-hook",
    title: "Cold Open Allegory & Anti-Hype Intro",
    scenes: [
      {
        narration: media.coldOpenFable(title),
        visualCue: `Metraje limpio de ${title} con piano melancólico estilo fábula clásica antes del corte seco.`,
        overlayType: "none",
        overlayText: "",
        animation: "none",
        sfxCue: "violin-sad",
        musicMood: "piano-melancholic",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: q(0),
        pacingNote: "Tono suave de cuento de hadas que prepara el latigazo cómico.",
      },
      {
        narration: isPraiseEssay
          ? `A ver, vamos a dejarnos de tonterías desde el minuto uno. ${title} es un juegazo descomunal, de esos que te cambian el baremo con ${entityRef} y ${mechRef} —pero eso no significa que no tenga cuatro manías absurdas que te sacan de quicio. ¡Bueno! Ey, hola chicos, ¿qué tal? Hoy vamos a diseccionar ${title} con bisturí.`
          : `Va a ser que no. ¡Bueno! Ey, hola chicos, ¿qué tal? Bienvenidos una vez más a Poniendo a Parir. Hoy le toca pasar por la mesa de autopsias a ${title}, ${media.article} que media internet defendía como si le pagaran comisión mientras la otra media buscaba cómo ${media.act1ExitPenalty}.`,
        visualCue: `Tarjeta negra a pantalla completa con texto blanco cortando directo a ${title}.`,
        overlayType: "punchline-card",
        overlayText: isPraiseEssay ? `${title.toUpperCase()} NO ES IMPOSIBLE.` : "VA A SER QUE NO.",
        overlaySubtext: isPraiseEssay
          ? `Ensayo sin filtro: ${title}`
          : `PONIENDO A PARIR: ${title.toUpperCase()}`,
        animation: "none",
        sfxCue: "record-scratch",
        musicMood: "synth-funk",
        emotionRef: isPraiseEssay ? "calm" : "hype",
        shortClipCandidate: true,
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: q(0),
        pacingNote: "Corte seco a negro + energía directa sin saludos artificiales.",
      },
      {
        narration: isPraiseEssay
          ? `Y ya veo venir al listillo de los comentarios diciendo: «¡Cómo te atreves a sacarle pegas a ${title} si tiene un ${dossier.metacriticScore ?? 90} en Metacritic!». Tranquilo, campeón, suelta el teclado. Justamente porque adoro lo que hace con ${entityRef} y ${mechRef}, toca hablar sin anestesia de sus luces y sus sombras.`
          : `Y ya veo venir al listillo de los comentarios con las antorchas preparadas: «¡Pero qué dices, si es una obra maestra incomprendida!». Tranquilo, campeón, suelta el teclado un segundo. Me he tragado ${title} de principio a fin. Spoiler: sale regular tirando a siniestro total.`,
        visualCue: `Recibo de comentarios reales/estilizados de YouTube pegado limpiamente sobre metraje de ${title}.`,
        overlayType: "receipt-card",
        overlayText: "COMENTARIOS DE LA COMUNIDAD",
        overlaySubtext: isPraiseEssay
          ? `«¿Cómo te atreves a criticar ${title}?»`
          : "«Es una obra maestra incomprendida, no sabes nada»",
        overlayBadge: "RECIBO #1",
        overlayTemplateId: "receipt-reveal",
        overlayEngine: "auto",
        receiptSourceUrl: primarySourceUrl,
        animation: "pop",
        sfxCue: "vine-boom",
        musicMood: "swing-jazz",
        emotionRef: "sarcastic",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: q(1),
        pacingNote: "Desarme preventivo del hater con recibo en pantalla.",
      },
      {
        narration: `Y mira que me jode, ¿eh? Porque si ${title} fuera una basura honesta de cinco pavos me echo unas risas con mis colegas y a dormir tan pancho. Pero no, macho: aquí tienes cosas genuinamente brutales pegadas con mocos a decisiones que no tienen ni pies ni cabeza.`,
        visualCue: `Metraje crudo y limpio de ${title} sin popups dejando respirar la imagen.`,
        overlayType: "none",
        overlayText: "",
        animation: "none",
        sfxCue: "smash-cut-whoosh",
        musicMood: "swing-jazz",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: q(2),
        pacingNote: "Honestidad directa sobre metraje limpio.",
      },
      {
        narration: `Es que te juro que cada vez que intento defender ${title} me acuerdo de lo que prometieron en los anuncios y me sube la tensión. En fin. Vamos al lío de una vez: ¿qué cojones nos vendieron aquí?`,
        visualCue: `Tarjeta negra limpia con "BUENO..." y silencio seco antes del capítulo 1.`,
        overlayType: "punchline-card",
        overlayText: "BUENO...",
        overlaySubtext: "¿Qué nos vendieron exactamente?",
        animation: "none",
        sfxCue: "crickets-deadpan",
        musicMood: "dead-air",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: q(3),
        pacingNote: "Silencio muerto deliberado antes de abrir el bloque 1.",
      },
    ],
  };

  const act2: ActBlueprint = {
    actNumber: 2,
    id: "hype-vs-reality",
    title: "1 — El Humo: Marketing vs Realidad",
    scenes: [
      {
        narration: `Uno: el humo. Rebobina hasta la promoción de ${title}, cuando los tráilers reventaban los altavoces y medio planeta ${media.act2HypeAction}. Marketing de diez, ejecución de lunes a las ocho de la mañana. Te lo vendían como si fuese a curar la calvicie y quitarte las multas.`,
        visualCue: `Banner numerado estilo stencil "1 — EL HUMO" sobre el tráiler épico de ${title}.`,
        overlayType: "chapter-banner",
        overlayText: "1 — EL HUMO",
        overlaySubtext: "Marketing de diez, ejecución de lunes",
        animation: "none",
        sfxCue: "dramatic-choir-hit",
        musicMood: "epic-brass",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: q(0),
        pacingNote: "Voz mock-PR solemne con metales épicos de tráiler.",
      },
      {
        narration: isPraiseEssay
          ? `Y claro, uno entra pensando que ya lo ha visto todo. ${factAt(0, `${title} llegó con una ambición artística tremenda.`)} Cuando ves cómo encaja ${mechRef} con ${entityRef}, entiendes por qué la gente perdió la cabeza... aunque el primer susto te pone a sudar tinta.`
          : `Y claro, uno pica como un pardillo. ${factAt(0, `${title} prometió marcar una época con una ambición desmedida.`)} Sobre el papel sonaba de escándalo, pidiendo a gritos ${media.act2PremiseAction}. En realidad, en cuanto apagas el tráiler y entras en el producto final... te comes un mojón como un piano.`,
        visualCue: `Corte brusco a música de salsa irónica sobre el momento más cutre de ${title}.`,
        overlayType: "none",
        overlayText: "",
        animation: "none",
        sfxCue: "record-scratch",
        musicMood: "salsa-ironic",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: q(4),
        pacingNote: "Latigazo musical de épica orquestal a salsa tropical irónica.",
      },
      {
        narration: `Ahí te sacude la realidad en toda la jeta. ${factAt(1, `La producción de ${title} arrastró recortes visibles y decisiones partidas en dos.`)} —Oye, equipo A, ¿os habéis coordinado con el equipo B? —¿Qué equipo B? Pues eso mismo, chaval: ni un triste grupo de WhatsApp.`,
        visualCue: `Recorte limpio de zoom sobre inconsistencias visuales evidentes en ${title}.`,
        overlayType: "sarcastic-popup",
        overlayText: "¿QUÉ EQUIPO B?",
        overlaySubtext: "Comunicación interna bajo cero",
        animation: "pop",
        sfxCue: "vine-boom",
        musicMood: "salsa-ironic",
        transitionIn: "zoom-cut",
        visualEffect: "none",
        bRollQuery: q(4),
        pacingNote: "Mock-dialogue rápido manteniendo la salsa irónica debajo.",
      },
      {
        narration: `Y flipa con la tormenta que estalló desde el día uno: ${contAt(0, `El contraste brutal entre los adelantos de ${title} y el producto final.`)} Cada vez que alguien señalaba un recorte descarado, salía un señor con corbata jurando que era «visión creativa». Claro que sí, campeón, visión creativa con presbicia.`,
        visualCue: `Recibo verificado de lanzamiento contrastado sobre el metraje de ${title}.`,
        overlayType: "receipt-card",
        overlayText: verifiedPriceHeader,
        overlaySubtext: "Visión creativa™ frente a la realidad del estreno",
        overlayBadge: "DATO VERIFICADO",
        receiptSourceUrl: primarySourceUrl,
        animation: "none",
        sfxCue: "cash-register",
        musicMood: "swing-jazz",
        emotionRef: "sarcastic",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: q(1),
        pacingNote: "Prueba verificada con sarcasmo seco.",
      },
      {
        narration: isPraiseEssay
          ? `En la prensa especializada el consenso fue rotundo${dossier.metacriticScore !== undefined ? ` con un ${dossier.metacriticScore} sobre cien en Metacritic` : ""}. ${contAt(2, `El debate real no es si ${title} es bueno, sino qué decisiones técnicas o de diseño envejecieron peor.`)} Y ahí es donde toca mirar con lupa. Pues nada. Al lío.`
          : `Mientras tanto, cierta prensa especializada repartía dieces como si caducaran el martes. ${contAt(2, "La brecha abismal entre notas infladas y la experiencia real de la audiencia.")} Te juro que lees algunas críticas y te preguntas si a esa gente le mandaron el producto del universo paralelo. Pues nada. Fenomenal.`,
        visualCue:
          "Tarjeta de recibo Metacritic/crítica pegada limpiamente sobre el metraje con silencio seco.",
        overlayType: "receipt-card",
        overlayText: verifiedReceiptHeader,
        overlaySubtext: media.act2ReceiptSubtext,
        overlayBadge: "PRUEBA #2",
        overlayTemplateId: isPraiseEssay ? "essay-timeline" : "receipt-reveal",
        overlayEngine: "auto",
        receiptSourceUrl: primarySourceUrl,
        ...(essayDiagramSpec ? { diagramSpec: essayDiagramSpec } : {}),
        animation: "none",
        sfxCue: "crickets-deadpan",
        musicMood: "dead-air",
        emotionRef: "deadpan",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: q(7),
        pacingNote: "Corte a dead-air total para rematar con 4 palabras secas.",
      },
      {
        narration: `Lo más retorcido es que durante media hora ${title} casi te la cuela. Saca sus dos planos bonitos, suena una música maja y dices: oye, igual internet exageraba y esto mola. ¡Qué inocencia, criatura! ${media.act2HookTrapNarration}`,
        visualCue: `Tarjeta negra limpia con remate seco tras el metraje inicial de ${title}.`,
        overlayType: "punchline-card",
        overlayText: media.act2HookTrapCard,
        overlaySubtext: "Caíste en la trampa, Timmy",
        animation: "none",
        sfxCue: "metal-gear-alert",
        musicMood: "chiptune-arcade",
        aceStepPrompt: "short ironic retro brass sting, stereo, 4 seconds",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: q(0),
        pacingNote: "Callback temprano a Timmy del Acto 1.",
      },
      {
        narration:
          "Porque en cuanto pasas ese escaparate pintón, el decorado de cartón piedra se cae a cachos con estrépito. Tranquilos, que la cosa todavía puede empeorar. Venga, abramos el capó de una vez.",
        visualCue: "Metraje limpio en transición seca hacia el capítulo 2.",
        overlayType: "none",
        overlayText: "",
        animation: "none",
        sfxCue: "smash-cut-whoosh",
        musicMood: "synth-funk",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: q(1),
        pacingNote: "Transición rápida sin relleno.",
      },
    ],
  };

  const act3: ActBlueprint = {
    actNumber: 3,
    id: "core-dissection",
    title: "2 — El Núcleo: Mecánicas, Trama y Costuras",
    scenes: [
      {
        narration: `Dos: el núcleo. Si los cimientos de ${title} están podridos, da igual cuántos fuegos artificiales le pegues encima. Y el primer bofetón te cae sin avisar: ${flawAt(0, `Un problema estructural en ${title} que confunde cantidad con calidad.`)}`,
        visualCue: `Banner numerado estilo stencil "2 — EL NÚCLEO" sobre plano central limpio de ${title}.`,
        overlayType: "chapter-banner",
        overlayText: "2 — EL NÚCLEO",
        overlaySubtext: "Dónde se parte el juguete",
        animation: "none",
        sfxCue: "dramatic-choir-hit",
        musicMood: "swing-jazz",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: q(1),
        pacingNote: "Golpe seco de entrada al análisis serio.",
      },
      {
        narration: media.act3MockDialogue(title),
        visualCue: `Metraje crudo de ${title} en cortes secos siguiendo cada turno del diálogo.`,
        overlayType: "none",
        overlayText: "",
        animation: "none",
        sfxCue: "vine-boom",
        musicMood: "salsa-ironic",
        shortClipCandidate: true,
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: q(2),
        pacingNote: "Ritmo ágil de sketch entre dos voces imaginarias.",
      },
      {
        narration: `Pero espera, que hay más. ${factAt(2, "Su enfoque intenta contentar a públicos opuestos y acaba frustrando a todos.")} Cuando quieres contentar a todo el planeta a la vez, cocinas una paella con chorizo, piña y crema de avellanas: ingredientes famosos, resultado ilegal en diecisiete comunidades autónomas.`,
        visualCue: `Metraje limpio de ${title} con texto blanco conciso de remate culinario.`,
        overlayType: "sarcastic-popup",
        overlayText: "PAELLA CON PIÑA Y NOCILLA",
        overlaySubtext: "Diseño por comité 101",
        animation: "pop",
        sfxCue: "record-scratch",
        musicMood: "swing-jazz",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: q(2),
        pacingNote: "Analogía culinaria absurda con corte rápido.",
      },
      {
        narration: `Seguimos escarbando y nos estampamos contra el segundo pilar agrietado: ${flawAt(1, "Decisiones internas erráticas que rompen la credibilidad del conjunto.")} Hay momentos en los que notas que ${title} no quiere que te lo pases bien, quiere entrenarte para sobrevivir a una mudanza en agosto sin ascensor.`,
        visualCue:
          "Metraje en blanco y negro suave con zoom lento dramático sobre el fallo en pantalla.",
        overlayType: "none",
        overlayText: "",
        animation: "none",
        sfxCue: "violin-sad",
        musicMood: "piano-melancholic",
        transitionIn: "hard-cut",
        visualEffect: "bw-zoom",
        bRollQuery: q(2),
        pacingNote: "Énfasis trágico-cómico en blanco y negro sobre música triste.",
      },
      {
        narration: `Y para rematar la faena entra sin llamar el tercer invitado indeseable: ${flawAt(2, "Una puesta en escena que boicotea los momentos clave.")} Te juro que cada vez que pasa esto, en algún rincón del planeta un veterano del oficio apaga la luz del estudio y se abre una tienda de alpargatas.`,
        visualCue: `Barras laterales retro "VIEJUNO VISION" enmarcando una comparación clásica de ${title}.`,
        overlayType: "vision-sidebar",
        overlayText: "VIEJUNO VISION",
        overlaySubtext: "Fundamentos clásicos: 404",
        overlayTemplateId: "ps2-gag",
        overlayEngine: "auto",
        animation: "none",
        sfxCue: "metal-gear-alert",
        musicMood: "chiptune-arcade",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: q(3),
        pacingNote: "Guiño icónico *VISION de Muzska89.",
      },
      {
        narration: `Luego tienes el reciclaje sin vergüenza ninguna. ${flawAt(3, "Reciclaje descarado de situaciones y giros repetidos.")} Te lo plantan con música solemne como si fuese un hito histórico y tú estás en el sofá gritando: ¡eh, colega, que esto ya me lo colaste hace cuarenta minutos con filtro azul!`,
        visualCue: `Zoom rápido a prueba visual de reciclaje en ${title}.`,
        overlayType: "receipt-card",
        overlayText: "CTRL+C -> CTRL+V",
        overlaySubtext: "Mismo diseño, distinto filtro azul",
        overlayBadge: "RECIBO #3",
        overlayTemplateId: "callout-arrow",
        overlayEngine: "auto",
        animation: "none",
        sfxCue: "record-scratch",
        musicMood: "salsa-ironic",
        transitionIn: "zoom-cut",
        visualEffect: "none",
        bRollQuery: q(3),
        pacingNote: "Indignación juguetona con recibo comparativo.",
      },
      {
        narration: `Y la coherencia interna, ¿dónde se metió? ${factAt(3, "La audiencia recopiló decenas de contradicciones imposibles de justificar.")} Te pasas media obra aprendiendo sus reglas y de golpe las reglas se cogen la baja y se van de vacaciones a Benidorm sin dejar nota en la nevera. Maravilloso.`,
        visualCue: `Metraje limpio de ${title} dejando que el chiste verbal haga el trabajo.`,
        overlayType: "none",
        overlayText: "",
        animation: "none",
        sfxCue: "cash-register",
        musicMood: "swing-jazz",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: q(5),
        pacingNote: "Giro absurdo castizo, ritmo vivo.",
      },
      {
        narration: `¿Y el ritmo? Directo a la hoguera: ${flawAt(4, "Tramos estirados artificialmente para inflar el contador de duración.")} Estirar la duración a base de relleno no lo hace más épico, macho; nadie presume en una cena de que una visita al dentista durase catorce horas seguidas.`,
        visualCue: `Tarjeta negra a pantalla completa "CASI ME QUEDO DORMIDO" con silencio muerto.`,
        overlayType: "punchline-card",
        overlayText: "CASI ME QUEDO DORMIDO",
        overlaySubtext: "Catorce horas de dentista",
        animation: "none",
        sfxCue: "crickets-deadpan",
        musicMood: "dead-air",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: q(4),
        pacingNote: "Pausa cómica total con tarjeta negra clásica.",
      },
      {
        narration: `${media.act3BenchmarkLine} Nadie pedía reinventar la rueda, colega; bastaba con no ponerle ruedas cuadradas al coche y llamarlo innovación disruptiva.`,
        visualCue: "Metraje limpio en corte seco hacia el bloque de clímax.",
        overlayType: "none",
        overlayText: "",
        animation: "none",
        sfxCue: "smash-cut-whoosh",
        musicMood: "synth-funk",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: q(5),
        pacingNote: "Cierre sólido del núcleo analítico.",
      },
    ],
  };

  const act4: ActBlueprint = {
    actNumber: 4,
    id: "absurdity-rant-peak",
    title: "3 — El Despropósito: Clímax y Pitido",
    scenes: [
      {
        narration: isPraiseEssay
          ? `Tres: el punto donde pierdes la paciencia incluso cuando adoras ${title}. Porque sí, el ambiente es brutal, pero cuando te estrellan contra ${entityRef} con un fallo absurdo de cámara o ritmo, te hierve la sangre igual.`
          : `Tres: el despropósito absoluto. Si lo anterior os parecía grave, agarraos a la silla: el tramo cumbre de ${title} es un atentado directo contra la inteligencia humana.`,
        visualCue: `Único corte con estática breve de TV (1x) abriendo el banner "3 — EL DESPROPÓSITO".`,
        overlayType: "chapter-banner",
        overlayText: isPraiseEssay ? "3 — DONDE PIERDES LA PACIENCIA" : "3 — EL DESPROPÓSITO",
        overlaySubtext: "Aquí se nos va de las manos",
        animation: "none",
        sfxCue: "static-zap",
        musicMood: "metal-roast",
        emotionRef: "rant",
        transitionIn: "static-glitch",
        visualEffect: "none",
        bRollQuery: q(2),
        pacingNote: "Único separador static-glitch de todo el vídeo (regla Bloodborne 1/20).",
      },
      {
        narration: `¿PERO QUÉ ME ESTÁS CONTANDO?! Explícame, alma de cántaro, cómo tras horas de preparación el momento clave de ${title} se resuelve con semejante chapuza. ${contAt(1, "El debate interminable sobre si esta locura es arte incomprendido o un tropezón colosal.")} Esto es para arrancarse los ojos con una cuchara oxidada.`,
        visualCue: `Metraje crudo de ${title} con zoom-cut seco al momento más absurdo (sin tintes falsos).`,
        overlayType: "none",
        overlayText: "",
        animation: "none",
        sfxCue: "dramatic-choir-hit",
        musicMood: "metal-roast",
        transitionIn: "zoom-cut",
        visualEffect: "none",
        bRollQuery: q(2),
        pacingNote: "Crescendo vocal natural sobre guitarra pesada.",
      },
      {
        narration:
          "A la primera cagada todavía doy el beneficio de la duda. A la segunda arqueo la ceja hasta tocarme la nuca. Pero a la tercera burrada seguida en cinco minutos solo puedo gritar: ¡QUÉ HIJOS DE...! Es que me dan ganas de cerrar el chiringuito y criar palomas.",
        visualCue: `Tarjeta negra con slam blanco "QUE HIJOS DE &%=$" + pitido de censura real 1 kHz solo audio.`,
        overlayType: "punchline-card",
        overlayText: "QUE HIJOS DE &%=$",
        overlaySubtext: "Censura de emergencia",
        animation: "shake",
        sfxCue: "censor-beep",
        musicMood: "dead-air",
        emotionRef: "rant",
        censorBeepAtEnd: true,
        shortClipCandidate: true,
        transitionIn: "hard-cut",
        visualEffect: "shake",
        bRollQuery: q(3),
        pacingNote: "Pitido de censura solo audio (sin que el TTS diga BEEP) + silencio seco.",
      },
      {
        narration: `Y lo que más me enciende no es el fallo en sí, sino la chulería con la que ${title} te lo planta delante esperando aplausos. —Oye, ¿eso tiene sentido? —Calla y escucha los violines épicos al doscientos por cien. Mientras tanto, la lógica interna pide rescate desde el sótano.`,
        visualCue: `Tarjeta negra irónica "EFECTO DE SONIDO DE INCEPTION" sobre golpe grave.`,
        overlayType: "punchline-card",
        overlayText: "EFECTO DE SONIDO DE INCEPTION",
        overlaySubtext: "Coros al 200% no arreglan nada",
        animation: "none",
        sfxCue: "dramatic-choir-hit",
        musicMood: "epic-brass",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: q(7),
        pacingNote: "Guiño meta-SFX clásico de MGS.",
      },
      {
        narration:
          "Es que te juro que si tengo que aguantar otro minuto de esto me da un... Perdón, se me ha ido la olla. Sí, llevo diez minutos gritándole a una pantalla como un abuelo enfadado con una nube. Mi madre está orgullosísima. En fin. Qué vida esta.",
        visualCue: `Corte seco a silencio con metraje quieto de ${title} y segundo pitido solo audio.`,
        overlayType: "sarcastic-popup",
        overlayText: "MI MADRE ESTÁ ORGULLOSÍSIMA",
        overlaySubtext: "Terapia gratuita",
        animation: "none",
        sfxCue: "censor-beep",
        musicMood: "dead-air",
        emotionRef: "deadpan",
        censorBeepAtEnd: true,
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: q(3),
        pacingNote: "Autodesprecio seco con pausa larga de dead-air y pitido real.",
      },
      {
        narration:
          "Inhala hondo, exhala despacio. Ya está, ya pasó, estoy zen total. Mentira podrida, sigo encendido como una antorcha, pero al menos ya podemos pasar a reírnos con los recibos y memes de la comunidad.",
        visualCue: "Metraje limpio en transición seca hacia el bloque de memes.",
        overlayType: "none",
        overlayText: "",
        animation: "none",
        sfxCue: "smash-cut-whoosh",
        musicMood: "synth-funk",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: q(1),
        pacingNote: "Falso respiro y giro cómico hacia el acto 5.",
      },
    ],
  };

  const act5: ActBlueprint = {
    actNumber: 5,
    id: "gag-callback-montage",
    title: "4 — Memes, Recibos y Justicia",
    scenes: [
      {
        narration: `Cuatro: memes y recibos. Si algo bueno salió de ${title}, aparte de canas prematuras, es una mina de oro para el humor en internet. Abrimos el museo con el favorito de la gente: ${memeAt(0, '"Esto en el tráiler lucía de otra galaxia".')} Ni una sola mentira, chaval.`,
        visualCue: `Banner numerado "4 — MEMES Y RECIBOS" sobre ráfaga limpia de clips de ${title}.`,
        overlayType: "chapter-banner",
        overlayText: "4 — MEMES Y RECIBOS",
        overlaySubtext: "Lo mejor del naufragio",
        animation: "none",
        sfxCue: "cash-register",
        musicMood: "synth-funk",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: q(1),
        pacingNote: "Ritmo ágil de recopilatorio.",
      },
      {
        narration: `Medalla de plata en el salón de la fama: ${memeAt(1, '"No es un fallo, es vanguardia incomprendida".')} Me encanta cómo internet convierte en comedia pura todo lo que el departamento de marketing intentó barrer debajo de la alfombra con una escoba rota.`,
        visualCue: `Popup limpio estilo meme sobre un momento ridículo de ${title}.`,
        overlayType: "callback-meme",
        overlayText: media.act5MemeOverlay,
        overlaySubtext: "Sello de calidad comunitaria",
        animation: "pop",
        sfxCue: "vine-boom",
        musicMood: "salsa-ironic",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: q(1),
        pacingNote: "Entrega rápida con salsa irónica.",
      },
      {
        narration: `¿Os acordáis del pobre Timmy del minuto uno, tan ilusionado él con su compra? Pues aquí vuelve con sombrero nuevo: ${memeAt(2, '"Aguanta un poco más que luego despega".')} El clásico síndrome de Estocolmo.`,
        visualCue: "Recibo comunitario rescatando el callback de Timmy del Acto 1.",
        overlayType: "callback-meme",
        overlayText: "POBRE TIMMY (CALLBACK)",
        overlaySubtext: "Síndrome de Estocolmo oficial",
        animation: "none",
        sfxCue: "record-scratch",
        musicMood: "swing-jazz",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: q(0),
        pacingNote: "Detonación del callback de la fábula del Acto 1.",
      },
      {
        narration: `Y cerrando el podio legendario: ${memeAt(3, `"El verdadero rival de ${title} estaba detrás de las cámaras".`)} Hablando en serio, leer hilos y montajes sobre ${title} me regaló diez veces más carcajadas limpias que la propia obra. Eso sí que es amortizar el tiempo.`,
        visualCue: `Recibo de comentarios de la comunidad pegado sobre metraje limpio de ${title}.`,
        overlayType: "receipt-card",
        overlayText: "MEMES > PRODUCTO FINAL",
        overlaySubtext: "Hilos de la comunidad: 10/10",
        overlayBadge: "RECIBO #4",
        animation: "none",
        sfxCue: "cash-register",
        musicMood: "chiptune-arcade",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: q(7),
        pacingNote: "Energía festiva y sarcástica.",
      },
      {
        narration: `A ver, que no todo es quemar contenedores. Hay que decirlo con la mano en el pecho: ${redeemingAt(0, `La atmósfera y la música de ${title} molan un huevo y tienen personalidad de verdad.`)} ${redeemingAt(1, "Cuando deja de sabotearse, ves la obra brutal que pudo haber sido.")} Ya está, ya lo he dicho. Ahora al veredicto.`,
        visualCue: `Plano atmosférico limpio de ${title} con piano melancólico sincero.`,
        overlayType: "none",
        overlayText: "",
        animation: "none",
        sfxCue: "violin-sad",
        musicMood: "piano-melancholic",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: q(6),
        pacingNote: "Pivote sincero con piano solista (sello real de Muzska89).",
      },
    ],
  };

  const act6: ActBlueprint = {
    actNumber: 6,
    id: "verdict-troll-score",
    title: "5 — Veredicto y Nivel de Imparible",
    scenes: [
      {
        narration: `Cinco: el veredicto. Vale, ya, baja la escopeta. Vamos a ponernos serios treinta segundos. ¿Es ${title} una mierda pinchada en un palo? No, seamos claros, hay crímenes bastante peores ahí fuera. Sin embargo, es manual de texto de cómo destrozar una gran idea a base de prisas.`,
        visualCue: `Banner numerado "5 — VEREDICTO" sobre metraje limpio de ${title}.`,
        overlayType: "chapter-banner",
        overlayText: "5 — VEREDICTO",
        overlaySubtext: "Baja la escopeta, vamos al grano",
        animation: "none",
        sfxCue: "dramatic-choir-hit",
        musicMood: "piano-melancholic",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: q(7),
        pacingNote: "Cambio seco a honestidad directa.",
      },
      {
        narration:
          "Si ya eres fan incondicional y te da igual perdonarle las costuras porque te flipa su universo, seguro que le rascas unos cuantos ratos majos entre resoplido y resoplido. En cambio, si valoras tu tiempo libre y quieres algo redondo, corre y no mires atrás.",
        visualCue: `Metraje limpio de ${title} sin distracciones visuales.`,
        overlayType: "none",
        overlayText: "",
        animation: "none",
        sfxCue: "metal-gear-alert",
        musicMood: "swing-jazz",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: q(7),
        pacingNote: "Directo al grano, sin rodeos.",
      },
      {
        narration:
          "Balance rápido sin paños calientes: arranque sugerente, marketing desbocado, núcleo lleno de baches, clímax digno de estudio clínico y una comunidad que lo salvó a base de humor. Un coche viejo al que se le cae el parachoques en la segunda curva.",
        visualCue: `Cortes secos recorriendo momentos clave de ${title}.`,
        overlayType: "none",
        overlayText: "",
        animation: "none",
        sfxCue: "smash-cut-whoosh",
        musicMood: "synth-funk",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: q(4),
        pacingNote: "Síntesis rápida y afilada sin clichés.",
      },
      {
        narration: `Así que si me preguntáis dónde queda ${title} en mi clasificación científica e inapelable: ${media.trollScore}. Sin numeritos absurdos. Un homenaje justo a los tres momentos inspirados que sobrevivieron al caos y al festín de carcajadas involuntarias.`,
        visualCue:
          "Tarjeta negra limpia a pantalla completa con la categoría irónica (cero gráficas numéricas).",
        overlayType: "punchline-card",
        overlayText: media.trollScore.toUpperCase(),
        overlaySubtext: media.trollVerdict,
        overlayTemplateId: "scorecard-stamp",
        overlayEngine: "auto",
        animation: "none",
        sfxCue: "vine-boom",
        musicMood: "dead-air",
        shortClipCandidate: true,
        aceStepPrompt: "deadpan comedic tuba and snare outro sting, stereo, 4 seconds",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: q(7),
        pacingNote: "Entrega seca sobre tarjeta negra y silencio muerto.",
      },
      {
        narration: `Y hasta aquí este Poniendo a Parir dedicado a ${title}. Dejad abajo si pensáis que he sido demasiado blando o si venís a por mí con antorchas. No os fiéis jamás del primer tráiler, y cuidaos mucho, Timmy incluido. ¡Chao!`,
        visualCue: "Tarjeta final limpia con música funk/chiptune animada de despedida.",
        overlayType: "title-card",
        overlayText: "PONIENDO A PARIR",
        overlaySubtext: `Fin de la autopsia: ${title}`,
        animation: "none",
        sfxCue: "smash-cut-whoosh",
        musicMood: "chiptune-arcade",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: q(0),
        pacingNote: "Outro clásico enérgico con guiño final a Timmy.",
      },
    ],
  };

  return {
    acts: [act1, act2, act3, act4, act5, act6],
    formatMode,
    polarity,
    trollScore: {
      score: isPraiseEssay
        ? `Obra maestra con cuatro manías: ${title} merece cada hora`
        : media.trollScore,
      verdictLine: isPraiseEssay
        ? `Pese a sus tropiezos puntuales, ${title} brilla por mérito propio gracias a ${mechRef} y ${entityRef}.`
        : media.trollVerdict,
    },
  };
}

interface ExpansionBeatDef {
  actIndex: number;
  build: (ctx: {
    title: string;
    media: MediaProfile;
    flaw: string;
    fact: string;
    redeeming: string;
    sfx: string;
    query: string;
  }) => SceneBlueprint;
}

/**
 * 20 distinct, MediaType-aware empirical Muzska89 beats:
 * clean hard-cuts, evidence receipts, *VISION sidebars, punchline cards, and genre-switching musicMoods.
 */
const EXPANSION_BEATS: ExpansionBeatDef[] = [
  {
    actIndex: 1,
    build: ({ title, sfx, query }) => ({
      narration: `Comparas las imágenes promocionales de ${title} con lo que ves en pantalla y parece un anuncio de hamburguesas: en la foto brilla como oro puro y en la bandeja llega aplastada y tibia. Por si fuera poco, todavía hay quien jura que el acabado prometido era secundario.`,
      visualCue: `Recibo comparativo entre imagen promocional y metraje real de ${title}.`,
      overlayType: "receipt-card",
      overlayText: "EFECTO HAMBURGUESA",
      overlaySubtext: "Foto del cartel vs producto real",
      overlayBadge: "COMPARATIVA",
      animation: "none",
      sfxCue: sfx,
      musicMood: "salsa-ironic",
      transitionIn: "hard-cut",
      visualEffect: "none",
      bRollQuery: query,
      pacingNote: "Contraste visual rápido con tono seco.",
    }),
  },
  {
    actIndex: 2,
    build: ({ title, media, sfx, query }) => {
      if (media.mediaType === "videogame") {
        return {
          narration: `Hablemos de geografía en ${title}, porque aquí los planos los dibujó alguien tras cuatro cafés dobles sin dormir. Pasas de una zona a otra sin lógica ninguna, como si hubiesen cosido escenarios sueltos con celo transparente esperando que nadie mirase hacia arriba. Pues vaya.`,
          visualCue: `Metraje limpio de transición de escenarios imposibles en ${title}.`,
          overlayType: "sarcastic-popup",
          overlayText: "ARQUITECTURA IMPOSIBLE",
          overlaySubtext: "Pegado con celo transparente",
          animation: "pop",
          sfxCue: sfx,
          musicMood: "swing-jazz",
          transitionIn: "hard-cut",
          visualEffect: "none",
          bRollQuery: query,
          pacingNote: "Ritmo ágil con indignación juguetona.",
        };
      }
      if (media.mediaType === "series") {
        return {
          narration: `Hablemos de las líneas temporales de ${title}, porque aquí la escaleta la ordenó alguien tras cuatro cafés dobles sin dormir. Saltas entre épocas sin aviso ni brújula, obligándote a sacar una pizarra con chinchetas solo para saber en qué año ocurre cada escena. Pues vaya.`,
          visualCue: `Metraje limpio de saltos temporales confusos en ${title}.`,
          overlayType: "sarcastic-popup",
          overlayText: "LÍNEA TEMPORAL IMPOSIBLE",
          overlaySubtext: "Hace falta brújula y mapa",
          animation: "pop",
          sfxCue: sfx,
          musicMood: "swing-jazz",
          transitionIn: "hard-cut",
          visualEffect: "none",
          bRollQuery: query,
          pacingNote: "Ritmo ágil con indignación juguetona.",
        };
      }
      return {
        narration: `Hablemos del montaje y la geografía de ${title}, porque aquí las transiciones las pegó alguien con prisas de madrugada. Los personajes se teletransportan entre ciudades en medio minuto sin explicación, cargándose cualquier sensación de viaje o peligro real. Pues vaya.`,
        visualCue: `Metraje limpio de saltos imposibles entre planos en ${title}.`,
        overlayType: "sarcastic-popup",
        overlayText: "MONTAJE CON TELETRANSPORTE",
        overlaySubtext: "Geografía opcional en el guion",
        animation: "pop",
        sfxCue: sfx,
        musicMood: "swing-jazz",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: query,
        pacingNote: "Ritmo ágil con indignación juguetona.",
      };
    },
  },
  {
    actIndex: 2,
    build: ({ title, media, flaw, sfx, query }) => {
      if (media.mediaType === "videogame") {
        return {
          narration: `Otro drama diario que te saca de quicio: ${flaw} Navegar por sus opciones y avisos resulta tan amable como hacer la declaración de la renta a oscuras con un bolígrafo sin tinta. —Oye, ¿dónde está el botón de confirmar? —Escondido en el cuarto submenú, chaval.`,
          visualCue: `Zoom limpio sobre los menús farragosos de ${title}.`,
          overlayType: "sarcastic-popup",
          overlayText: "UX DE HACIENDA EN AGOSTO",
          overlaySubtext: "Seis clics para lo básico",
          animation: "none",
          sfxCue: sfx,
          musicMood: "chiptune-arcade",
          transitionIn: "zoom-cut",
          visualEffect: "none",
          bRollQuery: query,
          pacingNote: "Sarcasmo cotidiano español con mini diálogo.",
        };
      }
      if (media.mediaType === "series") {
        return {
          narration: `Otro vicio imperdonable de la tele moderna que machaca a ${title}: ${flaw} Estirar una historia de tres capítulos hasta ocho horas por contrato convierte cada episodio intermedio en una sala de espera sin revistas. Menos mal que el botón de saltar existe.`,
          visualCue: `Metraje lento limpio de ${title} dejando que el contraste haga el chiste.`,
          overlayType: "sarcastic-popup",
          overlayText: "OCHO HORAS PARA UNA PELÍCULA",
          overlaySubtext: "Relleno estirado por contrato",
          animation: "none",
          sfxCue: sfx,
          musicMood: "piano-melancholic",
          transitionIn: "hard-cut",
          visualEffect: "none",
          bRollQuery: query,
          pacingNote: "Sarcasmo cotidiano español.",
        };
      }
      return {
        narration: `Otro mal endémico de las superproducciones que arrastra ${title}: ${flaw} Inflar el metraje más allá de las dos horas cuando la historia se queda sin gasolina a los cuarenta minutos convierte la butaca en una prueba olímpica. Una tijera a tiempo habría hecho milagros.`,
        visualCue: `Metraje limpio de ${title} con remate conciso.`,
        overlayType: "sarcastic-popup",
        overlayText: "METRAJE INFLADO SIN GASOLINA",
        overlaySubtext: "Tijera perdida en montaje",
        animation: "none",
        sfxCue: sfx,
        musicMood: "piano-melancholic",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: query,
        pacingNote: "Sarcasmo cotidiano español.",
      };
    },
  },
  {
    actIndex: 2,
    build: ({ title, media, sfx, query }) => {
      if (media.mediaType === "videogame") {
        return {
          narration: `Y cuando crees que ya le has cogido el truco a ${title}, la física y la inteligencia artificial deciden improvisar por su cuenta. Reacciones absurdas y trayectorias que desafían a Isaac Newton como un teatro de marionetas con los hilos enredados. Bravo, aplausos lentos.`,
          visualCue: `Metraje limpio en repetición seca de un fallo de IA o física en ${title}.`,
          overlayType: "sarcastic-popup",
          overlayText: "NEWTON PIDE EXPLICACIONES",
          overlaySubtext: "Física experimental sin licencia",
          animation: "pop",
          sfxCue: sfx,
          musicMood: "salsa-ironic",
          transitionIn: "hard-cut",
          visualEffect: "none",
          bRollQuery: query,
          pacingNote: "Aplausos irónicos y corte seco.",
        };
      }
      if (media.mediaType === "series") {
        return {
          narration: `Y cuando crees que por fin pillas las motivaciones en ${title}, el guion improvisa sobre la marcha. Personajes que olvidan sus propios juramentos de un episodio a otro y planes tácticos de marioneta con los hilos enredados. Bravo, aplausos lentos.`,
          visualCue: `Metraje limpio de una decisión absurda de personaje en ${title}.`,
          overlayType: "sarcastic-popup",
          overlayText: "AMNESIA DE GUIONISTAS",
          overlaySubtext: "Motivaciones a la carta",
          animation: "pop",
          sfxCue: sfx,
          musicMood: "salsa-ironic",
          transitionIn: "hard-cut",
          visualEffect: "none",
          bRollQuery: query,
          pacingNote: "Aplausos irónicos y corte seco.",
        };
      }
      return {
        narration: `Y cuando crees que el tercer acto de ${title} va a sorprenderte, saca el manual cutre del cine comercial: rayo gigante al cielo, ejército genérico de CGI y coreografías oscuras donde no distingues un puñetazo de un estornudo. Bravo, aplausos lentos.`,
        visualCue: `Metraje limpio de clímax saturado de efectos digitales en ${title}.`,
        overlayType: "sarcastic-popup",
        overlayText: "RAYO AL CIELO EN EL CLÍMAX",
        overlaySubtext: "Manual del blockbuster genérico",
        animation: "pop",
        sfxCue: sfx,
        musicMood: "salsa-ironic",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: query,
        pacingNote: "Aplausos irónicos y corte seco.",
      };
    },
  },
  {
    actIndex: 2,
    build: ({ title, sfx, query }) => ({
      narration: `Mira cómo ${title} gestiona sus momentos grandes: en lugar de darte tres secuencias inolvidables bien afinadas, te suelta doce copias descafeinadas del mismo molde. Cantidad industrial frente a cariño de verdad. Así no hay quien remonte, macho.`,
      visualCue: `Metraje limpio de apariciones repetidas en ${title}.`,
      overlayType: "none",
      overlayText: "",
      animation: "none",
      sfxCue: sfx,
      musicMood: "swing-jazz",
      transitionIn: "hard-cut",
      visualEffect: "none",
      bRollQuery: query,
      pacingNote: "Directo, sin prosa académica.",
    }),
  },
  {
    actIndex: 3,
    build: ({ title, media, sfx, query }) => {
      if (media.mediaType === "videogame") {
        return {
          narration: `Y ojo con la moda asquerosa de la industria actual alrededor de ${title}: sacar parches gigantescos el primer día y prometer que dentro de seis meses quedará fino. Qué maravilla pagar precio completo para hacer de becario de pruebas gratis.`,
          visualCue: `Recibo sobre el estado de lanzamiento y actualizaciones de ${title}.`,
          overlayType: "receipt-card",
          overlayText: "ACTUALIZACIÓN DE LANZAMIENTO",
          overlaySubtext: "Parches de día uno en la industria",
          overlayBadge: "ACTUALIZACIÓN",
          animation: "none",
          sfxCue: sfx,
          musicMood: "metal-roast",
          emotionRef: "rant",
          transitionIn: "hard-cut",
          visualEffect: "none",
          bRollQuery: query,
          pacingNote: "Indignación afilada contra la industria.",
        };
      }
      if (media.mediaType === "series") {
        return {
          narration: `Y ojo con la moda asquerosa de las plataformas alrededor de ${title}: dejar cinco tramas colgadas confiando en futuras temporadas mientras la guillotina de la cancelación cuelga del techo. Qué maravilla invertir diez horas para llevarte un «continuará» eterno.`,
          visualCue: `Recibo de titular "RENOVACIÓN PENDIENTE" sobre el cierre de ${title}.`,
          overlayType: "receipt-card",
          overlayText: "RULETA DE CANCELACIÓN",
          overlaySubtext: "Tramas abiertas sin garantía",
          overlayBadge: "PLATAFORMA",
          animation: "none",
          sfxCue: sfx,
          musicMood: "metal-roast",
          transitionIn: "hard-cut",
          visualEffect: "none",
          bRollQuery: query,
          pacingNote: "Indignación afilada contra el streaming.",
        };
      }
      return {
        narration: `Y ojo con la moda asquerosa de los estudios alrededor de ${title}: cargarse el cierre de la película para meter guiños forzados a secuelas y universos compartidos que nadie pidió. Qué maravilla pagar entrada para ver un anuncio de dos horas.`,
        visualCue: `Recibo paródico de "UNIVERSO COMPARTIDO" sobre ${title}.`,
        overlayType: "receipt-card",
        overlayText: "CEBO DE SECUELA FORZADO",
        overlaySubtext: "Anuncio en vez de desenlace",
        overlayBadge: "ESTUDIO",
        animation: "none",
        sfxCue: sfx,
        musicMood: "metal-roast",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: query,
        pacingNote: "Indignación afilada contra los estudios.",
      };
    },
  },
  {
    actIndex: 3,
    build: ({ title, sfx, query }) => ({
      narration: `Y los diálogos son comedia involuntaria pura. En ${title} nadie habla como una persona normal; todos sueltan discursos mirando al horizonte para explicarte con cucharilla lo que ya ves en pantalla. Sutil como un camión de mudanzas entrando por la ventana.`,
      visualCue: `Metraje limpio de escena dialogada pomposa en ${title}.`,
      overlayType: "sarcastic-popup",
      overlayText: "EXPOSICIÓN CON CUCHARILLA",
      overlaySubtext: "Sutilidad bajo cero",
      animation: "pop",
      sfxCue: sfx,
      musicMood: "epic-brass",
      transitionIn: "hard-cut",
      visualEffect: "none",
      bRollQuery: query,
      pacingNote: "Entrega mordaz, pausas limpias.",
    }),
  },
  {
    actIndex: 3,
    build: ({ title, sfx, query }) => ({
      narration: `Siempre aparece en los foros el iluminado diciendo que ${title} es incomprendido porque exige una sensibilidad superior. Ni de coña, colega: cuando algo hace aguas por todas partes, pegarle una etiqueta intelectual encima no convierte un bache en arte moderno.`,
      visualCue: `Recibo de comentario de foro pegado sobre metraje limpio de ${title}.`,
      overlayType: "receipt-card",
      overlayText: "«ES QUE NO LO ENTIENDES»",
      overlaySubtext: "Escudo oficial del fandom",
      overlayBadge: "FORO",
      animation: "none",
      sfxCue: sfx,
      musicMood: "swing-jazz",
      transitionIn: "hard-cut",
      visualEffect: "none",
      bRollQuery: query,
      pacingNote: "Contraste directo contra excusas típicas.",
    }),
  },
  {
    actIndex: 3,
    build: ({ title, sfx, query }) => ({
      narration: `Un segundo que hablo con el montaje: ¿cuántas horas llevamos recortando clips de ${title} para encontrar tres minutos seguidos sin ningún despropósito? Demasiadas, ¿verdad? Pues nada, otro café cargado y seguimos con esta terapia de grupo.`,
      visualCue: "Metraje limpio en pausa breve sin artificios.",
      overlayType: "sarcastic-popup",
      overlayText: "TERAPIA DE MONTAJE",
      overlaySubtext: "Cuarto café de la tarde",
      animation: "none",
      sfxCue: sfx,
      musicMood: "dead-air",
      transitionIn: "hard-cut",
      visualEffect: "none",
      bRollQuery: query,
      pacingNote: "Ruptura de cuarta pared relajada en silencio.",
    }),
  },
  {
    actIndex: 1,
    build: ({ title, media, fact, sfx, query }) => {
      if (media.mediaType === "videogame") {
        return {
          narration: `Detrás del estruendo inicial de ${title} hay una lección que nunca aprendemos: ${fact} Nos basta un tráiler con música épica para sacar la cartera antes de leer una sola opinión honesta, y luego a llorar el fin de semana del estreno.`,
          visualCue: `Metraje limpio del tráiler de ${title} con música irónica.`,
          overlayType: "sarcastic-popup",
          overlayText: "CULTURA DE LA RESERVA",
          overlaySubtext: "Nunca aprendemos",
          animation: "none",
          sfxCue: sfx,
          musicMood: "epic-brass",
          transitionIn: "hard-cut",
          visualEffect: "none",
          bRollQuery: query,
          pacingNote: "Autocrítica divertida al público y al hype.",
        };
      }
      if (media.mediaType === "series") {
        return {
          narration: `Detrás del estruendo inicial de ${title} hay una lección que nunca aprendemos: ${fact} Nos basta un cartel gigante en portada para tragarnos el hype entero, y luego llegan las caras largas a mitad de temporada.`,
          visualCue: `Metraje limpio de portada y promoción de ${title}.`,
          overlayType: "sarcastic-popup",
          overlayText: "HYPE DE ALGORITMO",
          overlaySubtext: "Top 1 por pura inercia",
          animation: "none",
          sfxCue: sfx,
          musicMood: "epic-brass",
          transitionIn: "hard-cut",
          visualEffect: "none",
          bRollQuery: query,
          pacingNote: "Autocrítica divertida al hype televisivo.",
        };
      }
      return {
        narration: `Detrás del estruendo inicial de ${title} hay una lección que nunca aprendemos: ${fact} Nos basta un avance que quema los mejores chistes para llenar la sala el viernes, y luego salimos mirando el suelo en silencio.`,
        visualCue: `Metraje limpio del tráiler promocional de ${title}.`,
        overlayType: "sarcastic-popup",
        overlayText: "TRÁILER CON SPOILER TOTAL",
        overlaySubtext: "Lo mejor duraba dos minutos",
        animation: "none",
        sfxCue: sfx,
        musicMood: "epic-brass",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: query,
        pacingNote: "Autocrítica divertida al hype de cartelera.",
      };
    },
  },
  {
    actIndex: 2,
    build: ({ title, sfx, query }) => ({
      narration: `Hasta en el sonido se notan las costuras de ${title}. Dos minutos de orquesta espectacular y de golpe un silencio incómodo donde solo oyes pasos huecos y efectos reciclados de librería gratis. Un vaivén de presupuesto que te saca del trance de golpe.`,
      visualCue: `Metraje limpio de ${title} con caída deliberada a dead-air.`,
      overlayType: "none",
      overlayText: "",
      animation: "none",
      sfxCue: sfx,
      musicMood: "dead-air",
      transitionIn: "hard-cut",
      visualEffect: "none",
      bRollQuery: query,
      pacingNote: "Contraste auditivo real con silencio.",
    }),
  },
  {
    actIndex: 2,
    build: ({ title, media, sfx, query }) => ({
      narration: `El segundo tercio de ${title} sufre el mal clásico de cualquier ${media.singular} sin tijera en montaje: ideas que daban para veinte minutos brillantes se estiran tres horas repitiendo la misma fórmula con distinta decoración. Ahorradnos el trámite, por favor.`,
      visualCue: `Metraje limpio de tramo repetitivo en ${title}.`,
      overlayType: "sarcastic-popup",
      overlayText: "SIN TIJERA EN EDICIÓN",
      overlaySubtext: "El síndrome del segundo acto",
      animation: "none",
      sfxCue: sfx,
      musicMood: "swing-jazz",
      transitionIn: "hard-cut",
      visualEffect: "none",
      bRollQuery: query,
      pacingNote: "Ritmo ágil que señala la falta de concisión.",
    }),
  },
  {
    actIndex: 4,
    build: ({ title, sfx, query }) => ({
      narration: `Lo que sí me quita el sombrero es el ingenio del fandom de ${title}. Donde los creadores dejaron un agujero del tamaño de un estadio, los fans escribieron ensayos de cuarenta páginas inventando teorías cósmicas para taparlo. Ponedlos en nómina ya.`,
      visualCue: `Recibo de hilo de teorías comunitarias sobre ${title}.`,
      overlayType: "callback-meme",
      overlayText: "TEORÍAS DE 40 PÁGINAS",
      overlaySubtext: "Los fans haciendo horas extra",
      animation: "none",
      sfxCue: sfx,
      musicMood: "synth-funk",
      transitionIn: "hard-cut",
      visualEffect: "none",
      bRollQuery: query,
      pacingNote: "Guiño afectuoso e irónico a la comunidad.",
    }),
  },
  {
    actIndex: 4,
    build: ({ title, redeeming, sfx, query }) => ({
      narration: `Y para cerrar la cuota de justicia antes de dictar sentencia: ${redeeming} Nadie puede negar que, entre tanto tropiezo, ${title} tuvo destellos de valentía que otras producciones más cobardes y aburridas ni se atreven a probar.`,
      visualCue: `Plano limpio y atmosférico destacando lo más rescatable de ${title}.`,
      overlayType: "none",
      overlayText: "",
      animation: "none",
      sfxCue: sfx,
      musicMood: "piano-melancholic",
      transitionIn: "hard-cut",
      visualEffect: "none",
      bRollQuery: query,
      pacingNote: "Pausa honesta y madura antes del cierre.",
    }),
  },
  {
    actIndex: 3,
    build: ({ title, sfx, query }) => ({
      narration: `Lo más cruel del paso del tiempo es cómo han envejecido los trucos baratos de ${title}. Lo que pretendía dejarte con la boca abierta hoy parece un trabajo de clase hecho a las tres de la mañana antes de entregar. Envejeció como leche al sol.`,
      visualCue: `Barras laterales "RABOVISION" enmarcando un momento mal envejecido de ${title}.`,
      overlayType: "vision-sidebar",
      overlayText: "RABOVISION",
      overlaySubtext: "Envejeció como leche al sol",
      animation: "none",
      sfxCue: sfx,
      musicMood: "chiptune-arcade",
      transitionIn: "hard-cut",
      visualEffect: "none",
      bRollQuery: query,
      pacingNote: "Ironía ágil con marco retro *VISION.",
    }),
  },
  {
    actIndex: 2,
    build: ({ title, sfx, query }) => ({
      narration: `Al final, el peor enemigo de ${title} no somos los gruñones como yo, sino la memoria del público. Cuando sabes que existen obras en la misma estantería que respetan tu inteligencia de principio a fin, conformarse con este caos a medio cocer cuesta un mundo.`,
      visualCue: `Metraje limpio en comparativa directa de ${title}.`,
      overlayType: "sarcastic-popup",
      overlayText: "LA COMPETENCIA NO PERDONA",
      overlaySubtext: "El listón estaba altísimo",
      animation: "none",
      sfxCue: sfx,
      musicMood: "piano-melancholic",
      transitionIn: "hard-cut",
      visualEffect: "none",
      bRollQuery: query,
      pacingNote: "Conclusión sólida del bloque analítico.",
    }),
  },
  {
    actIndex: 1,
    build: ({ title, sfx, query }) => ({
      narration: `Y espera, que lo mejor de la campaña de ${title} eran las entrevistas previas al estreno. —¿Qué hace especial a vuestro proyecto? —Hemos puesto muchísima pasión y un mundo vivo que respira. Traducción simultánea del idioma corporativo: no tenemos ni idea de cómo cerrar el tercer acto.`,
      visualCue: `Metraje de entrevistas promocionales de ${title} con remate seco.`,
      overlayType: "sarcastic-popup",
      overlayText: "MUNDO VIVO QUE RESPIRA™",
      overlaySubtext: "Traducción: sin rumbo fijo",
      animation: "pop",
      sfxCue: sfx,
      musicMood: "salsa-ironic",
      transitionIn: "hard-cut",
      visualEffect: "none",
      bRollQuery: query,
      pacingNote: "Mock-dialogue corto burlando entrevistas de marketing.",
    }),
  },
  {
    actIndex: 2,
    build: ({ title, sfx, query }) => ({
      narration: `Otro detalle que te saca de quicio en ${title} es lo mal que gestiona la recompensa por tu esfuerzo. Te pegas un curro monumental superando el tramo más pesado, esperas un momento memorable a la altura... y te sueltan una palmadita en la espalda con confeti de baratillo. Pues qué alegría, macho.`,
      visualCue: `Metraje limpio de recompensa decepcionante en ${title} con silencio seco.`,
      overlayType: "punchline-card",
      overlayText: "PREMIO DE BARATILLO.",
      overlaySubtext: "Tanto esfuerzo para esto",
      animation: "none",
      sfxCue: "crickets-deadpan",
      musicMood: "dead-air",
      transitionIn: "hard-cut",
      visualEffect: "none",
      bRollQuery: query,
      pacingNote: "Contraste seco tras esfuerzo inflado.",
    }),
  },
  {
    actIndex: 3,
    build: ({ title, sfx, query }) => ({
      narration: `Es que llegas a un punto con ${title} en el que ya ni te enfadas, simplemente te entra la risa floja de la desesperación. Ves venir el siguiente tropezón desde tres kilómetros de distancia y te sorprendes animando al desastre solo para comprobar hasta dónde son capaces de llegar.`,
      visualCue: `Metraje limpio de ${title} sin artificios.`,
      overlayType: "none",
      overlayText: "",
      animation: "none",
      sfxCue: sfx,
      musicMood: "synth-funk",
      transitionIn: "hard-cut",
      visualEffect: "none",
      bRollQuery: query,
      pacingNote: "Escalada hacia la resignación cómica.",
    }),
  },
  {
    actIndex: 4,
    build: ({ title, sfx, query }) => ({
      narration: `Y luego están las recopilaciones de internet sobre ${title}, que deberían declararse patrimonio cultural de la humanidad. Gente editando durante semanas para sincronizar cada tropiezo con música de circo clásica. Si la obra original hubiera tenido la mitad de ese cariño, otro gallo nos cantaría.`,
      visualCue: `Recibo comunitario celebrando las recopilaciones sobre ${title}.`,
      overlayType: "callback-meme",
      overlayText: "PATRIMONIO DE INTERNET",
      overlaySubtext: "Más cariño que el original",
      animation: "pop",
      sfxCue: sfx,
      musicMood: "chiptune-arcade",
      transitionIn: "hard-cut",
      visualEffect: "none",
      bRollQuery: query,
      pacingNote: "Ritmo ágil celebrando la creatividad de los fans.",
    }),
  },
];

function inferEmotionRef(scene: SceneBlueprint, actNumber: number): EmotionRef {
  if (scene.emotionRef) return scene.emotionRef;
  if (scene.musicMood === "metal-roast" || scene.sfxCue === "censor-beep") return "rant";
  if (scene.musicMood === "dead-air") return "deadpan";
  if (scene.musicMood === "piano-melancholic") return "calm";
  if (scene.musicMood === "epic-brass") return "hype";
  if (actNumber === 4) return "rant";
  if (actNumber === 5 || actNumber === 6) return "calm";
  return "sarcastic";
}

function buildDistinctSceneQuery(
  dossier: ResearchDossier,
  sceneIndex: number,
  actNumber: number,
  fallbackQuery: string,
): string {
  const suffix =
    dossier.mediaType === "videogame"
      ? "no commentary"
      : dossier.mediaType === "series"
        ? "TV series"
        : "movie";
  const entities = dossier.bossesOrCharacters ?? [];
  const mechanics = dossier.mechanics ?? [];
  const anglePool = [
    "opening sequence",
    "combat showcase",
    "boss encounter",
    "exploration atmosphere",
    "environment details",
    "character interaction",
    "key setpiece",
    "soundtrack moment",
    "late game challenge",
    "finale sequence",
    "cinematic highlight",
    "world architecture",
  ];

  if (sceneIndex < entities.length && entities[sceneIndex]) {
    return `${dossier.title} ${entities[sceneIndex]} ${suffix}`;
  }
  const mechIdx = sceneIndex - entities.length;
  if (mechIdx >= 0 && mechIdx < mechanics.length && mechanics[mechIdx]) {
    return `${dossier.title} ${mechanics[mechIdx]} ${suffix}`;
  }
  const angle = anglePool[sceneIndex % anglePool.length] ?? `act ${actNumber} moment`;
  const entityHint = entities.length > 0 ? ` ${entities[sceneIndex % entities.length]}` : "";
  const candidate = `${dossier.title}${entityHint} ${angle} part ${Math.floor(sceneIndex / anglePool.length) + 1} ${suffix}`;
  return candidate.trim() || fallbackQuery;
}

function buildShotBeatsForScene(
  dossier: ResearchDossier,
  sceneSeconds: number,
  baseQuery: string,
  sceneIndex: number,
  referenceBlueprint?: ReferenceBlueprint,
): ShotBeat[] {
  const targetBeatSec = referenceBlueprint
    ? Math.max(
        1.8,
        Math.min(
          8.0,
          referenceBlueprint.medianShotSeconds ??
            (referenceBlueprint.cutsPerMinute > 0 ? 60 / referenceBlueprint.cutsPerMinute : 4.0),
        ),
      )
    : 4.0;
  const maxBeats = referenceBlueprint ? 10 : 6;
  const beatCount = Math.max(1, Math.min(maxBeats, Math.round(sceneSeconds / targetBeatSec)));
  const beatDuration = Number((sceneSeconds / beatCount).toFixed(2));
  const entities = dossier.bossesOrCharacters ?? [];
  const mechanics = dossier.mechanics ?? [];
  const suffix =
    dossier.mediaType === "videogame"
      ? "gameplay no commentary"
      : dossier.mediaType === "series"
        ? "TV series scene"
        : "movie scene";
  const purposes = ["establish", "proof", "reaction", "detail", "punchline", "transition"];

  const beats: ShotBeat[] = [];
  for (let i = 0; i < beatCount; i += 1) {
    let query = baseQuery;
    if (i === 1 && entities.length > 0) {
      query = `${dossier.title} ${entities[(sceneIndex + i) % entities.length]} ${suffix}`;
    } else if (i === 2 && mechanics.length > 0) {
      query = `${dossier.title} ${mechanics[(sceneIndex + i) % mechanics.length]} ${suffix}`;
    } else if (i > 0) {
      query = `${baseQuery} angle ${i + 1}`;
    }
    beats.push({
      query,
      durationSeconds: Math.max(1.5, Math.min(12.0, beatDuration)),
      purpose: purposes[i % purposes.length],
    });
  }
  return beats;
}

function compileActsToScriptDocument(
  blueprints: ActBlueprint[],
  trollScore: { score: string; verdictLine: string },
  formatMode: FormatMode,
  polarity: Polarity,
  dossier: ResearchDossier,
  style: MuzskaStyleDNA,
  jobId: string,
  targetMinSeconds: number,
  generationMode: "llm" | "deterministic-fallback",
  referenceBlueprint?: ReferenceBlueprint,
): ScriptDocument {
  const effectiveWpm = getEffectiveWpm(style.pacing.targetWpm || DEFAULT_TARGET_WPM);
  const workingActs = blueprints.map((act) => ({
    ...act,
    scenes: [...act.scenes],
  }));

  const calcTotals = () => {
    let words = 0;
    for (const act of workingActs) {
      for (const scene of act.scenes) {
        words += countWords(scene.narration);
      }
    }
    return {
      words,
      seconds: estimateSecondsForWords(words, effectiveWpm),
    };
  };

  const targetWithBufferSeconds = Math.max(
    targetMinSeconds + 20,
    style.pacing.minDurationSeconds + 20,
  );
  const targetMinWords = Math.max(
    style.pacing.minWordCount,
    MIN_CALIBRATED_WORD_COUNT,
    Math.ceil((targetWithBufferSeconds / 60) * effectiveWpm),
  );

  const media = getMediaProfile(dossier.mediaType);
  const redeemingList = dossier.redeemingQualities ?? [];
  const usedOverlays = new Set<string>(
    workingActs.flatMap((a) =>
      a.scenes.map((s) => normalizeClause(s.overlayText)).filter((t) => t.length > 0),
    ),
  );
  const usedSentences = new Set<string>(
    workingActs.flatMap((a) =>
      a.scenes.flatMap((s) =>
        s.narration
          .split(/(?<=[.!?])\s+/)
          .map(normalizeClause)
          .filter((c) => c.length > 15),
      ),
    ),
  );

  const usedFlaws = new Set<string>(
    dossier.flaws.slice(0, 5).map((flawText) => normalizeClause(flawText)),
  );
  const pickUnusedFlaw = (index: number): string => {
    for (const candidateFlaw of dossier.flaws) {
      const key = normalizeClause(candidateFlaw);
      if (key && !usedFlaws.has(key)) {
        usedFlaws.add(key);
        return candidateFlaw;
      }
    }
    const fallbacksByType: Record<MediaType, string[]> = {
      videogame: [
        `Menús recargados y decisiones de interfaz en ${dossier.title} que frenan cada sesión.`,
        `Desequilibrios constantes de economía y progresión en ${dossier.title} que rompen el ritmo.`,
      ],
      series: [
        `Subramas secundarias en ${dossier.title} que ocupan minutos valiosos sin llevar a ninguna parte.`,
        `Transiciones abruptas entre episodios de ${dossier.title} que rompen la continuidad emocional.`,
      ],
      movie: [
        `Transiciones apresuradas en ${dossier.title} que sacrifican el desarrollo de personajes por puro ruido.`,
        `Decisiones de montaje en ${dossier.title} que le quitan peso a cada supuesto giro dramático.`,
      ],
    };
    const pool = fallbacksByType[dossier.mediaType];
    return pickAt(pool, index, `Un problema de ejecución adicional en ${dossier.title}.`);
  };

  let beatIdx = 0;
  while (beatIdx < EXPANSION_BEATS.length) {
    const totals = calcTotals();
    if (totals.seconds >= targetWithBufferSeconds && totals.words >= targetMinWords) {
      break;
    }

    const beat = EXPANSION_BEATS[beatIdx];
    beatIdx += 1;
    if (!beat) break;

    const flaw = pickUnusedFlaw(beatIdx);
    const fact =
      dossier.facts[(beatIdx + 3) % Math.max(dossier.facts.length, 1)] ??
      `${dossier.title} levantó expectativas desproporcionadas desde su anuncio.`;
    const redeeming =
      redeemingList[beatIdx % Math.max(redeemingList.length, 1)] ??
      `La dirección artística de ${dossier.title} ofrece instantes memorables cuando se calma el caos.`;
    const sfx = pickAt(style.audioCues.sfxPalette, beatIdx + 2, "smash-cut-whoosh");
    const query = pickAt(
      dossier.footageQueries,
      beatIdx + 1,
      `${dossier.title} ${dossier.mediaType} analysis moment ${beatIdx}`,
    );

    const candidate = beat.build({
      title: dossier.title,
      media,
      flaw,
      fact,
      redeeming,
      sfx,
      query,
    });

    const candidateSentences = candidate.narration
      .split(/(?<=[.!?])\s+/)
      .map(normalizeClause)
      .filter((c) => c.length > 15);
    const hasDuplicateSentence = candidateSentences.some((s) => usedSentences.has(s));
    if (hasDuplicateSentence) {
      continue;
    }

    let overlayText = candidate.overlayText;
    if (overlayText.length > 0 && usedOverlays.has(normalizeClause(overlayText))) {
      overlayText = `${overlayText} #${beatIdx}`;
    }
    if (overlayText.length > 0) {
      usedOverlays.add(normalizeClause(overlayText));
    }
    for (const s of candidateSentences) {
      usedSentences.add(s);
    }

    const targetAct = workingActs[beat.actIndex];
    if (targetAct) {
      const insertPos = Math.max(targetAct.scenes.length - 1, 1);
      targetAct.scenes.splice(insertPos, 0, {
        ...candidate,
        overlayText,
      });
    }
  }

  let totalWordCount = 0;
  let totalEstimatedSeconds = 0;
  let globalSceneIndex = 0;
  const usedAnchors = new Set<string>();

  const anchorPhrases = [
    (e: string, m?: string) =>
      m
        ? `Lo ves clarísimo en cuanto te cruzas con ${e} y su ${m}.`
        : `Solo hay que acordarse de ${e} para entender de qué hablo.`,
    (e: string, m?: string) =>
      m
        ? `Pregúntale a cualquiera que haya sufrido ${e} lidiando con ${m}.`
        : `Quien haya pasado por ${e} sabe exactamente a qué me refiero.`,
    (e: string, m?: string) =>
      m
        ? `Ahí tienes el ejemplo perfecto de ${e} chocando de frente con ${m}.`
        : `El tramo de ${e} resume este asunto mejor que mil discursos.`,
    (e: string, m?: string) =>
      m
        ? `Hasta en ${e} se nota cómo ${m} condiciona cada minuto.`
        : `Mirar a ${e} te ahorra media explicación técnica.`,
    (e: string, m?: string) =>
      m
        ? `Es imposible hablar en serio de ${e} sin señalar el papel de ${m}.`
        : `Con ${e} encima de la mesa sobran las palabras.`,
    (e: string, m?: string) =>
      m
        ? `Basta repasar lo que ocurre en ${e} cuando entra en escena ${m}.`
        : `Solo recordar ${e} ya te devuelve la memoria al instante.`,
    (e: string, m?: string) =>
      m
        ? `Cualquiera que recuerde ${e} sabe que ${m} se roba el protagonismo.`
        : `Nadie que haya visto ${e} olvida ese momento.`,
    (e: string, m?: string) =>
      m
        ? `Entre ${e} y ${m} queda retratado el tono entero de la obra.`
        : `Con el caso de ${e} queda todo dicho.`,
  ];

  const acts: ScriptAct[] = workingActs.map((act) => {
    let actSeconds = 0;
    const entities = dossier.bossesOrCharacters ?? [];
    const mechanics = dossier.mechanics ?? [];
    const scenes: ScriptScene[] = act.scenes.map((scene, idx) => {
      let narration = scene.narration;
      const entity = entities[globalSceneIndex % Math.max(entities.length, 1)];
      const cycle = Math.floor(globalSceneIndex / Math.max(entities.length, 1));
      const mechanic =
        mechanics.length > 0 ? mechanics[(globalSceneIndex + cycle) % mechanics.length] : undefined;
      if (
        entity &&
        !narration.toLowerCase().includes(entity.toLowerCase()) &&
        globalSceneIndex % 3 !== 2
      ) {
        for (let offset = 0; offset < anchorPhrases.length; offset += 1) {
          const phraseFn =
            anchorPhrases[(cycle + globalSceneIndex + offset) % anchorPhrases.length];
          if (!phraseFn) continue;
          const candidateAnchor = phraseFn(entity, mechanic);
          const key = normalizeClause(candidateAnchor);
          if (!usedAnchors.has(key)) {
            usedAnchors.add(key);
            narration = `${narration} ${candidateAnchor}`;
            break;
          }
        }
      }

      const words = countWords(narration);
      const seconds = estimateSecondsForWords(words, effectiveWpm);
      totalWordCount += words;
      actSeconds += seconds;
      const distinctQuery = buildDistinctSceneQuery(
        dossier,
        globalSceneIndex,
        act.actNumber,
        scene.bRollQuery,
      );
      const shotBeats = buildShotBeatsForScene(
        dossier,
        seconds,
        distinctQuery,
        globalSceneIndex,
        referenceBlueprint,
      );
      const emotionRef = inferEmotionRef(scene, act.actNumber);
      globalSceneIndex += 1;

      return {
        sceneId: `act${act.actNumber}_scene${String(idx + 1).padStart(2, "0")}`,
        actNumber: act.actNumber,
        narration,
        ttsNarration: prepareTtsNarration(narration),
        estimatedSeconds: seconds,
        wordCount: words,
        visualCue: scene.visualCue,
        hyperFrameOverlay: {
          type: scene.overlayType,
          text: scene.overlayText,
          subtext: scene.overlaySubtext,
          animation: scene.animation,
          score: scene.overlayScore,
          badge: scene.overlayBadge,
          ...(scene.overlayTemplateId ? { templateId: scene.overlayTemplateId } : {}),
          ...(scene.overlayEngine ? { engine: scene.overlayEngine } : {}),
        },
        sfxCue: scene.sfxCue,
        musicMood: scene.musicMood,
        transitionIn: scene.transitionIn,
        visualEffect: scene.visualEffect,
        emotionRef,
        shotBeats,
        ...(scene.shortClipCandidate ? { shortClipCandidate: true } : {}),
        ...(scene.receiptSourceUrl ? { receiptSourceUrl: scene.receiptSourceUrl } : {}),
        ...(scene.diagramSpec ? { diagramSpec: scene.diagramSpec } : {}),
        ...(scene.aceStepPrompt ? { aceStepPrompt: scene.aceStepPrompt } : {}),
        ...(scene.censorBeepAtEnd !== undefined ? { censorBeepAtEnd: scene.censorBeepAtEnd } : {}),
        bRollQuery: distinctQuery,
        pacingNote: scene.pacingNote,
      };
    });

    actSeconds = Number(actSeconds.toFixed(2));
    totalEstimatedSeconds += actSeconds;

    return {
      actNumber: act.actNumber,
      id: act.id,
      title: act.title,
      estimatedSeconds: actSeconds,
      scenes,
    };
  });

  return ScriptDocumentSchema.parse({
    jobId,
    title: dossier.title,
    mediaType: dossier.mediaType,
    styleVersion: style.version,
    generatedAt: new Date().toISOString(),
    generationMode,
    formatMode,
    polarity,
    totalWordCount,
    totalEstimatedSeconds: Number(totalEstimatedSeconds.toFixed(2)),
    acts,
    trollScore,
  });
}

export function buildLlmPrompt(
  dossier: ResearchDossier,
  style: MuzskaStyleDNA,
  minSeconds: number,
  jobId: string,
  referenceBlueprint?: ReferenceBlueprint,
): string {
  const effectiveWpm = getEffectiveWpm(style.pacing.targetWpm);
  const minWords = Math.max(
    style.pacing.minWordCount,
    MIN_CALIBRATED_WORD_COUNT,
    Math.ceil((minSeconds / 60) * effectiveWpm),
  );

  const comedicBlock = style.comedicStructures
    .map((cs) => `  - ${cs.name}: ${cs.description} (Ej: "${cs.examplePattern}")`)
    .join("\n");

  const actsBlock = style.actStructure
    .map(
      (a) =>
        `  - Acto ${a.actNumber} (${a.id} — ${a.title}, ~${a.targetPercentOfDuration}%): ${a.role} [Beats: ${a.requiredBeats.join(", ")}]`,
    )
    .join("\n");

  const mediaCoherenceRule =
    dossier.mediaType === "videogame"
      ? "- Usa vocabulario de videojuegos (mecánicas, hitboxes, parches, baremo Soulsborne)."
      : `- PROHIBIDO mezclar vocabulario de videojuegos (ni 'ser jugada', 'parche día uno', 'DLC', 'hitboxes', 'reembolso', 'Dark Souls', 'no es un bug') porque esta obra es ${dossier.mediaType}. Usa referentes de ${dossier.mediaType === "series" ? "televisión (Breaking Bad, Chernobyl, Juego de Tronos)" : "cine (El Señor de los Anillos, Mad Max, Blade Runner)"}.`;

  return [
    `Eres el guionista principal de "Poniendo a Parir" siguiendo la Biblia Empírica n=20 de Muzska89 (${style.name}).`,
    `Persona: ${style.voice.persona}`,
    `Perfil de energía: ${style.voice.energyProfile}`,
    "",
    "Reglas empíricas Muzska89 v6 obligatorias:",
    ...style.voice.toneRules.map((rule) => `  - ${rule}`),
    "  - PROHIBIDO usar '¡Muy buenas, rusos!' (0/20 vídeos reales), barras SMPTE, explosiones cartoon o filtros rage-red.",
    "  - Dominio de cortes limpios ('hard-cut' >= 80%), máximo 1 'static-glitch' en todo el vídeo.",
    "  - Usa gramática visual auténtica: 'punchline-card' (tarjeta negra + texto blanco), 'receipt-card' (pruebas Metacritic/comentarios/precios), 'vision-sidebar' (VIEJUNO/RABOVISION), banners numerados (1/2/3) y 'none' (metraje limpio).",
    "  - Asigna 'musicMood' en cada escena rotando al menos 6 géneros distintos (epic-brass, salsa-ironic, swing-jazz, chiptune-arcade, piano-melancholic, synth-funk, metal-roast, dead-air).",
    "  - Usa 'censor-beep' (solo audio) en picos de profanidad y cierra con categoría irónica sobre 'punchline-card' (NO scorecard numérico).",
    "",
    "Estructuras cómicas a aplicar:",
    comedicBlock,
    "",
    `Frases auténticas: ${style.catchphrases.join(" | ")}`,
    `Convenciones visuales: ${style.visualGagConventions.join(" | ")}`,
    `Paleta de SFX permitida: ${style.audioCues.sfxPalette.join(", ")}`,
    "",
    "Estructura de 6 actos:",
    actsBlock,
    "",
    `Genera un ScriptDocument JSON estricto para "${dossier.title}" (${dossier.mediaType}).`,
    "Requisitos técnicos:",
    `- Duración mínima real: ${minSeconds}s (>= ${minWords} palabras a ~${effectiveWpm} WPM efectivos).`,
    mediaCoherenceRule,
    "- CERO frases repetidas verbatim y CERO copy-paste enciclopédico de Wikipedia.",
    `- PROHIBIDO usar clichés de IA: ${style.voice.forbiddenCliches.join(", ")}.`,
    "- Acto 5 debe incluir una concesión sincera basada en dossier.redeemingQualities.",
    "- Marca entre 3 y 5 escenas de máximo impacto con shortClipCandidate: true para recortes verticales.",
    ...(referenceBlueprint
      ? [
          `- Ritmo de referencia (ReferenceBlueprint): apunta a ~${referenceBlueprint.cutsPerMinute.toFixed(1)} CPM${referenceBlueprint.medianShotSeconds ? ` (plano mediano ~${referenceBlueprint.medianShotSeconds.toFixed(1)}s)` : ""}${referenceBlueprint.summary ? ` — ${referenceBlueprint.summary}` : ""}.`,
        ]
      : []),
    `- jobId: "${jobId}", styleVersion: "${style.version}", generationMode: "llm".`,
    `Dossier de investigación: ${JSON.stringify(dossier)}`,
    "Devuelve únicamente el objeto JSON válido sin bloques de markdown.",
  ].join("\n");
}

function extractJsonObject(rawText: string): unknown | null {
  const trimmed = rawText.trim();
  let candidate = trimmed;
  const fenceStart = trimmed.indexOf("```");
  if (fenceStart !== -1) {
    const afterStart = trimmed.indexOf("\n", fenceStart);
    const fenceEnd = afterStart === -1 ? -1 : trimmed.indexOf("```", afterStart + 1);
    if (afterStart !== -1 && fenceEnd !== -1) {
      candidate = trimmed.slice(afterStart + 1, fenceEnd).trim();
    }
  }
  try {
    return JSON.parse(candidate);
  } catch {
    return null;
  }
}

export class MuzskaScriptwriter {
  private readonly llmClient: TieredLlmClient;
  private readonly forceDeterministic: boolean;

  constructor(options: ScriptwriterOptions = {}) {
    this.llmClient = new TieredLlmClient(options);
    this.forceDeterministic = options.forceDeterministic ?? false;
  }

  async generate(
    dossier: ResearchDossier,
    style: MuzskaStyleDNA = DEFAULT_MUZSKA_STYLE_DNA,
    options: Pick<ScriptwriterOptions, "jobId" | "minDurationMinutes" | "referenceBlueprint"> = {},
  ): Promise<ScriptDocument> {
    const jobId = options.jobId ?? `job_${Date.now()}`;
    const minSeconds = Math.max(
      (options.minDurationMinutes ?? DEFAULT_MIN_DURATION_MINUTES) * 60,
      MIN_PRODUCTION_DURATION_SECONDS,
    );

    if (!this.forceDeterministic) {
      const prompt = buildLlmPrompt(dossier, style, minSeconds, jobId, options.referenceBlueprint);
      const llmRes = await this.llmClient.generateJson(
        prompt,
        "Eres un guionista experto en el estilo real de Muzska89.",
      );
      if (llmRes) {
        const llmScript = this.validateLlmScript(llmRes.text, minSeconds);
        if (llmScript) {
          return llmScript;
        }
      }
      if (this.llmClient.getConfiguredProviders().length === 0) {
        console.warn(
          "[scriptwriter] No LLM provider configured (GEMINI_API_KEY / OPENROUTER_API_KEY / OLLAMA_HOST); falling back to deterministic generator.",
        );
      }
    }

    const { acts, formatMode, polarity, trollScore } = buildDeterministicActs(dossier, style);
    return compileActsToScriptDocument(
      acts,
      trollScore,
      formatMode,
      polarity,
      dossier,
      style,
      jobId,
      minSeconds,
      "deterministic-fallback",
      options.referenceBlueprint,
    );
  }

  private validateLlmScript(rawText: string, minSeconds: number): ScriptDocument | null {
    const parsedJson = extractJsonObject(rawText);
    if (!parsedJson) {
      return null;
    }
    const result = ScriptDocumentSchema.safeParse({
      ...(parsedJson as Record<string, unknown>),
      generationMode: "llm",
    });
    if (!result.success) {
      return null;
    }
    if (result.data.totalEstimatedSeconds < minSeconds) {
      return null;
    }
    return result.data;
  }
}

export async function generateScript(
  dossier: ResearchDossier,
  style: MuzskaStyleDNA = DEFAULT_MUZSKA_STYLE_DNA,
  options?: ScriptwriterOptions,
): Promise<ScriptDocument> {
  const writer = new MuzskaScriptwriter(options);
  return writer.generate(dossier, style, options);
}
