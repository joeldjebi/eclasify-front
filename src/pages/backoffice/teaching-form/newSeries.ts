import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/api/client';
import type { ContentLanguage, Series } from '@/api/types';
import { t } from '@/i18n';
import { defaultContentLanguage } from '@/utils/languages';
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

/** Série vide ; sa langue est par défaut celle de l'interface, au moment de l'appel. */
export const emptyNewSeries = (): NewSeriesDraft => ({ open: false, title: '', description: '', coverId: null, language: defaultContentLanguage() });

/** Comme `emptyNewSeries()` : la langue est lue au moment de l'usage (préférer la fonction). */
export const EMPTY_NEW_SERIES: NewSeriesDraft = Object.defineProperty(
  { open: false, title: '', description: '', coverId: null } as Omit<NewSeriesDraft, 'language'>,
  'language',
  { enumerable: true, get: defaultContentLanguage },
) as NewSeriesDraft;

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
      notifySuccess(t(s.type === 'PODCAST' ? 'teachingForm.podcastCreated' : s.type === 'DRAMA' ? 'teachingForm.dramaCreated' : 'teachingForm.seriesCreated', { title: s.title }));
      await queryClient.invalidateQueries({ queryKey: ['branches', branchId, 'series'] });
    },
    onError: notifyError,
  });
}
