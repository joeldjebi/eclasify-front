import dayjs from 'dayjs';
import type { Teaching } from '@/api/types';
import { formatDateTime } from '@/utils/format';
import { isScheduled } from '@/utils/labels';

// ── Statut expliqué en mots ───────────────────

export function statusSentence(t: Teaching): { text: string; color: string } {
  if (isScheduled(t)) return { text: `Programmé — sera visible dans l’app le ${formatDateTime(t.publishedAt)}.`, color: 'blue' };
  switch (t.status) {
    case 'PUBLISHED':
      return { text: `Publié — visible dans l’app depuis le ${dayjs(t.publishedAt).format('D MMM YYYY')}.`, color: 'green' };
    case 'PENDING_APPROVAL':
      return { text: 'En attente — votre responsable doit valider ce message avant qu’il apparaisse dans l’app.', color: 'orange' };
    case 'ARCHIVED':
      return { text: 'Archivé — retiré de l’app. Vous pouvez le republier quand vous voulez.', color: 'gray' };
    default:
      return { text: 'Brouillon — pas encore visible dans l’app.', color: 'gray' };
  }
}
