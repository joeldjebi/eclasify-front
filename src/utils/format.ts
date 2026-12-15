import dayjs from 'dayjs';
import { getLanguage, intlLocale, t } from '@/i18n';

// Formats selon la langue de l'interface (la locale de dayjs suit la langue : voir src/i18n).

const DATE_FORMAT = { fr: 'D MMM YYYY', en: 'MMM D, YYYY' } as const;
const DATE_TIME_FORMAT = { fr: 'D MMM YYYY [à] HH:mm', en: 'MMM D, YYYY [at] h:mm A' } as const;
const TIME_FORMAT = { fr: 'HH:mm', en: 'h:mm A' } as const;

/** Format dayjs d'une date courte : « 13 déc. 2026 » / « Dec 13, 2026 ». */
export const dateFormat = () => DATE_FORMAT[getLanguage()];
/** Format dayjs d'une date avec l'heure. */
export const dateTimeFormat = () => DATE_TIME_FORMAT[getLanguage()];
/** Format dayjs d'une heure : « 14:05 » / « 2:05 PM ». */
export const timeFormat = () => TIME_FORMAT[getLanguage()];

export const formatDate = (iso: string | null | undefined) => (iso ? dayjs(iso).format(dateFormat()) : '—');

export const formatDateTime = (iso: string | null | undefined) => (iso ? dayjs(iso).format(dateTimeFormat()) : '—');

/** Heure seule : « 14:05 » / « 2:05 PM ». */
export const formatTime = (iso: string | null | undefined) => (iso ? dayjs(iso).format(timeFormat()) : '—');

/** 3725 → "1 h 02 min" ; 185 → "3 min 05 s" */
export function formatDuration(seconds: number | null | undefined): string {
  if (!seconds) return '—';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return t('format.durationHours', { h, m: String(m).padStart(2, '0') });
  return t('format.durationMinutes', { m, s: String(s).padStart(2, '0') });
}

export const fullName = (p: { firstName: string | null; lastName: string | null } | null | undefined) =>
  [p?.firstName, p?.lastName].filter(Boolean).join(' ') || t('common.noName');

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return t('format.kb', { n: formatNumber(Math.round(bytes / 1024)) });
  return t('format.mb', { n: new Intl.NumberFormat(intlLocale(), { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(bytes / 1024 / 1024) });
}

const numberFormats = new Map<string, Intl.NumberFormat>();
const numberFormat = () => {
  const locale = intlLocale();
  let format = numberFormats.get(locale);
  if (!format) {
    format = new Intl.NumberFormat(locale);
    numberFormats.set(locale, format);
  }
  return format;
};

/** 12345 → « 12 345 » (fr) / « 12,345 » (en). */
export const formatNumber = (n: number | null | undefined) => (n === null || n === undefined ? '—' : numberFormat().format(n));

/** 0.4567 → « 46 % » (fr) / « 46% » (en) ; null → « — ». */
export const formatPercent = (ratio: number | null | undefined) => {
  if (ratio === null || ratio === undefined) return '—';
  const n = numberFormat().format(Math.round(ratio * 100));
  return getLanguage() === 'en' ? `${n}%` : `${n} %`;
};

/** Date courte avec l'heure si elle est dans la journée : « 13 déc. 2026 » ou « aujourd’hui à 14:05 ». */
export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = dayjs(iso);
  if (d.isSame(dayjs(), 'day')) return t('format.todayAt', { time: d.format(timeFormat()) });
  if (d.isSame(dayjs().subtract(1, 'day'), 'day')) return t('format.yesterdayAt', { time: d.format(timeFormat()) });
  return d.format(dateFormat());
}

/**
 * Montant dans la devise du pays : 12500 + FCFA → « 12 500 FCFA » (fr) / « 12,500 FCFA » (en) ;
 * les décimales suivent la devise (0 pour le franc CFA).
 */
export function formatMoney(
  amount: number | null | undefined,
  currency: { currencySymbol: string; currencyDecimals?: number } | string,
): string {
  if (amount === null || amount === undefined) return '—';
  const symbol = typeof currency === 'string' ? currency : currency.currencySymbol;
  const decimals = typeof currency === 'string' ? 0 : (currency.currencyDecimals ?? 0);
  const n = new Intl.NumberFormat(intlLocale(), { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(amount);
  return `${n} ${symbol}`;
}
