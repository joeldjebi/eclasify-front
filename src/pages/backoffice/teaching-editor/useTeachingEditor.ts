import { useForm } from '@mantine/form';
import { useWindowEvent } from '@mantine/hooks';
import { modals } from '@mantine/modals';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useBlocker } from 'react-router';
import { api } from '@/api/client';
import type { ContentLanguage, Teaching } from '@/api/types';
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
  /** Jour où le message a été prêché, « AAAA-MM-JJ » ('' : non précisé) */
  preachedOn: string;
  commentsEnabled: boolean;
  /** Langue dans laquelle le message a été prêché (fr par défaut, celle de la série pour un épisode) */
  language: ContentLanguage;
}

export const MAX_THEMES = 3;
/** Petite description d'un épisode de série ou de podcast (le message seul peut être plus long) */
export const EPISODE_SUMMARY_MAX = 300;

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
  preachedOn: '',
  commentsEnabled: true,
  language: 'fr',
};

/** Formulaire vide, avec des valeurs de départ (ex : date du jour). */
export const emptyTeachingForm = (patch: Partial<TeachingForm> = {}): TeachingForm => ({ ...EMPTY, ...patch });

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
  preachedOn: t.preachedOn ? t.preachedOn.slice(0, 10) : '',
  commentsEnabled: t.commentsEnabled,
  language: t.language ?? 'fr',
});

export type SaveState = 'idle' | 'saving' | 'saved' | 'error';

/** Délai sans frappe avant l'enregistrement automatique d'un brouillon. */
const AUTOSAVE_MS = 1500;

/**
 * État de l'éditeur d'enseignement : formulaire, enregistrement (création ou modification),
 * enregistrement automatique des brouillons, et garde avant de quitter avec des changements.
 */
export function useTeachingEditor({
  teaching,
  branchId,
  autosave = true,
  uploading = false,
  initialValues = EMPTY,
}: {
  teaching: Teaching | undefined;
  branchId: string | null;
  /** Enregistrement automatique des brouillons au fil de la saisie (fiche) ; sinon à chaque « Suivant » (assistant) */
  autosave?: boolean;
  /** Un fichier est en cours d'envoi : on prévient avant de quitter la page */
  uploading?: boolean;
  initialValues?: TeachingForm;
}) {
  const queryClient = useQueryClient();
  const form = useForm<TeachingForm>({
    initialValues,
    validate: {
      title: (v) => (v.trim().length >= 2 ? null : 'Donnez un titre à ce message (au moins 2 lettres).'),
      episodeNumber: (v, values) => (values.seriesId && v !== '' && v < 1 ? 'Le numéro d’épisode commence à 1.' : null),
      preachedOn: (v) => (v && !/^\d{4}-\d{2}-\d{2}$/.test(v) ? 'Choisissez le jour dans le calendrier.' : null),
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

  // À la création, un champ vide est simplement omis ; à la modification, null l'efface
  const body = (v: TeachingForm, isNew: boolean) => {
    const empty = isNew ? undefined : null;
    return {
      title: v.title.trim(),
      description: v.description.trim() || (isNew ? undefined : ''),
      bibleReferences: v.bibleReferences,
      // null détache l'enseignement de sa série (il redevient un message seul)
      seriesId: v.seriesId ?? empty,
      episodeNumber: v.seriesId && v.episodeNumber !== '' ? v.episodeNumber : empty,
      preacherId: v.preacherId ?? undefined,
      mediaId: v.mediaId ?? undefined,
      // null retire l'image (l'app reprend alors l'image de secours)
      coverId: v.coverId ?? empty,
      themeIds: v.themeIds,
      preachedOn: v.preachedOn || empty,
      commentsEnabled: v.commentsEnabled,
      language: v.language,
    };
  };

  // Identifiant du brouillon créé par ce formulaire : jamais deux créations (double clic, enregistrements rapprochés)
  const createdId = useRef<string | null>(null);
  const inflight = useRef<Promise<Teaching> | null>(null);
  const saveMutation = useMutation({
    mutationFn: (v: TeachingForm) => {
      const id = teaching?.id ?? createdId.current;
      return id ? api.patch<Teaching>(`/teachings/${id}`, body(v, false)) : api.post<Teaching>(`/branches/${branchId}/teachings`, body(v, true));
    },
    onMutate: () => setSaveState('saving'),
    onSuccess: async (t, v) => {
      // L'enseignement tout juste créé ne doit pas recharger le formulaire (saisie en cours)
      loadedFor.current = t.id;
      createdId.current = t.id;
      // Valeurs modifiées pendant l'enregistrement : elles restent « à enregistrer »
      form.resetDirty(v);
      setSaveState('saved');
      setSavedAt(new Date());
      queryClient.setQueryData(['teachings', t.id], (old: Teaching | undefined) => (old ? { ...old, ...t } : t));
      await queryClient.invalidateQueries({ queryKey: ['organizations'], predicate: (q) => q.queryKey.includes('teachings') || q.queryKey.includes('teaching-drafts') });
      // Nombre d'épisodes et numéro suivant des séries (rattachement, détachement)
      await queryClient.invalidateQueries({ queryKey: ['branches', t.branchId, 'series'] });
    },
    onError: (e) => {
      setSaveState('error');
      notifyError(e);
    },
  });

  /** Enregistre si nécessaire ; renvoie l'enseignement à jour (ou null si invalide). */
  const save = async (): Promise<Teaching | null> => {
    // Un enregistrement est déjà en route : on l'attend (il peut créer le brouillon)
    if (inflight.current) await inflight.current.catch(() => null);
    const check = form.validate();
    if (check.hasErrors) return null;
    const current = queryClient.getQueryData<Teaching>(['teachings', teaching?.id ?? createdId.current]) ?? teaching;
    if (current && !form.isDirty()) return current;
    const run = saveMutation.mutateAsync(form.getValues());
    inflight.current = run;
    try {
      return await run;
    } catch {
      // Le message rassurant est déjà affiché (onError) ; la saisie reste à l'écran
      return null;
    } finally {
      inflight.current = null;
    }
  };

  const dirty = form.isDirty();
  const isDraft = Boolean(teaching && teaching.status === 'DRAFT');
  const canAutosave = autosave && isDraft;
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
    if (form.isDirty() || uploading) e.preventDefault();
  });

  // Navigation dans l'application : on enregistre le brouillon, sinon on demande confirmation
  const skipGuard = useRef(false);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => !skipGuard.current && (form.isDirty() || uploading) && currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    if (uploading) {
      modals.openConfirmModal({
        title: 'Votre fichier est encore en cours d’envoi',
        children: 'Si vous quittez maintenant, l’envoi s’arrête et il faudra le recommencer. Le reste de votre saisie est gardé dans le brouillon.',
        labels: { confirm: 'Quitter quand même', cancel: 'Rester et attendre' },
        confirmProps: { color: 'orange' },
        onConfirm: () => {
          if (isDraft && form.isDirty() && form.values.title.trim().length >= 2) saveMutation.mutate(form.getValues());
          blocker.proceed();
        },
        onCancel: () => blocker.reset(),
        onClose: () => blocker.state === 'blocked' && blocker.reset(),
      });
      return;
    }
    if (isDraft && form.values.title.trim().length >= 2) {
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
      confirmProps: { color: 'orange' },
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

  return { form, save, allowLeave, saving: saveMutation.isPending, saveState, savedAt, dirty, canAutosave, isDraft };
}
