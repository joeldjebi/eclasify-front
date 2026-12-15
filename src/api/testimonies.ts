// « Ce message m'a aidé » et témoignages validés par l'église : types, libellés et requêtes.

import { useQuery } from '@tanstack/react-query';
import { api } from './client';

export type ImpactReason = 'CONSOLED' | 'STRENGTHENED' | 'FREED' | 'MOVED_FORWARD' | 'ANSWERED';
export type TestimonyStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export const impactReasonLabels: Record<ImpactReason, string> = {
  CONSOLED: 'M’a consolé',
  STRENGTHENED: 'M’a fortifié',
  FREED: 'M’a libéré',
  MOVED_FORWARD: 'M’a fait avancer',
  ANSWERED: 'A répondu à ma question',
};

export const IMPACT_REASONS = Object.keys(impactReasonLabels) as ImpactReason[];

export const testimonyStatusLabels: Record<TestimonyStatus, string> = {
  PENDING: 'À valider',
  APPROVED: 'Publié',
  REJECTED: 'Refusé',
};

/** Motifs de refus proposés (le fidèle voit le motif choisi). */
export const REJECTION_REASONS = [
  'Contient une promesse médicale',
  'Contient des informations personnelles',
  'Hors sujet',
] as const;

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
