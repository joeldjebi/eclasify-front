import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';

dayjs.extend(utc);
dayjs.extend(timezone);

/** Date et heure saisies dans le fuseau du ministère → ISO (UTC). */
export function localToIso(date: string, time: string, tz: string): string | null {
  if (!date || !time) return null;
  const d = dayjs.tz(`${date} ${time}`, 'YYYY-MM-DD HH:mm', tz);
  return d.isValid() ? d.toISOString() : null;
}

/** Ville lisible du fuseau : « Africa/Abidjan » → « Abidjan ». */
export const tzCity = (tz: string) => tz.split('/').pop()?.replace(/_/g, ' ') ?? tz;
