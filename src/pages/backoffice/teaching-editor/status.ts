import type { Teaching } from '@/api/types';
import { t } from '@/i18n';
import { formatDate, formatDateTime } from '@/utils/format';
import { isScheduled } from '@/utils/labels';

// ── Statut expliqué en mots ───────────────────

export function statusSentence(item: Teaching): { text: string; color: string } {
  if (item.status === 'PUBLISHED' && item.awaitingFilmReview) return { text: t('teachingEdit.status.filmReview'), color: 'orange' };
  if (isScheduled(item)) return { text: t('teachingEdit.status.scheduled', { date: formatDateTime(item.publishedAt) }), color: 'blue' };
  switch (item.status) {
    case 'PUBLISHED':
      return { text: t('teachingEdit.status.published', { date: formatDate(item.publishedAt) }), color: 'green' };
    case 'PENDING_APPROVAL':
      return { text: t('teachingEdit.status.pending'), color: 'orange' };
    case 'ARCHIVED':
      return { text: t('teachingEdit.status.archived'), color: 'gray' };
    default:
      return { text: t('teachingEdit.status.draft'), color: 'gray' };
  }
}
