import {
  DEFAULT_TARGET_WPM,
  type HyperFrameAnimation,
  type HyperFrameOverlayType,
  MIN_PRODUCTION_DURATION_SECONDS,
  type MediaType,
  type MuzskaStyleDNA,
  type ResearchDossier,
  type ScriptAct,
  type ScriptDocument,
  ScriptDocumentSchema,
  type ScriptScene,
  type TransitionType,
  type VisualEffect,
} from "@muzska/contracts";
import { prepareTtsNarration } from "./phonetics.ts";

/**
 * Calibrates script word count against real edge-tts (+6% rate) + auto-editor
 * pause removal (~14-16% compression), ensuring a >= 720s script renders >= 720s.
 */
export const EFFECTIVE_WPM_FACTOR = 1.18;
export const MIN_CALIBRATED_WORD_COUNT = 2500;
export const DEFAULT_MIN_DURATION_MINUTES = 13;

export type ScriptFetchLike = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export interface ScriptwriterOptions {
  jobId?: string;
  minDurationMinutes?: number;
  geminiApiKey?: string;
  openaiApiKey?: string;
  forceDeterministic?: boolean;
  fetchImpl?: ScriptFetchLike;
  timeoutMs?: number;
}

interface SceneBlueprint {
  narration: string;
  visualCue: string;
  overlayType: HyperFrameOverlayType;
  overlayText: string;
  overlaySubtext?: string;
  overlayScore?: string;
  overlayBadge?: string;
  animation: HyperFrameAnimation;
  sfxCue: string;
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
  coldOpenDialogue: (title: string) => string;
  coldOpenOverlay: string;
  coldOpenSubtext: string;
  act1ExitPenalty: string;
  act2HypeAction: string;
  act2PremiseAction: string;
  act2CorporateStamp: string;
  act2HookTrapNarration: string;
  act2HookTrapOverlay: string;
  act2HookTrapSubtext: string;
  act3MockDialogue: (title: string) => string;
  act3BenchmarkLine: string;
  act5MemeOverlay: string;
  trollScore: string;
  trollVerdict: string;
}

export const DEFAULT_MUZSKA_STYLE_DNA: MuzskaStyleDNA = {
  id: "muzska-poniendo-a-parir",
  version: "v1",
  name: "Muzska89 — Poniendo a Parir (Classic Castilian Rant DNA)",
  description:
    "Baseline Style DNA modeled after Muzska89's iconic 'Poniendo a Parir' Spanish gaming critique series: theatrical cynicism, sharp game-design literacy wrapped in juvenile chaos, rapid-fire visual gags, and FromSoftware as the eternal measuring stick.",
  language: "es-ES",
  voice: {
    persona:
      "Exasperated Spanish veteran critic (domador de osos a tiempo parcial, crítico quemado por el humo AAA a tiempo completo) who oscillates between surgical mechanical analysis and theatrical, self-aware indignation.",
    toneRules: [
      "Castilian Spanish (es-ES) colloquial street cadence with sharp irony, deadpan mock-dialogues, and theatrical exaggeration.",
      "Alternate between genuine design literacy (pacing, level design, hitboxes, atmosphere, narrative coherence) and absurd comedic hyperbole.",
      "Break the fourth wall periodically with abrupt SMPTE color-bar cuts to mock corporate marketing or the video's own absurd editing.",
      "Never sound like a corporate press release, Wikipedia summary, or polite video essay.",
      "Use rhythmic contrast: rage-red scream into an immediate 4-word B&W deadpan drop.",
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
    energyProfile: "high-velocity-cynical-with-deadpan-contrasts",
  },
  comedicStructures: [
    {
      name: "Hype vs Reality Smash-Cut",
      description:
        "Quote or paraphrase an overblown marketing promise with mock reverence, then hard-cut to the broken or mundane reality.",
      examplePattern:
        "Nos prometieron una revolución generacional... y lo que nos dieron fue un pasillo gris con QTEs para pulgares anestesiados.",
    },
    {
      name: "Deadpan Mock-Dialogue",
      description:
        "Act out a rapid 2-person skit between Muzska and the developer/executive exposing an absurd design choice.",
      examplePattern:
        "—Oye, ¿puedo saltar esta cinemática? —No, chaval, te la vas a comer con patatas. —Ah, vale, fenomenal.",
    },
    {
      name: "Absurdist Escalation",
      description:
        "Take a minor mechanical flaw or plot hole and escalate it into a ridiculous cosmic or historical catastrophe.",
      examplePattern:
        "Si el ascensor de un molino te sube hasta un volcán en el cielo, aquí alguien ha suspendido geografía y física cuántica a la vez.",
    },
    {
      name: "Self-Deprecation & Fourth-Wall SMPTE Break",
      description:
        "Interrupt an unhinged rant mid-sentence with SMPTE TV color bars and mock the narrator's own obsession.",
      examplePattern:
        "Es que si veo otro menú de estos yo... Corta, corta, ponme las barras. Perdón, se me ha ido la olla.",
    },
    {
      name: "Callback Payoff",
      description:
        "Plant a recurring running gag in Act 1 and detonate it unexpectedly during Act 4 or the final verdict.",
      examplePattern:
        "¿Os acordáis de la promesa del minuto uno? Pues aquí vuelve, pero todavía peor.",
    },
  ],
  catchphrases: [
    "¡Muy buenas, rusos!",
    "Bienvenidos una vez más a Poniendo a Parir...",
    "Esto es para arrancarse los ojos con una cuchara oxidada.",
    "Tranquilos, que la cosa todavía puede empeorar.",
    "Marketing de diez, ejecución de lunes a las ocho de la mañana.",
    "Y si os ha gustado, fantástico; y si no, a llorar a la llorería.",
  ],
  pacing: {
    targetWpm: DEFAULT_TARGET_WPM,
    minDurationSeconds: MIN_PRODUCTION_DURATION_SECONDS,
    minWordCount: MIN_CALIBRATED_WORD_COUNT,
    maxPauseMs: 550,
    visualCueIntervalSeconds: 16,
  },
  actStructure: [
    {
      actNumber: 1,
      id: "cold-open-hook",
      title: "Cold Open & Poniendo a Parir Intro",
      role: "Drop straight into absurd shock or mock-dialogue, slam the title card with an explosion, and hard-cut into the roast.",
      targetPercentOfDuration: 10,
      requiredBeats: [
        "Deadpan mock-dialogue cold open",
        "PONIENDO A PARIR explosion title card slam",
        "Abrupt SMPTE cut into Act 2",
      ],
    },
    {
      actNumber: 2,
      id: "hype-vs-reality",
      title: "Premise, Marketing Hype vs Cold Reality",
      role: "Contrast the trailers, press quotes, and fandom expectations with what actually shipped on day one.",
      targetPercentOfDuration: 18,
      requiredBeats: [
        "Trailer/marketing smash-cut",
        "First-hour reality check",
        "Press scorecard roast",
      ],
    },
    {
      actNumber: 3,
      id: "core-dissection",
      title: "Core Mechanics / Plot & Pacing Dissection",
      role: "Deep analytical breakdown alternating sharp critique, mock-dialogues, and rapid-fire visual gags.",
      targetPercentOfDuration: 30,
      requiredBeats: [
        "System/plot pillar 1 critique",
        "Mock-dialogue executive skit",
        "Comparison against genre gold standard",
        "Deadpan B&W contrast drop",
      ],
    },
    {
      actNumber: 4,
      id: "absurdity-rant-peak",
      title: "The Absurdity & Rant Climax",
      role: "Focus on the most egregious flaws with rage-red escalation, explosion punchline, and abrupt SMPTE reset.",
      targetPercentOfDuration: 22,
      requiredBeats: [
        "Worst flaw rage-red rant",
        "Strike 1-2-3 explosion",
        "Fourth-wall SMPTE editor break",
      ],
    },
    {
      actNumber: 5,
      id: "gag-callback-montage",
      title: "Visual Gag & Callback Montage",
      role: "Detonate earlier callbacks and community memes, plus a blunt honest concession with deadpan whiplash.",
      targetPercentOfDuration: 10,
      requiredBeats: [
        "Community meme showcase",
        "Callback payoff from Act 1",
        "Blunt redeeming-qualities concession",
      ],
    },
    {
      actNumber: 6,
      id: "verdict-troll-score",
      title: "Final Verdict & Troll Score",
      role: "Deliver an abrupt reality snap followed by an explosive absurd non-numeric Muzska troll score and smash-to-black outro.",
      targetPercentOfDuration: 10,
      requiredBeats: [
        "Blunt verdict (zero AI clichés)",
        "Explosive absurd troll scorecard",
        "Abrupt SMPTE sign-off",
      ],
    },
  ],
  visualGagConventions: [
    "Animated multi-frame explosion bursts + violent camera shake on title card, rant peak, and troll scorecard.",
    "SMPTE TV color bars + 1000 Hz beep when cutting off an unhinged rant mid-sentence.",
    "TV static snow glitch + zap on hype-vs-reality smash-cuts.",
    "B&W grayscale zoom + sad violin on tragic realizations and deadpan drops.",
    "No burned-in subtitles by default.",
  ],
  audioCues: {
    sfxPalette: [
      "record-scratch",
      "vine-boom",
      "explosion",
      "flash-boom",
      "smpte-beep",
      "static-zap",
      "violin-sad",
      "metal-gear-alert",
      "sad-violin-short",
      "smash-cut-whoosh",
      "cash-register",
      "crickets-deadpan",
      "dramatic-choir-hit",
    ],
    musicMoods: [
      "upbeat-ironic-elevator-jazz",
      "tense-orchestral-boss-theme",
      "chaotic-chiptune-rant",
      "melancholic-piano-concession",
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
      coldOpenDialogue: (title) =>
        `A ver. Que alguien me explique esto porque yo ya no puedo más. Te compras ${title} con toda la ilusión del mundo, y la primera hora consiste en tragarte tutoriales que no se pueden saltar. —Oye, jefe, ¿puedo jugar ya? —No, chaval, primero cómete quince minutos de cinemática lenta. —Ah, vale, fenomenal.`,
      coldOpenOverlay: "SIMULADOR DE PASEO",
      coldOpenSubtext: "15 minutos sin botón de saltar",
      act1ExitPenalty: "pedir reembolsos",
      act2HypeAction: "reservaba ediciones coleccionista a ciegas",
      act2PremiseAction: "ser jugada a las tres de la madrugada",
      act2CorporateStamp: "HUMO AAA",
      act2HookTrapNarration:
        "Es el truco rastrero para que se te cierre la ventana de devolución antes de que descubras el pastel.",
      act2HookTrapOverlay: "REEMBOLSO CADUCADO",
      act2HookTrapSubtext: "Caíste en la trampa, chaval",
      act3MockDialogue: (title) =>
        `Es que me imagino la reunión de diseño de ${title} tal cual: —Oye, Paco, que nos faltan doce jefes para el martes. —Pinta al mismo tío de azul y ponle dos espadas. —¿Y el lore? —Diles que es su primo. Siguiente.`,
      act3BenchmarkLine:
        "Si lo pones al lado de referentes clásicos como Dark Souls o los grandes hitos hechos con la mitad de presupuesto y el triple de oficio, te dan ganas de llorar.",
      act5MemeOverlay: "NO ES UN BUG, ES ARTE",
      trollScore: "6,5 hitboxes fantasmas y un ascensor imposible de 10",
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
      coldOpenDialogue: (title) =>
        `A ver. Que alguien me explique esto porque yo ya no puedo más. Te pones ${title} esperando la nueva obra maestra de la televisión, y en el minuto diez ya no sabes ni en qué siglo están. —Oye, guionista, ¿qué está pasando aquí? —Cállate, chaval, mira qué cara de intenso pone el protagonista. —Ah, vale, fenomenal.`,
      coldOpenOverlay: "¿EN QUÉ AÑO ESTAMOS?",
      coldOpenSubtext: "Hace falta pizarra y chinchetas",
      act1ExitPenalty: "cancelar la suscripción",
      act2HypeAction: "se preparaba para el maratón definitivo de madrugada",
      act2PremiseAction: "ser devorada de un tirón un fin de semana",
      act2CorporateStamp: "HUMO DE STREAMING",
      act2HookTrapNarration:
        "Es el clásico piloto trampa para engancharte al algoritmo antes de desinflarse por completo en el episodio tres.",
      act2HookTrapOverlay: "PILOTO TRAMPA ACTIVADO",
      act2HookTrapSubtext: "El algoritmo ya te atrapó",
      act3MockDialogue: (title) =>
        `Es que me imagino la sala de guionistas de ${title} tal cual: —Oye, que esta historia da para tres episodios y nos piden ocho. —Mete cuatro capítulos de gente caminando por el bosque hablando en acertijos. —¿Y la trama principal? —Que avance en los últimos dos minutos. Siguiente.`,
      act3BenchmarkLine:
        "Si la pones al lado de referentes televisivos como Breaking Bad, Chernobyl o las primeras temporadas de Juego de Tronos, te dan ganas de llorar.",
      act5MemeOverlay: "NO ES RELLENO, ES LORE",
      trollScore: "3 cliffhangers de relleno y medio guion sobre 10",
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
    coldOpenDialogue: (title) =>
      `A ver. Que alguien me explique esto porque yo ya no puedo más. Te sientas a ver ${title} después de un tráiler épico, y a los veinte minutos ya te sabes hasta la escena poscréditos. —Oye, ejecutivo de Hollywood, ¿dónde está el guion? —No hace falta, chaval, ponle otro rayo azul al cielo. —Ah, vale, fenomenal.`,
    coldOpenOverlay: "¿DÓNDE ESTÁ EL GUION?",
    coldOpenSubtext: "Se quedó en el primer tráiler",
    act1ExitPenalty: "reclamar dos horas de su vida",
    act2HypeAction: "hacía cola en el cine el viernes del estreno",
    act2PremiseAction: "ser disfrutada en pantalla grande con palomitas",
    act2CorporateStamp: "HUMO DE TAQUILLA",
    act2HookTrapNarration:
      "Es el anzuelo clásico del primer acto para que ya hayas pagado la entrada cuando el guion decide estrellarse contra un muro.",
    act2HookTrapOverlay: "ENTRADA YA PAGADA",
    act2HookTrapSubtext: "Tarde para salir de la sala",
    act3MockDialogue: (title) =>
      `Es que me imagino el despacho de los productores de ${title} tal cual: —Oye, que el segundo acto no tiene sentido ninguno. —Corta cada plano cada medio segundo y sube la música épica al máximo. —¿Y el villano? —Que grite mucho mientras explica su plan. Siguiente.`,
    act3BenchmarkLine:
      "Si la comparas con referentes del cine como El Señor de los Anillos, Mad Max o Blade Runner hechos con oficio de verdad, te dan ganas de llorar.",
    act5MemeOverlay: "NO ES UN FALLO, ES CINE",
    trollScore: "4 explosiones de CGI sin guion de 10",
    trollVerdict:
      "Un tráiler glorioso pegado con celo a dos horas de conveniencias narrativas y humo en pantalla gigante.",
  };
}

function findCatchphrase(
  catchphrases: readonly string[],
  pattern: RegExp,
  fallback: string,
): string {
  return catchphrases.find((c) => pattern.test(c)) ?? fallback;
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
  style: MuzskaStyleDNA,
): { acts: ActBlueprint[]; trollScore: { score: string; verdictLine: string } } {
  const { title, mediaType, facts, flaws, controversies, memes, footageQueries } = dossier;
  const redeemingQualities = dossier.redeemingQualities ?? [];
  const media = getMediaProfile(mediaType);
  const sfx = style.audioCues.sfxPalette;

  const greeting = findCatchphrase(style.catchphrases, /rusos/i, "¡Muy buenas, rusos!");
  const introWelcome = findCatchphrase(
    style.catchphrases,
    /poniendo a parir/i,
    "Bienvenidos una vez más a Poniendo a Parir...",
  );
  const outrageCatch = findCatchphrase(
    style.catchphrases,
    /cuchara|ojos|broma/i,
    "Esto es para arrancarse los ojos con una cuchara oxidada.",
  );
  const escalateCatch = findCatchphrase(
    style.catchphrases,
    /empeorar|enciend/i,
    "Tranquilos, que la cosa todavía puede empeorar.",
  );
  const marketingCatch = findCatchphrase(
    style.catchphrases,
    /marketing|lunes/i,
    "Marketing de diez, ejecución de lunes a las ocho de la mañana.",
  );
  const outroCatch = findCatchphrase(
    style.catchphrases,
    /llorería|gustado/i,
    "Y si os ha gustado, fantástico; y si no, a llorar a la llorería.",
  );

  const factAt = (idx: number, fallback: string) => facts[idx] ?? fallback;
  const flawAt = (idx: number, fallback: string) => flaws[idx] ?? fallback;
  const contAt = (idx: number, fallback: string) => controversies[idx] ?? fallback;
  const memeAt = (idx: number, fallback: string) => memes[idx] ?? fallback;
  const redeemingAt = (idx: number, fallback: string) => redeemingQualities[idx] ?? fallback;
  const q = (idx: number) => pickAt(footageQueries, idx, `${title} ${mediaType} critique ${idx}`);
  const fx = (idx: number) => pickAt(sfx, idx, "smash-cut-whoosh");

  const act1: ActBlueprint = {
    actNumber: 1,
    id: "cold-open-hook",
    title: "Cold Open & Poniendo a Parir Intro",
    scenes: [
      {
        narration: media.coldOpenDialogue(title),
        visualCue: `Plano frío de ${title} en blanco y negro con zoom dramático lento sobre un momento absurdo.`,
        overlayType: "sarcastic-popup",
        overlayText: media.coldOpenOverlay,
        overlaySubtext: media.coldOpenSubtext,
        animation: "zoom",
        sfxCue: "violin-sad",
        transitionIn: "hard-cut",
        visualEffect: "bw-zoom",
        bRollQuery: q(0),
        pacingNote: "Deadpan puro con pausa antes de cada turno del diálogo cómico.",
      },
      {
        narration: `${greeting} Domador de osos a tiempo parcial, víctima del humo a tiempo completo. ${introWelcome} Hoy le toca pasar por quirófano a ${title}, ${media.article} que media internet vende como el pináculo de la civilización mientras la otra media la usa como excusa para ${media.act1ExitPenalty}. Agarraos el sombrero, que esto va a doler.`,
        visualCue: `Explosión animada a pantalla completa + cabecera Poniendo a Parir sobre clips frenéticos de ${title}.`,
        overlayType: "title-card",
        overlayText: `PONIENDO A PARIR: ${title.toUpperCase()}`,
        overlaySubtext: media.titleCardSubtext,
        animation: "shake",
        sfxCue: "explosion",
        transitionIn: "flash-white",
        visualEffect: "explosion",
        bRollQuery: q(0),
        pacingNote: "Entrada explosiva con energía máxima y golpe de cabecera.",
      },
      {
        narration: `Que sí, que sí, que ya veo venir a los defensores de oficio con las antorchas en los comentarios: «¡Muzska, que es una obra maestra incomprendida!». Tranquilo, campeón, suelta el teclado. Me he tragado ${title} entero de principio a créditos. Spoiler: sale regular tirando a siniestro total.`,
        visualCue: `Corte brusco con estática de TV hacia comentarios indignados ficticios y clip ridículo de ${title}.`,
        overlayType: "sarcastic-popup",
        overlayText: "SUELTA LA ANTORCHA, CAMPEÓN",
        overlaySubtext: "Sí, me lo he terminado entero",
        animation: "pop",
        sfxCue: "static-zap",
        transitionIn: "static-glitch",
        visualEffect: "shake",
        bRollQuery: q(1),
        pacingNote: "Choque cómico directo a cámara, remate seco.",
      },
      {
        narration: `Y mira que me jode, ¿eh? Porque si ${title} fuera una basura honesta de cinco euros me echo unas risas con mis colegas y a dormir tan pancho. Pero no, macho: aquí tienes cosas genuinamente brutales pegadas con mocos a decisiones de psicópata.`,
        visualCue: `Contraste rápido entre plano espectacular y tropiezo vergonzoso de ${title}.`,
        overlayType: "sarcastic-popup",
        overlayText: "PEGADO CON MOCOS",
        overlaySubtext: "Talento + decisiones de psicópata",
        animation: "slide",
        sfxCue: "vine-boom",
        transitionIn: "zoom-cut",
        visualEffect: "none",
        bRollQuery: q(2),
        pacingNote: "Honestidad brutal, registro callejero castellano.",
      },
      {
        narration: `Es que te juro que cada vez que intento defender ${title} me acuerdo de la campaña de lanzamiento y me sube la tensión a niveles ilegales... Corta, corta, ponme las barras. Perdón, se me ha ido la olla. Total, que al lío: ¿qué cojones nos vendieron aquí?`,
        visualCue:
          "Corte abrupto con barras de colores SMPTE y pitido de 1000 Hz interrumpiendo el arranque.",
        overlayType: "sarcastic-popup",
        overlayText: "CORTA, PONME LAS BARRAS",
        overlaySubtext: "Pausa técnica de cordura",
        animation: "shake",
        sfxCue: "smpte-beep",
        transitionIn: "smpte-cut",
        visualEffect: "glitch",
        bRollQuery: q(3),
        pacingNote: "Ruptura abrupta de cuarta pared antes de saltar al acto 2.",
      },
    ],
  };

  const act2: ActBlueprint = {
    actNumber: 2,
    id: "hype-vs-reality",
    title: "Premise, Marketing Hype vs Cold Reality",
    scenes: [
      {
        narration: `A ver, vamos por partes como dijo Jack. Rebobina hasta la promoción de ${title}, cuando los tráilers reventaban los altavoces y medio planeta ${media.act2HypeAction}. ${marketingCatch} Te lo vendían como si fuese a curar la calvicie y quitarte las multas de tráfico.`,
        visualCue:
          "Barrido rápido al Acto 2 sobre el tráiler oficial con brillos dorados paródicos.",
        overlayType: "chapter-banner",
        overlayText: "ACTO II: HYPE CONTRA REALIDAD",
        overlaySubtext: "El PowerPoint prometía oro",
        animation: "zoom",
        sfxCue: "cash-register",
        transitionIn: "whip-pan",
        visualEffect: "none",
        bRollQuery: q(0),
        pacingNote: "Tono burlón imitando locutor épico de tráiler.",
      },
      {
        narration: `Y claro, uno pica como un pardillo. ${factAt(0, `${title} prometió marcar una época con una ambición desmedida.`)} Sobre el papel sonaba de escándalo, pidiendo a gritos ${media.act2PremiseAction}. En realidad, en cuanto apagas el tráiler y entras en el producto final... te comes un mojón como un piano.`,
        visualCue: `Estática de TV con corte seco del tráiler glorioso al momento más cutre de ${title}.`,
        overlayType: "sarcastic-popup",
        overlayText: "LO QUE PEDISTE VS LO QUE LLEGÓ",
        overlaySubtext: "Efecto catálogo barato",
        animation: "shake",
        sfxCue: "record-scratch",
        transitionIn: "static-glitch",
        visualEffect: "shake",
        bRollQuery: q(4),
        pacingNote: "Caída brusca de ritmo para maximizar el contraste cómico.",
      },
      {
        narration: `Ahí te sacude la realidad en toda la jeta como una puerta giratoria. ${factAt(1, `La producción de ${title} arrastró recortes visibles y decisiones partidas en dos.`)} —Oye, equipo A, ¿os habéis coordinado con el equipo B? —¿Qué equipo B? Pues eso mismo, chaval: ni un triste grupo de WhatsApp.`,
        visualCue: `Comparativa lado a lado con lupa digital destacando inconsistencias en ${title}.`,
        overlayType: "sarcastic-popup",
        overlayText: "¿QUÉ EQUIPO B?",
        overlaySubtext: "Comunicación interna bajo cero",
        animation: "pop",
        sfxCue: "vine-boom",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: q(4),
        pacingNote: "Mock-dialogue rápido en mitad del desarrollo.",
      },
      {
        narration: `Y flipa con la tormenta que estalló desde el día uno: ${contAt(0, `El contraste brutal entre los adelantos de ${title} y el producto final.`)} Cada vez que alguien señalaba un recorte descarado, salía un señor con corbata jurando que era «visión creativa». Claro que sí, campeón, visión creativa con presbicia.`,
        visualCue: `Comunicado corporativo paródico con sello rojo gigante de "${media.act2CorporateStamp}".`,
        overlayType: "sarcastic-popup",
        overlayText: "VISIÓN CREATIVA™",
        overlaySubtext: "Traducción: no llegábamos a fecha",
        animation: "shake",
        sfxCue: "cash-register",
        transitionIn: "zoom-cut",
        visualEffect: "shake",
        bRollQuery: q(1),
        pacingNote: "Sarcasmo punzante con subida de energía.",
      },
      {
        narration: `Mientras tanto, cierta prensa especializada repartía dieces como si caducaran el martes. ${contAt(2, "La brecha abismal entre notas infladas y la experiencia real de la audiencia.")} Te juro que lees algunas críticas y te preguntas si a esa gente le mandaron el producto del universo paralelo. Pues nada. Fenomenal.`,
        visualCue: "Tarjeta de nota inflada en blanco y negro con zoom lento y sonido de grillos.",
        overlayType: "scorecard",
        overlayText: "PRENSA ESPECIALIZADA",
        overlaySubtext: "Realidad: ¿me estás vacilando?",
        overlayScore: "9.8 / 10",
        overlayBadge: "HUMO CERTIFICADO",
        animation: "pop",
        sfxCue: "crickets-deadpan",
        transitionIn: "hard-cut",
        visualEffect: "bw-zoom",
        bRollQuery: q(7),
        pacingNote: "Drop deadpan de 4 palabras tras el sarcasmo.",
      },
      {
        narration: `Lo más retorcido es que durante media hora ${title} casi te la cuela. Saca sus dos planos bonitos, suena una música maja y dices: oye, igual internet exageraba y esto mola. ¡Qué inocencia, criatura! ${media.act2HookTrapNarration}`,
        visualCue:
          "Reloj acelerado avanzando mientras la ilusión se convierte en desesperación pura.",
        overlayType: "sarcastic-popup",
        overlayText: media.act2HookTrapOverlay,
        overlaySubtext: media.act2HookTrapSubtext,
        animation: "zoom",
        sfxCue: "metal-gear-alert",
        transitionIn: "zoom-cut",
        visualEffect: "none",
        bRollQuery: q(0),
        pacingNote: "Construye tensión cómica hacia el análisis del núcleo.",
      },
      {
        narration: `Porque en cuanto pasas ese escaparate pintón, el decorado de cartón piedra se cae a cachos con estrépito. ${escalateCatch} Venga, abramos el capó de una vez a ver qué engendro han atornillado aquí dentro.`,
        visualCue: "Barrido agresivo hacia el Acto 3 con humo negro saliendo del capó.",
        overlayType: "sarcastic-popup",
        overlayText: "ABRIENDO EL CAPÓ",
        overlaySubtext: "Sale humo negro a presión",
        animation: "slide",
        sfxCue: "smash-cut-whoosh",
        transitionIn: "whip-pan",
        visualEffect: "none",
        bRollQuery: q(1),
        pacingNote: "Transición rápida sin relleno.",
      },
    ],
  };

  const act3: ActBlueprint = {
    actNumber: 3,
    id: "core-dissection",
    title: "Core Mechanics / Plot & Pacing Dissection",
    scenes: [
      {
        narration: `Entramos en la sala de máquinas de ${title}. Si los cimientos están podridos, da igual cuántos fuegos artificiales le pegues encima. Y el primer bofetón te cae sin avisar: ${flawAt(0, `Un problema estructural en ${title} que confunde cantidad con calidad.`)}`,
        visualCue: `Banner del Acto 3 sobre plano central de ${title} con anotaciones rojas.`,
        overlayType: "chapter-banner",
        overlayText: "ACTO III: AUTOPSIA DEL NÚCLEO",
        overlaySubtext: "Dónde se parte el juguete",
        animation: "zoom",
        sfxCue: "dramatic-choir-hit",
        transitionIn: "zoom-cut",
        visualEffect: "shake",
        bRollQuery: q(1),
        pacingNote: "Golpe seco de entrada al análisis fuerte.",
      },
      {
        narration: media.act3MockDialogue(title),
        visualCue: `Montaje rápido de caras absurdas y clips repetitivos de ${title} siguiendo el diálogo.`,
        overlayType: "sarcastic-popup",
        overlayText: "REUNIÓN CREATIVA REAL",
        overlaySubtext: "Basado en hechos (casi) reales",
        animation: "pop",
        sfxCue: "vine-boom",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: q(2),
        pacingNote: "Ritmo ágil de sketch entre dos voces imaginarias.",
      },
      {
        narration: `Pero espera, que hay más. ${factAt(2, "Su enfoque intenta contentar a públicos opuestos y acaba frustrando a todos.")} Cuando quieres contentar a todo el planeta a la vez, cocinas una paella con chorizo, piña y crema de avellanas: ingredientes famosos, resultado ilegal en diecisiete comunidades autónomas.`,
        visualCue: `Metáfora visual con texto gigante de receta prohibida sobre montaje de ${title}.`,
        overlayType: "sarcastic-popup",
        overlayText: "PAELLA CON PIÑA Y NOCILLA",
        overlaySubtext: "Diseño por comité 101",
        animation: "shake",
        sfxCue: "record-scratch",
        transitionIn: "static-glitch",
        visualEffect: "shake",
        bRollQuery: q(2),
        pacingNote: "Analogía culinaria absurda con corte rápido.",
      },
      {
        narration: `Seguimos escarbando y nos estampamos contra el segundo pilar agrietado: ${flawAt(1, "Decisiones internas erráticas que rompen la credibilidad del conjunto.")} Hay momentos en los que notas que ${title} no quiere que te lo pases bien, quiere entrenarte para sobrevivir a una mudanza en agosto sin ascensor.`,
        visualCue:
          "Cámara lenta en blanco y negro señalando con flecha roja el desastre en pantalla.",
        overlayType: "sarcastic-popup",
        overlayText: "MUDANZA EN AGOSTO SIN ASCENSOR",
        overlaySubtext: "Prueba de resistencia mental",
        animation: "zoom",
        sfxCue: "violin-sad",
        transitionIn: "hard-cut",
        visualEffect: "bw-zoom",
        bRollQuery: q(2),
        pacingNote: "Énfasis trágico-cómico en blanco y negro.",
      },
      {
        narration: `Y para rematar la faena entra sin llamar el tercer invitado indeseable: ${flawAt(2, "Una puesta en escena que boicotea los momentos clave.")} Te juro que cada vez que pasa esto, en algún rincón del planeta un veterano del oficio apaga la luz del estudio y se abre una tienda de alpargatas.`,
        visualCue: "Plano desencajado con vibración de pantalla y subtítulo irónico.",
        overlayType: "sarcastic-popup",
        overlayText: "FUNDAMENTOS: 404 NOT FOUND",
        overlaySubtext: "Tienda de alpargatas abierta",
        animation: "shake",
        sfxCue: "metal-gear-alert",
        transitionIn: "zoom-cut",
        visualEffect: "shake",
        bRollQuery: q(3),
        pacingNote: "Hipérbole castiza con timing limpio.",
      },
      {
        narration: `Luego tienes el reciclaje sin vergüenza ninguna. ${flawAt(3, "Reciclaje descarado de situaciones y giros repetidos.")} Te lo plantan con música solemne como si fuese un hito histórico y tú estás en el sofá gritando: ¡eh, colega, que esto ya me lo colaste hace cuarenta minutos con filtro azul!`,
        visualCue: `Comparativa idéntica "antes y después" con un filtro azul ridículo.`,
        overlayType: "sarcastic-popup",
        overlayText: "CTRL+C Y CTRL+V CON FILTRO",
        overlaySubtext: "Ahorro creativo extremo",
        animation: "pop",
        sfxCue: "record-scratch",
        transitionIn: "static-glitch",
        visualEffect: "glitch",
        bRollQuery: q(3),
        pacingNote: "Energía ascendente, indignación juguetona.",
      },
      {
        narration: `Y la coherencia interna, ¿dónde se metió? ${factAt(3, "La audiencia recopiló decenas de contradicciones imposibles de justificar.")} Te pasas media obra aprendiendo sus reglas y de golpe las reglas se cogen la baja y se van de vacaciones a Benidorm sin dejar nota en la nevera. Maravilloso.`,
        visualCue: `Cartel cruzando la pantalla con maleta animada diciendo "Reglas en Benidorm".`,
        overlayType: "sarcastic-popup",
        overlayText: "COHERENCIA EN BENIDORM",
        overlaySubtext: "Vuelve en septiembre",
        animation: "slide",
        sfxCue: "cash-register",
        transitionIn: "whip-pan",
        visualEffect: "none",
        bRollQuery: q(5),
        pacingNote: "Giro absurdo castizo, ritmo muy vivo.",
      },
      {
        narration: `¿Y el ritmo? Directo a la hoguera: ${flawAt(4, "Tramos estirados artificialmente para inflar el contador de duración.")} Estirar la duración a base de relleno no lo hace más épico, macho; nadie presume en una cena de que una visita al dentista durase catorce horas seguidas.`,
        visualCue: `Cronómetro avanzando eternamente sobre una escena repetitiva de ${title}.`,
        overlayType: "sarcastic-popup",
        overlayText: "RELLENO CERTIFICADO",
        overlaySubtext: "Catorce horas de dentista",
        animation: "zoom",
        sfxCue: "crickets-deadpan",
        transitionIn: "hard-cut",
        visualEffect: "bw-zoom",
        bRollQuery: q(4),
        pacingNote: "Analogía seca del dentista, pausa cómica.",
      },
      {
        narration: `${media.act3BenchmarkLine} Nadie pedía reinventar la rueda, colega; bastaba con no ponerle ruedas cuadradas al coche y llamarlo innovación disruptiva.`,
        visualCue: "Montaje rápido de contraste con transición seca hacia el acto del rant.",
        overlayType: "sarcastic-popup",
        overlayText: "RUEDAS CUADRADAS™",
        overlaySubtext: "Baremo clásico implacable",
        animation: "pop",
        sfxCue: "smash-cut-whoosh",
        transitionIn: "whip-pan",
        visualEffect: "none",
        bRollQuery: q(5),
        pacingNote: "Prepara el terreno para el estallido del acto 4.",
      },
    ],
  };

  const act4: ActBlueprint = {
    actNumber: 4,
    id: "absurdity-rant-peak",
    title: "The Absurdity & Rant Climax",
    scenes: [
      {
        narration: `Vale, agarraos los machos porque acabamos de entrar en la zona roja del vídeo donde pierdo oficialmente los papeles. Si lo anterior os parecía grave, preparad el casco: el tramo cumbre de ${title} es un atentado contra la inteligencia humana.`,
        visualCue:
          "Destello blanco explosivo + pantalla teñida en rojo furia temblando violentamente.",
        overlayType: "chapter-banner",
        overlayText: "ACTO IV: ZONA DE RANT NUCLEAR",
        overlaySubtext: "Bajad el volumen por precaución",
        animation: "shake",
        sfxCue: "flash-boom",
        transitionIn: "flash-white",
        visualEffect: "rage-red",
        bRollQuery: q(2),
        pacingNote: "Estallido rojo furia al 110% de energía.",
      },
      {
        narration: `¿PERO QUÉ ME ESTÁS CONTANDO?! Explícame, alma de cántaro, cómo tras horas de preparación el momento clave de ${title} se resuelve con semejante chapuza. ${contAt(1, "El debate interminable sobre si esta locura es arte incomprendido o un tropezón colosal.")} ${outrageCatch}`,
        visualCue: `Zoom agresivo en tres golpes sobre la escena más absurda de ${title} con tinte rojo.`,
        overlayType: "sarcastic-popup",
        overlayText: "¿QUIÉN FIRMÓ ESTO?!",
        overlaySubtext: "Cuchara oxidada preparada",
        animation: "shake",
        sfxCue: "dramatic-choir-hit",
        transitionIn: "zoom-cut",
        visualEffect: "rage-red",
        bRollQuery: q(2),
        pacingNote: "Crescendo vocal rápido, frases cortas y explosivas.",
      },
      {
        narration:
          "A la primera cagada todavía doy el beneficio de la duda. A la segunda arqueo la ceja hasta tocarme la nuca. Pero a la tercera burrada seguida en cinco minutos me dan ganas de tirar el monitor por la ventana y dedicarme profesionalmente a criar palomas. ¡BOOM!",
        visualCue:
          "Contador 1-2-3 explotando con bola de fuego animada a pantalla completa y temblor brutal.",
        overlayType: "sarcastic-popup",
        overlayText: "STRIKE 1... 2... ¡BOOM!",
        overlaySubtext: "Criador de palomas en camino",
        animation: "shake",
        sfxCue: "explosion",
        transitionIn: "zoom-cut",
        visualEffect: "explosion",
        bRollQuery: q(3),
        pacingNote: "Regla de tres cómica rematada con explosión real.",
      },
      {
        narration: `Y lo que más me enciende no es el fallo en sí, sino la chulería con la que ${title} te lo planta delante esperando aplausos. —Oye, ¿eso tiene sentido? —Calla y escucha los violines épicos al doscientos por cien. Mientras tanto, la lógica interna pide rescate desde el sótano.`,
        visualCue: `Plano épico del clímax con vibración roja y cartel de "LÓGICA SECUESTRADA".`,
        overlayType: "sarcastic-popup",
        overlayText: "ÉPICA DE CARTÓN PIEDRA",
        overlaySubtext: "Violines al 200% no arreglan nada",
        animation: "zoom",
        sfxCue: "flash-boom",
        transitionIn: "static-glitch",
        visualEffect: "rage-red",
        bRollQuery: q(7),
        pacingNote: "Mock-dialogue en pleno rant, máxima ironía dramática.",
      },
      {
        narration:
          "Es que te juro que si tengo que aguantar otro minuto de esto yo me voy a... Corta ya, editor, méteme las barras de colores antes de que me cierren el chiringuito. Sí, llevo diez minutos gritándole a una pantalla como un abuelo enfadado con una nube. Mi madre está orgullosísima. En fin. Qué vida esta.",
        visualCue:
          "Barras de colores SMPTE + pitido, cortando a plano en blanco y negro con zoom lento.",
        overlayType: "sarcastic-popup",
        overlayText: "MI MADRE ESTÁ ORGULLOSÍSIMA",
        overlaySubtext: "Nota del editor: respira",
        animation: "pop",
        sfxCue: "smpte-beep",
        transitionIn: "smpte-cut",
        visualEffect: "bw-zoom",
        bRollQuery: q(3),
        pacingNote:
          "Whiplash cómico total: de grito furioso a autodesprecio seco en blanco y negro.",
      },
      {
        narration:
          "Inhala hondo, exhala despacio. Ya está, ya pasó, estoy zen total. Mentira podrida, sigo encendido como una antorcha, pero al menos ya podemos pasar a reírnos con el festival de memes que nos regaló este circo.",
        visualCue: "Corte brusco con estática de TV rompiendo la falsa calma hacia el Acto 5.",
        overlayType: "sarcastic-popup",
        overlayText: "MODO ZEN: 3 SEGUNDOS",
        overlaySubtext: "Nuevo récord mundial",
        animation: "shake",
        sfxCue: "static-zap",
        transitionIn: "static-glitch",
        visualEffect: "shake",
        bRollQuery: q(1),
        pacingNote: "Falso respiro y giro cómico hacia el acto 5.",
      },
    ],
  };

  const act5: ActBlueprint = {
    actNumber: 5,
    id: "gag-callback-montage",
    title: "Visual Gag & Callback Montage",
    scenes: [
      {
        narration: `Si algo bueno salió de ${title}, aparte de canas prematuras, es una mina de oro para el humor en internet. Abrimos el museo de la vergüenza ajena con el clásico favorito de la gente: ${memeAt(0, '"Esto en el tráiler lucía de otra galaxia".')} Ni una sola mentira, chaval.`,
        visualCue: `Banner rápido del Acto 5 con ráfaga de montajes y memes sobre ${title}.`,
        overlayType: "chapter-banner",
        overlayText: "ACTO V: MEMES Y CALLBACKS",
        overlaySubtext: "Lo mejor del naufragio",
        animation: "pop",
        sfxCue: "cash-register",
        transitionIn: "whip-pan",
        visualEffect: "none",
        bRollQuery: q(1),
        pacingNote: "Ritmo de ametralladora, cortes dinámicos.",
      },
      {
        narration: `Medalla de plata en el salón de la fama: ${memeAt(1, '"No es un fallo, es vanguardia incomprendida".')} Me encanta cómo internet convierte en comedia pura todo lo que el departamento de marketing intentó esconder debajo de la alfombra con una escoba rota.`,
        visualCue: `Popup estilo meme con zoom rápido sobre un momento ridículo de ${title}.`,
        overlayType: "callback-meme",
        overlayText: media.act5MemeOverlay,
        overlaySubtext: "Sello de calidad comunitaria",
        animation: "zoom",
        sfxCue: "vine-boom",
        transitionIn: "zoom-cut",
        visualEffect: "shake",
        bRollQuery: q(1),
        pacingNote: "Entrega rápida con remate seco.",
      },
      {
        narration: `¿Os acordáis de aquella broma del minuto uno cuando preguntábamos si por fin podíamos disfrutar sin interrupciones? Pues vuelve con sombrero nuevo: ${memeAt(2, '"Aguanta un poco más que luego despega".')} El clásico síndrome de Estocolmo.`,
        visualCue: "Callback visual rescatando el gag del Acto 1 con sello cómico.",
        overlayType: "callback-meme",
        overlayText: "CALLBACK DEL MINUTO UNO",
        overlaySubtext: "Síndrome de Estocolmo oficial",
        animation: "shake",
        sfxCue: "record-scratch",
        transitionIn: "static-glitch",
        visualEffect: "glitch",
        bRollQuery: q(0),
        pacingNote: "Callback explícito al cold open del acto 1.",
      },
      {
        narration: `Y cerrando el podio legendario: ${memeAt(3, `"El verdadero rival de ${title} estaba detrás de las cámaras".`)} Hablando en serio, leer hilos y montajes sobre ${title} me regaló diez veces más carcajadas limpias que la propia obra. Eso sí que es amortizar el tiempo.`,
        visualCue: `Trofeo animado sobre collage de momentos absurdos de ${title}.`,
        overlayType: "callback-meme",
        overlayText: "MEMES > PRODUCTO FINAL",
        overlaySubtext: "Retorno de inversión asegurado",
        animation: "pop",
        sfxCue: "cash-register",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: q(7),
        pacingNote: "Energía festiva y sarcástica.",
      },
      {
        narration: `A ver, que no todo es quemar contenedores. Hay que decirlo: ${redeemingAt(0, `La atmósfera y la música de ${title} molan un huevo y tienen personalidad de verdad.`)} ${redeemingAt(1, "Cuando deja de sabotearse, ves la obra brutal que pudo haber sido.")} Ya está, ya lo he dicho. Ahora volvamos al desastre.`,
        visualCue:
          "Plano atmosférico en blanco y negro suave con violín breve antes del golpe de realidad.",
        overlayType: "sarcastic-popup",
        overlayText: "NO TODO ES QUEMAR CONTENEDORES",
        overlaySubtext: "Ya lo he dicho, sigamos",
        animation: "slide",
        sfxCue: "violin-sad",
        transitionIn: "whip-pan",
        visualEffect: "bw-zoom",
        bRollQuery: q(6),
        pacingNote: "Concesión honesta con whiplash deadpan al final.",
      },
    ],
  };

  const act6: ActBlueprint = {
    actNumber: 6,
    id: "verdict-troll-score",
    title: "Final Verdict & Troll Score",
    scenes: [
      {
        narration: `Vale, ya, baja la escopeta. Vamos a ponernos serios treinta segundos. ¿Es ${title} una mierda pinchada en un palo? No, seamos claros, hay crímenes bastante peores ahí fuera. Sin embargo, es manual de texto de cómo destrozar una gran idea a base de prisas.`,
        visualCue: "Banner del Acto 6 con estética de tribunal paródico y mazo de juez.",
        overlayType: "chapter-banner",
        overlayText: "ACTO VI: VEREDICTO FINAL",
        overlaySubtext: "Baja la escopeta, dictamos sentencia",
        animation: "zoom",
        sfxCue: "dramatic-choir-hit",
        transitionIn: "whip-pan",
        visualEffect: "none",
        bRollQuery: q(7),
        pacingNote: "Cambio seco a honestidad directa.",
      },
      {
        narration:
          "Si ya eres fan incondicional y te da igual perdonarle las costuras porque te flipa su universo, seguro que le rascas unos cuantos ratos majos entre resoplido y resoplido. En cambio, si valoras tu tiempo libre y quieres algo redondo, corre y no mires atrás.",
        visualCue: `Checklist rápida de "Para quién sí / Para quién no" con cruces rojas animadas.`,
        overlayType: "sarcastic-popup",
        overlayText: "¿MERECE TU TIEMPO?",
        overlaySubtext: "Solo bajo receta médica",
        animation: "pop",
        sfxCue: "metal-gear-alert",
        transitionIn: "hard-cut",
        visualEffect: "none",
        bRollQuery: q(7),
        pacingNote: "Directo al grano, sin rodeos.",
      },
      {
        narration:
          "Balance rápido sin paños calientes: arranque sugerente, marketing desbocado, núcleo lleno de baches, clímax digno de estudio clínico y una comunidad que lo salvó a base de humor. Un coche viejo al que se le cae el parachoques en la segunda curva.",
        visualCue: "Montaje relámpago recorriendo visualmente cada acto del vídeo.",
        overlayType: "sarcastic-popup",
        overlayText: "BALANCE DEL PARACHOQUES",
        overlaySubtext: "Risas por motivos equivocados",
        animation: "slide",
        sfxCue: "smash-cut-whoosh",
        transitionIn: "zoom-cut",
        visualEffect: "none",
        bRollQuery: q(4),
        pacingNote: "Síntesis rápida y afilada sin clichés.",
      },
      {
        narration: `Así que mi nota oficial, científica e inapelable para ${title} es: ${media.trollScore}. Un homenaje merecido a los tres momentos inspirados que sobrevivieron al caos, a la banda sonora y al festín de carcajadas involuntarias. ¡Toma nota!`,
        visualCue:
          "Tarjeta de nota troll cayendo con explosión animada a pantalla completa y temblor de cámara.",
        overlayType: "scorecard",
        overlayText: `VEREDICTO: ${title.toUpperCase()}`,
        overlaySubtext: media.trollVerdict,
        overlayScore: media.trollScore,
        overlayBadge: "NOTA TROLL OFICIAL",
        animation: "shake",
        sfxCue: "explosion",
        transitionIn: "flash-white",
        visualEffect: "explosion",
        bRollQuery: q(7),
        pacingNote: "Entrega explosiva de la nota troll no numérica.",
      },
      {
        narration: `Y hasta aquí este Poniendo a Parir dedicado a ${title}. Dejad abajo si pensáis que he sido demasiado blando o si venís a por mí con antorchas. No os fiéis jamás del primer tráiler. ${outroCatch} ¡Chao!`,
        visualCue: "Corte abrupto con barras SMPTE y tarjeta final de despedida.",
        overlayType: "title-card",
        overlayText: "FIN DE LA AUTOPSIA",
        overlaySubtext: "A llorar a la llorería",
        animation: "pop",
        sfxCue: "smpte-beep",
        transitionIn: "smpte-cut",
        visualEffect: "none",
        bRollQuery: q(0),
        pacingNote: "Cierre abrupto y memorable.",
      },
    ],
  };

  return {
    acts: [act1, act2, act3, act4, act5, act6],
    trollScore: {
      score: media.trollScore,
      verdictLine: media.trollVerdict,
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
 * 16 completely distinct, MediaType-aware Muzska89 beats with real transitions & VFX.
 */
const EXPANSION_BEATS: ExpansionBeatDef[] = [
  {
    actIndex: 1,
    build: ({ title, sfx, query }) => ({
      narration: `Comparas las imágenes promocionales de ${title} con lo que ves en pantalla y parece un anuncio de hamburguesas: en la foto brilla como oro puro y en la bandeja llega aplastada y tibia. Por si fuera poco, todavía hay quien jura que el acabado prometido era secundario.`,
      visualCue: `Split-screen comparativo entre promo brillante y escena real apagada de ${title}.`,
      overlayType: "sarcastic-popup",
      overlayText: "EFECTO HAMBURGUESA",
      overlaySubtext: "Foto del cartel vs bandeja",
      animation: "zoom",
      sfxCue: sfx,
      transitionIn: "static-glitch",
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
          visualCue: `Diagrama paródico con flechas imposibles sobre escenarios de ${title}.`,
          overlayType: "sarcastic-popup",
          overlayText: "ARQUITECTURA IMPOSIBLE",
          overlaySubtext: "Pegado con celo transparente",
          animation: "shake",
          sfxCue: sfx,
          transitionIn: "whip-pan",
          visualEffect: "shake",
          bRollQuery: query,
          pacingNote: "Ritmo ágil con indignación juguetona.",
        };
      }
      if (media.mediaType === "series") {
        return {
          narration: `Hablemos de las líneas temporales de ${title}, porque aquí la escaleta la ordenó alguien tras cuatro cafés dobles sin dormir. Saltas entre épocas sin aviso ni brújula, obligándote a sacar una pizarra con chinchetas solo para saber en qué año ocurre cada escena. Pues vaya.`,
          visualCue: `Diagrama paródico con flechas temporales cruzadas sobre escenas de ${title}.`,
          overlayType: "sarcastic-popup",
          overlayText: "LÍNEA TEMPORAL IMPOSIBLE",
          overlaySubtext: "Hace falta brújula y mapa",
          animation: "shake",
          sfxCue: sfx,
          transitionIn: "whip-pan",
          visualEffect: "shake",
          bRollQuery: query,
          pacingNote: "Ritmo ágil con indignación juguetona.",
        };
      }
      return {
        narration: `Hablemos del montaje y la geografía de ${title}, porque aquí las transiciones las pegó alguien con prisas de madrugada. Los personajes se teletransportan entre ciudades en medio minuto sin explicación, cargándose cualquier sensación de viaje o peligro real. Pues vaya.`,
        visualCue: `Mapa paródico con saltos imposibles entre planos de ${title}.`,
        overlayType: "sarcastic-popup",
        overlayText: "MONTAJE CON TELETRANSPORTE",
        overlaySubtext: "Geografía opcional en el guion",
        animation: "shake",
        sfxCue: sfx,
        transitionIn: "whip-pan",
        visualEffect: "shake",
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
          visualCue: `Zoom irónico sobre menús sobrecargados o transiciones lentas en ${title}.`,
          overlayType: "sarcastic-popup",
          overlayText: "UX DE HACIENDA EN AGOSTO",
          overlaySubtext: "Seis clics para lo básico",
          animation: "pop",
          sfxCue: sfx,
          transitionIn: "hard-cut",
          visualEffect: "none",
          bRollQuery: query,
          pacingNote: "Sarcasmo cotidiano español con mini diálogo.",
        };
      }
      if (media.mediaType === "series") {
        return {
          narration: `Otro vicio imperdonable de la tele moderna que machaca a ${title}: ${flaw} Estirar una historia de tres capítulos hasta ocho horas por contrato convierte cada episodio intermedio en una sala de espera sin revistas. Menos mal que el botón de saltar existe.`,
          visualCue: `Reloj de arena gigante girando sobre una escena lenta de ${title}.`,
          overlayType: "sarcastic-popup",
          overlayText: "OCHO HORAS PARA UNA PELÍCULA",
          overlaySubtext: "Relleno estirado por contrato",
          animation: "pop",
          sfxCue: sfx,
          transitionIn: "hard-cut",
          visualEffect: "bw-zoom",
          bRollQuery: query,
          pacingNote: "Sarcasmo cotidiano español.",
        };
      }
      return {
        narration: `Otro mal endémico de las superproducciones que arrastra ${title}: ${flaw} Inflar el metraje más allá de las dos horas cuando la historia se queda sin gasolina a los cuarenta minutos convierte la butaca en una prueba olímpica. Una tijera a tiempo habría hecho milagros.`,
        visualCue: `Tijeras animadas pidiendo paso sobre el metraje de ${title}.`,
        overlayType: "sarcastic-popup",
        overlayText: "METRAJE INFLADO SIN GASOLINA",
        overlaySubtext: "Tijera perdida en montaje",
        animation: "pop",
        sfxCue: sfx,
        transitionIn: "hard-cut",
        visualEffect: "bw-zoom",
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
          visualCue: `Repetición en cámara lenta de un fallo absurdo de IA o física en ${title}.`,
          overlayType: "sarcastic-popup",
          overlayText: "NEWTON PIDE EXPLICACIONES",
          overlaySubtext: "Física experimental sin licencia",
          animation: "shake",
          sfxCue: sfx,
          transitionIn: "static-glitch",
          visualEffect: "glitch",
          bRollQuery: query,
          pacingNote: "Aplausos irónicos y corte seco.",
        };
      }
      if (media.mediaType === "series") {
        return {
          narration: `Y cuando crees que por fin pillas las motivaciones en ${title}, el guion improvisa sobre la marcha. Personajes que olvidan sus propios juramentos de un episodio a otro y planes tácticos de marioneta con los hilos enredados. Bravo, aplausos lentos.`,
          visualCue: `Repetición en cámara lenta de una decisión absurda de personaje en ${title}.`,
          overlayType: "sarcastic-popup",
          overlayText: "AMNESIA DE GUIONISTAS",
          overlaySubtext: "Motivaciones a la carta",
          animation: "shake",
          sfxCue: sfx,
          transitionIn: "static-glitch",
          visualEffect: "glitch",
          bRollQuery: query,
          pacingNote: "Aplausos irónicos y corte seco.",
        };
      }
      return {
        narration: `Y cuando crees que el tercer acto de ${title} va a sorprenderte, saca el manual cutre del cine comercial: rayo gigante al cielo, ejército genérico de CGI y coreografías oscuras donde no distingues un puñetazo de un estornudo. Bravo, aplausos lentos.`,
        visualCue: `Cámara lenta irónica sobre plano saturado de efectos digitales en ${title}.`,
        overlayType: "sarcastic-popup",
        overlayText: "RAYO AL CIELO EN EL CLÍMAX",
        overlaySubtext: "Manual del blockbuster genérico",
        animation: "shake",
        sfxCue: sfx,
        transitionIn: "static-glitch",
        visualEffect: "glitch",
        bRollQuery: query,
        pacingNote: "Aplausos irónicos y corte seco.",
      };
    },
  },
  {
    actIndex: 2,
    build: ({ title, sfx, query }) => ({
      narration: `Mira cómo ${title} gestiona sus momentos grandes: en lugar de darte tres secuencias inolvidables bien afinadas, te suelta doce copias descafeinadas del mismo molde. Cantidad industrial frente a cariño de verdad. Así no hay quien remonte, macho.`,
      visualCue: `Contador rápido sumando apariciones clónicas en ${title}.`,
      overlayType: "sarcastic-popup",
      overlayText: "PRODUCCIÓN EN CADENA",
      overlaySubtext: "Cantidad > Memorabilidad",
      animation: "slide",
      sfxCue: sfx,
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
          narration: `Y ojo con la moda asquerosa que rodea a ${title}: sacarlo a medio hornear y prometer que dentro de seis meses lo arreglan con un parche de cuarenta y ocho gigas. Qué maravilla pagar precio completo para hacer de becario de pruebas gratis.`,
          visualCue: `Barra de descarga eterna con sello "PARCHE DÍA UNO: 48 GB" y tinte rojo.`,
          overlayType: "sarcastic-popup",
          overlayText: "BETA DE PAGO COMPLETO",
          overlaySubtext: "Ya lo arreglaremos en otoño",
          animation: "zoom",
          sfxCue: "flash-boom",
          transitionIn: "zoom-cut",
          visualEffect: "rage-red",
          bRollQuery: query,
          pacingNote: "Indignación afilada contra la industria.",
        };
      }
      if (media.mediaType === "series") {
        return {
          narration: `Y ojo con la moda asquerosa de las plataformas alrededor de ${title}: dejar cinco tramas colgadas confiando en futuras temporadas mientras la guillotina de la cancelación cuelga del techo. Qué maravilla invertir diez horas para llevarte un «continuará» eterno.`,
          visualCue: `Cartel parpadeante de "RENOVACIÓN PENDIENTE" con tinte rojo sobre ${title}.`,
          overlayType: "sarcastic-popup",
          overlayText: "RULETA DE CANCELACIÓN",
          overlaySubtext: "Tramas abiertas sin garantía",
          animation: "zoom",
          sfxCue: "flash-boom",
          transitionIn: "zoom-cut",
          visualEffect: "rage-red",
          bRollQuery: query,
          pacingNote: "Indignación afilada contra el streaming.",
        };
      }
      return {
        narration: `Y ojo con la moda asquerosa de los estudios alrededor de ${title}: cargarse el cierre de la película para meter guiños forzados a secuelas y universos compartidos que nadie pidió. Qué maravilla pagar entrada para ver un anuncio de dos horas.`,
        visualCue: `Cartel irónico de "UNIVERSO COMPARTIDO" con tinte rojo sobre ${title}.`,
        overlayType: "sarcastic-popup",
        overlayText: "CEBO DE SECUELA FORZADO",
        overlaySubtext: "Anuncio en vez de desenlace",
        animation: "zoom",
        sfxCue: "flash-boom",
        transitionIn: "zoom-cut",
        visualEffect: "rage-red",
        bRollQuery: query,
        pacingNote: "Indignación afilada contra los estudios.",
      };
    },
  },
  {
    actIndex: 3,
    build: ({ title, sfx, query }) => ({
      narration: `Y los diálogos son comedia involuntaria pura. En ${title} nadie habla como una persona normal; todos sueltan discursos mirando al horizonte para explicarte con cucharilla lo que ya ves en pantalla. Sutil como un camión de mudanzas entrando por la ventana.`,
      visualCue: `Subtítulos paródicos gigantes resaltando una línea pomposa de ${title}.`,
      overlayType: "sarcastic-popup",
      overlayText: "EXPOSICIÓN CON CUCHARILLA",
      overlaySubtext: "Sutilidad bajo cero",
      animation: "pop",
      sfxCue: sfx,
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
      visualCue: "Viñeta cómica de debate en foro con filtro dramático en blanco y negro.",
      overlayType: "sarcastic-popup",
      overlayText: "ES QUE NO LO ENTIENDES™",
      overlaySubtext: "Escudo oficial del fandom",
      animation: "shake",
      sfxCue: sfx,
      transitionIn: "static-glitch",
      visualEffect: "shake",
      bRollQuery: query,
      pacingNote: "Contraste directo contra excusas típicas.",
    }),
  },
  {
    actIndex: 3,
    build: ({ title, sfx, query }) => ({
      narration: `Un segundo que hablo con el editor: ¿cuántas horas llevamos recortando clips de ${title} para encontrar tres minutos seguidos sin ningún despropósito? Demasiadas, ¿verdad? Pues nada, otro café cargado y seguimos con esta terapia de grupo.`,
      visualCue: `Corte con barras SMPTE y cartel "PAUSA TÉCNICA DE MONTAJE".`,
      overlayType: "sarcastic-popup",
      overlayText: "TERAPIA DE MONTAJE",
      overlaySubtext: "Cuarto café de la tarde",
      animation: "pop",
      sfxCue: "smpte-beep",
      transitionIn: "smpte-cut",
      visualEffect: "none",
      bRollQuery: query,
      pacingNote: "Ruptura de cuarta pared relajada y cercana.",
    }),
  },
  {
    actIndex: 1,
    build: ({ title, media, fact, sfx, query }) => {
      if (media.mediaType === "videogame") {
        return {
          narration: `Detrás del estruendo inicial de ${title} hay una lección que nunca aprendemos: ${fact} Nos basta un tráiler con música épica para sacar la cartera antes de leer una sola opinión honesta, y luego a llorar el fin de semana del estreno.`,
          visualCue: `Animación paródica de billetes volando hacia un cartel de "RESERVA YA".`,
          overlayType: "sarcastic-popup",
          overlayText: "CULTURA DE LA RESERVA",
          overlaySubtext: "Nunca aprendemos",
          animation: "slide",
          sfxCue: sfx,
          transitionIn: "whip-pan",
          visualEffect: "none",
          bRollQuery: query,
          pacingNote: "Autocrítica divertida al público y al hype.",
        };
      }
      if (media.mediaType === "series") {
        return {
          narration: `Detrás del estruendo inicial de ${title} hay una lección que nunca aprendemos: ${fact} Nos basta un cartel gigante en portada para tragarnos el hype entero, y luego llegan las caras largas a mitad de temporada.`,
          visualCue: `Banner gigante de tendencias con texto paródico "TOP 1 POR INERCIA".`,
          overlayType: "sarcastic-popup",
          overlayText: "HYPE DE ALGORITMO",
          overlaySubtext: "Top 1 por pura inercia",
          animation: "slide",
          sfxCue: sfx,
          transitionIn: "whip-pan",
          visualEffect: "none",
          bRollQuery: query,
          pacingNote: "Autocrítica divertida al hype televisivo.",
        };
      }
      return {
        narration: `Detrás del estruendo inicial de ${title} hay una lección que nunca aprendemos: ${fact} Nos basta un avance que quema los mejores chistes para llenar la sala el viernes, y luego salimos mirando el suelo en silencio.`,
        visualCue: `Cartel de cine luminoso parpadeando con texto "TRÁILER CON SPOILER TOTAL".`,
        overlayType: "sarcastic-popup",
        overlayText: "TRÁILER CON SPOILER TOTAL",
        overlaySubtext: "Lo mejor duraba dos minutos",
        animation: "slide",
        sfxCue: sfx,
        transitionIn: "whip-pan",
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
      visualCue: "Ondas de audio paródicas pasando de pico épico a línea plana con grillos.",
      overlayType: "sarcastic-popup",
      overlayText: "PRESUPUESTO INTERMITENTE",
      overlaySubtext: "De orquesta a silencio incómodo",
      animation: "zoom",
      sfxCue: sfx,
      transitionIn: "hard-cut",
      visualEffect: "none",
      bRollQuery: query,
      pacingNote: "Contraste auditivo bien marcado.",
    }),
  },
  {
    actIndex: 2,
    build: ({ title, media, sfx, query }) => ({
      narration: `El segundo tercio de ${title} sufre el mal clásico de cualquier ${media.singular} sin tijera en montaje: ideas que daban para veinte minutos brillantes se estiran tres horas repitiendo la misma fórmula con distinta decoración. Ahorradnos el trámite, por favor.`,
      visualCue: `Calendario pasando hojas rápidamente sobre una secuencia monótona de ${title}.`,
      overlayType: "sarcastic-popup",
      overlayText: "SIN TIJERA EN EDICIÓN",
      overlaySubtext: "El síndrome del segundo acto",
      animation: "slide",
      sfxCue: sfx,
      transitionIn: "whip-pan",
      visualEffect: "none",
      bRollQuery: query,
      pacingNote: "Ritmo ágil que señala la falta de concisión.",
    }),
  },
  {
    actIndex: 4,
    build: ({ title, sfx, query }) => ({
      narration: `Lo que sí me quita el sombrero es el ingenio del fandom de ${title}. Donde los creadores dejaron un agujero del tamaño de un estadio, los fans escribieron ensayos de cuarenta páginas inventando teorías cósmicas para taparlo. Ponedlos en nómina ya.`,
      visualCue: `Pizarra de conspiraciones con hilos rojos conectando detalles absurdos de ${title}.`,
      overlayType: "callback-meme",
      overlayText: "TEORÍAS DE 40 PÁGINAS",
      overlaySubtext: "Los fans haciendo horas extra",
      animation: "zoom",
      sfxCue: sfx,
      transitionIn: "zoom-cut",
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
      overlayType: "sarcastic-popup",
      overlayText: "CHISPAZOS DE VALENTÍA",
      overlaySubtext: "Honor a quien lo merece",
      animation: "slide",
      sfxCue: sfx,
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
      visualCue: `Filtro retro VHS con glitch sobre uno de los momentos peor envejecidos de ${title}.`,
      overlayType: "sarcastic-popup",
      overlayText: "ENVEJECIÓ COMO LECHE AL SOL",
      overlaySubtext: "Cápsula del tiempo involuntaria",
      animation: "pop",
      sfxCue: sfx,
      transitionIn: "static-glitch",
      visualEffect: "glitch",
      bRollQuery: query,
      pacingNote: "Ironía ágil y remate colorido.",
    }),
  },
  {
    actIndex: 2,
    build: ({ title, sfx, query }) => ({
      narration: `Al final, el peor enemigo de ${title} no somos los gruñones como yo, sino la memoria del público. Cuando sabes que existen obras en la misma estantería que respetan tu inteligencia de principio a fin, conformarse con este caos a medio cocer cuesta un mundo.`,
      visualCue: `Barrido comparativo entre estantería de clásicos y portada de ${title}.`,
      overlayType: "sarcastic-popup",
      overlayText: "LA COMPETENCIA NO PERDONA",
      overlaySubtext: "El listón estaba altísimo",
      animation: "zoom",
      sfxCue: sfx,
      transitionIn: "whip-pan",
      visualEffect: "none",
      bRollQuery: query,
      pacingNote: "Conclusión sólida del bloque analítico.",
    }),
  },
  {
    actIndex: 1,
    build: ({ title, sfx, query }) => ({
      narration: `Y espera, que lo mejor de la campaña de ${title} eran las entrevistas previas al estreno. —¿Qué hace especial a vuestro proyecto? —Hemos puesto muchísima pasión y un mundo vivo que respira. Traducción simultánea del idioma corporativo: no tenemos ni idea de cómo cerrar el tercer acto.`,
      visualCue: `Montaje rápido de entrevistas promocionales con sello irónico de "HUMO EN DIRECTO".`,
      overlayType: "sarcastic-popup",
      overlayText: "MUNDO VIVO QUE RESPIRA™",
      overlaySubtext: "Traducción: sin rumbo fijo",
      animation: "pop",
      sfxCue: sfx,
      transitionIn: "static-glitch",
      visualEffect: "shake",
      bRollQuery: query,
      pacingNote: "Mock-dialogue corto burlando entrevistas de marketing.",
    }),
  },
  {
    actIndex: 2,
    build: ({ title, sfx, query }) => ({
      narration: `Otro detalle que te saca de quicio en ${title} es lo mal que gestiona la recompensa por tu esfuerzo. Te pegas un curro monumental superando el tramo más pesado, esperas un momento memorable a la altura... y te sueltan una palmadita en la espalda con confeti de baratillo. Pues qué alegría, macho.`,
      visualCue: "Cofre o premio paródico abriéndose para revelar absolutamente nada con grillos.",
      overlayType: "sarcastic-popup",
      overlayText: "PREMIO DE BARATILLO",
      overlaySubtext: "Tanto esfuerzo para esto",
      animation: "zoom",
      sfxCue: "crickets-deadpan",
      transitionIn: "hard-cut",
      visualEffect: "bw-zoom",
      bRollQuery: query,
      pacingNote: "Contraste seco tras esfuerzo inflado.",
    }),
  },
  {
    actIndex: 3,
    build: ({ title, sfx, query }) => ({
      narration: `Es que llegas a un punto con ${title} en el que ya ni te enfadas, simplemente te entra la risa floja de la desesperación. Ves venir el siguiente tropezón desde tres kilómetros de distancia y te sorprendes animando al desastre solo para comprobar hasta dónde son capaces de llegar.`,
      visualCue: "Plano desencajado con risa nerviosa y tinte rojo suave temblando.",
      overlayType: "sarcastic-popup",
      overlayText: "FASE DE RISA FLOJA",
      overlaySubtext: "Aceptación del desastre",
      animation: "shake",
      sfxCue: sfx,
      transitionIn: "zoom-cut",
      visualEffect: "rage-red",
      bRollQuery: query,
      pacingNote: "Escalada hacia la resignación cómica.",
    }),
  },
  {
    actIndex: 4,
    build: ({ title, sfx, query }) => ({
      narration: `Y luego están las recopilaciones de internet sobre ${title}, que deberían declararse patrimonio cultural de la humanidad. Gente editando durante semanas para sincronizar cada tropiezo con música de circo clásica. Si la obra original hubiera tenido la mitad de ese cariño, otro gallo nos cantaría.`,
      visualCue: `Collage vibrante de memes y ediciones comunitarias sobre ${title}.`,
      overlayType: "callback-meme",
      overlayText: "PATRIMONIO DE INTERNET",
      overlaySubtext: "Más cariño que el original",
      animation: "pop",
      sfxCue: sfx,
      transitionIn: "whip-pan",
      visualEffect: "none",
      bRollQuery: query,
      pacingNote: "Ritmo ágil celebrando la creatividad de los fans.",
    }),
  },
];

function compileActsToScriptDocument(
  blueprints: ActBlueprint[],
  trollScore: { score: string; verdictLine: string },
  dossier: ResearchDossier,
  style: MuzskaStyleDNA,
  jobId: string,
  targetMinSeconds: number,
  generationMode: "llm" | "deterministic-fallback",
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
    workingActs.flatMap((a) => a.scenes.map((s) => normalizeClause(s.overlayText))),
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
    if (usedOverlays.has(normalizeClause(overlayText))) {
      overlayText = `${overlayText} #${beatIdx}`;
    }
    usedOverlays.add(normalizeClause(overlayText));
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

  const acts: ScriptAct[] = workingActs.map((act) => {
    let actSeconds = 0;
    const scenes: ScriptScene[] = act.scenes.map((scene, idx) => {
      const words = countWords(scene.narration);
      const seconds = estimateSecondsForWords(words, effectiveWpm);
      totalWordCount += words;
      actSeconds += seconds;
      return {
        sceneId: `act${act.actNumber}_scene${String(idx + 1).padStart(2, "0")}`,
        actNumber: act.actNumber,
        narration: scene.narration,
        ttsNarration: prepareTtsNarration(scene.narration),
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
        },
        sfxCue: scene.sfxCue,
        transitionIn: scene.transitionIn,
        visualEffect: scene.visualEffect,
        bRollQuery: scene.bRollQuery,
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
    `Eres el guionista principal de "Poniendo a Parir" siguiendo el Style DNA auténtico de Muzska89 (${style.name}).`,
    `Persona: ${style.voice.persona}`,
    `Perfil de energía: ${style.voice.energyProfile}`,
    "",
    "Reglas de tono Muzska89 v4 obligatorias:",
    ...style.voice.toneRules.map((rule) => `  - ${rule}`),
    "  - PROHIBIDO sonar a ensayo educado o leer un índice en el Acto 1 ('Hoy vamos a diseccionar paso por paso', 'Fíjate además', 'Llegamos al juicio final de este viaje').",
    "  - Incluye al menos 1 diálogo cómico deadpan (—Oye, ¿y esto? —No, chaval...) por acto en los Actos 2, 3 y 4.",
    "  - Alterna energía explosiva (rage-red / explosion) con caídas secas en blanco y negro (bw-zoom) y cortes abruptos de barras SMPTE (smpte-cut).",
    "",
    "Estructuras cómicas a aplicar:",
    comedicBlock,
    "",
    `Frases icónicas disponibles (la bienvenida solo en el Acto 1): ${style.catchphrases.join(" | ")}`,
    `Convenciones visuales: ${style.visualGagConventions.join(" | ")}`,
    `Paleta de SFX permitida: ${style.audioCues.sfxPalette.join(", ")}`,
    `Campos de edición obligatorios por escena: transitionIn ("hard-cut" | "smpte-cut" | "static-glitch" | "whip-pan" | "flash-white" | "zoom-cut") y visualEffect ("none" | "explosion" | "bw-zoom" | "rage-red" | "shake" | "glitch").`,
    "",
    "Estructura obligatoria de 6 actos:",
    actsBlock,
    "",
    `Genera un ScriptDocument JSON estricto para "${dossier.title}" (${dossier.mediaType}).`,
    "Requisitos técnicos y de calidad:",
    `- Duración mínima real tras eliminar pausas: ${minSeconds}s (>= ${minWords} palabras a ~${effectiveWpm} WPM efectivos).`,
    mediaCoherenceRule,
    "- CERO frases repetidas verbatim y CERO copy-paste enciclopédico de Wikipedia.",
    `- PROHIBIDO usar clichés de IA o intros de Wikipedia: ${style.voice.forbiddenCliches.join(", ")}.`,
    "- Acto 5 debe incluir una concesión honesta basada en dossier.redeemingQualities.",
    `- La nota troll (trollScore.score) DEBE ser absurda y no meramente numérica (ej: "6,5 hitboxes fantasmas de 10", nunca un aburrido "3.5 / 10").`,
    "- Toda escena con hyperFrameOverlay.type === 'scorecard' DEBE incluir hyperFrameOverlay.score y hyperFrameOverlay.badge explícitos.",
    `- jobId: "${jobId}", styleVersion: "${style.version}", generationMode: "llm".`,
    `Dossier de investigación: ${JSON.stringify(dossier)}`,
    "Devuelve únicamente el objeto JSON válido sin bloques de markdown.",
  ].join("\n");
}

function extractJsonObject(rawText: string): unknown | null {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced?.[1]?.trim() ?? trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    return null;
  }
}

export class MuzskaScriptwriter {
  private readonly geminiApiKey?: string;
  private readonly openaiApiKey?: string;
  private readonly forceDeterministic: boolean;
  private readonly fetchImpl: ScriptFetchLike;
  private readonly timeoutMs: number;

  constructor(options: ScriptwriterOptions = {}) {
    this.geminiApiKey = options.geminiApiKey ?? process.env.GEMINI_API_KEY;
    this.openaiApiKey = options.openaiApiKey ?? process.env.OPENAI_API_KEY;
    this.forceDeterministic = options.forceDeterministic ?? false;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.timeoutMs = options.timeoutMs ?? 30000;
  }

  async generate(
    dossier: ResearchDossier,
    style: MuzskaStyleDNA = DEFAULT_MUZSKA_STYLE_DNA,
    options: Pick<ScriptwriterOptions, "jobId" | "minDurationMinutes"> = {},
  ): Promise<ScriptDocument> {
    const jobId = options.jobId ?? `job_${Date.now()}`;
    const minSeconds = Math.max(
      (options.minDurationMinutes ?? DEFAULT_MIN_DURATION_MINUTES) * 60,
      MIN_PRODUCTION_DURATION_SECONDS,
    );

    if (!this.forceDeterministic) {
      if (this.geminiApiKey && this.geminiApiKey.trim().length > 0) {
        const llmScript = await this.tryGemini(
          dossier,
          style,
          minSeconds,
          jobId,
          this.geminiApiKey.trim(),
        );
        if (llmScript) {
          return llmScript;
        }
      }

      if (this.openaiApiKey && this.openaiApiKey.trim().length > 0) {
        const llmScript = await this.tryOpenAI(
          dossier,
          style,
          minSeconds,
          jobId,
          this.openaiApiKey.trim(),
        );
        if (llmScript) {
          return llmScript;
        }
      }
    }

    const { acts, trollScore } = buildDeterministicActs(dossier, style);
    return compileActsToScriptDocument(
      acts,
      trollScore,
      dossier,
      style,
      jobId,
      minSeconds,
      "deterministic-fallback",
    );
  }

  private async tryGemini(
    dossier: ResearchDossier,
    style: MuzskaStyleDNA,
    minSeconds: number,
    jobId: string,
    apiKey: string,
  ): Promise<ScriptDocument | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
      const response = await this.fetchImpl(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: buildLlmPrompt(dossier, style, minSeconds, jobId) }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.8 },
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        return null;
      }

      const data = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) {
        return null;
      }

      return this.validateLlmScript(rawText, minSeconds);
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  private async tryOpenAI(
    dossier: ResearchDossier,
    style: MuzskaStyleDNA,
    minSeconds: number,
    jobId: string,
    apiKey: string,
  ): Promise<ScriptDocument | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchImpl("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          response_format: { type: "json_object" },
          temperature: 0.8,
          messages: [
            { role: "system", content: "Eres un guionista experto en el estilo de Muzska89." },
            { role: "user", content: buildLlmPrompt(dossier, style, minSeconds, jobId) },
          ],
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        return null;
      }

      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const rawText = data.choices?.[0]?.message?.content;
      if (!rawText) {
        return null;
      }

      return this.validateLlmScript(rawText, minSeconds);
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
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
