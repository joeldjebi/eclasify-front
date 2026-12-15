import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/api/client';
import type { ContentLanguage, Series } from '@/api/types';
import { notifyError, notifySuccess } from '@/utils/notify';
import { kindToSeriesType, type TeachingKind } from './kinds';

/** Série ou podcast en cours de création, sans quitter la page. */
export interface NewSeriesDraft {
  open: boolean;
  title: string;
  description: string;
  coverId: string | null;
  /** Langue de la série (proposée à ses épisodes) */
  language: ContentLanguage;
}

export const EMPTY_NEW_SERIES: NewSeriesDraft = { open: false, title: '', description: '', coverId: null, language: 'fr' };

/** Création d'une série ou d'un podcast depuis le formulaire (responsables de la branche). */
export function useCreateSeries(branchId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ kind, draft }: { kind: TeachingKind; draft: NewSeriesDraft }) =>
      api.post<Series>(`/branches/${branchId}/series`, {
        title: draft.title.trim(),
        description: draft.description.trim() || undefined,
        type: kindToSeriesType(kind) ?? 'SERIES',
        coverId: draft.coverId ?? undefined,
        language: draft.language,
      }),
    onSuccess: async (s) => {
      notifySuccess(`${s.type === 'PODCAST' ? 'Podcast' : 'Série'} « ${s.title} » créé${s.type === 'PODCAST' ? '' : 'e'}.`);
      await queryClient.invalidateQueries({ queryKey: ['branches', branchId, 'series'] });
    },
    onError: notifyError,
  });
}
