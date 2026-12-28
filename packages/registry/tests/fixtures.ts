import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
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

const MUZSKA_PARAGRAPH =
  "¡Muy buenas, rusos! Bienvenidos una vez más a Poniendo a Parir. Nos prometieron una obra maestra y una revolución generacional, claro que sí, por supuesto, pero en realidad lo que nos dieron fue un pasillo gris con marketing de diez y ejecución de lunes a las ocho de la mañana. ¿En serio? ¡Qué sorpresa! Esto es para arrancarse los ojos con una cuchara oxidada, un absurdo esperpento que, sin embargo, intenta copiarse de Dark Souls y FromSoftware sin entender nada. Tranquilos, que la cosa todavía puede empeorar: sí, ya sé que llevo doce minutos gritándole a píxeles, ¿y qué? ¿Os acordáis de la promesa del minuto uno? Pues aquí vuelve el humo y el hype en forma de desastre y catástrofe total. Bravo, aplausos para el editor del vídeo y el presupuesto de este canal.";

const DRY_PARAGRAPH =
  "El juego tiene mecánicas estándar de combate y exploración en un mapa amplio con varios enemigos y objetos coleccionables que el jugador puede encontrar durante la partida principal de forma habitual y ordenada.";

export interface BuildScriptOptions {
  jobId?: string;
  title?: string;
  styleVersion?: string;
  scenesPerAct?: number;
  secondsPerScene?: number;
  narrationStyle?: "muzska" | "dry" | "slop";
  includeOverlays?: boolean;
  actCount?: number;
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
  "sarcastic-popup",
  "chapter-banner",
  "callback-meme",
  "scorecard",
] as const;

export function buildTestScript(options: BuildScriptOptions = {}): ScriptDocument {
  const actCount = options.actCount ?? 6;
  const scenesPerAct = options.scenesPerAct ?? 8;
  const secondsPerScene = options.secondsPerScene ?? 16;
  const narrationStyle = options.narrationStyle ?? "muzska";
  const includeOverlays = options.includeOverlays ?? true;

  let baseText = MUZSKA_PARAGRAPH;
  if (narrationStyle === "dry") {
    baseText = `${DRY_PARAGRAPH} ${DRY_PARAGRAPH} ${DRY_PARAGRAPH}`;
  } else if (narrationStyle === "slop") {
    baseText =
      "En conclusión, en el mundo actual, sin lugar a dudas cabe destacar que es importante mencionar que en resumen este título es una montaña rusa de emociones. En definitiva, podemos decir que cumple con lo esperado.";
  }

  const acts: ScriptAct[] = [];
  let totalWordCount = 0;
  let totalEstimatedSeconds = 0;

  for (let a = 0; a < actCount; a += 1) {
    const def = ACT_DEFS[a] ?? {
      actNumber: a + 1,
      id: `act-${a + 1}`,
      title: `Act ${a + 1}`,
    };
    const scenes: ScriptScene[] = [];
    let actSeconds = 0;

    for (let s = 0; s < scenesPerAct; s += 1) {
      const words = baseText.split(/\s+/).filter(Boolean).length;
      const overlayType = includeOverlays
        ? (OVERLAY_CYCLE[(a + s) % OVERLAY_CYCLE.length] ?? "sarcastic-popup")
        : "none";

      scenes.push({
        sceneId: `act${def.actNumber}_scene${s + 1}`,
        actNumber: def.actNumber,
        narration: baseText,
        estimatedSeconds: secondsPerScene,
        wordCount: words,
        visualCue: includeOverlays
          ? `Hard zoom-in 130% + B-roll cut for ${def.id} #${s + 1}`
          : "Static gameplay frame",
        hyperFrameOverlay: {
          type: overlayType,
          text: overlayType === "none" ? "" : `PONIENDO A PARIR #${s + 1}`,
          animation: overlayType === "none" ? "none" : "shake",
        },
        sfxCue: "record-scratch",
        bRollQuery: `Dark Souls II gameplay fail ${s + 1}`,
        pacingNote: "Rapid comedic delivery",
      });

      totalWordCount += words;
      actSeconds += secondsPerScene;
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
    mediaType: "videogame",
    styleVersion: options.styleVersion ?? "v1",
    generatedAt: new Date().toISOString(),
    totalWordCount,
    totalEstimatedSeconds,
    acts,
    trollScore: {
      score: "3 ascensores imposibles de 10",
      verdictLine: "Si os ha gustado, fantástico; y si no, a llorar a la llorería.",
    },
  };
}
