import { useForm } from '@mantine/form';
import { useWindowEvent } from '@mantine/hooks';
import { modals } from '@mantine/modals';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useBlocker } from 'react-router';
import { api } from '@/api/client';
import type { Teaching } from '@/api/types';
import { notifyError } from '@/utils/notify';

export interface TeachingForm {
  title: string;
  description: string;
  bibleReferences: string[];
  seriesId: string | null;
  episodeNumber: number | '';
  preacherId: string | null;
  mediaId: string | null;
  coverId: string | null;
  themeIds: string[];
}

export const MAX_THEMES = 3;

const EMPTY: TeachingForm = {
  title: '',
  description: '',
  bibleReferences: [],
  seriesId: null,
  episodeNumber: '',
  preacherId: null,
  mediaId: null,
  coverId: null,
  themeIds: [],
};

const fromTeaching = (t: Teaching): TeachingForm => ({
  title: t.title,
  description: t.description ?? '',
  bibleReferences: t.bibleReferences,
  seriesId: t.seriesId,
  episodeNumber: t.episodeNumber ?? '',
  preacherId: t.preacherId,
  mediaId: t.mediaId,
  coverId: t.coverId,
  themeIds: (t.themes ?? []).map((th) => th.id),
});

export type SaveState = 'idle' | 'saving' | 'saved' | 'error';

/** Délai sans frappe avant l'enregistrement automatique d'un brouillon. */
const AUTOSAVE_MS = 1500;

/**
 * État de l'éditeur d'enseignement : formulaire, enregistrement (création ou modification),
 * enregistrement automatique des brouillons, et garde avant de quitter avec des changements.
 */
export function useTeachingEditor({ teaching, branchId }: { teaching: Teaching | undefined; branchId: string | null }) {
  const queryClient = useQueryClient();
  const form = useForm<TeachingForm>({
    initialValues: EMPTY,
    validate: {
      title: (v) => (v.trim().length >= 2 ? null : 'Donnez un titre à ce message (au moins 2 lettres).'),
      episodeNumber: (v, values) => (values.seriesId && v !== '' && v < 1 ? 'Le numéro d’épisode commence à 1.' : null),
    },
  });
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const loadedFor = useRef<string | null>(null);

  // Charge l'enseignement une seule fois par identifiant (sans écraser la saisie en cours)
  useEffect(() => {
    if (teaching && loadedFor.current !== teaching.id) {
      loadedFor.current = teaching.id;
      form.setValues(fromTeaching(teaching));
      form.resetDirty(fromTeaching(teaching));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teaching?.id]);

  const body = (v: TeachingForm, isNew: boolean) => ({
    title: v.title.trim(),
    description: v.description.trim() || undefined,
    bibleReferences: v.bibleReferences,
    seriesId: v.seriesId ?? undefined,
    episodeNumber: v.seriesId && v.episodeNumber !== '' ? v.episodeNumber : undefined,
    preacherId: v.preacherId ?? undefined,
    mediaId: v.mediaId ?? undefined,
    // null retire l'image (l'app reprend alors l'image de secours)
    coverId: v.coverId ?? (isNew ? undefined : null),
    themeIds: v.themeIds,
  });

  const saveMutation = useMutation({
    mutationFn: (v: TeachingForm) =>
      teaching
        ? api.patch<Teaching>(`/teachings/${teaching.id}`, body(v, false))
        : api.post<Teaching>(`/branches/${branchId}/teachings`, body(v, true)),
    onMutate: () => setSaveState('saving'),
    onSuccess: async (t, v) => {
      form.resetDirty(v);
      setSaveState('saved');
      setSavedAt(new Date());
      queryClient.setQueryData(['teachings', t.id], (old: Teaching | undefined) => (old ? { ...old, ...t } : t));
      await queryClient.invalidateQueries({ queryKey: ['organizations'], predicate: (q) => q.queryKey.includes('teachings') });
    },
    onError: (e) => {
      setSaveState('error');
      notifyError(e);
    },
  });

  /** Enregistre si nécessaire ; renvoie l'enseignement à jour (ou null si invalide). */
  const save = async (): Promise<Teaching | null> => {
    const check = form.validate();
    if (check.hasErrors) return null;
    if (teaching && !form.isDirty()) return teaching;
    return saveMutation.mutateAsync(form.getValues());
  };

  const dirty = form.isDirty();
  const canAutosave = Boolean(teaching && teaching.status === 'DRAFT');
  const valuesKey = JSON.stringify(form.values);

  // Enregistrement automatique des brouillons, 1,5 s après la dernière modification
  useEffect(() => {
    if (!canAutosave || !dirty || form.values.title.trim().length < 2) return;
    const timer = setTimeout(() => {
      if (!saveMutation.isPending) saveMutation.mutate(form.getValues());
    }, AUTOSAVE_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valuesKey, canAutosave]);

  // Fermeture de l'onglet avec des changements non enregistrés
  useWindowEvent('beforeunload', (e) => {
    if (form.isDirty()) e.preventDefault();
  });

  // Navigation dans l'application : on enregistre le brouillon, sinon on demande confirmation
  const skipGuard = useRef(false);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => !skipGuard.current && form.isDirty() && currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    if (canAutosave && form.values.title.trim().length >= 2) {
      saveMutation.mutateAsync(form.getValues()).then(
        () => blocker.proceed(),
        () => blocker.reset(),
      );
      return;
    }
    modals.openConfirmModal({
      title: 'Quitter sans enregistrer ?',
      children: 'Vos dernières modifications seront perdues.',
      labels: { confirm: 'Quitter sans enregistrer', cancel: 'Rester sur la page' },
      confirmProps: { color: 'red' },
      onConfirm: () => blocker.proceed(),
      onCancel: () => blocker.reset(),
      onClose: () => blocker.state === 'blocked' && blocker.reset(),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocker.state]);

  /** À appeler juste avant une navigation voulue (après enregistrement) */
  const allowLeave = () => {
    skipGuard.current = true;
  };

  return { form, save, allowLeave, saving: saveMutation.isPending, saveState, savedAt, dirty, canAutosave };
}
