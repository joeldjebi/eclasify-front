import type { TxStatus, TxType } from '@/api/finance';

export const txStatus: Record<TxStatus, { label: string; color: string }> = {
  INITIATED: { label: 'Commencé', color: 'gray' },
  PENDING: { label: 'En attente', color: 'blue' },
  SUCCEEDED: { label: 'Réussi', color: 'green' },
  FAILED: { label: 'Échoué', color: 'red' },
  EXPIRED: { label: 'Expiré', color: 'gray' },
  REFUNDED: { label: 'Remboursé', color: 'yellow' },
};

export const txType: Record<TxType, string> = {
  SEED: 'Semence',
  PURCHASE: 'Achat',
  TICKET: 'Billet',
  INTERCESSOR_OFFERING: 'Offrande intercesseur',
};

/** Couleurs des séries des graphiques : une par type, les mêmes partout. */
export const typeColor: Record<TxType, string> = {
  SEED: 'teal.6',
  PURCHASE: 'violet.6',
  TICKET: 'orange.6',
  INTERCESSOR_OFFERING: 'pink.6',
};

export const feeBearerLabels = { PAYER: 'Le fidèle', ORGANIZATION: 'Le ministère' } as const;

/** « 1,5 M » / « 12 k » : graduation compacte des axes. */
export function compact(n: number): string {
  return new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
}

/** Mois « 2026-12 » → « déc. 2026 ». */
export function monthLabel(m: string): string {
  const [y, mo] = m.split('-').map(Number);
  return new Date(Date.UTC(y, mo - 1, 1)).toLocaleDateString('fr-FR', { month: 'short', year: '2-digit', timeZone: 'UTC' });
}
