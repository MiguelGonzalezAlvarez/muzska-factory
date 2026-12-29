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
} from "@muzska/contracts";
import { prepareTtsNarration } from "./phonetics.ts";

/**
 * Calibrates script word count against real edge-tts (+6% rate) + auto-editor
 * pause removal (~14-16% compression), ensuring a >= 720s script renders >= 720s.
 */
export const EFFECTIVE_WPM_FACTOR = 1.18;
export const MIN_CALIBRATED_WORD_COUNT = 2350;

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
  act1ExitPenalty: string;
  act2HypeAction: string;
  act2PremiseAction: string;
  act2CorporateStamp: string;
  act2HookTrapNarration: string;
  act2HookTrapOverlay: string;
  act2HookTrapSubtext: string;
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
      "Castilian Spanish (es-ES) colloquial cadence with sharp irony and theatrical exaggeration.",
      "Alternate between genuine design literacy (pacing, level design, hitboxes, atmosphere, narrative coherence) and absurd comedic hyperbole.",
      "Break the fourth wall periodically to mock corporate marketing, pre-order culture, or the video's own absurd editing.",
      "Never sound like a corporate press release, Wikipedia summary, or polite AI assistant.",
      "Use rhythmic contrast: build up a sarcastic praise sentence, then smash-cut into a blunt reality check.",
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
      name: "Absurdist Escalation",
      description:
        "Take a minor mechanical flaw or plot hole and escalate it into a ridiculous cosmic or historical catastrophe.",
      examplePattern:
        "Si el ascensor de un molino te sube hasta un volcán en el cielo, aquí alguien ha suspendido geografía y física cuántica a la vez.",
    },
    {
      name: "The Soulsborne Benchmark",
      description:
        "Compare hand-holding modern design unfavorably against unforgiving, atmospheric classics like Dark Souls or Bloodborne.",
      examplePattern:
        "Mientras otros juegos te ponen una flecha gigante de neón para cruzar una puerta, Dark Souls te da una espada rota y te desea suerte.",
    },
    {
      name: "Self-Deprecation & Fourth-Wall Break",
      description:
        "Mock the narrator's own obsession, upload schedule, or editing budget mid-rant to keep the persona grounded and likable.",
      examplePattern:
        "Sí, llevo doce minutos gritándole a píxeles de hace años, ¿y qué? Al menos esto tiene más guion que el modo campaña.",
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
      role: "Drop straight into a provocative premise or absurd scenario, slam the title card, and establish why this title deserves the roast.",
      targetPercentOfDuration: 10,
      requiredBeats: [
        "Provocative hook",
        "PONIENDO A PARIR title card slam",
        "Plant running gag #1",
      ],
    },
    {
      actNumber: 2,
      id: "hype-vs-reality",
      title: "Premise, Marketing Hype vs Cold Reality",
      role: "Contrast the trailers, press quotes, and fandom expectations with what actually shipped on day one.",
      targetPercentOfDuration: 18,
      requiredBeats: [
        "Trailer/marketing promise breakdown",
        "First-hour player experience",
        "Sarcastic popup gag",
      ],
    },
    {
      actNumber: 3,
      id: "core-dissection",
      title: "Core Mechanics / Plot & Pacing Dissection",
      role: "Deep analytical breakdown of gameplay loops, writing, AI, level design, or cinematography—alternating sharp critique with rapid-fire visual jokes.",
      targetPercentOfDuration: 30,
      requiredBeats: [
        "System/plot pillar 1 critique",
        "System/plot pillar 2 critique",
        "Comparison against genre gold standard",
        "Deadpan comedic contrast",
      ],
    },
    {
      actNumber: 4,
      id: "absurdity-rant-peak",
      title: "The Absurdity & Rant Climax",
      role: "Focus on the most egregious flaws, controversies, or baffling creative decisions with escalating theatrical outrage.",
      targetPercentOfDuration: 22,
      requiredBeats: [
        "Worst flaw deep-dive",
        "Escalating rant with rapid cuts",
        "Fourth-wall editing joke",
      ],
    },
    {
      actNumber: 5,
      id: "gag-callback-montage",
      title: "Visual Gag & Callback Montage",
      role: "Acknowledge the genuinely redeeming qualities (fairness check) while detonating earlier callbacks and community memes.",
      targetPercentOfDuration: 10,
      requiredBeats: [
        "Honest redeeming-qualities concession",
        "Callback payoff from Act 1",
        "Community meme showcase",
      ],
    },
    {
      actNumber: 6,
      id: "verdict-troll-score",
      title: "Final Verdict & Troll Score",
      role: "Deliver an honest bottom-line takeaway followed by an absurd, non-numeric Muzska-style troll score and abrupt punchline outro.",
      targetPercentOfDuration: 10,
      requiredBeats: [
        "Honest final synthesis (zero AI clichés)",
        "Absurd troll scorecard",
        "Abrupt smash-to-black sign-off",
      ],
    },
  ],
  visualGagConventions: [
    "Hard zoom-in (120-140%) with camera shake on punchlines and exasperated rhetorical questions.",
    "High-contrast bold yellow/white impact popups with black stroke for sarcastic annotations.",
    "Freeze-frame + grayscale desaturation + sad violin/record-scratch when highlighting a blatant flaw.",
    "Chapter title cards styled as gritty 'PONIENDO A PARIR' banners every act transition.",
    "Rapid B-roll cuts every 12-18 seconds so the screen is never a static gameplay loop.",
  ],
  audioCues: {
    sfxPalette: [
      "record-scratch",
      "vine-boom",
      "explosion",
      "flash-boom",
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
      act1ExitPenalty: "pedir reembolsos",
      act2HypeAction: "reservaba ediciones coleccionista a ciegas",
      act2PremiseAction: "ser jugada a las tres de la madrugada",
      act2CorporateStamp: "HUMO AAA",
      act2HookTrapNarration:
        "Es el truco clásico para que se cierre la ventana de devolución antes de que descubras el pastel.",
      act2HookTrapOverlay: "REEMBOLSO CADUCADO",
      act2HookTrapSubtext: "Caíste en la trampa",
      act3BenchmarkLine:
        "Si lo pones al lado de referentes clásicos como Dark Souls o los grandes hitos hechos con la mitad de presupuesto y el triple de oficio, el contraste da vértigo.",
      act5MemeOverlay: "NO ES UN BUG, ES ARTE",
      trollScore: "6,5 hitboxes fantasmas y un ascensor imposible de 10",
      trollVerdict:
        "Te prometieron el santo grial del género y te dieron un festival de parches Día Uno con chispazos brillantes.",
    };
  }
  if (mediaType === "series") {
    return {
      mediaType,
      singular: "serie",
      article: "esta serie",
      verbAction: "ver",
      titleCardSubtext: "Autopsia televisiva sin anestesia",
      act1ExitPenalty: "cancelar la suscripción",
      act2HypeAction: "se preparaba para el maratón definitivo de madrugada",
      act2PremiseAction: "ser devorada de un tirón un fin de semana",
      act2CorporateStamp: "HUMO DE STREAMING",
      act2HookTrapNarration:
        "Es el clásico piloto trampa diseñado para engancharte al algoritmo antes de desinflarse en el episodio tres.",
      act2HookTrapOverlay: "PILOTO TRAMPA ACTIVADO",
      act2HookTrapSubtext: "El algoritmo ya te atrapó",
      act3BenchmarkLine:
        "Si la pones al lado de referentes televisivos como Breaking Bad, Chernobyl o las primeras temporadas de Juego de Tronos, el contraste da vértigo.",
      act5MemeOverlay: "NO ES RELLENO, ES LORE",
      trollScore: "3 cliffhangers de relleno y medio guion sobre 10",
      trollVerdict:
        "Presupuesto de superproducción desperdiciado en diálogos de ascensor y giros que se ven venir desde Marte.",
    };
  }
  return {
    mediaType,
    singular: "película",
    article: "esta película",
    verbAction: "aguantar",
    titleCardSubtext: "Autopsia cinematográfica sin anestesia",
    act1ExitPenalty: "reclamar dos horas de su vida",
    act2HypeAction: "hacía cola en el cine el viernes del estreno",
    act2PremiseAction: "ser disfrutada en pantalla grande con palomitas",
    act2CorporateStamp: "HUMO DE TAQUILLA",
    act2HookTrapNarration:
      "Es el anzuelo clásico del primer acto para que ya hayas pagado la entrada cuando el guion decide estrellarse.",
    act2HookTrapOverlay: "ENTRADA YA PAGADA",
    act2HookTrapSubtext: "Tarde para salir de la sala",
    act3BenchmarkLine:
      "Si la comparas con referentes del cine como El Señor de los Anillos, Mad Max o Blade Runner hechos con oficio de verdad, el contraste da vértigo.",
    act5MemeOverlay: "NO ES UN FALLO, ES CINE",
    trollScore: "4 explosiones de CGI sin guion de 10",
    trollVerdict:
      "Un tráiler glorioso enganchado a dos horas de conveniencias narrativas y humo en pantalla gigante.",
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
        narration: `Imagina levantarte un domingo tranquilo, prepararte un café decente y decidir que hoy toca darle una oportunidad seria a ${title}. Qué inocencia la tuya, criatura. A los diez minutos ya estás mirando al techo preguntándote qué pecado cometiste en otra vida para acabar así.`,
        visualCue: `Plano frío de ${title} congelado en su momento más torpe con zoom dramático en blanco y negro.`,
        overlayType: "sarcastic-popup",
        overlayText: "ERROR FATAL DE DOMINGO",
        overlaySubtext: title,
        animation: "zoom",
        sfxCue: fx(0),
        bRollQuery: q(0),
        pacingNote: "Seco y cómplice, pausa breve antes del golpe de cabecera.",
      },
      {
        narration: `${greeting} ${introWelcome} Hoy subimos a la mesa de autopsias a ${title}, ${media.article} que media internet defendió como la cumbre del arte moderno mientras la otra media la usa como excusa para ${media.act1ExitPenalty}. Agarraos el sombrero, que no vamos a dejar títere con cabeza.`,
        visualCue: `Entrada explosiva de cabecera Poniendo a Parir con montaje frenético de clips de ${title}.`,
        overlayType: "title-card",
        overlayText: `PONIENDO A PARIR: ${title.toUpperCase()}`,
        overlaySubtext: media.titleCardSubtext,
        animation: "shake",
        sfxCue: "explosion",
        bRollQuery: q(0),
        pacingNote: "Energía alta de cabecera con golpe explosivo, pausa breve para respirar.",
      },
      {
        narration: `Antes de que salten los abogados de oficio en los comentarios acusándome de no captar la visión trascendental del equipo creativo: calma, fieras. Me he tragado ${title} de principio a créditos, con sus chispazos decentes y sus crímenes contra el sentido común. Spoiler: sale regular tirando a siniestro total.`,
        visualCue: `Pantalla dividida entre comentarios indignados ficticios y clip absurdo de ${title}.`,
        overlayType: "sarcastic-popup",
        overlayText: "SÍ, ME LO HE TERMINADO",
        overlaySubtext: "Contra el consejo de mi médico",
        animation: "pop",
        sfxCue: fx(2),
        bRollQuery: q(1),
        pacingNote: "Ironía directa a cámara, remate seco.",
      },
      {
        narration: `Lo más fascinante de ${title} no es que sea un desastre cutre de serie B con el que te echas unas risas rápidas y a otra cosa. Al contrario: lo que escuece de verdad es ver talento real enterrado bajo tres metros de prisas corporativas y decisiones que nadie supervisó.`,
        visualCue: `Transición rápida comparando un plano inspirado con un tropiezo ridículo de ${title}.`,
        overlayType: "sarcastic-popup",
        overlayText: "POTENCIAL ENTERRADO",
        overlaySubtext: "Expediente X creativo",
        animation: "slide",
        sfxCue: fx(4),
        bRollQuery: q(2),
        pacingNote: "Tono analítico que prepara el contraste cómico.",
      },
      {
        narration: `Hoy vamos a abrir ${title} en canal paso por paso: primero desmontamos el circo del marketing, luego diseccionamos sus costuras internas, después entramos en el pico nuclear del absurdo y cerramos con los mejores memes y una nota troll a la altura. Vamos al lío.`,
        visualCue: "Mapa rápido de los seis actos con barrido agresivo hacia el segundo bloque.",
        overlayType: "chapter-banner",
        overlayText: "ÍNDICE DE LA AUTOPSIA",
        overlaySubtext: "Seis actos sin anestesia",
        animation: "slide",
        sfxCue: fx(4),
        bRollQuery: q(3),
        pacingNote: "Aceleración hacia el acto 2.",
      },
    ],
  };

  const act2: ActBlueprint = {
    actNumber: 2,
    id: "hype-vs-reality",
    title: "Premise, Marketing Hype vs Cold Reality",
    scenes: [
      {
        narration: `Rebobinemos hasta la campaña de promoción, cuando los tráilers de ${title} retumbaban con trompetas apocalípticas y la gente ${media.act2HypeAction}. ${marketingCatch} Te lo vendían como si fuese a curar la calvicie y arreglar el tráfico de los lunes.`,
        visualCue: "Montaje del tráiler oficial con brillos dorados exagerados y tono paródico.",
        overlayType: "chapter-banner",
        overlayText: "ACTO II: HYPE CONTRA REALIDAD",
        overlaySubtext: "Lo que prometía el PowerPoint",
        animation: "zoom",
        sfxCue: fx(5),
        bRollQuery: q(0),
        pacingNote: "Tono épico paródico imitando locutor de tráiler.",
      },
      {
        narration: `Y claro, uno pica el anzuelo con la guardia baja. ${factAt(0, `${title} prometió marcar una época con una ambición desmedida.`)} Sobre el papel la propuesta sonaba a gloria bendita, con una premisa oscura y ambiciosa que pedía a gritos ${media.act2PremiseAction}. En realidad, el golpe llega en cuanto termina la presentación.`,
        visualCue: `Corte brusco con vinilo rayado pasando del tráiler al momento más cutre de ${title}.`,
        overlayType: "sarcastic-popup",
        overlayText: "LO QUE PEDISTE VS LO QUE LLEGÓ",
        overlaySubtext: "Efecto catálogo de internet",
        animation: "shake",
        sfxCue: fx(0),
        bRollQuery: q(4),
        pacingNote: "Caída brusca de ritmo para maximizar el contraste.",
      },
      {
        narration: `Ahí te sacude la cruda realidad como una puerta giratoria sin freno. ${factAt(1, `La producción de ${title} arrastró recortes visibles y decisiones partidas en dos.`)} No hablamos de un par de aristas sin pulir: da la sensación de que dos equipos trabajaron en plantas distintas del edificio sin hablarse ni en la máquina del café.`,
        visualCue: `Comparativa lado a lado con lupa digital destacando inconsistencias en ${title}.`,
        overlayType: "sarcastic-popup",
        overlayText: "COMUNICACIÓN INTERNA: CERO",
        overlaySubtext: "Ni un triste correo",
        animation: "pop",
        sfxCue: fx(3),
        bRollQuery: q(4),
        pacingNote: "Ritmo ágil, enfatizando el choque interno de producción.",
      },
      {
        narration: `Y ojito con la tormenta que estalló desde la primera semana: ${contAt(0, `El contraste brutal entre los adelantos de ${title} y el producto final.`)} Cada vez que el público señalaba un recorte descarado, salía un portavoz con traje caro jurando que todo formaba parte de la visión creativa original. Claro que sí, campeón.`,
        visualCue: `Captura estilizada de comunicado corporativo con sello rojo gigante de "${media.act2CorporateStamp}".`,
        overlayType: "sarcastic-popup",
        overlayText: "VISIÓN CREATIVA™",
        overlaySubtext: "Traducción: no llegábamos a fecha",
        animation: "shake",
        sfxCue: fx(5),
        bRollQuery: q(1),
        pacingNote: "Sarcasmo punzante, subida ligera de energía.",
      },
      {
        narration: `Mientras tanto, cierta prensa especializada repartía sobresalientes como si caducaran el martes, y el público normal se miraba con cara de póker. ${contAt(2, "La brecha abismal entre notas infladas y la experiencia real de la audiencia.")} Te hace dudar seriamente si a las redacciones les mandaron la versión del universo paralelo.`,
        visualCue:
          "Tarjeta paródica de nota de prensa inflada desplomándose con efecto de grillos.",
        overlayType: "scorecard",
        overlayText: "PRENSA ESPECIALIZADA",
        overlaySubtext: "Realidad: ¿estamos viendo lo mismo?",
        overlayScore: "9.8 / 10",
        overlayBadge: "HUMO CERTIFICADO",
        animation: "pop",
        sfxCue: fx(6),
        bRollQuery: q(7),
        pacingNote: "Pausa cómica breve con grillos tras la pregunta retórica.",
      },
      {
        narration: `Lo más retorcido es que durante los primeros treinta minutos ${title} casi te convence. Saca sus mejores galas, te suelta un par de planos resultones y piensas: oye, igual internet exageraba y esto está apañado. ¡Pobre iluso! ${media.act2HookTrapNarration}`,
        visualCue:
          "Reloj acelerado avanzando mientras la ilusión se convierte en desesperación pura.",
        overlayType: "sarcastic-popup",
        overlayText: media.act2HookTrapOverlay,
        overlaySubtext: media.act2HookTrapSubtext,
        animation: "zoom",
        sfxCue: fx(1),
        bRollQuery: q(0),
        pacingNote: "Construye tensión cómica hacia el análisis del núcleo.",
      },
      {
        narration: `Porque en cuanto cruzas el arranque bonito y entras en la chicha real, el decorado de cartón piedra se viene abajo con estrépito. ${escalateCatch} Abramos el capó de una vez para ver qué engendro han atornillado aquí dentro.`,
        visualCue: `Barrido metálico de transición hacia el tercer acto con clip llamativo de ${title}.`,
        overlayType: "sarcastic-popup",
        overlayText: "ABRIENDO EL CAPÓ",
        overlaySubtext: "Sale humo negro a presión",
        animation: "slide",
        sfxCue: fx(4),
        bRollQuery: q(1),
        pacingNote: "Cierre ágil del acto 2.",
      },
    ],
  };

  const act3: ActBlueprint = {
    actNumber: 3,
    id: "core-dissection",
    title: "Core Mechanics / Plot & Pacing Dissection",
    scenes: [
      {
        narration: `Entramos en la sala de máquinas de ${title}. Si ${media.article} hace aguas en sus cimientos, da igual cuántos fuegos artificiales le pegues por encima. Y aquí el primer bofetón llega sin avisar: ${flawAt(0, `Un problema estructural en ${title} que confunde cantidad con calidad.`)}`,
        visualCue: `Banner del Acto 3 sobre plano central de ${title} con anotaciones tácticas en rojo.`,
        overlayType: "chapter-banner",
        overlayText: "ACTO III: AUTOPSIA DEL NÚCLEO",
        overlaySubtext: "Dónde se parte el juguete",
        animation: "zoom",
        sfxCue: fx(7),
        bRollQuery: q(1),
        pacingNote: "Tono de cirujano harto señalando la radiografía.",
      },
      {
        narration: `En serio, párate a imaginar la reunión donde alguien dibujó esto en una pizarra blanca y nadie levantó la mano para decir: oye, jefe, igual esto es un coñazo bíblico para quien tenga que ${media.verbAction} esto un viernes por la noche. Silencio absoluto en la sala y luz verde.`,
        visualCue: "Clip repetido en bucle rápido mostrando la frustración de ese tramo.",
        overlayType: "sarcastic-popup",
        overlayText: "NADIE DIJO QUE NO EN REUNIÓN",
        overlaySubtext: "Aprobado por pura inercia",
        animation: "pop",
        sfxCue: fx(2),
        bRollQuery: q(2),
        pacingNote: "Ritmo conversacional rápido, humor cotidiano castizo.",
      },
      {
        narration: `Pero calma, que el menú degustación de decisiones raras acaba de arrancar. ${factAt(2, "Su enfoque intenta contentar a públicos opuestos y acaba frustrando a todos.")} Cuando intentas gustar a todo el planeta a la vez, cocinas una paella con chorizo, piña y crema de avellanas: ingredientes famosos, resultado ilegal en diecisiete comunidades autónomas.`,
        visualCue: `Metáfora visual con texto gigante de receta prohibida sobre montaje de ${title}.`,
        overlayType: "sarcastic-popup",
        overlayText: "PAELLA CON PIÑA Y NOCILLA",
        overlaySubtext: "Creatividad por comité 101",
        animation: "shake",
        sfxCue: fx(1),
        bRollQuery: q(2),
        pacingNote: "Remate con analogía culinaria absurda.",
      },
      {
        narration: `Seguimos bajando por la madriguera y nos estampamos contra el segundo pilar agrietado: ${flawAt(1, "Decisiones internas erráticas que rompen la credibilidad del conjunto.")} Hay instantes en los que notas que ${title} no busca entretenerte, busca entrenarte para sobrevivir a una mudanza en agosto sin ascensor.`,
        visualCue:
          "Cámara lenta dramática señalando con flecha roja el momento exacto en pantalla.",
        overlayType: "sarcastic-popup",
        overlayText: "MUDANZA EN AGOSTO SIN ASCENSOR",
        overlaySubtext: "Prueba de resistencia mental",
        animation: "zoom",
        sfxCue: fx(3),
        bRollQuery: q(2),
        pacingNote: "Énfasis en cámara lenta y comentario ácido.",
      },
      {
        narration: `Y para redondear la faena, entra sin llamar el tercer invitado indeseable: ${flawAt(2, "Una puesta en escena que boicotea los momentos clave.")} Te juro que cada vez que pasa esto, en algún rincón remoto un veterano del oficio clásico suspira mirando al horizonte mientras apaga la luz del estudio.`,
        visualCue: "Plano desencajado con vibración de pantalla y subtítulo irónico.",
        overlayType: "sarcastic-popup",
        overlayText: "FUNDAMENTOS: 404 NOT FOUND",
        overlaySubtext: "Manual perdido en el traslado",
        animation: "shake",
        sfxCue: fx(2),
        bRollQuery: q(3),
        pacingNote: "Hipérbole limpia con timing cómico.",
      },
      {
        narration: `Luego está el reciclaje sin pudor ninguno. ${flawAt(3, "Reciclaje descarado de situaciones y giros repetidos.")} Te lo presentan con fanfarria solemne como si fuese una revelación histórica y tú estás desde el sofá señalando la tele: ¡eh, que esto ya me lo colaron hace cuarenta minutos con distinta iluminación!`,
        visualCue: `Comparativa "antes y después" idéntica salvo un filtro de color ridículo.`,
        overlayType: "sarcastic-popup",
        overlayText: "CTRL+C Y CTRL+V CON FILTRO",
        overlaySubtext: "Ahorro creativo extremo",
        animation: "pop",
        sfxCue: fx(0),
        bRollQuery: q(3),
        pacingNote: "Energía ascendente, voz de indignación juguetona.",
      },
      {
        narration: `Tampoco ayuda que la coherencia interna desaparezca a ratos. ${factAt(3, "La audiencia recopiló decenas de contradicciones imposibles de justificar.")} Pasas media obra aprendiendo sus normas y, de pronto, en el siguiente tramo las reglas se piden una excedencia y se van de vacaciones a Benidorm sin dejar nota.`,
        visualCue: `Texto cruzando la pantalla con maleta animada diciendo "Normas de vacaciones".`,
        overlayType: "sarcastic-popup",
        overlayText: "COHERENCIA EN BENIDORM",
        overlaySubtext: "Vuelve en septiembre",
        animation: "slide",
        sfxCue: fx(5),
        bRollQuery: q(5),
        pacingNote: "Giro absurdo castizo, ritmo muy vivo.",
      },
      {
        narration: `Y el ritmo tampoco se libra de la hoguera: ${flawAt(4, "Tramos estirados artificialmente para inflar el contador de duración.")} Estirar la duración a base de relleno no convierte una obra en más ambiciosa; nadie presume en una cena de que una visita al dentista durase catorce horas seguidas.`,
        visualCue: `Cronómetro avanzando eternamente sobre una escena repetitiva de ${title}.`,
        overlayType: "sarcastic-popup",
        overlayText: "RELLENO CERTIFICADO",
        overlaySubtext: "Catorce horas de dentista",
        animation: "zoom",
        sfxCue: fx(6),
        bRollQuery: q(4),
        pacingNote: "Analogía seca del dentista, gran claridad argumental.",
      },
      {
        narration: `${media.act3BenchmarkLine} Nadie pedía reinventar la rueda; bastaba con no ponerle ruedas cuadradas al coche y llamarlo innovación disruptiva.`,
        visualCue: "Montaje rápido de contraste con transición seca hacia el acto del rant.",
        overlayType: "sarcastic-popup",
        overlayText: "RUEDAS CUADRADAS™",
        overlaySubtext: "Baremo clásico implacable",
        animation: "pop",
        sfxCue: fx(4),
        bRollQuery: q(5),
        pacingNote: "Prepara el terreno para la explosión del acto 4.",
      },
    ],
  };

  const act4: ActBlueprint = {
    actNumber: 4,
    id: "absurdity-rant-peak",
    title: "The Absurdity & Rant Climax",
    scenes: [
      {
        narration: `Y ahora, señoras y señores, abróchense el cinturón porque aterrizamos en el tramo donde pierdo oficialmente los papeles. Si lo anterior os parecía grave, agarraos a la silla: el punto culminante de ${title} es un monumento histórico al despropósito.`,
        visualCue: "Alerta roja estilo HyperFrames con sirena visual y banner del Acto 4.",
        overlayType: "chapter-banner",
        overlayText: "ACTO IV: ZONA DE RANT NUCLEAR",
        overlaySubtext: "Bajad el volumen por precaución",
        animation: "shake",
        sfxCue: "flash-boom",
        bRollQuery: q(2),
        pacingNote: "Aviso teatral con destello explosivo antes de subir la intensidad al máximo.",
      },
      {
        narration: `Explícame, alma de cántaro, cómo es humanamente posible que tras horas de preparación el momento cumbre de ${title} se resuelva con semejante chapuza. ${contAt(1, "El debate interminable sobre si esta locura es arte incomprendido o un tropezón colosal.")} ${outrageCatch}`,
        visualCue: `Zoom rápido encadenado en tres golpes sobre la escena más absurda de ${title}.`,
        overlayType: "sarcastic-popup",
        overlayText: "¿QUIÉN FIRMÓ ESTO?",
        overlaySubtext: "Cuchara oxidada preparada",
        animation: "shake",
        sfxCue: fx(7),
        bRollQuery: q(2),
        pacingNote: "Crescendo vocal rápido, frases cortas y contundentes.",
      },
      {
        narration:
          "A la primera metedura de pata todavía concedo el beneficio de la duda. A la segunda arqueo la ceja hasta tocarme el nacimiento del pelo. Pero a la tercera burrada encadenada en cinco minutos me entran ganas de apagar el monitor y dedicarme profesionalmente a criar palomas.",
        visualCue: "Contador 1-2-3 en pantalla explotando en el número 3.",
        overlayType: "sarcastic-popup",
        overlayText: "STRIKE 1... 2... ¡FUERA!",
        overlaySubtext: "Criador de palomas en camino",
        animation: "shake",
        sfxCue: "explosion",
        bRollQuery: q(3),
        pacingNote: "Regla de tres cómica en aceleración rematada con explosión.",
      },
      {
        narration: `Y lo más insultante no es el tropiezo aislado, sino la chulería solemne con la que ${title} te lo planta delante esperando aplausos. Suenan coros operísticos a todo trapo, la cámara se mueve lenta creyéndose cine de culto, y mientras tanto la lógica interna pide rescate desde el sótano.`,
        visualCue: `Plano épico del clímax con cartel parpadeante de "LÓGICA SECUESTRADA".`,
        overlayType: "sarcastic-popup",
        overlayText: "ÉPICA DE CARTÓN PIEDRA",
        overlaySubtext: "Coros al 200% no arreglan nada",
        animation: "zoom",
        sfxCue: fx(7),
        bRollQuery: q(7),
        pacingNote: "Máximo pico de ironía dramática.",
      },
      {
        narration:
          "Justo aquí sufrí una epifanía mística: me pillé discutiendo a gritos con la pantalla como un abuelo enfadado con una nube. Nota del editor: sí, estamos todos bien, pero cuando una obra desbloquea ese nivel de enajenación mental merece al menos un diploma en psiquiatría.",
        visualCue: "Corte seco a silencio con grillos y texto minimalista centrado.",
        overlayType: "sarcastic-popup",
        overlayText: "NOTA DEL EDITOR: RESPIRA",
        overlaySubtext: "Logro: gritarle a la pantalla",
        animation: "pop",
        sfxCue: fx(6),
        bRollQuery: q(3),
        pacingNote: "Ruptura de cuarta pared y autodesprecio cómico.",
      },
      {
        narration:
          "Inhala hondo, exhala despacio. Venga, vamos a fingir serenidad durante tres segundos antes de que me dé un parraque en directo. Ya pasó, estoy completamente zen. Mentira podrida, sigo indignado, pero toca pasar al festival de memes que nos regaló este espectáculo.",
        visualCue:
          "Pantalla relajante durante un instante que se agrieta de golpe con vinilo rayado.",
        overlayType: "sarcastic-popup",
        overlayText: "MODO ZEN: 3 SEGUNDOS",
        overlaySubtext: "Nuevo récord mundial",
        animation: "shake",
        sfxCue: fx(0),
        bRollQuery: q(1),
        pacingNote: "Falso respiro y giro cómico rápido hacia el acto 5.",
      },
    ],
  };

  const act5: ActBlueprint = {
    actNumber: 5,
    id: "gag-callback-montage",
    title: "Visual Gag & Callback Montage",
    scenes: [
      {
        narration: `Si algo glorioso nos dejó ${title}, aparte de canas prematuras, es una mina inagotable de chistes en internet. Abrimos el museo del humor involuntario con el favorito del público: ${memeAt(0, '"Esto en el tráiler lucía de otra galaxia".')} Y oye, ni una sola mentira en esa frase.`,
        visualCue: `Banner rápido del Acto 5 con ráfaga de montajes y memes sobre ${title}.`,
        overlayType: "chapter-banner",
        overlayText: "ACTO V: MEMES Y CALLBACKS",
        overlaySubtext: "Lo mejor del naufragio",
        animation: "pop",
        sfxCue: fx(5),
        bRollQuery: q(1),
        pacingNote: "Ritmo de ametralladora, cortes dinámicos.",
      },
      {
        narration: `Medalla de plata en el salón de la fama comunitario: ${memeAt(1, '"No es un fallo, es vanguardia incomprendida".')} Resulta admirable ver cómo el público convierte en comedia de oro todo lo que el equipo de relaciones públicas intentó barrer debajo de la alfombra.`,
        visualCue: `Popup estilo meme con zoom rápido sobre un momento ridículo de ${title}.`,
        overlayType: "callback-meme",
        overlayText: media.act5MemeOverlay,
        overlaySubtext: "Sello de calidad comunitaria",
        animation: "zoom",
        sfxCue: fx(1),
        bRollQuery: q(1),
        pacingNote: "Entrega rápida con remate seco.",
      },
      {
        narration: `¿Os acordáis de aquella ilusión inocente del minuto uno cuando nos sentábamos con el café pensando que esto iba a ser maravilloso? Pues aquí vuelve con sombrero nuevo: ${memeAt(2, '"Aguanta un poco más que luego despega".')} El clásico argumento de secuestro emocional.`,
        visualCue: "Callback visual rescatando el gag del café del Acto 1 con sello cómico.",
        overlayType: "callback-meme",
        overlayText: "CALLBACK DEL MINUTO UNO",
        overlaySubtext: "El café ya está congelado",
        animation: "shake",
        sfxCue: fx(0),
        bRollQuery: q(0),
        pacingNote: "Callback explícito al cold open del acto 1.",
      },
      {
        narration: `Y cerrando el podio legendario: ${memeAt(3, `"El verdadero rival de ${title} estaba detrás de las cámaras".`)} Hablando en serio, leer hilos y montajes sobre ${title} me regaló diez veces más carcajadas limpias que la propia obra. Eso sí que es retorno de inversión.`,
        visualCue: `Trofeo animado sobre collage de momentos absurdos de ${title}.`,
        overlayType: "callback-meme",
        overlayText: "MEMES > PRODUCTO FINAL",
        overlaySubtext: "Retorno de inversión asegurado",
        animation: "pop",
        sfxCue: fx(5),
        bRollQuery: q(7),
        pacingNote: "Energía festiva y sarcástica.",
      },
      {
        narration: `Ahora toca bajarse del pedestal un segundo para ser justos, que aquí tampoco repartimos palos a ciegas. ${redeemingAt(0, `La atmósfera y la música de ${title} conservan destellos genuinos de oficio y personalidad.`)} ${redeemingAt(1, "Cuando deja de sabotearse, se vislumbra la obra brillante que estuvo a un paso de existir.")}`,
        visualCue: `Iluminación cálida breve sobre el mejor plano artístico o musical de ${title}.`,
        overlayType: "sarcastic-popup",
        overlayText: "MOMENTO DE HONESTIDAD",
        overlaySubtext: "Lo poco pero bueno que brilla",
        animation: "slide",
        sfxCue: fx(3),
        bRollQuery: q(6),
        pacingNote: "Tono sincero y pausado que da credibilidad crítica antes del veredicto.",
      },
    ],
  };

  const act6: ActBlueprint = {
    actNumber: 6,
    id: "verdict-troll-score",
    title: "Final Verdict & Troll Score",
    scenes: [
      {
        narration: `Llegamos al juicio final de este viaje espiritual y toca poner las cartas sobre la mesa. ¿Es ${title} la peor aberración jamás parida por la industria? No, seamos honestos, existen crímenes mucho más atroces ahí fuera. Sin embargo, es manual de texto de cómo desperdiciar una premisa potente.`,
        visualCue: "Banner del Acto 6 con estética de tribunal paródico y mazo de juez.",
        overlayType: "chapter-banner",
        overlayText: "ACTO VI: VEREDICTO FINAL",
        overlaySubtext: "Se dicta sentencia firme",
        animation: "zoom",
        sfxCue: fx(7),
        bRollQuery: q(7),
        pacingNote: "Tono firme y equilibrado con filo irónico.",
      },
      {
        narration:
          "Si ya eres fan incondicional y disfrutas perdonándole las costuras porque conectas con su ambientación, seguro que le rascas unos cuantos ratos entretenidos entre resoplido y resoplido. En cambio, si valoras tu tiempo libre y exiges un conjunto redondo, sal corriendo sin mirar atrás.",
        visualCue: `Checklist rápida de "Para quién sí / Para quién no" con cruces rojas animadas.`,
        overlayType: "sarcastic-popup",
        overlayText: "¿MERECE TU TIEMPO?",
        overlaySubtext: "Solo bajo receta médica",
        animation: "pop",
        sfxCue: fx(2),
        bRollQuery: q(7),
        pacingNote: "Directo al grano, ritmo ágil.",
      },
      {
        narration:
          "Hagamos balance limpio y sin paños calientes: arranque sugerente, campaña inflada hasta el absurdo, núcleo lleno de baches, clímax digno de estudio clínico y una comunidad que lo salvó a base de humor. Un trayecto en coche viejo donde se cae el parachoques en la segunda curva.",
        visualCue: "Montaje relámpago recorriendo visualmente cada acto del vídeo.",
        overlayType: "sarcastic-popup",
        overlayText: "BALANCE DEL PARACHOQUES",
        overlaySubtext: "Risas por motivos equivocados",
        animation: "slide",
        sfxCue: fx(4),
        bRollQuery: q(4),
        pacingNote: "Síntesis vibrante sin clichés genéricos.",
      },
      {
        narration: `Por todo esto, mi calificación oficial, científica e inapelable para ${title} es: ${media.trollScore}. Un reconocimiento justo a los tres momentos inspirados que sobrevivieron al caos, a la banda sonora y al festín de carcajadas involuntarias.`,
        visualCue: "Tarjeta de nota troll gigante cayendo con temblor de cámara y confeti irónico.",
        overlayType: "scorecard",
        overlayText: `VEREDICTO: ${title.toUpperCase()}`,
        overlaySubtext: media.trollVerdict,
        overlayScore: media.trollScore,
        overlayBadge: "NOTA TROLL OFICIAL",
        animation: "shake",
        sfxCue: "flash-boom",
        bRollQuery: q(7),
        pacingNote: "Entrega triunfal y burlona de la nota troll no numérica con flash explosivo.",
      },
      {
        narration: `Y hasta aquí este Poniendo a Parir dedicado a ${title}. Dejad abajo si pensáis que he sido demasiado blando o si venís a por mí con antorchas. No os fiéis jamás del primer tráiler. ${outroCatch} ¡Chao!`,
        visualCue: "Corte seco a negro con tarjeta final y música de salida.",
        overlayType: "title-card",
        overlayText: "FIN DE LA AUTOPSIA",
        overlaySubtext: "A llorar a la llorería",
        animation: "pop",
        sfxCue: fx(4),
        bRollQuery: q(0),
        pacingNote: "Cierre abrupto, enérgico y memorable.",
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
 * 16 completely distinct, MediaType-aware analytical/comedic beats so 12+ min scripts
 * NEVER loop templates or leak videogame vocabulary into series/movie scripts.
 */
const EXPANSION_BEATS: ExpansionBeatDef[] = [
  {
    actIndex: 1,
    build: ({ title, sfx, query }) => ({
      narration: `Si comparas las imágenes promocionales de ${title} con lo que acabas viendo en pantalla, parece un anuncio de hamburguesas de comida rápida: en la foto brilla como oro puro y en la bandeja llega aplastada y tibia. Por si fuera poco, todavía hay quien jura que el acabado prometido era secundario.`,
      visualCue: `Split-screen comparativo entre promo brillante y escena real apagada de ${title}.`,
      overlayType: "sarcastic-popup",
      overlayText: "EFECTO HAMBURGUESA",
      overlaySubtext: "Foto del cartel vs bandeja",
      animation: "zoom",
      sfxCue: sfx,
      bRollQuery: query,
      pacingNote: "Contraste visual rápido con tono seco.",
    }),
  },
  {
    actIndex: 2,
    build: ({ title, media, sfx, query }) => {
      if (media.mediaType === "videogame") {
        return {
          narration: `Hablemos de geografía y estructura interna en ${title}, porque aquí los planos los dibujó alguien tras cuatro cafés dobles sin dormir. Pasas de una zona a otra sin transición lógica, como si hubiesen cosido escenarios sueltos con celo transparente esperando que nadie mirase hacia arriba.`,
          visualCue: `Diagrama paródico con flechas imposibles sobre escenarios de ${title}.`,
          overlayType: "sarcastic-popup",
          overlayText: "ARQUITECTURA IMPOSIBLE",
          overlaySubtext: "Pegado con celo transparente",
          animation: "shake",
          sfxCue: sfx,
          bRollQuery: query,
          pacingNote: "Ritmo ágil con indignación juguetona.",
        };
      }
      if (media.mediaType === "series") {
        return {
          narration: `Hablemos de la estructura narrativa y las líneas temporales de ${title}, porque aquí la escaleta la ordenó alguien tras cuatro cafés dobles sin dormir. Saltas entre épocas y tramas sin aviso ni brújula, obligándote a sacar una pizarra con chinchetas solo para saber en qué año ocurre cada escena.`,
          visualCue: `Diagrama paródico con flechas temporales cruzadas sobre escenas de ${title}.`,
          overlayType: "sarcastic-popup",
          overlayText: "LÍNEA TEMPORAL IMPOSIBLE",
          overlaySubtext: "Hace falta brújula y mapa",
          animation: "shake",
          sfxCue: sfx,
          bRollQuery: query,
          pacingNote: "Ritmo ágil con indignación juguetona.",
        };
      }
      return {
        narration: `Hablemos de la geografía de escenas y el montaje de ${title}, porque aquí las transiciones las pegó alguien con prisas de madrugada. Los personajes se teletransportan entre ciudades en medio minuto sin explicación alguna, rompiendo cualquier sensación de viaje o peligro real.`,
        visualCue: `Mapa paródico con saltos imposibles entre planos de ${title}.`,
        overlayType: "sarcastic-popup",
        overlayText: "MONTAJE CON TELETRANSPORTE",
        overlaySubtext: "Geografía opcional en el guion",
        animation: "shake",
        sfxCue: sfx,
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
          narration: `Otro apartado que pide a gritos una intervención urgente es la presentación práctica del día a día: ${flaw} Navegar por sus opciones y avisos resulta tan amable como rellenar la declaración de la renta a oscuras con un bolígrafo sin tinta. Menos mal que la paciencia es gratis.`,
          visualCue: `Zoom irónico sobre menús sobrecargados o transiciones lentas en ${title}.`,
          overlayType: "sarcastic-popup",
          overlayText: "UX DE HACIENDA EN AGOSTO",
          overlaySubtext: "Seis clics para lo básico",
          animation: "pop",
          sfxCue: sfx,
          bRollQuery: query,
          pacingNote: "Sarcasmo cotidiano español.",
        };
      }
      if (media.mediaType === "series") {
        return {
          narration: `Otro vicio imperdonable de la televisión moderna que golpea de lleno a ${title}: ${flaw} Estirar una trama de tres episodios hasta completar ocho horas por cuota de plataforma convierte cada capítulo intermedio en una sala de espera sin revistas. Menos mal que la paciencia es gratis.`,
          visualCue: `Reloj de arena gigante girando sobre una escena lenta de ${title}.`,
          overlayType: "sarcastic-popup",
          overlayText: "OCHO HORAS PARA UN PELÍCULA",
          overlaySubtext: "Relleno estirado por contrato",
          animation: "pop",
          sfxCue: sfx,
          bRollQuery: query,
          pacingNote: "Sarcasmo cotidiano español.",
        };
      }
      return {
        narration: `Otro mal endémico de las superproducciones que arrastra ${title}: ${flaw} Inflar el metraje más allá de las dos horas cuando la historia se queda sin gasolina a los cuarenta minutos convierte la butaca en una prueba de resistencia olímpica. Una tijera a tiempo habría hecho milagros.`,
        visualCue: `Tijeras animadas pidiendo paso sobre el metraje de ${title}.`,
        overlayType: "sarcastic-popup",
        overlayText: "METRAJE INFLADO SIN GASOLINA",
        overlaySubtext: "Tijera perdida en montaje",
        animation: "pop",
        sfxCue: sfx,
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
          narration: `Y cuando crees que ya le has tomado la medida a ${title}, la lógica de comportamiento decide improvisar por su cuenta. Reacciones absurdas, trayectorias que desafían a Isaac Newton y momentos dignos de un teatro de marionetas con los hilos enredados. Bravo, aplausos lentos.`,
          visualCue: `Repetición en cámara lenta de un fallo absurdo de IA o física en ${title}.`,
          overlayType: "sarcastic-popup",
          overlayText: "NEWTON PIDE EXPLICACIONES",
          overlaySubtext: "Física experimental sin licencia",
          animation: "shake",
          sfxCue: sfx,
          bRollQuery: query,
          pacingNote: "Aplausos irónicos y corte seco.",
        };
      }
      if (media.mediaType === "series") {
        return {
          narration: `Y cuando crees que por fin entiendes las motivaciones en ${title}, el guion decide improvisar por su cuenta. Personajes que olvidan sus propios juramentos de un episodio al siguiente y planes tácticos dignos de un teatro de marionetas con los hilos enredados. Bravo, aplausos lentos.`,
          visualCue: `Repetición en cámara lenta de una decisión absurda de personaje en ${title}.`,
          overlayType: "sarcastic-popup",
          overlayText: "AMNESIA DE GUIONISTAS",
          overlaySubtext: "Motivaciones a la carta",
          animation: "shake",
          sfxCue: sfx,
          bRollQuery: query,
          pacingNote: "Aplausos irónicos y corte seco.",
        };
      }
      return {
        narration: `Y cuando crees que el tercer acto de ${title} va a sorprenderte, saca el manual de clichés del cine comercial: rayo gigante apuntando al cielo, ejército genérico de CGI y coreografías oscuras donde no distingues un puñetazo de un estornudo. Bravo, aplausos lentos.`,
        visualCue: `Cámara lenta irónica sobre plano saturado de efectos digitales en ${title}.`,
        overlayType: "sarcastic-popup",
        overlayText: "RAYO AL CIELO EN EL CLÍMAX",
        overlaySubtext: "Manual del blockbuster genérico",
        animation: "shake",
        sfxCue: sfx,
        bRollQuery: query,
        pacingNote: "Aplausos irónicos y corte seco.",
      };
    },
  },
  {
    actIndex: 2,
    build: ({ title, sfx, query }) => ({
      narration: `Fíjate además en cómo ${title} gestiona su elenco y sus momentos principales: en lugar de darte tres secuencias inolvidables y bien afinadas, te lanza doce variantes descafeinadas del mismo molde. Cantidad industrial frente a artesanía real, la eterna trampa de las superproducciones sin rumbo.`,
      visualCue: `Contador rápido sumando apariciones clónicas en ${title}.`,
      overlayType: "sarcastic-popup",
      overlayText: "PRODUCCIÓN EN CADENA",
      overlaySubtext: "Cantidad > Memorabilidad",
      animation: "slide",
      sfxCue: sfx,
      bRollQuery: query,
      pacingNote: "Análisis afilado con remate contundente.",
    }),
  },
  {
    actIndex: 3,
    build: ({ title, media, sfx, query }) => {
      if (media.mediaType === "videogame") {
        return {
          narration: `Tampoco olvidemos la costumbre moderna que rodea a ${title}: lanzar el producto a medio hornear y prometer que los arreglos llegarán dentro de seis meses en forma de parche o edición definitiva. Qué maravilla pagar precio completo para hacer de conejillo de indias voluntario.`,
          visualCue: `Barra de descarga eterna con sello "PARCHE DÍA UNO: 48 GB".`,
          overlayType: "sarcastic-popup",
          overlayText: "BETA DE PAGO COMPLETO",
          overlaySubtext: "Ya lo arreglaremos en otoño",
          animation: "zoom",
          sfxCue: sfx,
          bRollQuery: query,
          pacingNote: "Indignación afilada contra la industria.",
        };
      }
      if (media.mediaType === "series") {
        return {
          narration: `Tampoco olvidemos la costumbre moderna de las plataformas que rodea a ${title}: dejar cinco tramas abiertas sin resolver confiando en futuras temporadas, mientras la espada de la cancelación cuelga del techo. Qué maravilla invertir diez horas para recibir un "continuará" eterno.`,
          visualCue: `Cartel parpadeante de "RENOVACIÓN PENDIENTE" sobre el cierre de ${title}.`,
          overlayType: "sarcastic-popup",
          overlayText: "RULETA DE CANCELACIÓN",
          overlaySubtext: "Tramas abiertas sin garantía",
          animation: "zoom",
          sfxCue: sfx,
          bRollQuery: query,
          pacingNote: "Indignación afilada contra la industria del streaming.",
        };
      }
      return {
        narration: `Tampoco olvidemos la costumbre moderna de los estudios que rodea a ${title}: sacrificar el cierre de la historia para meter guiños forzados a secuelas y universos compartidos que nadie pidió. Qué maravilla pagar una entrada para ver un anuncio de dos horas de la siguiente película.`,
        visualCue: `Cartel irónico de "UNIVERSO COMPARTIDO EN CONSTRUCCIÓN" sobre ${title}.`,
        overlayType: "sarcastic-popup",
        overlayText: "CEBO DE SECUELA FORZADO",
        overlaySubtext: "Anuncio en vez de desenlace",
        animation: "zoom",
        sfxCue: sfx,
        bRollQuery: query,
        pacingNote: "Indignación afilada contra los estudios de cine.",
      };
    },
  },
  {
    actIndex: 3,
    build: ({ title, sfx, query }) => ({
      narration: `Y los diálogos merecen capítulo aparte en los anales de la comedia involuntaria. En ${title} nadie habla como un ser humano normal; todos sueltan frases grandilocuentes mirando al infinito para explicarte con cucharilla lo que ya estás viendo en pantalla. Sutil como un camión de mudanzas.`,
      visualCue: `Subtítulos gigantes paródicos resaltando una línea pomposa de ${title}.`,
      overlayType: "sarcastic-popup",
      overlayText: "EXPOSICIÓN CON CUCHARILLA",
      overlaySubtext: "Sutilidad bajo cero",
      animation: "pop",
      sfxCue: sfx,
      bRollQuery: query,
      pacingNote: "Entrega mordaz, pausas limpias.",
    }),
  },
  {
    actIndex: 3,
    build: ({ title, sfx, query }) => ({
      narration: `Siempre aparece en los foros el defensor acérrimo diciendo que ${title} es incomprendido porque exige una sensibilidad superior. Ni de coña, amigo: cuando algo falla de base, ponerle una etiqueta intelectual encima no convierte un bache en una obra de vanguardia.`,
      visualCue: "Viñeta cómica de debate en foro con filtro dramático en blanco y negro.",
      overlayType: "sarcastic-popup",
      overlayText: "ES QUE NO LO ENTIENDES™",
      overlaySubtext: "Escudo oficial del fandom",
      animation: "shake",
      sfxCue: sfx,
      bRollQuery: query,
      pacingNote: "Contraste directo contra excusas típicas.",
    }),
  },
  {
    actIndex: 3,
    build: ({ title, sfx, query }) => ({
      narration: `Perdonadme un segundo que tengo que hablar con el montaje: ¿cuántas horas llevamos recortando clips de ${title} para encontrar tres minutos seguidos sin ningún despropósito? Demasiadas, ¿verdad? Pues nada, otro café cargado y seguimos adelante con esta terapia colectiva.`,
      visualCue: `Falso fallo de señal con cartel "PAUSA TÉCNICA DE MONTAJE" y zumbido.`,
      overlayType: "sarcastic-popup",
      overlayText: "TERAPIA DE MONTAJE",
      overlaySubtext: "Cuarto café de la tarde",
      animation: "pop",
      sfxCue: sfx,
      bRollQuery: query,
      pacingNote: "Ruptura de cuarta pared relajada y cercana.",
    }),
  },
  {
    actIndex: 1,
    build: ({ title, media, fact, sfx, query }) => {
      if (media.mediaType === "videogame") {
        return {
          narration: `Detrás del estruendo inicial de ${title} se esconde una lección que nunca aprendemos: ${fact} Nos basta un avance con música épica para sacar la cartera antes de leer una sola opinión honesta, y luego llegan los lloros el fin de semana del estreno.`,
          visualCue: `Animación paródica de billetes volando hacia un cartel de "RESERVA YA".`,
          overlayType: "sarcastic-popup",
          overlayText: "CULTURA DE LA RESERVA",
          overlaySubtext: "Nunca aprendemos",
          animation: "slide",
          sfxCue: sfx,
          bRollQuery: query,
          pacingNote: "Autocrítica divertida al público y al hype.",
        };
      }
      if (media.mediaType === "series") {
        return {
          narration: `Detrás del estruendo inicial de ${title} se esconde una lección que nunca aprendemos: ${fact} Nos basta un cartel gigante en portada y un tráiler atronador para tragarnos el hype entero, y luego llegan las decepciones a mitad de temporada.`,
          visualCue: `Banner gigante de tendencias con texto paródico "TOP 1 POR INERCIA".`,
          overlayType: "sarcastic-popup",
          overlayText: "HYPE DE ALGORITMO",
          overlaySubtext: "Top 1 por pura inercia",
          animation: "slide",
          sfxCue: sfx,
          bRollQuery: query,
          pacingNote: "Autocrítica divertida al público y al hype televisivo.",
        };
      }
      return {
        narration: `Detrás del estruendo inicial de ${title} se esconde una lección que nunca aprendemos: ${fact} Nos basta un avance que quema los mejores chistes y explosiones para llenar la sala el primer fin de semana, y luego salimos mirando el suelo en silencio.`,
        visualCue: `Cartel de cine luminoso parpadeando con texto "TRÁILER CON SPOILER TOTAL".`,
        overlayType: "sarcastic-popup",
        overlayText: "TRÁILER CON SPOILER TOTAL",
        overlaySubtext: "Lo mejor duraba dos minutos",
        animation: "slide",
        sfxCue: sfx,
        bRollQuery: query,
        pacingNote: "Autocrítica divertida al hype de cartelera.",
      };
    },
  },
  {
    actIndex: 2,
    build: ({ title, sfx, query }) => ({
      narration: `Incluso en el ritmo sonoro se notan las costuras de ${title}. Hay momentos con una partitura espectacular y, dos minutos después, un silencio incómodo donde solo escuchas pasos huecos y efectos reciclados de librería gratuita. Un vaivén de presupuesto que te saca del trance.`,
      visualCue: "Ondas de audio paródicas pasando de pico épico a línea plana con grillos.",
      overlayType: "sarcastic-popup",
      overlayText: "MEZCLA DE PRESUPUESTO VARIABLE",
      overlaySubtext: "De orquesta a silencio incómodo",
      animation: "zoom",
      sfxCue: sfx,
      bRollQuery: query,
      pacingNote: "Contraste auditivo bien marcado.",
    }),
  },
  {
    actIndex: 2,
    build: ({ title, media, sfx, query }) => ({
      narration: `El segundo tercio de ${title} sufre además el mal endémico de cualquier ${media.singular} sin tijera en la sala de edición: ideas que daban para veinte minutos brillantes se alargan tres horas a base de repetir la misma fórmula con distinta decoración. Ahorradnos el trámite, por favor.`,
      visualCue: `Calendario pasando hojas rápidamente sobre una secuencia monótona de ${title}.`,
      overlayType: "sarcastic-popup",
      overlayText: "SIN TIJERA EN EDICIÓN",
      overlaySubtext: "El síndrome del segundo acto",
      animation: "slide",
      sfxCue: sfx,
      bRollQuery: query,
      pacingNote: "Ritmo ágil que señala la falta de concisión.",
    }),
  },
  {
    actIndex: 4,
    build: ({ title, sfx, query }) => ({
      narration: `Lo que sí me quita el sombrero es el ingenio de la comunidad de ${title}. Donde los creadores dejaron un agujero del tamaño de un estadio, los fans escribieron ensayos de cuarenta páginas inventando teorías cósmicas para justificarlo. Eso merece sueldo fijo en el departamento de guion.`,
      visualCue: `Pizarra de conspiraciones con hilos rojos conectando detalles absurdos de ${title}.`,
      overlayType: "callback-meme",
      overlayText: "TEORÍAS DE 40 PÁGINAS",
      overlaySubtext: "Los fans haciendo horas extra",
      animation: "zoom",
      sfxCue: sfx,
      bRollQuery: query,
      pacingNote: "Guiño afectuoso e irónico a la comunidad.",
    }),
  },
  {
    actIndex: 4,
    build: ({ title, redeeming, sfx, query }) => ({
      narration: `Y para rematar la cuota de justicia histórica antes de dictar sentencia: ${redeeming} Nadie puede negar que, entre tanto tropiezo, ${title} tuvo destellos de valentía que otras producciones más seguras y aburridas ni se atreven a intentar.`,
      visualCue: `Plano limpio y atmosférico destacando lo más rescatable de ${title}.`,
      overlayType: "sarcastic-popup",
      overlayText: "CHISPAZOS DE VALENTÍA",
      overlaySubtext: "Honor a quien lo merece",
      animation: "slide",
      sfxCue: sfx,
      bRollQuery: query,
      pacingNote: "Pausa honesta y madura antes del cierre.",
    }),
  },
  {
    actIndex: 3,
    build: ({ title, sfx, query }) => ({
      narration: `Lo más cruel del paso del tiempo es cómo han envejecido los trucos baratos de ${title}. Lo que hace unos años pretendía dejarte boquiabierto hoy parece un experimento escolar hecho la noche anterior a la entrega. Y oye, al menos nos sirve de cápsula del tiempo involuntaria.`,
      visualCue: `Filtro retro VHS rápido sobre uno de los momentos peor envejecidos de ${title}.`,
      overlayType: "sarcastic-popup",
      overlayText: "CÁPSULA DEL TIEMPO",
      overlaySubtext: "Envejeció como leche al sol",
      animation: "pop",
      sfxCue: sfx,
      bRollQuery: query,
      pacingNote: "Ironía ágil y remate colorido.",
    }),
  },
  {
    actIndex: 2,
    build: ({ title, sfx, query }) => ({
      narration: `Al final, el mayor enemigo de ${title} no son los críticos gruñones como yo, sino la memoria del público. Cuando sabes que existen obras en la misma estantería que respetan tu inteligencia de principio a fin, conformarse con este caos a medio cocer se vuelve misión imposible.`,
      visualCue: `Barrido comparativo entre estantería de clásicos y portada de ${title}.`,
      overlayType: "sarcastic-popup",
      overlayText: "LA COMPETENCIA NO PERDONA",
      overlaySubtext: "El listón estaba muy alto",
      animation: "zoom",
      sfxCue: sfx,
      bRollQuery: query,
      pacingNote: "Conclusión sólida del bloque analítico.",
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
    `Eres el guionista principal de "Poniendo a Parir" siguiendo el Style DNA de Muzska89 (${style.name}).`,
    `Persona: ${style.voice.persona}`,
    `Perfil de energía: ${style.voice.energyProfile}`,
    "",
    "Reglas de tono obligatorias:",
    ...style.voice.toneRules.map((rule) => `  - ${rule}`),
    "",
    "Estructuras cómicas a aplicar:",
    comedicBlock,
    "",
    `Frases icónicas disponibles (úsalas en su momento semántico correcto; la bienvenida solo en el Acto 1): ${style.catchphrases.join(" | ")}`,
    `Convenciones visuales: ${style.visualGagConventions.join(" | ")}`,
    `Paleta de SFX permitida (varía entre escenas): ${style.audioCues.sfxPalette.join(", ")}`,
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
      (options.minDurationMinutes ?? 12) * 60,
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
