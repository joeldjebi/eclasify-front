import dayjs from 'dayjs';
import type { SeriesDraftPlan } from '@/api/types';
import { getLanguage } from '@/i18n';
import { localToIso } from '../teaching-editor/schedule';

/** Dates de publication prévues par le calendrier (ISO), dans l'ordre des épisodes ; null = à l'envoi. */
export function plannedDates(plan: SeriesDraftPlan, count: number, tz: string): (string | null)[] {
  if (plan.mode !== 'SCHEDULE' || !plan.startDate || !plan.time) return Array.from({ length: count }, () => null);
  const first = localToIso(plan.startDate, plan.time, tz);
  if (!first) return Array.from({ length: count }, () => null);
  return Array.from({ length: count }, (_, i) => {
    if (plan.rhythm === 'SAME_DAY') return first;
    return dayjs(first)
      .add(i, plan.rhythm === 'WEEKLY' ? 'week' : 'day')
      .toISOString();
  });
}

/** « 2030-01-05T08:00 » (heure du ministère) → ISO, ou null. */
export function overrideToIso(value: string | null, tz: string): string | null {
  if (!value) return null;
  const [date, time] = value.split('T');
  return localToIso(date, time?.slice(0, 5) ?? '', tz);
}

/** ISO → « 2030-01-05T08:00 » dans le fuseau du ministère (champ datetime-local). */
export function isoToLocalInput(iso: string, tz: string): string {
  return dayjs(iso).tz(tz).format('YYYY-MM-DDTHH:mm');
}

const PLANNED_FORMAT = { fr: 'dddd D MMMM YYYY [à] HH:mm', en: 'dddd, MMMM D, YYYY [at] h:mm A' } as const;

/** « samedi 5 janvier 2030 à 08:00 » / « Saturday, January 5, 2030 at 8:00 AM » dans le fuseau du ministère. */
export const formatPlanned = (iso: string, tz: string) => dayjs(iso).tz(tz).format(PLANNED_FORMAT[getLanguage()]);
