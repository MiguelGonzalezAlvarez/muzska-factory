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

export const DEFAULT_MUZSKA_STYLE_DNA: MuzskaStyleDNA = {
  id: "muzska-poniendo-a-parir",
  version: "v1",
  name: "Muzska89 — Poniendo a Parir Classic",
  description:
    "Estilo ácido, autoconsciente y trepidante en castellano inspirado en la serie Poniendo a Parir de Muzska89.",
  language: "es-ES",
  voice: {
    persona:
      "Crítico español irónico, apasionado y ligeramente desquiciado que disecciona obra a obra con humor negro, ritmo ágil y cero piedad ante la mediocridad.",
    toneRules: [
      "Castellano coloquial de España con ironía afilada y contraste cómico constante.",
      "Rupturas de cuarta pared, autodesprecio juguetón y preguntas retóricas directas al espectador.",
      "Pasar de un análisis sorprendentemente lúcido a un estallido hiperbólico en dos frases.",
      "Callbacks recurrentes a chistes del acto 1 en los actos 4, 5 y 6.",
    ],
    forbiddenCliches: [
      "En conclusión",
      "En el mundo actual",
      "Sin lugar a dudas",
      "Cabe destacar",
      "En resumen",
      "Es importante mencionar",
    ],
    ttsVoice: "es-ES-AlvaroNeural",
    speechRateWpm: DEFAULT_TARGET_WPM,
    energyProfile: "Dinámico: seco y sarcástico en exposición, explosivo en el rant climax.",
  },
  comedicStructures: [
    {
      name: "Setup serio -> Remate absurdo",
      description: "Plantea un elogio técnico aparente y lo remata con una realidad desastrosa.",
      examplePattern:
        "Parece una obra maestra del diseño... hasta que mueves la cámara medio centímetro.",
    },
    {
      name: "Escalado de indignación (Rant Crescendo)",
      description: "Encadena tres fallos crecientes hasta explotar con una metáfora exagerada.",
      examplePattern:
        "Primero te lo compro, segundo arqueo la ceja, tercero me tiro por la ventana.",
    },
    {
      name: "Callback acumulativo",
      description:
        "Recupera un gag del inicio en el momento más inesperado del tercer o quinto acto.",
      examplePattern:
        "¿Os acordáis de aquella promesa del minuto uno? Pues aquí vuelve con sombrero nuevo.",
    },
  ],
  catchphrases: [
    "Bienvenidos una vez más a Poniendo a Parir.",
    "Spoiler: sale regular tirando a desastre nuclear.",
    "¿Pero qué clase de broma de mal gusto es esta?",
    "En fin, que me enciendo y todavía no hemos llegado ni a la mitad.",
    "Aguantadme el cubata que esto mejora... o empeora, según cuánto aprecio le tengáis a vuestra cordura.",
    "A ver, vamos a calmarnos un segundo antes de que me dé un ictus.",
  ],
  pacing: {
    targetWpm: DEFAULT_TARGET_WPM,
    minDurationSeconds: MIN_PRODUCTION_DURATION_SECONDS,
    minWordCount: 1950,
    maxPauseMs: 220,
    visualCueIntervalSeconds: 16,
  },
  actStructure: [
    {
      actNumber: 1,
      id: "cold-open-intro",
      title: "Cold Open y Bienvenida a Poniendo a Parir",
      role: "Enganchar con broma inicial, presentar la víctima y fijar la premisa sarcástica.",
      targetPercentOfDuration: 12,
      requiredBeats: ["Cold open", "Título Poniendo a Parir", "Tesis ácida"],
    },
    {
      actNumber: 2,
      id: "premise-hype-vs-reality",
      title: "La Premisa y el Choque entre Hype y Realidad",
      role: "Desmontar el marketing y explicar qué prometía frente a lo que entregó.",
      targetPercentOfDuration: 18,
      requiredBeats: ["Hype inicial", "Choque de realidad", "Primer callback"],
    },
    {
      actNumber: 3,
      id: "core-dissection",
      title: "Disección del Núcleo: Mecánicas, Trama y Costuras",
      role: "Análisis profundo con humor de los fallos estructurales clave.",
      targetPercentOfDuration: 24,
      requiredBeats: ["Fallo central 1", "Fallo central 2", "Comparación demoledora"],
    },
    {
      actNumber: 4,
      id: "absurdity-rant-peak",
      title: "El Pico del Absurdo: Modo Rant Desatado",
      role: "Clímax cómico de indignación donde se destripa el mayor sinsentido de la obra.",
      targetPercentOfDuration: 20,
      requiredBeats: ["Crescendo", "Explosión cómica", "Pausa seca de contraste"],
    },
    {
      actNumber: 5,
      id: "visual-gag-callbacks",
      title: "Montaje de Gags Visuales, Memes y Callbacks",
      role: "Ametralladora de chistes rápidos, memes de la comunidad y referencias cruzadas.",
      targetPercentOfDuration: 14,
      requiredBeats: ["Ráfaga de memes", "Callback al acto 1", "Redención parcial irónica"],
    },
    {
      actNumber: 6,
      id: "verdict-troll-score",
      title: "Veredicto Final y Nota Troll",
      role: "Conclusión honesta pero ácida, puntos salvables y nota troll inolvidable.",
      targetPercentOfDuration: 12,
      requiredBeats: ["Lo poco salvable", "Veredicto definitivo", "Nota troll y despedida"],
    },
  ],
  visualGagConventions: [
    "Zoom dramático en blanco y negro cuando el guion o la IA hace una estupidez.",
    "Carteles flotantes estilo HyperFrames contradiciendo lo que afirma el narrador.",
    "Cortes secos con efecto de vinilo rayado al pasar del hype al gameplay real.",
    "Contador sarcástico de veces que se repite el mismo tropo o fallo.",
  ],
  audioCues: {
    sfxPalette: [
      "record-scratch",
      "vine-boom",
      "dramatic-zoom-hit",
      "cricket-chirp",
      "cash-register",
      "buzzer-fail",
      "airhorn-sarcastic",
      "whoosh-cut",
    ],
    musicMoods: [
      "upbeat-ironic-synth",
      "noir-investigation-loop",
      "chaotic-rant-percussion",
      "sad-violin-parody",
      "retro-boss-theme",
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

function estimateSecondsForWords(wordCount: number, targetWpm: number): number {
  return Number(((wordCount / targetWpm) * 60).toFixed(2));
}

function pickAt<T>(items: readonly T[], index: number, fallback: T): T {
  if (items.length === 0) {
    return fallback;
  }
  return items[index % items.length] ?? fallback;
}

function mediaNoun(mediaType: MediaType): {
  singular: string;
  article: string;
  verbAction: string;
} {
  if (mediaType === "videogame") {
    return { singular: "videojuego", article: "este juego", verbAction: "jugar" };
  }
  if (mediaType === "series") {
    return { singular: "serie", article: "esta serie", verbAction: "ver" };
  }
  return { singular: "película", article: "esta película", verbAction: "aguantar" };
}

function buildDeterministicActs(dossier: ResearchDossier, style: MuzskaStyleDNA): ActBlueprint[] {
  const { title, mediaType, facts, flaws, controversies, memes, footageQueries } = dossier;
  const media = mediaNoun(mediaType);
  const sfx = style.audioCues.sfxPalette;
  const catch0 = pickAt(style.catchphrases, 0, "Bienvenidos una vez más a Poniendo a Parir.");
  const catch1 = pickAt(style.catchphrases, 1, "Spoiler: sale regular tirando a desastre.");
  const catch2 = pickAt(style.catchphrases, 2, "¿Pero qué clase de broma es esta?");
  const catch3 = pickAt(style.catchphrases, 3, "En fin, que me enciendo y ni hemos empezado.");

  const f = (idx: number) =>
    pickAt(facts, idx, `${title} tiene decisiones cuestionables de diseño.`);
  const flaw = (idx: number) =>
    pickAt(flaws, idx, `Un fallo de ejecución en ${title} que duele solo de mirarlo.`);
  const cont = (idx: number) =>
    pickAt(controversies, idx, `El debate eterno alrededor de ${title} en internet.`);
  const meme = (idx: number) =>
    pickAt(memes, idx, `"Confía, que a partir de la hora catorce remonta".`);
  const q = (idx: number) => pickAt(footageQueries, idx, `${title} review gameplay footage`);
  const fx = (idx: number) => pickAt(sfx, idx, "whoosh-cut");

  const act1: ActBlueprint = {
    actNumber: 1,
    id: "cold-open-intro",
    title: "Cold Open y Bienvenida a Poniendo a Parir",
    scenes: [
      {
        narration: `Imagina levantarte un domingo tranquilo, prepararte un café decente y decidir que hoy es el día perfecto para darle una oportunidad a ${title}. Qué inocencia la tuya, chaval. A los cinco minutos ya estás mirando al techo preguntándote en qué momento exacto tu vida tomó este giro tan lamentable.`,
        visualCue: `Plano frío de ${title} congelado en el peor momento posible con zoom lento en blanco y negro.`,
        overlayType: "sarcastic-popup",
        overlayText: "ERROR FATAL DE DOMINGO",
        overlaySubtext: title,
        animation: "zoom",
        sfxCue: fx(0),
        bRollQuery: q(0),
        pacingNote: "Seco y cómplice, pausa breve antes del corte a cabecera.",
      },
      {
        narration: `${catch0} Hoy ponemos sobre la mesa de autopsias a ${title}, ${media.article} que media internet te vendió como la octava maravilla moderna y que la otra media usa como castigo psicológico. Ponte cómodo, agárrate el sombrero y prepara el ibuprofeno.`,
        visualCue: `Entrada explosiva de cabecera Poniendo a Parir con montaje frenético de clips de ${title}.`,
        overlayType: "title-card",
        overlayText: `PONIENDO A PARIR: ${title.toUpperCase()}`,
        overlaySubtext: `Autopsia sin anestesia (${media.singular})`,
        animation: "shake",
        sfxCue: fx(1),
        bRollQuery: q(0),
        pacingNote: "Energía alta de cabecera, ritmo rápido sin pausas muertas.",
      },
      {
        narration: `Antes de que salten los defensores de oficio en los comentarios diciendo que no he entendido la visión artística del autor: tranquilidad, fieras. Me he tragado ${title} de principio a fin, con sus luces, sus sombras y sus crímenes contra el sentido común. ${catch1}`,
        visualCue: `Pantalla dividida entre comentarios indignados ficticios y clip absurdo de ${title}.`,
        overlayType: "sarcastic-popup",
        overlayText: "SÍ, ME LO HE TERMINADO",
        overlaySubtext: "Por desgracia para mi salud mental",
        animation: "pop",
        sfxCue: fx(2),
        bRollQuery: q(1),
        pacingNote: "Ironía directa a cámara/espectador, remate seco.",
      },
      {
        narration: `Porque lo más fascinante de ${title} no es que sea malo a secas. Ojalá fuera un desastre honesto de serie B con el que te ríes diez minutos y a otra cosa. No, señor: lo que duele es que asoma talento por debajo de tres capas de malas decisiones y prisas corporativas.`,
        visualCue: `Transición rápida comparando un plano épico con un fallo ridículo de ${title}.`,
        overlayType: "sarcastic-popup",
        overlayText: "POTENCIAL DESPERDICIADO",
        overlaySubtext: "Capítulo 1 de 47",
        animation: "slide",
        sfxCue: fx(7),
        bRollQuery: q(2),
        pacingNote: "Tono analítico que prepara el contraste cómico.",
      },
      {
        narration: `Así que hoy vamos a diseccionar ${title} pieza por pieza: el humo del marketing, las costuras de su núcleo, el pico de absurdo donde perdí la fe en la humanidad y, por supuesto, una nota troll a la altura de semejante espectáculo. Vamos al lío.`,
        visualCue: "Mapa rápido de los actos con iconos animados y transición en barrido.",
        overlayType: "chapter-banner",
        overlayText: "INDICE DE LA AUTOPSIA",
        overlaySubtext: "Abróchense los cinturones",
        animation: "slide",
        sfxCue: fx(7),
        bRollQuery: q(3),
        pacingNote: "Aceleración hacia el acto 2.",
      },
    ],
  };

  const act2: ActBlueprint = {
    actNumber: 2,
    id: "premise-hype-vs-reality",
    title: "La Premisa y el Hype frente a la Cruda Realidad",
    scenes: [
      {
        narration: `Retrocedamos al principio, cuando los tráilers de ${title} sonaban con trompetas apocalípticas y todo el mundo perdía la cabeza. ${f(0)} Te lo pintaban como si fuera a curar la calvicie y arreglar la economía mundial en la misma tarde.`,
        visualCue:
          "Montaje del tráiler oficial con brillo exagerado y partículas doradas irónicas.",
        overlayType: "chapter-banner",
        overlayText: "ACTO II: HYPE VS REALIDAD",
        overlaySubtext: "Lo que prometía el PowerPoint",
        animation: "zoom",
        sfxCue: fx(4),
        bRollQuery: q(0),
        pacingNote: "Tono épico paródico imitando locutor de tráiler.",
      },
      {
        narration: `Y claro, uno pica. Porque la premisa en papel no es ninguna tontería: ${dossier.summary} Suena de escándalo cuando te lo cuenta alguien con corbata y música de violines épicos de fondo. El problema empieza cuando apagas la presentación y abres el producto real.`,
        visualCue: `Corte brusco con vinilo rayado pasando del tráiler al momento más cutre de ${title}.`,
        overlayType: "sarcastic-popup",
        overlayText: "LO QUE PEDISTE EN ALIEXPRESS",
        overlaySubtext: "vs. lo que llegó a casa",
        animation: "shake",
        sfxCue: fx(0),
        bRollQuery: q(4),
        pacingNote: "Caída brusca de ritmo para maximizar el contraste.",
      },
      {
        narration: `Ahí es donde te golpea la realidad en toda la cara como una puerta giratoria. ${f(1)} No es solo que falte pulido, es que parece que dos equipos distintos trabajaron en edificios separados sin hablarse ni por WhatsApp durante meses.`,
        visualCue: `Comparativa lado a lado con lupa digital destacando inconsistencias en ${title}.`,
        overlayType: "sarcastic-popup",
        overlayText: "COMUNICACIÓN INTERNA: 0%",
        animation: "pop",
        sfxCue: fx(5),
        bRollQuery: q(4),
        pacingNote: "Ritmo ágil, enfatizando la metáfora del WhatsApp.",
      },
      {
        narration: `Y ojito con la polémica que se montó desde el minuto uno: ${cont(0)} Cada vez que alguien señalaba un fallo obvio, salía un comunicado oficial diciendo que todo estaba funcionando exactamente según la visión creativa. Claro que sí, campeón, un bug con doctorado.`,
        visualCue: `Captura estilizada de comunicado corporativo con sello rojo gigante de "HUMO".`,
        overlayType: "sarcastic-popup",
        overlayText: "VISIÓN CREATIVA™",
        overlaySubtext: "Traducción: no llegábamos a la fecha",
        animation: "shake",
        sfxCue: fx(4),
        bRollQuery: q(1),
        pacingNote: "Sarcasmo punzante, subida ligera de energía.",
      },
      {
        narration: `Mientras tanto, la prensa especializada repartía dieces como si caducaran al día siguiente, y los usuarios se miraban entre sí con cara de póker. ${cont(2)} Es ese momento mágico en el que te preguntas si hemos probado la misma obra o si a ellos les enviaron la versión del universo paralelo.`,
        visualCue: "Gráfico paródico de notas infladas cayendo en picado con efecto sonoro.",
        overlayType: "scorecard",
        overlayText: "PRENSA: 9.8 / 10",
        overlaySubtext: "Realidad: ¿perdona?",
        animation: "pop",
        sfxCue: fx(3),
        bRollQuery: q(5),
        pacingNote: "Pausa cómica breve con grillos tras la pregunta retórica.",
      },
      {
        narration: `Lo gracioso es que durante la primera media hora ${title} casi te engaña. Te enseña sus mejores trucos, te pone música resultona y piensas: oye, igual la gente exageraba y esto está bastante apañado. ¡Pobre iluso! Ese es el anzuelo clásico para que no puedas pedir el reembolso.`,
        visualCue:
          "Reloj acelerado avanzando mientras la expresión de ilusión se convierte en desesperación.",
        overlayType: "sarcastic-popup",
        overlayText: "VENTANA DE REEMBOLSO CERRADA",
        overlaySubtext: "Has caído en la trampa",
        animation: "zoom",
        sfxCue: fx(1),
        bRollQuery: q(0),
        pacingNote: "Construye tensión cómica hacia el análisis del núcleo.",
      },
      {
        narration: `Porque en cuanto pasas el prólogo brillante y entras en la chicha de verdad, se cae el decorado de cartón piedra y empiezan a aparecer las grietas. ${catch3} Así que vamos a abrir el capó y mirar qué diantres han montado aquí dentro.`,
        visualCue: "Barrido metálico de transición hacia el tercer acto con clip de fallo técnico.",
        overlayType: "sarcastic-popup",
        overlayText: "ABRIENDO EL CAPÓ...",
        overlaySubtext: "Sale humo negro",
        animation: "slide",
        sfxCue: fx(7),
        bRollQuery: q(1),
        pacingNote: "Cierre ágil del acto 2.",
      },
    ],
  };

  const act3: ActBlueprint = {
    actNumber: 3,
    id: "core-dissection",
    title: "Disección del Núcleo: Mecánicas, Trama y Costuras",
    scenes: [
      {
        narration: `Entramos en materia seria: el corazón de ${title}. Si ${media.article} falla en los cimientos, da igual cuántos fuegos artificiales le pongas encima. Y aquí el primer golpe viene directo a la mandíbula: ${flaw(0)}`,
        visualCue: `Banner del Acto 3 sobre plano central de ${title} con anotaciones tácticas en rojo.`,
        overlayType: "chapter-banner",
        overlayText: "ACTO III: AUTOPSIA DEL NÚCLEO",
        overlaySubtext: "Dónde se rompe el juguete",
        animation: "zoom",
        sfxCue: fx(2),
        bRollQuery: q(1),
        pacingNote: "Tono de profesor harto señalando la pizarra.",
      },
      {
        narration: `De verdad, párate a pensar en quién dio luz verde a eso en una reunión. Alguien se levantó, lo dibujó en una pizarra y nadie tuvo el valor de levantar la mano y decir: oye, Paco, igual esto es un coñazo monumental para quien tenga que ${media.verbAction} esto.`,
        visualCue:
          "Clip repetido en bucle rápido mostrando la frustración de esa mecánica o escena.",
        overlayType: "sarcastic-popup",
        overlayText: "NADIE LE DIJO QUE NO A PACO",
        animation: "pop",
        sfxCue: fx(5),
        bRollQuery: q(2),
        pacingNote: "Ritmo conversacional rápido, humor cotidiano español.",
      },
      {
        narration: `Pero espera, que el menú degustación de decisiones raras acaba de empezar. ${f(2)} Cuando intentas gustarle a todo el mundo a la vez, acabas cocinando una paella con chorizo, piña y nocilla: técnicamente tiene ingredientes populares, pero nadie en su sano juicio quiere repetir plato.`,
        visualCue: `Metáfora visual con texto gigante de receta desastrosa sobre montaje de ${title}.`,
        overlayType: "sarcastic-popup",
        overlayText: "PAELLA CON PIÑA Y NOCILLA",
        overlaySubtext: "Diseño por comité 101",
        animation: "shake",
        sfxCue: fx(1),
        bRollQuery: q(2),
        pacingNote: "Remate con analogía culinaria absurda.",
      },
      {
        narration: `Seguimos bajando por la madriguera del conejo y nos topamos con el segundo gran pilar roto: ${flaw(1)} En serio, hay momentos en los que sientes que ${title} no quiere que te diviertas, quiere poner a prueba tu paciencia como si fueras un monje tibetano.`,
        visualCue: "Cámara lenta dramática señalando con flecha roja el fallo exacto en pantalla.",
        overlayType: "sarcastic-popup",
        overlayText: "PACIENCIA DE MONJE: AGOTADA",
        animation: "zoom",
        sfxCue: fx(2),
        bRollQuery: q(2),
        pacingNote: "Énfasis en cámara lenta y comentario ácido.",
      },
      {
        narration: `Y por si fuera poco, entra en escena el tercer invitado que nadie pidió: ${flaw(2)} Te juro que cada vez que pasa esto en ${title}, en algún lugar del planeta un diseñador de la vieja escuela llora en silencio abrazado a su manual de fundamentos.`,
        visualCue: "Plano desencajado con vibración de pantalla y subtítulo irónico.",
        overlayType: "sarcastic-popup",
        overlayText: "FUNDAMENTOS: 404 NOT FOUND",
        animation: "shake",
        sfxCue: fx(5),
        bRollQuery: q(3),
        pacingNote: "Hipérbole limpia con timing cómico.",
      },
      {
        narration: `Lo más sangrante es el reciclaje. ${flaw(3)} Te lo presentan con música solemne como si fuera una novedad histórica y tú estás en el sofá señalando la pantalla en plan: ¡eh, que a este ya lo vi hace cuarenta minutos pero con bufanda azul!`,
        visualCue: `Comparativa "antes y después" idéntica salvo un filtro de color ridículo.`,
        overlayType: "sarcastic-popup",
        overlayText: "MISMO PERRO, DISTINTO COLLAR",
        overlaySubtext: "Ctrl+C -> Ctrl+V",
        animation: "pop",
        sfxCue: fx(0),
        bRollQuery: q(3),
        pacingNote: "Energía ascendente, voz de indignación juguetona.",
      },
      {
        narration: `Además, la consistencia interna brilla por su ausencia. ${f(3)} Te pasas media obra aprendiendo unas reglas y, de repente, en la escena siguiente las reglas se van de vacaciones a Benidorm sin dejar nota en la nevera. ${catch2}`,
        visualCue: `Texto cruzando la pantalla con maleta animada diciendo "Reglas de vacaciones".`,
        overlayType: "sarcastic-popup",
        overlayText: "COHERENCIA EN BENIDORM",
        animation: "slide",
        sfxCue: fx(6),
        bRollQuery: q(3),
        pacingNote: "Giro absurdo castizo, ritmo muy vivo.",
      },
      {
        narration: `Y ojo, que el ritmo tampoco se libra de la quema: ${flaw(4)} Hay tramos enteros que parecen estirados a propósito para inflar el contador de horas y presumir en la contraportada. Más duración no equivale a mejor experiencia, amigos; nadie presume de que un dolor de muelas dure catorce horas.`,
        visualCue: `Cronómetro avanzando eternamente sobre una escena repetitiva de ${title}.`,
        overlayType: "sarcastic-popup",
        overlayText: "RELLENO CERTIFICADO",
        overlaySubtext: "Estirando el chicle hasta romperlo",
        animation: "zoom",
        sfxCue: fx(3),
        bRollQuery: q(4),
        pacingNote: "Analogía seca del dolor de muelas, gran claridad argumental.",
      },
      {
        narration:
          "Si comparas esto con referentes del mismo género hechos con la mitad de presupuesto y el doble de cariño, la comparación da vértigo. No hacía falta reinventar la rueda; bastaba con no ponerle ruedas cuadradas al coche y llamarlo innovación disruptiva.",
        visualCue: "Montaje rápido de contraste con transición limpia hacia el acto del rant.",
        overlayType: "sarcastic-popup",
        overlayText: "RUEDAS CUADRADAS™",
        overlaySubtext: "Innovación que nadie pidió",
        animation: "pop",
        sfxCue: fx(7),
        bRollQuery: q(4),
        pacingNote: "Prepara el terreno para la explosión del acto 4.",
      },
    ],
  };

  const act4: ActBlueprint = {
    actNumber: 4,
    id: "absurdity-rant-peak",
    title: "El Pico del Absurdo: Modo Rant Desatado",
    scenes: [
      {
        narration: `Y ahora, damas y caballeros, abróchense el cinturón porque hemos llegado al tramo del vídeo donde pierdo oficialmente los papeles. Si pensabas que lo anterior era grave, agárrate a la silla porque el tramo culminante de ${title} es un monumento al despropósito.`,
        visualCue: "Alerta roja estilo HyperFrames con sirena visual y banner del Acto 4.",
        overlayType: "chapter-banner",
        overlayText: "ACTO IV: ZONA DE RANT NUCLEAR",
        overlaySubtext: "Bajad el volumen por precaución",
        animation: "shake",
        sfxCue: fx(1),
        bRollQuery: q(2),
        pacingNote: "Aviso teatral antes de subir la intensidad al 110%.",
      },
      {
        narration: `Vamos a ver, alma de cántaro, explícame cómo es posible que después de toda la preparación, el momento más importante de ${title} se resuelva con semejante chapuza. ${cont(1)} Es que ni queriendo hacerlo mal aposta te sale una carambola tan gloriosamente torpe.`,
        visualCue: `Zoom rápido encadenado en tres golpes sobre la escena más absurda de ${title}.`,
        overlayType: "sarcastic-popup",
        overlayText: "¿QUIÉN APROBÓ ESTO?",
        animation: "shake",
        sfxCue: fx(2),
        bRollQuery: q(2),
        pacingNote: "Crescendo vocal rápido, frases cortas y contundentes.",
      },
      {
        narration:
          "Primero te lo intento comprar, venga, doy el beneficio de la duda. Segundo, arqueo una ceja hasta tocarme el nacimiento del pelo. Pero a la tercera burrada seguida en menos de cinco minutos, ya me dan ganas de apagar la pantalla y dedicarme a coleccionar sellos.",
        visualCue: "Contador 1-2-3 en pantalla explotando en el número 3.",
        overlayType: "sarcastic-popup",
        overlayText: "STRIKE 1... 2... ¡FUERA!",
        animation: "shake",
        sfxCue: fx(5),
        bRollQuery: q(3),
        pacingNote: "Regla de tres cómica en aceleración.",
      },
      {
        narration: `Y lo peor no es el fallo aislado, es la chulería con la que ${title} te lo planta delante esperando que aplaudas con las orejas. Suena la música épica a todo volumen, los planos lentos se creen cine de autor, y mientras tanto la lógica interna está pidiendo auxilio desde el sótano.`,
        visualCue: `Plano épico del clímax con cartel parpadeante de "LÓGICA NO ENCONTRADA".`,
        overlayType: "sarcastic-popup",
        overlayText: "ÉPICA DE CARTÓN PIEDRA",
        overlaySubtext: "Violines al 200% no arreglan el guion",
        animation: "zoom",
        sfxCue: fx(6),
        bRollQuery: q(5),
        pacingNote: "Máximo pico de ironía dramática.",
      },
      {
        narration: `En este punto de mi experiencia con ${title} tuve una epifanía mística: me di cuenta de que estaba discutiendo en voz alta con una pantalla como un abuelo gritándole a una nube. Cuando una obra consigue desbloquear ese nivel de desesperación, hay que reconocerle al menos mérito psicológico.`,
        visualCue: "Corte seco a silencio con grillos y texto minimalista centrado.",
        overlayType: "sarcastic-popup",
        overlayText: "LOGRO DESBLOQUEADO: GRITARLE A LA TELE",
        animation: "pop",
        sfxCue: fx(3),
        bRollQuery: q(3),
        pacingNote: "Autodesprecio cómico que baja la tensión para el contraste.",
      },
      {
        narration:
          "Respira, inhala, exhala. A ver, vamos a calmarnos un segundo antes de que me dé un ictus en directo. Ya está, ya pasó, estoy zen. Mentira, no estoy zen, pero al menos ya podemos pasar a reírnos de la colección de memes que nos regaló este circo.",
        visualCue: "Pantalla en tono pastel relajante durante dos segundos que se rompe de golpe.",
        overlayType: "sarcastic-popup",
        overlayText: "MODO ZEN: 2 SEGUNDOS",
        overlaySubtext: "Récord personal",
        animation: "shake",
        sfxCue: fx(0),
        bRollQuery: q(1),
        pacingNote: "Falso respiro y giro cómico rápido hacia el acto 5.",
      },
    ],
  };

  const act5: ActBlueprint = {
    actNumber: 5,
    id: "visual-gag-callbacks",
    title: "Montaje de Gags Visuales, Memes y Callbacks",
    scenes: [
      {
        narration: `Si algo bueno nos dejó ${title}, además de traumas compartidos, es una fábrica inagotable de memes en la comunidad. Arrancamos el escaparate de la vergüenza con el clásico indiscutible: ${meme(0)} Y razón no les falta ni un milímetro.`,
        visualCue: `Banner rápido del Acto 5 con ráfaga de montajes y memes sobre ${title}.`,
        overlayType: "chapter-banner",
        overlayText: "ACTO V: FESTIVAL DE MEMES Y CALLBACKS",
        overlaySubtext: "Lo mejor que salió de este desastre",
        animation: "pop",
        sfxCue: fx(6),
        bRollQuery: q(1),
        pacingNote: "Ritmo de ametralladora, cortes cada pocos segundos.",
      },
      {
        narration: `Número dos en el salón de la fama: ${meme(1)} Es maravilloso ver cómo los fans convierten en comedia pura lo que el departamento de marketing intentó esconder debajo de la alfombra con una escoba rota.`,
        visualCue: `Popup estilo meme con zoom rápido sobre un momento ridículo de ${title}.`,
        overlayType: "callback-meme",
        overlayText: "NO ES UN BUG, ES ARTE",
        overlaySubtext: "Certificado por la comunidad",
        animation: "zoom",
        sfxCue: fx(1),
        bRollQuery: q(1),
        pacingNote: "Entrega rápida con remate seco.",
      },
      {
        narration: `¿Os acordáis de aquella promesa maravillosa del minuto uno donde nos juraban que todo cambiaba y merecía la pena? Pues aquí vuelve con sombrero nuevo: ${meme(2)} Exacto, el mítico argumento de que tras doce horas de tortura la cosa empieza a ponerse entretenida.`,
        visualCue:
          "Callback visual rescatando el cartel del Acto 1 con un sombrero dibujado encima.",
        overlayType: "callback-meme",
        overlayText: "CALLBACK DEL ACTO I",
        overlaySubtext: "A partir de la hora 14 mejora (no)",
        animation: "shake",
        sfxCue: fx(0),
        bRollQuery: q(0),
        pacingNote: "Callback explícito al inicio del vídeo.",
      },
      {
        narration: `Y cerrando el podio de oro de la comunidad: ${meme(3)} Honestamente, leer los hilos de internet sobre ${title} me ha dado diez veces más horas de diversión genuina que el propio producto. Si eso no es ironía poética, que baje Dios y lo vea.`,
        visualCue: `Trofeo animado sobre collage de momentos absurdos de ${title}.`,
        overlayType: "callback-meme",
        overlayText: "MEMES > OBRA ORIGINAL",
        animation: "pop",
        sfxCue: fx(4),
        bRollQuery: q(5),
        pacingNote: "Energía festiva y sarcástica.",
      },
      {
        narration: `Ahora bien, para que no digáis que soy un hater sin alma que desayuna vinagre: también hay que ser justos. ${f(4)} Cuando ${title} deja de sabotearse a sí mismo durante cinco minutos seguidos, se intuye una chispa real que te hace suspirar pensando en lo que pudo haber sido.`,
        visualCue: `Iluminación cálida breve sobre el mejor plano artístico o musical de ${title}.`,
        overlayType: "sarcastic-popup",
        overlayText: "MOMENTO DE HONESTIDAD",
        overlaySubtext: "Tranquilos, dura poco",
        animation: "slide",
        sfxCue: fx(7),
        bRollQuery: q(5),
        pacingNote: "Breve giro sincero que da credibilidad crítica antes del veredicto.",
      },
    ],
  };

  const act6: ActBlueprint = {
    actNumber: 6,
    id: "verdict-troll-score",
    title: "Veredicto Final y Nota Troll",
    scenes: [
      {
        narration: `Llegamos al final de este viaje espiritual y ya toca poner las cartas boca arriba. ¿Es ${title} el peor desastre jamás creado por la humanidad? No, seamos serios, hay cosas bastante más infumables rondando por ahí. Pero sí es un ejemplo de manual de cómo dilapidar una buena idea.`,
        visualCue: "Banner del Acto 6 con estética de tribunal paródico y mazo de juez.",
        overlayType: "chapter-banner",
        overlayText: "ACTO VI: VEREDICTO FINAL",
        overlaySubtext: "Se dicta sentencia",
        animation: "zoom",
        sfxCue: fx(2),
        bRollQuery: q(5),
        pacingNote: "Tono firme y equilibrado con filo irónico.",
      },
      {
        narration:
          "Si eres fan acérrimo y te da igual tragarte sus costuras porque te gusta su universo, probablemente le saques algún rato simpático entre resoplido y resoplido. Pero si valoras tu tiempo libre y buscas algo redondo de principio a fin, huye sin mirar atrás.",
        visualCue: `Checklist rápida de "Para quién sí / Para quién no" con cruces rojas animadas.`,
        overlayType: "sarcastic-popup",
        overlayText: "¿MERECE TU TIEMPO?",
        overlaySubtext: "Solo si estás muy aburrido",
        animation: "pop",
        sfxCue: fx(5),
        bRollQuery: q(5),
        pacingNote: "Directo al grano, ritmo ágil.",
      },
      {
        narration:
          "Recapitulemos el balance sin paños calientes: buena premisa, marketing desatado, un núcleo lleno de baches, un pico de absurdo digno de estudio psiquiátrico y unos memes que valen su peso en oro. Una montaña rusa donde el carrito se sale de la vía en la segunda curva.",
        visualCue: "Montaje relámpago de 1 segundo por cada acto recorrido durante el vídeo.",
        overlayType: "sarcastic-popup",
        overlayText: "BALANCE DEL DESASTRE",
        overlaySubtext: "Risas aseguradas (no por el motivo que querían)",
        animation: "slide",
        sfxCue: fx(7),
        bRollQuery: q(4),
        pacingNote: "Síntesis vibrante sin caer en clichés genéricos.",
      },
      {
        narration: `Por todo esto, mi nota oficial, científica e inapelable para ${title} es un glorioso tres coma cinco sobre diez: dos puntos por los tres momentos inspirados que se colaron por accidente, uno por los memes, y medio punto extra por haberme dado material para este vídeo.`,
        visualCue: "Tarjeta de nota troll gigante cayendo con temblor de cámara y confeti irónico.",
        overlayType: "scorecard",
        overlayText: "NOTA TROLL: 3.5 / 10",
        overlaySubtext: "Y medio punto es por los memes",
        animation: "shake",
        sfxCue: fx(6),
        bRollQuery: q(5),
        pacingNote: "Entrega triunfal y burlona de la nota troll.",
      },
      {
        narration: `Y hasta aquí este Poniendo a Parir dedicado a ${title}. Dejad en los comentarios si os parece que he sido demasiado blando o si me vais a esperar a la salida con antorchas. Cuidaos mucho, no os fiéis nunca del primer tráiler y nos vemos en la próxima autopsia. ¡Chao!`,
        visualCue: "Pantalla de cierre con música animada, callback final y botón de despedida.",
        overlayType: "title-card",
        overlayText: "FIN DE LA AUTOPSIA",
        overlaySubtext: "No te fíes nunca del primer tráiler",
        animation: "pop",
        sfxCue: fx(7),
        bRollQuery: q(0),
        pacingNote: "Cierre enérgico, cercano y memorable.",
      },
    ],
  };

  return [act1, act2, act3, act4, act5, act6];
}

function buildExpansionScene(
  dossier: ResearchDossier,
  style: MuzskaStyleDNA,
  actNumber: number,
  expansionIndex: number,
): SceneBlueprint {
  const { title, flaws, facts, footageQueries } = dossier;
  const flaw = pickAt(flaws, expansionIndex, `un problema de diseño en ${title}`);
  const fact = pickAt(facts, expansionIndex, `${title} promete mucho y cumple a medias`);
  const sfx = pickAt(style.audioCues.sfxPalette, expansionIndex, "whoosh-cut");
  const query = pickAt(footageQueries, expansionIndex, `${title} critique scene`);

  const templates: Array<{ narration: string; overlay: string; visual: string }> = [
    {
      narration: `Y espera que todavía hay más tela que cortar en este apartado de ${title}. Porque cuando crees que ya lo has visto todo, aparece otro detalle que te deja helado: ${flaw} Es que uno intenta ser comprensivo, de verdad que lo intento, pero cada diez minutos la obra se tropieza con sus propios cordones y se pega un morrazo contra el bordillo.`,
      overlay: `TROPIEZO #${expansionIndex + 1}`,
      visual: `Clip adicional de ${title} con zoom rápido al fallo y marcador contador en esquina.`,
    },
    {
      narration: `Además, conviene recordar un dato curioso sobre ${title} que la gente suele pasar por alto: ${fact} Si juntas eso con el resto del desaguisado, entiendes al instante por qué el resultado final se siente como un mueble montado sin instrucciones y con cinco tornillos sobrantes encima de la mesa.`,
      overlay: "SOBRAN 5 TORNILLOS",
      visual: `Plano comparativo con diagrama paródico de montaje imposible sobre ${title}.`,
    },
    {
      narration: `Hagamos un ejercicio rápido de imaginación con ${title}: ¿qué habría pasado si alguien del equipo hubiera parado el reloj dos semanas solo para revisar este tramo? Pues que hoy estaríamos hablando de otra historia completamente distinta, en lugar de estar aquí haciendo comedia forense con los restos del naufragio.`,
      overlay: "COMEDIA FORENSE",
      visual: "Montaje rítmico con cortes rápidos al ritmo del comentario sarcástico.",
    },
  ];

  const fallbackTemplate = {
    narration: `Y espera que todavía hay más tela que cortar en este apartado de ${title}. ${flaw}`,
    overlay: `TROPIEZO #${expansionIndex + 1}`,
    visual: `Clip adicional de ${title} con zoom rápido al fallo.`,
  };
  const chosen = pickAt(templates, expansionIndex, fallbackTemplate);
  return {
    narration: chosen.narration,
    visualCue: chosen.visual,
    overlayType: "sarcastic-popup",
    overlayText: chosen.overlay,
    overlaySubtext: `${title} — Detalle extra`,
    animation: expansionIndex % 2 === 0 ? "pop" : "zoom",
    sfxCue: sfx,
    bRollQuery: query,
    pacingNote: "Ritmo vivo de desarrollo, sin perder la ironía.",
  };
}

function compileActsToScriptDocument(
  blueprints: ActBlueprint[],
  dossier: ResearchDossier,
  style: MuzskaStyleDNA,
  jobId: string,
  targetMinSeconds: number,
): ScriptDocument {
  const targetWpm = style.pacing.targetWpm || DEFAULT_TARGET_WPM;
  const workingActs = blueprints.map((act) => ({
    ...act,
    scenes: [...act.scenes],
  }));

  const calcTotalSeconds = () => {
    let words = 0;
    for (const act of workingActs) {
      for (const scene of act.scenes) {
        words += countWords(scene.narration);
      }
    }
    return estimateSecondsForWords(words, targetWpm);
  };

  // Expand acts 2, 3, 4, 5 in round-robin until we comfortably exceed targetMinSeconds (+30s safety buffer)
  // and at least style.pacing.minWordCount (when target >= 720s).
  const targetWithBuffer = Math.max(targetMinSeconds + 30, style.pacing.minDurationSeconds + 25);
  const expandableActIndices = [1, 2, 3, 4];
  let expansionCount = 0;

  while (calcTotalSeconds() < targetWithBuffer && expansionCount < 60) {
    const actIdx = expandableActIndices[expansionCount % expandableActIndices.length] ?? 2;
    const targetAct = workingActs[actIdx];
    if (targetAct) {
      targetAct.scenes.push(
        buildExpansionScene(dossier, style, targetAct.actNumber, expansionCount),
      );
    }
    expansionCount += 1;
  }

  let totalWordCount = 0;
  let totalEstimatedSeconds = 0;

  const acts: ScriptAct[] = workingActs.map((act) => {
    let actSeconds = 0;
    const scenes: ScriptScene[] = act.scenes.map((scene, idx) => {
      const words = countWords(scene.narration);
      const seconds = estimateSecondsForWords(words, targetWpm);
      totalWordCount += words;
      actSeconds += seconds;
      return {
        sceneId: `act${act.actNumber}_scene${String(idx + 1).padStart(2, "0")}`,
        actNumber: act.actNumber,
        narration: scene.narration,
        estimatedSeconds: seconds,
        wordCount: words,
        visualCue: scene.visualCue,
        hyperFrameOverlay: {
          type: scene.overlayType,
          text: scene.overlayText,
          subtext: scene.overlaySubtext,
          animation: scene.animation,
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
    totalWordCount,
    totalEstimatedSeconds: Number(totalEstimatedSeconds.toFixed(2)),
    acts,
    trollScore: {
      score: "3.5 / 10",
      verdictLine: `Buena premisa saboteada por prisas y decisiones absurdas; medio punto extra por los memes de ${dossier.title}.`,
    },
  });
}

function buildLlmPrompt(
  dossier: ResearchDossier,
  style: MuzskaStyleDNA,
  minSeconds: number,
  jobId: string,
): string {
  const minWords = Math.ceil((minSeconds / 60) * style.pacing.targetWpm) + 120;
  return [
    `Eres el guionista de la serie "Poniendo a Parir" al estilo de Muzska89 (${style.name}).`,
    `Genera un guion completo en JSON estricto compatible con ScriptDocument para "${dossier.title}" (${dossier.mediaType}).`,
    "Requisitos obligatorios:",
    "- Idioma: Castellano de España, tono ácido, irónico, autoconsciente, con callbacks.",
    `- Duración mínima: ${minSeconds} segundos (~${minWords} palabras a ${style.pacing.targetWpm} WPM).`,
    "- 6 actos (Cold Open, Hype vs Realidad, Disección del Núcleo, Pico del Absurdo/Rant, Montaje de Gags/Callbacks, Veredicto y Nota Troll).",
    "- Al menos 1 escena con visualCue y hyperFrameOverlay cada ~15-18 segundos (~45+ escenas).",
    `- PROHIBIDO usar clichés genéricos de IA: ${style.voice.forbiddenCliches.join(", ")}.`,
    `- jobId: "${jobId}", styleVersion: "${style.version}".`,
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

    const blueprints = buildDeterministicActs(dossier, style);
    return compileActsToScriptDocument(blueprints, dossier, style, jobId, minSeconds);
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
    const result = ScriptDocumentSchema.safeParse(parsedJson);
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
