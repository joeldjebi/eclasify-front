import type { Audience } from '@/api/communications';
import type { VerificationStatus } from '@/api/types';

export const STATUS_OPTIONS: { value: VerificationStatus; label: string }[] = [
  { value: 'VERIFIED', label: 'Vérifié' },
  { value: 'PENDING', label: 'En attente' },
  { value: 'REJECTED', label: 'Refusé' },
  { value: 'SUSPENDED', label: 'Suspendu' },
];
export const STATUS_LABEL = Object.fromEntries(STATUS_OPTIONS.map((o) => [o.value, o.label]));

export const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

/** Résumé lisible des critères de choix des destinataires. */
export function describeAudience(a: Audience, countryNames: Record<string, string> = {}): string {
  if (a.mode === 'all') return 'Tous les ministères';
  if (a.mode === 'selection') return plural(a.organizationIds?.length ?? 0, 'ministère choisi', 'ministères choisis');
  const parts: string[] = [];
  if (a.countries?.length) parts.push(a.countries.map((c) => countryNames[c.toUpperCase()] ?? c.toUpperCase()).join(', '));
  if (a.verificationStatuses?.length) parts.push(a.verificationStatuses.map((s) => STATUS_LABEL[s] ?? s).join(', '));
  if (a.activity) parts.push(a.activity === 'active' ? 'Actifs' : 'Inactifs');
  return parts.length ? parts.join(' · ') : 'Tous les ministères';
}

/** Durée d'envoi estimée d'une campagne : un e-mail toutes les `intervalMs` ms. */
export function estimateDuration(count: number, intervalMs: number): string {
  const seconds = Math.round((Math.max(0, count - 1) * intervalMs) / 1000);
  if (seconds < 60) return 'moins d’une minute';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `environ ${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `environ ${h} h${m ? ` ${String(m).padStart(2, '0')}` : ''}`;
}
