// Sigle d'un ministère : suggestion et validation (mêmes règles que l'API).

/** Mots ignorés pour la suggestion de sigle. */
const SMALL_WORDS = new Set(['de', 'la', 'du', 'des', 'le', 'les', 'et', 'l', 'd']);

/** 1 à 12 caractères : lettres majuscules, chiffres, points et tirets. */
export const ACRONYM_PATTERN = /^[A-Z0-9][A-Z0-9.-]{0,11}$/;

/** « Ministère Parole Vivante » → « MPV » ; « Église de l'Alliance » → « EA ». */
export function suggestAcronym(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .split(/[\s'’-]+/)
    .filter((w) => w && !SMALL_WORDS.has(w.toLowerCase()))
    .map((w) => w.replace(/[^A-Za-z0-9]/g, '')[0] ?? '')
    .join('')
    .toUpperCase()
    .slice(0, 12);
}

/** Saisie normalisée : sans espaces, en majuscules. */
export const normalizeAcronym = (value: string) => value.replace(/\s+/g, '').toUpperCase();
