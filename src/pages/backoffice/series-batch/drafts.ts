import { useQuery } from '@tanstack/react-query';
import { api } from '@/api/client';
import type { SeriesDraftSummary } from '@/api/types';

export const seriesDraftsKey = (orgId: string) => ['organizations', orgId, 'series-drafts'];

/** Mes envois de séries en cours dans l'organisation. */
export const useSeriesDrafts = (orgId: string) =>
  useQuery({
    queryKey: seriesDraftsKey(orgId),
    queryFn: () => api.get<SeriesDraftSummary[]>(`/organizations/${orgId}/series-drafts`),
  });
