import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  type MediaType,
  type MuzskaStyleDNA,
  MuzskaStyleDNASchema,
  type ScriptAct,
  type ScriptDocument,
  type ScriptScene,
} from "@muzska/contracts";

export const PRESET_V1_PATH = resolve(import.meta.dir, "../../../registry/presets/muzska_v1.json");

export function loadPresetStyleDna(): MuzskaStyleDNA {
  const raw = JSON.parse(readFileSync(PRESET_V1_PATH, "utf-8")) as unknown;
  return MuzskaStyleDNASchema.parse(raw);
}

const UNIQUE_TOPICS = [
  "la cámara borracha en los pasillos de Majula",
  "los hitboxes fantasma de los caballeros de Heide",
  "la estadística de Adaptabilidad escondiendo los fotogramas de esquiva",
  "el ascensor del molino que sube hacia un volcán flotante",
  "la iluminación recortada respecto al tráiler del E3",
  "el sistema de Memoria de Almas destrozando el cooperativo",
  "los jefes humanoides reciclados con escudo gigante",
  "los emboscadores infinitos del Santuario de Amana",
  "el diseño de niveles inconexo entre zonas medievales",
  "las animaciones rígidas al beber estus en cámara lenta",
  "el seguimiento magnético de las espadas enemigas",
  "las puertas bloqueadas por escombros hasta la rodilla",
  "la banda sonora desigual frente al peso dramático del primero",
  "el menú de inventario saturado de anillos redundantes",
  "los diálogos crípticos que prometen misterio sin remate",
  "los parches de lanzamiento intentando tapar grietas",
  "la inteligencia artificial atascada en esquinas de piedra",
  "el equilibrio roto de los milagros y la magia oscura",
  "las invasiones arbitrarias mientras cruzas una niebla",
  "el desgaste absurdo de las armas a sesenta fotogramas",
  "las antorchas prometidas como pilar táctico abandonado",
  "la repetición de mecánicas de veneno en alcantarillas oscuras",
  "los combates múltiples diseñados para abrumar sin ritmo",
  "el salto torpe vinculado al stick izquierdo por defecto",
  "las hogueras colocadas a tres metros unas de otras",
  "la progresión fragmentada en cuatro rutas desiguales",
  "el lore confuso sobre tronos y maldiciones eternas",
  "la estética lavada de los castillos inundados",
  "el coste desproporcionado de mejorar armaduras secundarias",
  "los NPCs que repiten monólogos sin contexto real",
  "la curva de dificultad artificial basada en emboscadas",
  "el ritmo irregular del segundo tramo de campaña",
  "las zonas opcionales pensadas como castigo cooperativo",
  "el caballo congelado en medio de la tormenta blanca",
  "la promesa incumplida de un mundo interconectado",
  "la física errática al caer desde plataformas mínimas",
  "el sistema de pactos abandonados a mitad de desarrollo",
  "la edición Scholar moviendo enemigos al azar",
  "el contraste brutal contra Bloodborne y Dark Souls",
  "las pantallas de carga eternas en consolas originales",
  "la falta de dirección artística cohesionada",
  "el abuso de enemigos con postura infinita",
  "los cofres trampa sin lectura visual previa",
  "la sensación constante de proyecto partido en dos",
  "el combate contra dragones gigantes golpeando tobillos",
  "la recompensa irrisoria tras superar un pasillo letal",
  "el cierre anticlimático frente a la reina final",
  "la defensa nostálgica de quienes olvidaron los fallos",
];

const SFX_PALETTE = [
  "record-scratch",
  "vine-boom",
  "metal-gear-alert",
  "sad-violin-short",
  "smash-cut-whoosh",
  "cash-register",
  "crickets-deadpan",
  "dramatic-choir-hit",
] as const;

const SARCASM_MARKERS_LIST = [
  "claro que sí",
  "por supuesto",
  "obra maestra",
  "revolución generacional",
  "qué genialidad",
  "qué sorpresa",
  "qué inocencia",
  "bravo, aplausos",
  "en fin",
  "sí, hombre",
  "ni de coña",
  "brillante idea",
  "vaya joya",
  "por si fuera poco",
  "hablando en serio",
  "marketing de diez",
  "nos prometieron",
  "aparentemente",
  "supuestamente",
  "vender humo",
];

const HYPERBOLE_LIST = [
  "arrancarse los ojos",
  "cuchara oxidada",
  "a llorar a la llorería",
  "me cago en",
  "calamidad",
  "catástrofe",
  "absurdo",
  "ridículo",
  "esperpento",
  "vergüenza ajena",
  "estafa",
  "infumable",
  "bodrio",
  "coñazo",
  "poniendo a parir",
  "dark souls",
  "fromsoftware",
  "pasillo gris",
  "pulgares anestesiados",
  "lunes a las ocho",
  "desastre absoluto",
];

const CONTRAST_LIST = [
  "sin embargo",
  "en realidad",
  "lo que nos dieron",
  "mientras tanto",
  "en cambio",
  "a cambio",
  "en vez de",
  "en lugar de",
  "spoilers:",
  "spoiler:",
  "la cruda realidad",
  "el problema es que",
];

const CALLBACK_LIST = [
  "os acordáis",
  "minuto uno",
  "llevo doce minutos",
  "gritándole a píxeles",
  "nota del editor",
  "editor, pon",
  "editor, corta",
  "presupuesto de este canal",
  "sí, ya sé",
  "¿y qué?",
  "tranquilos, que la cosa",
  "romper la cuarta pared",
  "volvamos al tema",
  "dicho esto",
];

const SCENE_VERBS = [
  "destroza",
  "hunde",
  "dinamita",
  "pulveriza",
  "arruina",
  "sabotea",
  "desmonta",
  "ridiculiza",
  "boicotea",
  "machaca",
  "traiciona",
  "desfigura",
  "entorpece",
  "desbarata",
  "empaña",
  "socava",
];

const SCENE_LOCATIONS = [
  "Drangleic",
  "Majula",
  "Torre de Heide",
  "Torreón de Hierro",
  "Santuario de Amana",
  "Alcantarilla",
  "Bastilla Perdida",
  "Bosque Sombrío",
  "Tseldora",
  "Cripta de los No Muertos",
  "Atalaya del Dragón",
  "Pico Terrenal",
  "Muelle de Nadie",
  "Desfiladero Negro",
  "Castillo de Drangleic",
  "Eleum Loyce",
];

const SCENE_NOUNS = [
  "espadón",
  "escudo",
  "anillo",
  "hoguera",
  "ascensor",
  "antorcha",
  "estus",
  "armadura",
  "hechizo",
  "pacto",
  "jefe",
  "enemigo",
  "niebla",
  "trono",
  "maldición",
  "alma",
];

const REPEATED_PARAGRAPH =
  "¡Muy buenas, rusos! Bienvenidos una vez más a Poniendo a Parir. Nos prometieron una obra maestra y una revolución generacional, claro que sí, por supuesto, pero en realidad lo que nos dieron fue un pasillo gris con marketing de diez y ejecución de lunes a las ocho de la mañana.";

export interface BuildScriptOptions {
  jobId?: string;
  title?: string;
  mediaType?: MediaType;
  styleVersion?: string;
  scenesPerAct?: number;
  secondsPerScene?: number;
  narrationStyle?: "muzska" | "dry" | "slop" | "repeated" | "wikipedia" | "stopword-bland";
  includeOverlays?: boolean;
  actCount?: number;
  trollScore?: string;
  spamVisualCues?: boolean;
}

const ACT_DEFS = [
  { actNumber: 1, id: "cold-open-hook", title: "Cold Open & Poniendo a Parir Intro" },
  { actNumber: 2, id: "hype-vs-reality", title: "Premise, Marketing Hype vs Cold Reality" },
  { actNumber: 3, id: "core-dissection", title: "Core Mechanics & Plot Dissection" },
  { actNumber: 4, id: "absurdity-rant-peak", title: "The Absurdity & Rant Climax" },
  { actNumber: 5, id: "gag-callback-montage", title: "Visual Gag & Callback Montage" },
  { actNumber: 6, id: "verdict-troll-score", title: "Final Verdict & Troll Score" },
] as const;

const OVERLAY_CYCLE = [
  "title-card",
  "receipt-card",
  "punchline-card",
  "chapter-banner",
  "vision-sidebar",
  "none",
] as const;

const MUSIC_MOOD_CYCLE = [
  "epic-brass",
  "salsa-ironic",
  "swing-jazz",
  "chiptune-arcade",
  "piano-melancholic",
  "synth-funk",
  "metal-roast",
  "dead-air",
] as const;

function buildSceneNarration(
  style: NonNullable<BuildScriptOptions["narrationStyle"]>,
  globalIdx: number,
): string {
  const topic =
    UNIQUE_TOPICS[globalIdx % UNIQUE_TOPICS.length] ?? `el detalle técnico ${globalIdx}`;
  const tag = `en el tramo ${globalIdx + 1}`;

  if (style === "repeated") {
    return REPEATED_PARAGRAPH;
  }

  if (style === "wikipedia") {
    return `Dark Souls II es un videojuego de rol de acción desarrollado por FromSoftware y distribuido por Bandai Namco que fue lanzado en marzo de 2014 y tiene lugar en un mundo ficticio centrado en ${topic} ${tag}.`;
  }

  if (style === "stopword-bland") {
    return `En este vídeo comentamos el guion del canal pero la situación empeora cuando analizamos ${topic} ${tag}, ya que llevo varios minutos explicando un vídeo normal con un guion estándar pero peor estructurado que otras entregas del género.`;
  }

  if (style === "slop") {
    return `En conclusión, en el mundo actual, sin lugar a dudas cabe destacar que es importante mencionar que en resumen ${topic} ${tag} es una montaña rusa de emociones y en definitiva, podemos decir que cumple.`;
  }

  if (style === "dry") {
    return `Durante la partida ordinaria el jugador observa ${topic} ${tag}, interactuando con menús convencionales, estadísticas numéricas y rutas secuenciales diseñadas para completar los objetivos principales sin sobresaltos destacables ni giros inesperados en la estructura general del proyecto interactivo.`;
  }

  // Authentic varied Muzska style with unique sentences & >90% 4-gram uniqueness
  const s1 = SARCASM_MARKERS_LIST[globalIdx % SARCASM_MARKERS_LIST.length] ?? "claro que sí";
  const s2 =
    SARCASM_MARKERS_LIST[(globalIdx * 3 + 7) % SARCASM_MARKERS_LIST.length] ?? "obra maestra";
  const h1 = HYPERBOLE_LIST[globalIdx % HYPERBOLE_LIST.length] ?? "esperpento";
  const h2 = HYPERBOLE_LIST[(globalIdx * 5 + 3) % HYPERBOLE_LIST.length] ?? "catástrofe";
  const c1 = CONTRAST_LIST[globalIdx % CONTRAST_LIST.length] ?? "sin embargo";
  const c2 = CONTRAST_LIST[(globalIdx * 7 + 1) % CONTRAST_LIST.length] ?? "en realidad";
  const cb = CALLBACK_LIST[globalIdx % CALLBACK_LIST.length] ?? "nota del editor";
  const verb = SCENE_VERBS[globalIdx % SCENE_VERBS.length] ?? "destroza";
  const verb2 = SCENE_VERBS[(globalIdx * 5 + 1) % SCENE_VERBS.length] ?? "hunde";
  const loc = SCENE_LOCATIONS[(globalIdx * 3) % SCENE_LOCATIONS.length] ?? "Majula";
  const loc2 = SCENE_LOCATIONS[(globalIdx * 7 + 2) % SCENE_LOCATIONS.length] ?? "Drangleic";
  const noun = SCENE_NOUNS[(globalIdx * 5 + 2) % SCENE_NOUNS.length] ?? "espada";
  const noun2 = SCENE_NOUNS[(globalIdx * 3 + 5) % SCENE_NOUNS.length] ?? "escudo";
  const n = globalIdx + 1;
  const variant = globalIdx % 6;

  if (variant === 0) {
    return `Bloque ${n} en ${loc}: ${s1}, cualquiera juraría que ${topic} resulta ${s2}, ${c1} en el segundo ${n * 11} ${verb} tu ${noun} provocando ${h1}! ${c2}, caminando por ${loc2} ${verb2} cada ${noun2} como un ${h2} digno de estudio? ${cb}, marca la escena ${n} con ${n * 4} caídas memorables.`;
  }
  if (variant === 1) {
    return `Avanzamos al punto ${n} por ${loc}: ${s1}, menuda ${s2} nos colaron con ${topic}, ${c1} el ritmo ${verb} ese ${noun} dejando ${h1} puro! ${c2}, mientras recorres ${loc2} el combate ${verb2} el ${noun2} hasta formar un ${h2} glorioso? ${cb}, anota ${n * 5} sustos absurdos.`;
  }
  if (variant === 2) {
    return `Toca revisar el tramo ${n} desde ${loc}: ${s1}, vendieron ${topic} cual ${s2}, ${c1} la física ${verb} aquel ${noun} desatando ${h1}! ${c2}, llegando hasta ${loc2} el mapa ${verb2} otro ${noun2} convertido en ${h2} colosal? ${cb}, suma ${n * 6} suspiros largos.`;
  }
  if (variant === 3) {
    return `Pasemos al episodio ${n} bajo ${loc}: ${s1}, pensábamos que ${topic} sería ${s2}, ${c1} el jefe ${verb} nuestro ${noun} creando ${h1}! ${c2}, explorando ${loc2} la cámara ${verb2} cualquier ${noun2} hacia un ${h2} histórico? ${cb}, guarda ${n * 7} clips ridículos.`;
  }
  if (variant === 4) {
    return `Entramos al segmento ${n} sobre ${loc}: ${s1}, decían que ${topic} era ${s2}, ${c1} el nivel ${verb} dicho ${noun} generando ${h1}! ${c2}, peleando ante ${loc2} el sistema ${verb2} tal ${noun2} en pleno ${h2} épico? ${cb}, cuenta ${n * 8} golpes fantasma.`;
  }
  return `Cerramos la vuelta ${n} tras ${loc}: ${s1}, juraban que ${topic} parecía ${s2}, ${c1} el guion ${verb} cierto ${noun} causando ${h1}! ${c2}, huyendo desde ${loc2} la IA ${verb2} mi ${noun2} con un ${h2} inolvidable? ${cb}, registra ${n * 9} caras largas.`;
}

export function buildTestScript(options: BuildScriptOptions = {}): ScriptDocument {
  const actCount = options.actCount ?? 6;
  const scenesPerAct = options.scenesPerAct ?? 8;
  const secondsPerScene = options.secondsPerScene ?? 16;
  const narrationStyle = options.narrationStyle ?? "muzska";
  const includeOverlays = options.includeOverlays ?? true;
  const spamVisualCues = options.spamVisualCues ?? false;

  const acts: ScriptAct[] = [];
  let totalWordCount = 0;
  let totalEstimatedSeconds = 0;
  let globalIdx = 0;

  for (let a = 0; a < actCount; a += 1) {
    const def = ACT_DEFS[a] ?? {
      actNumber: a + 1,
      id: `act-${a + 1}`,
      title: `Act ${a + 1}`,
    };
    const scenes: ScriptScene[] = [];
    let actSeconds = 0;

    for (let s = 0; s < scenesPerAct; s += 1) {
      const narration = buildSceneNarration(narrationStyle, globalIdx);
      const words = narration.split(/\s+/).filter(Boolean).length;
      const overlayType = includeOverlays
        ? (OVERLAY_CYCLE[(a + s) % OVERLAY_CYCLE.length] ?? "sarcastic-popup")
        : "none";

      const overlayText =
        overlayType === "none"
          ? ""
          : spamVisualCues
            ? "MISMO TEXTO REPETIDO"
            : `PONIENDO A PARIR: ${UNIQUE_TOPICS[globalIdx % UNIQUE_TOPICS.length]?.slice(0, 28) ?? globalIdx}`;

      const sfxCue = spamVisualCues
        ? "record-scratch"
        : (SFX_PALETTE[globalIdx % SFX_PALETTE.length] ?? "record-scratch");

      const bRollQuery = spamVisualCues
        ? "Dark Souls II gameplay"
        : `Dark Souls II ${UNIQUE_TOPICS[globalIdx % UNIQUE_TOPICS.length] ?? globalIdx}`;

      const musicMood = spamVisualCues
        ? "epic-brass"
        : (MUSIC_MOOD_CYCLE[globalIdx % MUSIC_MOOD_CYCLE.length] ?? "epic-brass");

      scenes.push({
        sceneId: `act${def.actNumber}_scene${s + 1}`,
        actNumber: def.actNumber,
        narration,
        estimatedSeconds: secondsPerScene,
        wordCount: words,
        visualCue: includeOverlays
          ? `Clean cut + evidence cutaway for ${def.id} #${s + 1}`
          : "Static gameplay frame",
        hyperFrameOverlay: {
          type: overlayType,
          text: overlayText,
          animation: overlayType === "none" ? "none" : "pop",
        },
        sfxCue,
        bRollQuery,
        musicMood,
        transitionIn: globalIdx === 24 ? "static-glitch" : "hard-cut",
        visualEffect: "none",
        pacingNote: "Rapid comedic delivery",
      });

      totalWordCount += words;
      actSeconds += secondsPerScene;
      globalIdx += 1;
    }

    totalEstimatedSeconds += actSeconds;
    acts.push({
      actNumber: def.actNumber,
      id: def.id,
      title: def.title,
      estimatedSeconds: actSeconds,
      scenes,
    });
  }

  return {
    jobId: options.jobId ?? "job-test-01",
    title: options.title ?? "Dark Souls II",
    mediaType: options.mediaType ?? "videogame",
    styleVersion: options.styleVersion ?? "v1",
    generatedAt: new Date().toISOString(),
    totalWordCount,
    totalEstimatedSeconds,
    acts,
    trollScore: {
      score: options.trollScore ?? "3 ascensores imposibles de 10",
      verdictLine: "Si os ha gustado, fantástico; y si no, a llorar a la llorería.",
    },
  };
}
