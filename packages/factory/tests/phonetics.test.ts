import { describe, expect, test } from "bun:test";
import {
  addIntentionalPauses,
  numberToSpanishWords,
  prepareTtsNarration,
  toSpanishPhonetic,
} from "../src/agents/phonetics.ts";

describe("Neutral Peninsular Spanish (es-ES) phoneticizer", () => {
  test("converts English/gaming loanwords and Monster Hunter terms", () => {
    const input =
      "¡Monster Hunter World de Capcom tiene gameplay, hitboxes, endgame, build y drop en internet con Rathalos, Anjanath, Nergigante, Zorah Magdaros, Kushala Daora, Deviljho, Plesioth y Felyne!";
    const out = toSpanishPhonetic(input);
    expect(out).not.toContain("¡");
    expect(out).toContain("Mónster Jánter Güorld");
    expect(out).toContain("Cápcom");
    expect(out).toContain("guémplei");
    expect(out).toContain("jítbocs");
    expect(out).toContain("éndgueim");
    expect(out).toContain("bíld");
    expect(out).toContain("dróp");
    expect(out).toContain("internét");
    expect(out).toContain("Rátalos");
    expect(out).toContain("Ányanat");
    expect(out).toContain("Nerguigante");
    expect(out).toContain("Zóra Magdáros");
    expect(out).toContain("Kushála Daóra");
    expect(out).toContain("Dévilyo");
    expect(out).toContain("Plésioz");
    expect(out).toContain("Félin");
  });

  test("converts Hollywood, Windows 95, Dark Souls, Osaka, Proof of a Hero, True Charged Slash, and common gaming terms", () => {
    const input =
      "¿En Hollywood y Osaka usan Windows 95 para el boss de Dark Souls con trailer, hype, review, patch, bug, glitch, speedrun, skip, Proof of a Hero y True Charged Slash?";
    const out = toSpanishPhonetic(input);
    expect(out).not.toContain("¿");
    expect(out).toContain("Jóligud");
    expect(out).toContain("Ósaka");
    expect(out).toContain("Güíndous noventa y cinco");
    expect(out).toContain("bós");
    expect(out).toContain("Dárk Sóuls");
    expect(out).toContain("tréiler");
    expect(out).toContain("jáip");
    expect(out).toContain("riviú");
    expect(out).toContain("pách");
    expect(out).toContain("bág");
    expect(out).toContain("glích");
    expect(out).toContain("espídran");
    expect(out).toContain("eskíp");
    expect(out).toContain("Pruf of a Jíro");
    expect(out).toContain("Tru Chárch Eslásh");
  });

  test("converts acronyms, percentages, years, and numbers into Spanish words", () => {
    const input =
      "En 2018 la ITV del RNG con NPCs, un NPC, DLC, 60 FPS, UX, IA y UI dio 100% de hype, 200% de drama y un 0,05% de drop.";
    const out = toSpanishPhonetic(input);
    expect(out).toContain("dos mil dieciocho");
    expect(out).toContain("i-te-úve");
    expect(out).toContain("érre-ene-jé");
    expect(out).toContain("enepecés");
    expect(out).toContain("un enepecé");
    expect(out).toContain("de-ele-cé");
    expect(out).toContain("sesenta efe-pe-éses");
    expect(out).toContain("u-équis");
    expect(out).toContain("i-á");
    expect(out).toContain("u-í");
    expect(out).toContain("cien por cien");
    expect(out).toContain("doscientos por ciento");
    expect(out).toContain("cero coma cero cinco por ciento");
    expect(numberToSpanishWords(0)).toBe("cero");
    expect(numberToSpanishWords(29)).toBe("veintinueve");
    expect(numberToSpanishWords(48)).toBe("cuarenta y ocho");
    expect(numberToSpanishWords(101)).toBe("ciento uno");
    expect(numberToSpanishWords(200)).toBe("doscientos");
    expect(numberToSpanishWords(300)).toBe("trescientos");
    expect(numberToSpanishWords(542)).toBe("quinientos cuarenta y dos");
    expect(numberToSpanishWords(999)).toBe("novecientos noventa y nueve");
  });

  test("adds intentional breathing pauses before comedic pivots", () => {
    const input = "Todo pintaba épico. Spoiler: sale regular. En realidad, se rompe entero.";
    const paused = addIntentionalPauses(input);
    expect(paused).toContain("... Spoiler:");
    expect(paused).toContain("... En realidad,");

    const prepared = prepareTtsNarration("¡Monster Hunter World! Spoiler: 100% hype en 2018.");
    expect(prepared).toContain("Mónster Jánter Güorld");
    expect(prepared).toContain("... Spoiler:");
    expect(prepared).toContain("cien por cien");
    expect(prepared).toContain("dos mil dieciocho");
  });
});
