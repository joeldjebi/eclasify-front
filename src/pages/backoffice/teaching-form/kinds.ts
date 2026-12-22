import dayjs from 'dayjs';
import type { ContentGenre, SeriesType } from '@/api/types';
import { t } from '@/i18n';
// Fuseaux horaires (dayjs.tz)
import '../teaching-editor/schedule';

/**
 * Ce que l'on enregistre : un message seul, un épisode d'une série ou d'un podcast ; pour les
 * ministères, un film, un documentaire ou un épisode de drama (vidéo).
 */
export type TeachingKind = 'single' | 'series' | 'podcast' | 'film' | 'documentary' | 'drama';

/** Types rattachés à une série (série, podcast, drama). */
export type EpisodeKind = 'series' | 'podcast' | 'drama';
export const isEpisodeKind = (k: TeachingKind | null | undefined): k is EpisodeKind => k === 'series' || k === 'podcast' || k === 'drama';
/** Film, documentaire ou drama : vidéo, âge conseillé, droits attestés. */
export const isFilmKind = (k: TeachingKind | null | undefined) => k === 'film' || k === 'documentary' || k === 'drama';

export const kindToSeriesType = (k: TeachingKind): SeriesType | null =>
  k === 'podcast' ? 'PODCAST' : k === 'series' ? 'SERIES' : k === 'drama' ? 'DRAMA' : null;
export const seriesTypeToKind = (t: SeriesType | null | undefined): TeachingKind =>
  t === 'PODCAST' ? 'podcast' : t === 'SERIES' ? 'series' : t === 'DRAMA' ? 'drama' : 'single';

/** Type d'un enseignement enregistré, d'après sa série et son genre. */
export const kindOf = (item: { series?: { type: SeriesType } | null; genre?: ContentGenre }): TeachingKind =>
  item.series ? seriesTypeToKind(item.series.type) : item.genre === 'FILM' ? 'film' : item.genre === 'DOCUMENTARY' ? 'documentary' : 'single';

/** Genre envoyé au serveur (un épisode de drama prend le genre DRAMA de sa série, côté serveur). */
export const kindToGenre = (k: TeachingKind | null): ContentGenre | undefined =>
  k === 'film' ? 'FILM' : k === 'documentary' ? 'DOCUMENTARY' : k === 'drama' ? undefined : 'MESSAGE';

/** « la série » / « le podcast » (et autres formes) selon le type. */
export const kindWords = (k: TeachingKind) => {
  const p = `teachingForm.kind.${k === 'podcast' || k === 'drama' ? k : 'series'}`;
  return {
    the: t(`${p}.the`),
    a: t(`${p}.a`),
    new: t(`${p}.new`),
    create: t(`${p}.create`),
    name: t(`${p}.name`),
    of: t(`${p}.of`),
    Label: t(`${p}.label`),
  };
};

/** Choix de publication (étape « Publication »). */
export interface PublishPlan {
  mode: 'NOW' | 'SCHEDULE' | 'DRAFT';
  /** AAAA-MM-JJ, fuseau du ministère */
  date: string;
  /** HH:mm, fuseau du ministère */
  time: string;
}

export const defaultPlan = (tz: string): PublishPlan => ({ mode: 'NOW', date: dayjs().tz(tz).add(1, 'day').format('YYYY-MM-DD'), time: '08:00' });

/** Aujourd'hui dans le fuseau du ministère (AAAA-MM-JJ). */
export const todayIn = (tz: string) => dayjs().tz(tz).format('YYYY-MM-DD');

/**
 * Date en tête ou en fin de nom de fichier (« 2026-12-13 culte… », « culte 13.12.2026 ») :
 * renvoie la date (AAAA-MM-JJ) et le nom sans elle, pour proposer titre et date du message.
 */
export function splitFileDate(name: string): { rest: string; date: string | null } {
  const base = name.replace(/\.[a-z0-9]{2,5}$/i, '');
  const iso = base.match(/(?:^|[\s_-])(20\d{2})[-_. ](\d{1,2})[-_. ](\d{1,2})(?=$|[\s_-])/);
  const fr = base.match(/(?:^|[\s_-])(\d{1,2})[-_. ](\d{1,2})[-_. ](20\d{2})(?=$|[\s_-])/);
  const m = iso ?? fr;
  if (!m) return { rest: name, date: null };
  const [y, mo, d] = iso ? [m[1], m[2], m[3]] : [m[3], m[2], m[1]];
  const date = `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`;
  // Date réelle (pas de 31 février)
  const valid = dayjs(date).isValid() && dayjs(date).format('YYYY-MM-DD') === date;
  if (!valid) return { rest: name, date: null };
  const rest = (base.slice(0, m.index) + ' ' + base.slice((m.index ?? 0) + m[0].length)).replace(/^[\s_-]+|[\s_-]+$/g, '').trim();
  return { rest: rest || name, date };
}

// ── Reprise d'un brouillon : étape atteinte et choix de publication, gardés dans le navigateur ──

const stepKey = (id: string) => `eclesify.teaching-wizard.${id}`;

interface Remembered {
  step: number;
  plan?: PublishPlan;
}

export function remembered(id: string): Remembered | null {
  try {
    const raw = localStorage.getItem(stepKey(id));
    return raw ? (JSON.parse(raw) as Remembered) : null;
  } catch {
    return null;
  }
}

export function remember(id: string, value: Remembered) {
  try {
    localStorage.setItem(stepKey(id), JSON.stringify(value));
  } catch {
    // stockage plein ou désactivé : la reprise repartira de l'étape « Informations »
  }
}

export const forget = (id: string) => localStorage.removeItem(stepKey(id));
