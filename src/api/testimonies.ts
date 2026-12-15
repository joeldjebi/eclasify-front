// « Ce message m'a aidé » et témoignages validés par l'église : types, libellés et requêtes.

import { useQuery } from '@tanstack/react-query';
import { t, translatedLabels } from '@/i18n';
import { api } from './client';

export type ImpactReason = 'CONSOLED' | 'STRENGTHENED' | 'FREED' | 'MOVED_FORWARD' | 'ANSWERED';
export type TestimonyStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export const IMPACT_REASON_KEYS = ['CONSOLED', 'STRENGTHENED', 'FREED', 'MOVED_FORWARD', 'ANSWERED'] as const;

export const impactReasonLabels: Record<ImpactReason, string> = translatedLabels('testimonies.impactReason', IMPACT_REASON_KEYS);

export const IMPACT_REASONS: ImpactReason[] = [...IMPACT_REASON_KEYS];

export const testimonyStatusLabels: Record<TestimonyStatus, string> = translatedLabels('testimonies.status', [
  'PENDING',
  'APPROVED',
  'REJECTED',
]);

/** Motifs de refus proposés, dans la langue de l'interface (le fidèle voit le motif choisi). */
export const rejectionReasons = (): string[] => [
  t('testimonies.rejection.medical'),
  t('testimonies.rejection.personal'),
  t('testimonies.rejection.offTopic'),
];

/** Témoignage tel que la modération le voit (back-office et Super Admin). */
export interface ModeratedTestimony {
  id: string;
  text: string;
  reasons: ImpactReason[];
  anonymous: boolean;
  status: TestimonyStatus;
  rejectionReason: string | null;
  createdAt: string;
  submittedAt: string;
  moderatedAt: string | null;
  moderatedBy: { id: string; name: string } | null;
  author: { id: string; displayName: string; name: string };
  hidden: { isHidden: boolean; byAdmin: boolean; reason: string | null; at: string | null };
  reports: { count: number; notes: string[]; lastReportedAt: string | null };
  teaching: {
    id: string;
    title: string;
    status: string;
    hiddenByAdmin: boolean;
    preacherName: string;
    mediaKind: 'AUDIO' | 'VIDEO';
    durationSec: number | null;
    streamUrl: string | null;
    videoUrl: string | null;
  };
  branch: { id: string; name: string };
  organization: { id: string; name: string };
}

export type TestimonyCounts = Record<TestimonyStatus, number>;

export interface OrgTestimoniesPage {
  items: ModeratedTestimony[];
  nextCursor: string | null;
  counts: TestimonyCounts;
}

export interface AdminTestimoniesPage {
  items: ModeratedTestimony[];
  total: number;
  page: number;
  limit: number;
  counts: TestimonyCounts & { HIDDEN: number };
}

export interface ImpactStats {
  helpedCount: number;
  reasons: Record<ImpactReason, number>;
  testimonies: TestimonyCounts;
}

/** Clé de cache commune aux listes de témoignages. */
export const TESTIMONIES_KEY = 'testimonies';

/** Témoignages à valider dans l'église (badge de navigation). */
export const usePendingTestimonies = (orgId: string, enabled = true) =>
  useQuery({
    queryKey: [TESTIMONIES_KEY, 'pending-count', orgId],
    queryFn: () => api.get<{ pending: number }>(`/organizations/${orgId}/testimonies/pending-count`),
    enabled: enabled && Boolean(orgId),
    refetchInterval: 5 * 60_000,
  });

/** « Ce message a aidé N personnes » sur la fiche d'une prédication. */
export const useImpactStats = (teachingId: string | undefined) =>
  useQuery({
    queryKey: [TESTIMONIES_KEY, 'stats', teachingId],
    queryFn: () => api.get<ImpactStats>(`/teachings/${teachingId}/impact/stats`),
    enabled: Boolean(teachingId),
  });
