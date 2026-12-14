import dayjs from 'dayjs';
import 'dayjs/locale/fr';

dayjs.locale('fr');

export const formatDate = (iso: string | null | undefined) =>
  iso ? dayjs(iso).format('D MMM YYYY') : '—';

export const formatDateTime = (iso: string | null | undefined) =>
  iso ? dayjs(iso).format('D MMM YYYY à HH:mm') : '—';

/** 3725 → "1 h 02 min" ; 185 → "3 min 05 s" */
export function formatDuration(seconds: number | null | undefined): string {
  if (!seconds) return '—';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h} h ${String(m).padStart(2, '0')} min`;
  return `${m} min ${String(s).padStart(2, '0')} s`;
}

export const fullName = (p: { firstName: string | null; lastName: string | null } | null | undefined) =>
  [p?.firstName, p?.lastName].filter(Boolean).join(' ') || 'Sans nom';

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / 1024 / 1024).toFixed(1)} Mo`;
}

const numberFormat = new Intl.NumberFormat('fr-FR');

/** 12345 → « 12 345 » (séparateurs français). */
export const formatNumber = (n: number | null | undefined) => (n === null || n === undefined ? '—' : numberFormat.format(n));

/** 0.4567 → « 46 % » ; null → « — ». */
export const formatPercent = (ratio: number | null | undefined) =>
  ratio === null || ratio === undefined ? '—' : `${numberFormat.format(Math.round(ratio * 100))} %`;

/** Date courte avec l'heure si elle est dans la journée : « 13 déc. 2026 » ou « aujourd’hui à 14:05 ». */
export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = dayjs(iso);
  if (d.isSame(dayjs(), 'day')) return `aujourd’hui à ${d.format('HH:mm')}`;
  if (d.isSame(dayjs().subtract(1, 'day'), 'day')) return `hier à ${d.format('HH:mm')}`;
  return d.format('D MMM YYYY');
}

/**
 * Montant dans la devise du pays : 12500 + FCFA → « 12 500 FCFA » ;
 * les décimales suivent la devise (0 pour le franc CFA).
 */
export function formatMoney(
  amount: number | null | undefined,
  currency: { currencySymbol: string; currencyDecimals?: number } | string,
): string {
  if (amount === null || amount === undefined) return '—';
  const symbol = typeof currency === 'string' ? currency : currency.currencySymbol;
  const decimals = typeof currency === 'string' ? 0 : (currency.currencyDecimals ?? 0);
  const n = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(amount);
  return `${n} ${symbol}`;
}
