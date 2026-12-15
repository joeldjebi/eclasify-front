import { useQuery } from '@tanstack/react-query';
import { api } from '@/api/client';
import type { TeachingDraftSummary } from '@/api/types';

export const teachingDraftsKey = (orgId: string) => ['organizations', orgId, 'teaching-drafts'];

/** Mes messages seuls en cours de préparation dans l'organisation (5 plus récents). */
export const useTeachingDrafts = (orgId: string) =>
  useQuery({
    queryKey: teachingDraftsKey(orgId),
    queryFn: () => api.get<TeachingDraftSummary[]>(`/organizations/${orgId}/teaching-drafts`),
  });
