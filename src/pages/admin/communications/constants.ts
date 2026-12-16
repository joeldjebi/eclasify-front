import type { CampaignStatus, RecipientStatus } from '@/api/communications';

export const campaignStatus: Record<CampaignStatus, { label: string; color: string }> = {
  QUEUED: { label: 'En file', color: 'yellow' },
  SENDING: { label: 'Envoi en cours', color: 'blue' },
  DONE: { label: 'Terminée', color: 'green' },
};

export const recipientStatus: Record<RecipientStatus, { label: string; color: string }> = {
  PENDING: { label: 'En attente', color: 'yellow' },
  SENDING: { label: 'En cours', color: 'blue' },
  SENT: { label: 'Envoyé', color: 'green' },
  FAILED: { label: 'Échec', color: 'red' },
};

export const SUBJECT_MAX = 200;
export const BODY_MAX = 20000;
/** Le test e-mail doit répondre bien avant ce délai (le serveur abandonne à 20 s). */
export const TEST_TIMEOUT_MS = 30_000;
