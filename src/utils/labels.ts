import type {
  BranchRole,
  CommentReportReason,
  FinancialMode,
  MediaKind,
  MediaStatus,
  SeriesType,
  TeachingStatus,
  VerificationStatus,
} from '@/api/types';
import { translatedBadges, translatedLabels } from '@/i18n';

// Libellés traduits à la lecture (langue de l'interface ; français dans la console).

export const roleLabels: Record<BranchRole, string> = translatedLabels('labels.role', [
  'ORG_ADMIN',
  'BRANCH_ADMIN',
  'PREACHER',
  'TREASURER',
  'PRAYER_TEAM',
]);

export const verificationLabels: Record<VerificationStatus, { label: string; color: string }> = translatedBadges(
  'labels.verification',
  { PENDING: 'yellow', VERIFIED: 'green', REJECTED: 'red', SUSPENDED: 'gray' },
);

export const teachingStatusLabels: Record<TeachingStatus, { label: string; color: string }> = translatedBadges(
  'labels.teachingStatus',
  { DRAFT: 'gray', PENDING_APPROVAL: 'yellow', PUBLISHED: 'green', ARCHIVED: 'dark' },
);

export const mediaStatusLabels: Record<MediaStatus, { label: string; color: string }> = translatedBadges(
  'labels.mediaStatus',
  { UPLOADED: 'blue', PROCESSING: 'blue', READY: 'green', FAILED: 'red' },
);

export const financialModeLabels: Record<FinancialMode, string> = translatedLabels('labels.financialMode', [
  'CENTRALIZED',
  'DECENTRALIZED',
  'SHARED',
]);

export const seriesTypeLabels: Record<SeriesType, string> = translatedLabels('labels.seriesType', ['SERIES', 'PODCAST', 'DRAMA']);

export const commentReportReasonLabels: Record<CommentReportReason, string> = translatedLabels(
  'labels.commentReportReason',
  ['SPAM', 'ABUSE', 'HATE', 'OFF_TOPIC', 'OTHER'],
);

/** Publié à une date future : visible dans l'app seulement à partir de cette date. */
export const isScheduled = (t: { status: TeachingStatus; publishedAt: string | null }) =>
  t.status === 'PUBLISHED' && Boolean(t.publishedAt) && new Date(t.publishedAt!).getTime() > Date.now();

/** Statut affiché d'un enseignement, « Programmé » compris. */
export function teachingDisplayStatus(t: { status: TeachingStatus; publishedAt: string | null; awaitingFilmReview?: boolean }) {
  if (t.status === 'PUBLISHED' && t.awaitingFilmReview) return scheduledBadge.FILM_REVIEW;
  return isScheduled(t) ? scheduledBadge.SCHEDULED : teachingStatusLabels[t.status];
}
const scheduledBadge = translatedBadges('labels.teachingStatus', { SCHEDULED: 'blue', FILM_REVIEW: 'orange' });

export const mediaKindLabels: Record<MediaKind, string> = translatedLabels('labels.mediaKind', [
  'AUDIO',
  'VIDEO',
  'IMAGE',
  'DOCUMENT',
]);
