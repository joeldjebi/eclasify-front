import type { CoverSource } from '@/api/types';

/**
 * Couvertures générées par l'app mobile (direction « Blanc épuré ») : même choix par identifiant
 * que lib/ui/tokens.dart (AppColors.covers / coverEnds) — teintes franches et froides, en léger
 * dégradé diagonal (haut gauche → bas droite), titre blanc lisible. Garder les deux listes identiques.
 */
const COVER_COLORS = ['#2563EB', '#0E9384', '#7A5AF8', '#444CE7', '#0086C9', '#475467', '#079455', '#DD2590'];
const COVER_ENDS = ['#1E3A8A', '#125D56', '#4A1FB8', '#2D3282', '#065986', '#1D2939', '#074D31', '#9E165F'];

function coverIndex(seed: string): number {
  let sum = 0;
  for (let i = 0; i < seed.length; i++) sum += seed.charCodeAt(i);
  return sum % COVER_COLORS.length;
}

/** Couleur principale (haut du dégradé) d'une couverture générée. */
export function coverColor(seed: string): string {
  return COVER_COLORS[coverIndex(seed)];
}

/** Fond CSS d'une couverture générée : dégradé diagonal discret, comme dans l'app. */
export function coverBackground(seed: string): string {
  const i = coverIndex(seed);
  return `linear-gradient(135deg, ${COVER_COLORS[i]}, ${COVER_ENDS[i]})`;
}

/** Libellé de l'image utilisée par l'app, selon son origine. */
export const coverSourceLabels: Record<CoverSource | 'none', string> = {
  teaching: 'image de l’enseignement',
  series: 'image de la série',
  video: 'miniature de la vidéo (extraite automatiquement)',
  logo: 'logo du ministère',
  none: 'couverture générée (couleur et titre)',
};

/** Vrai si l'enseignement n'a pas d'image choisie (ni la sienne, ni celle de sa série). */
export const lacksOwnImage = (source: CoverSource | null | undefined) => source !== 'teaching' && source !== 'series';
