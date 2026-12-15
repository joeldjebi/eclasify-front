/**
 * Titre lisible et numéro d'ordre à partir d'un nom de fichier :
 * « 01-la-foi-qui-agit.mp3 » → { number: 1, title: « La foi qui agit » } ;
 * « Episode_3 - Le pardon.m4a » → { number: 3, title: « Le pardon » } ;
 * « culte du 12 mai.mp3 » → { number: null, title: « Culte du 12 mai » }.
 */
export function titleFromFileName(name: string): { title: string; number: number | null } {
  let base = name.replace(/\.[a-z0-9]{2,5}$/i, '');
  base = base.replace(/[_\-.]+/g, ' ').replace(/\s+/g, ' ').trim();

  let number: number | null = null;
  // « 01 … », « 1. … », « Ep 3 … », « Episode 03 … », « Partie 2 … », « E05 … », « #4 … »
  const lead = base.match(/^(?:(?:ep(?:isode)?|épisode|partie|part|e|#|n°|no)\s*)?(\d{1,3})(?:\s+|$)/i);
  if (lead) {
    number = Number(lead[1]);
    base = base.slice(lead[0].length).trim();
  } else {
    // « La foi (partie 2) », « La foi ep 2 », « La foi 02 »
    const tail = base.match(/(?:\(|\s)(?:(?:ep(?:isode)?|épisode|partie|part)\s*)(\d{1,3})\)?$/i);
    if (tail) {
      number = Number(tail[1]);
      base = base.slice(0, tail.index).trim();
    }
  }
  // Retire un séparateur restant en tête (« - », « : »)
  base = base.replace(/^[\s:–—]+/, '');
  const title = base ? base.charAt(0).toLocaleUpperCase('fr') + base.slice(1) : '';
  return { title, number };
}

/** Tri naturel des noms (« 2 » avant « 10 »). */
export const naturalCompare = (a: string, b: string) => a.localeCompare(b, 'fr', { numeric: true, sensitivity: 'base' });
