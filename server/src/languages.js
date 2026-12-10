// Language code helpers: normalise ISO 639-1/639-3 codes and turn them into names.

const ISO3_TO_1 = {
  eng: 'en', hin: 'hi', ben: 'bn', tam: 'ta', tel: 'te', mar: 'mr', guj: 'gu', pan: 'pa',
  kan: 'kn', mal: 'ml', ori: 'or', ory: 'or', urd: 'ur', asm: 'as', nep: 'ne', san: 'sa',
  ara: 'ar', zho: 'zh', chi: 'zh', jpn: 'ja', kor: 'ko', fra: 'fr', fre: 'fr', deu: 'de',
  ger: 'de', spa: 'es', por: 'pt', rus: 'ru', ita: 'it', nld: 'nl', dut: 'nl', tur: 'tr',
  pol: 'pl', swe: 'sv', fin: 'fi', ces: 'cs', cze: 'cs', ell: 'el', gre: 'el', heb: 'he',
  fas: 'fa', per: 'fa', ind: 'id', vie: 'vi', tha: 'th', swa: 'sw', amh: 'am', yor: 'yo',
  hau: 'ha', ibo: 'ig', zul: 'zu', xho: 'xh', ukr: 'uk', ron: 'ro', rum: 'ro', hun: 'hu',
};

const displayNames = new Intl.DisplayNames(['en'], { type: 'language' });

export function normaliseCode(raw) {
  if (!raw) return null;
  let code = String(raw).trim().toLowerCase().replace('_', '-');
  if (!/^[a-z]{2,3}(-[a-z0-9]{2,8})*$/.test(code)) return null;
  const base = code.split('-')[0];
  if (base.length === 3 && ISO3_TO_1[base]) code = ISO3_TO_1[base];
  return code.split('-')[0];
}

export function languageName(code) {
  try {
    const name = displayNames.of(code);
    return name && name.toLowerCase() !== code ? name : code.toUpperCase();
  } catch {
    return code.toUpperCase();
  }
}

// Built lazily: "hindi" -> "hi", "tamil" -> "ta", ...
let nameIndex = null;

/** Find language NAMES in free text tokens ("Hindi", "tamil"). Codes are ignored on purpose:
 *  short words like "it" or "de" would otherwise be mistaken for Italian or German. */
export function namesToCodes(words = []) {
  if (!nameIndex) {
    nameIndex = new Map();
    for (const c of [...new Set(Object.values(ISO3_TO_1)), 'gom', 'mai', 'bho', 'sd', 'ks', 'si', 'my', 'km', 'lo', 'bo', 'ka', 'hy']) {
      nameIndex.set(languageName(c).toLowerCase(), c);
    }
    // common alternative names that ICU does not use
    const aliases = { bengali: 'bn', bangla: 'bn', oriya: 'or', odia: 'or', farsi: 'fa', persian: 'fa',
      panjabi: 'pa', punjabi: 'pa', mandarin: 'zh', chinese: 'zh', konkani: 'gom', sinhalese: 'si',
      burmese: 'my', hinglish: 'hi' };
    for (const [n, c] of Object.entries(aliases)) nameIndex.set(n, c);
  }
  const out = new Set();
  for (const w of words) {
    const code = nameIndex.get(String(w).trim().toLowerCase());
    if (code) out.add(code);
  }
  return [...out];
}

/** Language codes inside file names, e.g. "hi-en.txt" or "train.ta.conllu". */
export function codesFromFilename(name = '') {
  const out = new Set();
  for (const m of name.toLowerCase().matchAll(/(?:^|[._\/-])([a-z]{2,3})(?=[._-])/g)) {
    const code = normaliseCode(m[1]);
    if (code && languageName(code) !== code.toUpperCase() && !['txt', 'csv', 'tsv'].includes(m[1])) out.add(code);
  }
  return [...out];
}

/** Parse user input like "Hindi, en, Tamil" into codes. */
export function parseLanguageInput(input = '') {
  const out = new Set();
  for (const part of String(input).split(',').map((p) => p.trim()).filter(Boolean)) {
    const code = normaliseCode(part);
    if (code && languageName(code) !== code.toUpperCase()) out.add(code);
    else namesToCodes([part]).forEach((c) => out.add(c));
  }
  return [...out];
}
