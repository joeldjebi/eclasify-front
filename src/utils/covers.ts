import type { CoverSource } from '@/api/types';

/** Teintes des couvertures générées par l'app mobile (même choix par identifiant). */
const COVER_COLORS = ['#8A5A12', '#1F4E5F', '#6B2737', '#2E2A6B', '#4A5A2A', '#5A2A4A', '#4A3713'];

export function coverColor(seed: string): string {
  let sum = 0;
  for (let i = 0; i < seed.length; i++) sum += seed.charCodeAt(i);
  return COVER_COLORS[sum % COVER_COLORS.length];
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
