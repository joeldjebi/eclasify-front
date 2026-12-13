import type {
  BranchRole,
  CommentReportReason,
  FinancialMode,
  MediaStatus,
  SeriesType,
  TeachingStatus,
  VerificationStatus,
} from '@/api/types';

export const roleLabels: Record<BranchRole, string> = {
  ORG_ADMIN: "Administrateur de l'organisation",
  BRANCH_ADMIN: 'Responsable de branche',
  PREACHER: 'Prédicateur',
  TREASURER: 'Trésorier',
};

export const verificationLabels: Record<VerificationStatus, { label: string; color: string }> = {
  PENDING: { label: 'En attente de vérification', color: 'yellow' },
  VERIFIED: { label: 'Vérifié', color: 'green' },
  REJECTED: { label: 'Refusé', color: 'red' },
  SUSPENDED: { label: 'Suspendu', color: 'gray' },
};

export const teachingStatusLabels: Record<TeachingStatus, { label: string; color: string }> = {
  DRAFT: { label: 'Brouillon', color: 'gray' },
  PENDING_APPROVAL: { label: 'En attente de validation', color: 'yellow' },
  PUBLISHED: { label: 'Publié', color: 'green' },
  ARCHIVED: { label: 'Archivé', color: 'dark' },
};

export const mediaStatusLabels: Record<MediaStatus, { label: string; color: string }> = {
  UPLOADED: { label: 'Envoyé', color: 'blue' },
  PROCESSING: { label: 'En cours de traitement', color: 'blue' },
  READY: { label: 'Prêt', color: 'green' },
  FAILED: { label: 'Échec', color: 'red' },
};

export const financialModeLabels: Record<FinancialMode, string> = {
  CENTRALIZED: "Centralisé : tout va à l'église mère",
  DECENTRALIZED: 'Décentralisé : chaque branche garde son argent',
  SHARED: 'Partagé (bientôt disponible)',
};

export const seriesTypeLabels: Record<SeriesType, string> = {
  SERIES: 'Série de prédications',
  PODCAST: 'Podcast',
};

export const commentReportReasonLabels: Record<CommentReportReason, string> = {
  SPAM: 'Spam ou publicité',
  ABUSE: 'Insulte ou harcèlement',
  HATE: 'Propos haineux',
  OFF_TOPIC: 'Hors sujet',
  OTHER: 'Autre',
};
