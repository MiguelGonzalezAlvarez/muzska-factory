/**
 * Neutral Peninsular Spanish (es-ES) phoneticizer & breathing-pause helper
 * for TTS synthesis (`ttsNarration`), keeping display `narration` and
 * HyperFrames overlays in standard orthography.
 */

const MULTI_WORD_LOANWORDS: Array<[RegExp, string]> = [
  [/\bMonster Hunter World\b/gi, "Mónster Jánter Güorld"],
  [/\bTrue Charged Slash\b/gi, "Tru Chárch Eslásh"],
  [/\bProof of a Hero\b/gi, "Pruf of a Jíro"],
  [/\bZorah Magdaros\b/gi, "Zóra Magdáros"],
  [/\bKushala Daora\b/gi, "Kushála Daóra"],
  [/\bWindows 95\b/gi, "Güíndous noventa y cinco"],
  [/\bDark Souls\b/gi, "Dárk Sóuls"],
  [/\bFromSoftware\b/gi, "FromSóftgüer"],
  [/\bBreaking Bad\b/gi, "Bréikin Bád"],
  [/\bBlade Runner\b/gi, "Bléid Ráner"],
  [/\bMad Max\b/gi, "Mad Mács"],
];

const SINGLE_WORD_LOANWORDS: Array<[RegExp, string]> = [
  [/\bCapcom\b/gi, "Cápcom"],
  [/\binternet\b/gi, "internét"],
  [/\bgameplay\b/gi, "guémplei"],
  [/\bhitboxes\b/gi, "jítbocs"],
  [/\bhitbox\b/gi, "jítbocs"],
  [/\bendgame\b/gi, "éndgueim"],
  [/\bbuilds\b/gi, "bílds"],
  [/\bbuild\b/gi, "bíld"],
  [/\bdrops\b/gi, "dróps"],
  [/\bdrop\b/gi, "dróp"],
  [/\bHollywood\b/gi, "Jóligud"],
  [/\bbosses\b/gi, "bóses"],
  [/\bboss\b/gi, "bós"],
  [/\btr[aá]ilers\b/gi, "tréilers"],
  [/\btr[aá]iler\b/gi, "tréiler"],
  [/\bhype\b/gi, "jáip"],
  [/\breviews\b/gi, "riviús"],
  [/\breview\b/gi, "riviú"],
  [/\bpatches\b/gi, "páches"],
  [/\bpatch\b/gi, "pách"],
  [/\bbugs\b/gi, "bágs"],
  [/\bbug\b/gi, "bág"],
  [/\bglitches\b/gi, "glíches"],
  [/\bglitch\b/gi, "glích"],
  [/\bspeedrun\b/gi, "espídran"],
  [/\bskip\b/gi, "eskíp"],
  [/\bRathalos\b/gi, "Rátalos"],
  [/\bAnjanath\b/gi, "Ányanat"],
  [/\bNergigante\b/gi, "Nerguigante"],
  [/\bDeviljho\b/gi, "Dévilyo"],
  [/\bPlesioth\b/gi, "Plésioz"],
  [/\bFelyne\b/gi, "Félin"],
  [/\bOsaka\b/gi, "Ósaka"],
  [/\bNetflix\b/gi, "Nétfliks"],
  [/\bPowerPoint\b/gi, "Páuer Póint"],
  [/\bSeat\b/g, "Séat"],
];

const ACRONYM_MAP: Array<[RegExp, string]> = [
  [/\bITV\b/g, "i-te-úve"],
  [/\bRNG\b/g, "érre-ene-jé"],
  [/\bNPCs\b/g, "enepecés"],
  [/\bNPC\b/g, "enepecé"],
  [/\bDLCs\b/g, "de-ele-cés"],
  [/\bDLC\b/g, "de-ele-cé"],
  [/\bFPS\b/g, "efe-pe-éses"],
  [/\bPSP\b/g, "pe-ese-pé"],
  [/\bUX\b/g, "u-équis"],
  [/\bIA\b/g, "i-á"],
  [/\bUI\b/g, "u-í"],
  [/\bCGI\b/g, "ce-je-í"],
  [/\bAAA\b/g, "triple á"],
];

const UNITS = [
  "cero",
  "uno",
  "dos",
  "tres",
  "cuatro",
  "cinco",
  "seis",
  "siete",
  "ocho",
  "nueve",
  "diez",
  "once",
  "doce",
  "trece",
  "catorce",
  "quince",
  "dieciséis",
  "diecisiete",
  "dieciocho",
  "diecinueve",
  "veinte",
  "veintiuno",
  "veintidós",
  "veintitrés",
  "veinticuatro",
  "veinticinco",
  "veintiséis",
  "veintisiete",
  "veintiocho",
  "veintinueve",
];

const TENS: Record<number, string> = {
  3: "treinta",
  4: "cuarenta",
  5: "cincuenta",
  6: "sesenta",
  7: "setenta",
  8: "ochenta",
  9: "noventa",
};

const HUNDREDS: Record<number, string> = {
  1: "ciento",
  2: "doscientos",
  3: "trescientos",
  4: "cuatrocientos",
  5: "quinientos",
  6: "seiscientos",
  7: "setecientos",
  8: "ochocientos",
  9: "novecientos",
};

export function numberToSpanishWords(n: number): string {
  if (!Number.isInteger(n) || n < 0) {
    return String(n);
  }
  if (n < 30) {
    return UNITS[n] ?? String(n);
  }
  if (n < 100) {
    const ten = Math.floor(n / 10);
    const unit = n % 10;
    const tenWord = TENS[ten] ?? String(ten * 10);
    return unit === 0 ? tenWord : `${tenWord} y ${UNITS[unit] ?? String(unit)}`;
  }
  if (n === 100) {
    return "cien";
  }
  if (n < 1000) {
    const hundred = Math.floor(n / 100);
    const rem = n % 100;
    const hundredWord = HUNDREDS[hundred] ?? String(hundred * 100);
    return rem === 0 ? hundredWord : `${hundredWord} ${numberToSpanishWords(rem)}`;
  }
  if (n >= 1900 && n <= 1999) {
    const rem = n - 1900;
    return rem === 0 ? "mil novecientos" : `mil novecientos ${numberToSpanishWords(rem)}`;
  }
  if (n >= 2000 && n <= 2099) {
    const rem = n - 2000;
    return rem === 0 ? "dos mil" : `dos mil ${numberToSpanishWords(rem)}`;
  }
  return String(n);
}

function decimalDigitsToSpanish(digits: string): string {
  if (digits.startsWith("0")) {
    return digits
      .split("")
      .map((d) => UNITS[Number.parseInt(d, 10)] ?? d)
      .join(" ");
  }
  const parsed = Number.parseInt(digits, 10);
  if (Number.isFinite(parsed) && parsed < 100) {
    return numberToSpanishWords(parsed);
  }
  return digits
    .split("")
    .map((d) => UNITS[Number.parseInt(d, 10)] ?? d)
    .join(" ");
}

function convertPercentages(text: string): string {
  return text.replace(/\b(\d+)(?:[.,](\d+))?\s*%/g, (_match, intPart: string, decPart?: string) => {
    const intVal = Number.parseInt(intPart, 10);
    if (!decPart && intVal === 100) {
      return "cien por cien";
    }
    const intWords = numberToSpanishWords(intVal);
    if (decPart) {
      return `${intWords} coma ${decimalDigitsToSpanish(decPart)} por ciento`;
    }
    return `${intWords} por ciento`;
  });
}

function convertYearsAndNumbers(text: string): string {
  // 4-digit years (1900-2099)
  let out = text.replace(/\b(19\d{2}|20\d{2})\b/g, (match) =>
    numberToSpanishWords(Number.parseInt(match, 10)),
  );

  // Decimal numbers like 6,5 or 9.8 -> seis coma cinco / nueve coma ocho
  out = out.replace(/\b(\d{1,2})[.,](\d{1,2})\b/g, (_match, a: string, b: string) => {
    const intA = Number.parseInt(a, 10);
    return `${numberToSpanishWords(intA)} coma ${decimalDigitsToSpanish(b)}`;
  });

  // Standalone integers 0-999
  out = out.replace(/\b(\d{1,3})\b/g, (match) => numberToSpanishWords(Number.parseInt(match, 10)));

  return out;
}

export function toSpanishPhonetic(text: string): string {
  // Strip literal BEEP/[BEEP] tokens (so TTS never speaks "beep"), inverted punctuation & guillemets;
  // turn mock-dialogue em-dashes into clean TTS pauses.
  let result = text
    .replace(/\[ *beep *\]|\( *beep *\)|\bbeep\b/gi, "...")
    .replace(/[¡¿«»]/g, "")
    .split("—")
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .join("... ");

  for (const [pattern, replacement] of MULTI_WORD_LOANWORDS) {
    result = result.replace(pattern, replacement);
  }

  for (const [pattern, replacement] of SINGLE_WORD_LOANWORDS) {
    result = result.replace(pattern, replacement);
  }

  for (const [pattern, replacement] of ACRONYM_MAP) {
    result = result.replace(pattern, replacement);
  }

  result = convertPercentages(result);
  result = convertYearsAndNumbers(result);

  return result.replace(/\s{2,}/g, " ").trim();
}

const COMEDIC_PIVOT_PATTERNS: Array<[RegExp, string]> = [
  [/ (Spoiler:)/gi, "... $1"],
  [/ (En realidad,)/gi, "... $1"],
  [/ (Sin embargo,)/gi, "... $1"],
  [/ (Claro que sí,)/gi, "... $1"],
  [/ (Mentira\b)/gi, "... $1"],
  [/ (Por si fuera poco,)/gi, "... $1"],
  [/ (Hablando en serio,)/gi, "... $1"],
  [/ (Ni de coña\b)/gi, "... $1"],
];

export function addIntentionalPauses(text: string): string {
  let result = text.replace(/\s+/g, " ").trim();

  for (const [pattern, replacement] of COMEDIC_PIVOT_PATTERNS) {
    result = result.replace(pattern, (match, group, offset, full) => {
      const before = full.slice(Math.max(0, offset - 3), offset);
      if (before === "...") {
        return match;
      }
      return replacement.replace("$1", group);
    });
  }

  // Collapse accidental 4+ dots into clean ellipsis
  result = result.replace(/\.{4,}/g, "...");
  // Ensure clean single space after sentence-ending punctuation without breaking "..."
  result = result.replace(/([.!?])(?=[^\s.!?])/g, "$1 ");

  return result.replace(/\s{2,}/g, " ").trim();
}

export function prepareTtsNarration(text: string): string {
  return addIntentionalPauses(toSpanishPhonetic(text));
}
