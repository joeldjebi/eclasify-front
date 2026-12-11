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
