import { Alert, Anchor, Button, Card, Divider, Grid, Group, Select, Stack, Stepper, Text, Title } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { modals } from '@mantine/modals';
import { IconArrowLeft, IconArrowRight, IconCalendarClock, IconDeviceFloppy, IconInfoCircle, IconSend } from '@tabler/icons-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { api, type UploadProgress } from '@/api/client';
import type { LibraryMedia, Media, Series, Teaching } from '@/api/types';
import { useAuth } from '@/auth/AuthContext';
import { useOrg } from '@/layouts/OrgContext';
import { formatDuration, fullName } from '@/utils/format';
import { languageLabel } from '@/utils/languages';
import { notifyError, notifySuccess } from '@/utils/notify';
import { titleFromFileName } from '../series-batch/filename';
import { PLAY_EVENT, PreviewPlayer } from '../series-batch/PreviewPlayer';
import { DraftSaveIndicator } from '../series-batch/SummaryCard';
import { AppPreview } from '../teaching-editor/AppPreview';
import editorClasses from '../teaching-editor/editor.module.css';
import { localToIso } from '../teaching-editor/schedule';
import { EditorCard } from '../teaching-editor/sections';
import { emptyTeachingForm, useTeachingEditor } from '../teaching-editor/useTeachingEditor';
import { teachingDraftsKey } from './drafts';
import { FileSection, type LocalFile } from './FileSection';
import classes from './form.module.css';
import { FormSkeleton } from './FormSkeleton';
import { InfoFields } from './InfoFields';
import { defaultPlan, forget, kindToSeriesType, kindWords, remember, remembered, seriesTypeToKind, splitFileDate, todayIn, type PublishPlan, type TeachingKind } from './kinds';
import { PublishChoice } from './PublishChoice';
import { type FormBlocker, type RecapRow, ReviewPanel } from './ReviewPanel';
import { EMPTY_NEW_SERIES, type NewSeriesDraft, useCreateSeries } from './newSeries';
import { SeriesPicker } from './SeriesPicker';
import { TypeChoice } from './TypeChoice';
import { useMedia, usePublishableBranches, useTeachingData } from './useTeachingData';

const STEPS = [
  { label: 'Type', description: 'Seul ou épisode' },
  { label: 'Fichier', description: 'Audio ou vidéo' },
  { label: 'Informations', description: 'Titre, description…' },
  { label: 'Publication', description: 'Quand ?' },
  { label: 'Vérifier et envoyer', description: 'Récapitulatif' },
];
const LAST = STEPS.length - 1;

/** Champs rangés dans « Plus d'options » pour un épisode */
const MORE_FIELDS = ['teaching-preacher', 'teaching-date', 'teaching-comments', 'teaching-language'];

const pauseAll = () => window.dispatchEvent(new CustomEvent(PLAY_EVENT, { detail: '' }));

/**
 * Assistant « Nouvel enseignement » (message seul ou un épisode d'une série / d'un podcast) :
 * Type → Fichier → Informations → Publication → Vérifier et envoyer. Le brouillon est enregistré
 * sur le serveur à chaque « Suivant » dès que le message a un titre (jamais en double), repris
 * via ?brouillon=… ; on peut revenir en arrière sans rien perdre (toutes les étapes restent montées).
 */
export function TeachingWizard({ resumeId, onBatch }: { resumeId: string | null; onBatch: () => void }) {
  const { org } = useOrg();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const isPhone = useMediaQuery('(max-width: 40em)');
  const isWide = useMediaQuery('(min-width: 62em)');
  const tz = org.country.timezone;
  const base = `/o/${org.id}`;
  const today = todayIn(tz);

  // ── Brouillon serveur (créé au premier « Suivant » avec un titre) ──
  const [draftId, setDraftId] = useState<string | null>(resumeId);
  const draftIdRef = useRef(resumeId);
  const teaching = useQuery({ queryKey: ['teachings', draftId], queryFn: () => api.get<Teaching>(`/teachings/${draftId}`), enabled: Boolean(draftId) });
  const t = teaching.data;

  // ── Branche ──
  const { publishable, loading: branchesLoading } = usePublishableBranches(org.id);
  const fromUrl = params.get('branch');
  const [chosenBranch, setChosenBranch] = useState<string | null>(null);
  const branchId = t?.branchId ?? chosenBranch ?? (publishable.some((b) => b.id === fromUrl) ? fromUrl : (publishable[0]?.id ?? null));
  const data = useTeachingData(branchId, t);
  const seriesList = data.series.data ?? [];

  // ── État de l'assistant ──
  const [kind, setKind] = useState<TeachingKind | null>(null);
  const [step, setStep] = useState(0);
  const [maxStep, setMaxStep] = useState(0);
  const [plan, setPlan] = useState<PublishPlan>(() => defaultPlan(tz));
  const [newSeries, setNewSeries] = useState<NewSeriesDraft>(EMPTY_NEW_SERIES);
  const [local, setLocal] = useState<LocalFile | null>(null);
  const [upload, setUpload] = useState<{ percent: number; fileName: string } | null>(null);
  const [errors, setErrors] = useState<{ kind?: string; series?: string; file?: string; plan?: string | null }>({});
  const [focusField, setFocusField] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const createSeries = useCreateSeries(branchId);

  const editor = useTeachingEditor({
    teaching: t,
    branchId,
    autosave: false,
    uploading: Boolean(upload),
    initialValues: emptyTeachingForm({ preachedOn: today }),
  });
  const { form } = editor;
  const v = form.values;
  const media = useMedia(v.mediaId);
  const selectedSeries = seriesList.find((s) => s.id === v.seriesId) ?? null;

  // ── Reprise d'un brouillon (une seule fois) : type, étape atteinte, choix de publication ──
  const [resumedFor, setResumedFor] = useState<string | null>(null);
  if (t && resumeId === t.id && resumedFor !== t.id) {
    setResumedFor(t.id);
    setKind(seriesTypeToKind(t.series?.type));
    const mem = remembered(t.id);
    const raw = params.get('etape');
    setStep(raw !== null && Number.isFinite(Number(raw)) ? Math.min(LAST, Math.max(0, Number(raw))) : (mem?.step ?? (t.mediaId ? 2 : 1)));
    setMaxStep(LAST);
    if (mem?.plan) setPlan(mem.plan);
  }

  // Heure courante (programmation dans le passé), rafraîchie chaque minute
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  // Lien local d'écoute libéré quand on change de fichier ou quitte la page
  useEffect(() => () => (local ? URL.revokeObjectURL(local.url) : undefined), [local]);

  // Lien « Compléter » / « Modifier » : défilement et focus sur le champ
  useEffect(() => {
    if (!focusField) return;
    const id = window.setTimeout(() => {
      const el = document.getElementById(focusField);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el?.focus({ preventScroll: true });
    }, 250);
    const clear = window.setTimeout(() => setFocusField(null), 1500);
    return () => {
      window.clearTimeout(id);
      window.clearTimeout(clear);
    };
  }, [focusField, step]);

  /**
   * Adresse de reprise (?brouillon=…&etape=…). Les deux valeurs sont toujours écrites ensemble :
   * deux mises à jour rapprochées de l'adresse partent de la même adresse de départ.
   */
  const syncUrl = (n: number) => {
    const id = draftIdRef.current;
    if (!id) return;
    setParams(
      (p) => {
        p.set('brouillon', id);
        p.set('etape', String(n));
        return p;
      },
      { replace: true },
    );
  };

  /** Enregistre le brouillon (création la première fois) ; rien tant qu'il n'y a pas de titre. */
  const saveDraft = async (): Promise<Teaching | null> => {
    if (form.getValues().title.trim().length < 2) return null;
    const saved = await editor.save();
    if (saved) {
      remember(saved.id, { step, plan });
      if (!draftIdRef.current) {
        draftIdRef.current = saved.id;
        setDraftId(saved.id);
        syncUrl(step);
        void queryClient.invalidateQueries({ queryKey: teachingDraftsKey(org.id) });
      }
    }
    return saved;
  };
  // Dernière version (appelée à la fin d'un envoi de fichier commencé plus tôt)
  const saveRef = useRef(saveDraft);
  useEffect(() => {
    saveRef.current = saveDraft;
  });

  if (branchesLoading || (draftId && teaching.isLoading)) return <FormSkeleton />;
  if (!publishable.length && !t) {
    return (
      <Alert color="blue" radius="lg" icon={<IconInfoCircle size={20} />}>
        Vous n’avez pas encore de rôle de prédicateur ou de responsable : demandez à votre administrateur de vous ajouter à une branche.
      </Alert>
    );
  }
  if (draftId && teaching.error) {
    return (
      <Alert color="blue" radius="lg" icon={<IconInfoCircle size={20} />} title="Ce brouillon n’est plus disponible">
        Il a peut-être été supprimé ou déjà envoyé.{' '}
        <Anchor component={Link} to={`${base}/teachings/new`} reloadDocument>
          Commencer un nouveau message
        </Anchor>
      </Alert>
    );
  }
  if (t && t.status !== 'DRAFT' && !busy) {
    return (
      <Alert color="blue" radius="lg" icon={<IconInfoCircle size={20} />} title="Ce message a déjà été envoyé">
        <Text size="sm" mb="sm">
          « {t.title} » n’est plus un brouillon. Vous pouvez le modifier depuis sa fiche.
        </Text>
        <Button component={Link} to={`${base}/teachings/${t.id}`}>
          Ouvrir la fiche
        </Button>
      </Alert>
    );
  }
  if (!branchId) return <FormSkeleton />;

  const needsApproval = org.requireContentApproval && !org.isOrgAdmin;
  const verified = org.verificationStatus === 'VERIFIED';
  const isEpisode = kind === 'series' || kind === 'podcast';
  const w = kindWords(kind ?? 'series');
  const branchName = publishable.find((b) => b.id === branchId)?.name ?? t?.branch.name;
  const preacherLabel = (data.preacherOptions.find((o) => o.value === (v.preacherId ?? user?.id))?.label ?? fullName(user)).replace(' (moi)', '');
  const fileName = local?.name ?? media.data?.originalName ?? upload?.fileName ?? null;

  // ── Navigation ──
  const goStep = (n: number) => {
    pauseAll();
    setStep(n);
    setMaxStep((m) => Math.max(m, n));
    if (draftIdRef.current) {
      remember(draftIdRef.current, { step: n, plan });
      syncUrl(n);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const goTo = (n: number, field?: string) => {
    goStep(n);
    if (field) setFocusField(field);
  };

  // ── Actions des étapes ──
  const chooseKind = (k: TeachingKind) => {
    setKind(k);
    setErrors({});
    if (k === 'single') {
      form.setFieldValue('seriesId', null);
      form.setFieldValue('episodeNumber', '');
      setNewSeries(EMPTY_NEW_SERIES);
    } else if (selectedSeries && selectedSeries.type !== kindToSeriesType(k)) {
      form.setFieldValue('seriesId', null);
      form.setFieldValue('episodeNumber', '');
    }
  };

  /**
   * Série choisie : sa langue, puis le prédicateur et les thèmes du dernier épisode servent de
   * point de départ.
   */
  const selectSeries = (s: Series | null) => {
    form.setFieldValue('seriesId', s?.id ?? null);
    setErrors((e) => ({ ...e, series: undefined }));
    if (s?.language) form.setFieldValue('language', s.language);
    const last = s?.lastEpisode;
    if (!last) return;
    const cur = form.getValues();
    if (cur.themeIds.length === 0 && last.themeIds.length) form.setFieldValue('themeIds', last.themeIds.slice(0, 3));
    if (!cur.preacherId && last.preacherId !== user?.id && data.isManager && data.preacherOptions.some((o) => o.value === last.preacherId)) {
      form.setFieldValue('preacherId', last.preacherId);
    }
  };

  /** Titre (et date du message, si le nom du fichier en contient une) proposés d'après le fichier. */
  const guessTitle = (name: string | null | undefined) => {
    if (!name) return;
    const { rest, date } = splitFileDate(name);
    const cur = form.getValues();
    if (date && date <= today && (cur.preachedOn === today || !cur.preachedOn)) form.setFieldValue('preachedOn', date);
    if (cur.title.trim().length >= 2) return;
    const guess = titleFromFileName(rest).title.slice(0, 150);
    if (guess.length >= 2) form.setFieldValue('title', guess);
  };

  const onLocalFile = (file: File) => {
    setLocal({ name: file.name, url: URL.createObjectURL(file), kind: file.type.startsWith('video/') ? 'VIDEO' : 'AUDIO' });
    setErrors((e) => ({ ...e, file: undefined }));
    guessTitle(file.name);
  };
  const onProgress = (p: UploadProgress | null, name: string | null) => setUpload(p && name ? { percent: p.percent, fileName: name } : null);
  const onUploaded = (m: Media) => {
    form.setFieldValue('mediaId', m.id);
    guessTitle(m.originalName);
    // Le brouillon garde le fichier dès la fin de l'envoi, même si l'on est passé à une autre étape
    window.setTimeout(() => void saveRef.current(), 0);
  };
  const onPickLibrary = (m: LibraryMedia) => {
    setLocal(null);
    form.setFieldValue('mediaId', m.id);
    setErrors((e) => ({ ...e, file: undefined }));
    guessTitle(m.originalName);
    void queryClient.invalidateQueries({ queryKey: ['media', m.id] });
  };

  const scheduleError = (): string | null => {
    if (plan.mode !== 'SCHEDULE') return null;
    const iso = localToIso(plan.date, plan.time, tz);
    if (!iso) return 'Indiquez le jour et l’heure de publication.';
    if (new Date(iso).getTime() <= now + 60_000) return 'Choisissez un jour et une heure à venir.';
    return null;
  };

  const next = async () => {
    setBusy(true);
    try {
      if (step === 0) {
        if (!kind) return setErrors({ kind: 'Choisissez une des trois réponses pour continuer.' });
        if (isEpisode && !form.getValues().seriesId) {
          if (newSeries.open && newSeries.title.trim().length >= 2) {
            // Nouvelle série remplie mais pas encore créée : on la crée pour l'utilisateur
            const s = await createSeries.mutateAsync({ kind, draft: newSeries }).catch(() => null);
            if (!s) return;
            selectSeries(s);
            form.setFieldValue('episodeNumber', 1);
            setNewSeries(EMPTY_NEW_SERIES);
          } else {
            setFocusField(newSeries.open ? 'teaching-new-series' : 'teaching-series');
            return setErrors({
              series: newSeries.open
                ? `Donnez un nom ${w.of} (au moins 2 lettres).`
                : `Choisissez ${w.the} dans la liste, ou créez-${kind === 'podcast' ? 'en un nouveau' : 'en une nouvelle'}.`,
            });
          }
        }
        setErrors({});
        await new Promise((r) => setTimeout(r, 0));
        if (draftIdRef.current) await saveDraft();
        return goStep(1);
      }
      if (step === 1) {
        if (!form.getValues().mediaId && !upload) {
          setFocusField('teaching-file');
          return setErrors({ file: 'Ajoutez l’audio ou la vidéo du message, ou choisissez « Ajouter le fichier plus tard ».' });
        }
        setErrors({});
        guessTitle(fileName);
        await new Promise((r) => setTimeout(r, 0));
        await saveDraft();
        return goStep(2);
      }
      if (step === 2) {
        const check = form.validate();
        if (check.hasErrors) {
          const first = Object.keys(check.errors)[0];
          setFocusField(first === 'preachedOn' ? 'teaching-date' : 'teaching-title');
          return;
        }
        if (!(await saveDraft())) return;
        return goStep(3);
      }
      if (step === 3) {
        const err = scheduleError();
        if (err) return setErrors({ plan: err });
        setErrors({});
        if (draftIdRef.current) remember(draftIdRef.current, { step: 4, plan });
        await saveDraft();
        return goStep(4);
      }
    } finally {
      setBusy(false);
    }
  };

  const finish = async () => {
    setBusy(true);
    try {
      const saved = await saveDraft();
      if (!saved) return;
      if (plan.mode === 'DRAFT') {
        notifySuccess('Brouillon enregistré. Reprenez-le quand vous voulez depuis « Nouvel enseignement » ou « Enseignements ».');
        remember(saved.id, { step: LAST, plan });
        editor.allowLeave();
        await queryClient.invalidateQueries({ queryKey: ['organizations', org.id] });
        navigate(`${base}/teachings?status=DRAFT`);
        return;
      }
      const scheduledAt = plan.mode === 'SCHEDULE' ? (localToIso(plan.date, plan.time, tz) ?? undefined) : undefined;
      const updated = await api.post<Teaching>(`/teachings/${saved.id}/publish`, scheduledAt ? { scheduledAt } : {});
      forget(saved.id);
      notifySuccess(
        updated.status === 'PENDING_APPROVAL'
          ? 'Merci ! Votre message est envoyé à votre responsable pour validation.'
          : scheduledAt
            ? `C’est programmé : votre message apparaîtra le ${dayjs(scheduledAt).tz(tz).format('dddd D MMMM [à] HH:mm')}.`
            : 'Votre message est publié : il est visible dans l’application.',
      );
      queryClient.setQueryData(['teachings', updated.id], (old: Teaching | undefined) => (old ? { ...old, ...updated } : updated));
      await queryClient.invalidateQueries({ queryKey: ['organizations'] });
      editor.allowLeave();
      navigate(`${base}/teachings/${saved.id}`, { replace: true });
    } catch (e) {
      notifyError(e);
    } finally {
      setBusy(false);
    }
  };

  const leaveToBatch = () => {
    if (!upload) return onBatch();
    modals.openConfirmModal({
      title: 'Votre fichier est encore en cours d’envoi',
      children: <Text size="sm">Si vous changez maintenant, l’envoi s’arrête. Ce qui est déjà enregistré reste dans le brouillon.</Text>,
      labels: { confirm: 'Changer quand même', cancel: 'Rester et attendre' },
      confirmProps: { color: 'orange' },
      onConfirm: onBatch,
    });
  };

  // ── Ce qui manque avant l'envoi ──
  const publishing = plan.mode !== 'DRAFT';
  const blockers: FormBlocker[] = [];
  if (!kind) blockers.push({ text: 'Dites s’il s’agit d’un message seul ou d’un épisode.', step: 0, field: 'teaching-kind' });
  else if (isEpisode && !v.seriesId) blockers.push({ text: `Choisissez ${w.the} de cet épisode.`, step: 0, field: 'teaching-series' });
  if (upload) blockers.push({ text: `Le fichier est encore en cours d’envoi (${upload.percent} %) : patientez, le bouton s’activera tout seul.` });
  else if (!v.mediaId && publishing) blockers.push({ text: 'Ajoutez l’audio ou la vidéo du message.', step: 1, field: 'teaching-file' });
  if (media.data?.status === 'FAILED') blockers.push({ text: 'Le fichier n’a pas pu être lu : envoyez-en un autre.', step: 1, field: 'teaching-file' });
  if (v.title.trim().length < 2) blockers.push({ text: 'Donnez un titre au message.', step: 2, field: 'teaching-title' });
  if (publishing) {
    if (!verified) blockers.push({ text: 'Votre ministère doit d’abord être vérifié par l’équipe Eclesify : choisissez « Garder en brouillon » en attendant.', step: 3, field: 'teaching-publish' });
    if (media.data && (media.data.status === 'PROCESSING' || media.data.status === 'UPLOADED'))
      blockers.push({ text: 'Le fichier est encore en préparation (quelques minutes). Le bouton s’activera tout seul ; vous pouvez aussi garder le message en brouillon.' });
    const err = scheduleError();
    if (err) blockers.push({ text: err, step: 3, field: 'teaching-schedule-date' });
  }

  // ── Textes du résumé et du récapitulatif ──
  const kindText = !kind
    ? 'À choisir'
    : kind === 'single'
      ? 'Un message seul'
      : selectedSeries
        ? `${w.Label} « ${selectedSeries.title} »${v.episodeNumber ? ` · épisode ${v.episodeNumber}` : ''}`
        : `Épisode ${kind === 'podcast' ? 'd’un podcast' : 'd’une série'} (à choisir)`;
  const fileText = upload
    ? `Envoi en cours : ${upload.percent} %`
    : v.mediaId
      ? `${fileName ?? 'Fichier envoyé'}${media.data?.durationSec ? ` · ${formatDuration(media.data.durationSec)}` : ''}${
          media.data?.status === 'READY' ? ' · prêt' : media.data?.status === 'FAILED' ? ' · illisible' : media.data ? ' · en préparation' : ''
        }`
      : 'Aucun pour l’instant';
  const planText =
    plan.mode === 'DRAFT'
      ? 'Garder en brouillon'
      : plan.mode === 'SCHEDULE'
        ? `${needsApproval ? 'Après validation, le ' : 'Le '}${plan.date && plan.time ? dayjs(`${plan.date} ${plan.time}`).format('D MMMM YYYY [à] HH:mm') : '—'}`
        : needsApproval
          ? 'Envoi pour validation'
          : 'Publier maintenant';
  const themeNames = [...(data.themes.data ?? []), ...data.extraThemes].filter((th) => v.themeIds.includes(th.id)).map((th) => th.name);
  const coverText = v.coverId ? 'Votre image' : selectedSeries?.coverId ? `Celle ${w.of}` : 'Choisie automatiquement';
  const rows: RecapRow[] = [
    { label: 'Type', value: kindText, step: 0, field: isEpisode ? 'teaching-episode' : 'teaching-kind' },
    { label: 'Fichier', value: fileText, step: 1, field: 'teaching-file' },
    { label: 'Titre', value: v.title.trim() || '—', step: 2, field: 'teaching-title' },
    {
      label: isEpisode ? 'Petite description' : 'Présentation',
      value: v.description.trim() || (isEpisode ? 'Pas encore — conseillée pour donner envie d’écouter' : '—'),
      step: 2,
      field: 'teaching-description',
    },
    { label: 'Prédicateur', value: preacherLabel, step: 2, field: 'teaching-preacher' },
    { label: 'Date du message', value: v.preachedOn ? dayjs(v.preachedOn).format('dddd D MMMM YYYY') : '—', step: 2, field: 'teaching-date' },
    { label: 'Versets', value: v.bibleReferences.join(' · ') || '—', step: 2 },
    { label: 'Thèmes', value: themeNames.join(', ') || '—', step: 2 },
    { label: 'Image', value: coverText, step: 2 },
    { label: 'Langue', value: languageLabel(v.language), step: 2, field: 'teaching-language' },
    { label: 'Commentaires', value: v.commentsEnabled ? 'Autorisés' : 'Désactivés', step: 2, field: 'teaching-comments' },
    ...(publishable.length > 1 && branchName ? [{ label: 'Branche', value: branchName, step: 0, field: 'teaching-branch' }] : []),
    { label: 'Publication', value: planText, step: 3, field: 'teaching-publish' },
  ];

  const src = local?.url ?? media.data?.previewUrl ?? null;
  const player =
    src && v.mediaId ? (
      <div className={classes.panel}>
        <Text fw={700} mb="xs">
          Une dernière écoute ?
        </Text>
        <PreviewPlayer
          key={src}
          id="teaching-review-preview"
          src={src}
          kind={local?.kind ?? (media.data?.kind === 'VIDEO' ? 'VIDEO' : 'AUDIO')}
          label={v.title.trim() || 'le message'}
        />
      </div>
    ) : null;

  const preview = (
    <AppPreview
      seed={t?.id ?? 'nouveau'}
      title={v.title}
      preacherName={preacherLabel}
      preacherTitle={v.preacherId && v.preacherId !== user?.id ? undefined : user?.preacherTitle}
      orgName={org.acronym ?? org.name}
      coverUrl={v.coverId === (t?.coverId ?? null) ? (t?.coverUrl ?? selectedSeries?.coverUrl) : null}
      fallbackUrl={org.logoUrl}
      durationSec={media.data?.durationSec}
      kind={media.data?.kind === 'VIDEO' || local?.kind === 'VIDEO' ? 'VIDEO' : v.mediaId ? 'AUDIO' : null}
      seriesTitle={selectedSeries?.title}
      episodeNumber={v.episodeNumber}
      themes={themeNames}
    />
  );

  const saveIndicator = draftId ? (
    <DraftSaveIndicator save={{ state: editor.saveState, at: editor.savedAt }} onRetry={() => void saveDraft()} />
  ) : (
    <Text size="sm" c="dimmed">
      {v.title.trim().length >= 2 ? 'Le brouillon sera enregistré au prochain « Suivant ».' : 'Le brouillon sera enregistré dès que le message aura un titre.'}
    </Text>
  );

  // ── Contenu des étapes (toutes montées : un envoi en cours continue quand on change d'étape) ──
  const stepContent: ReactNode[] = [
    <EditorCard key="type" title="Qu’enregistrez-vous ?" description="Choisissez la réponse qui correspond à ce message.">
      <Stack gap="xl">
        {publishable.length > 1 && (
          <Select
            id="teaching-branch"
            label="Église ou branche"
            description={draftId ? 'Le brouillon est déjà enregistré dans cette branche.' : 'Là où ce message a été prêché.'}
            size="md"
            data={publishable.map((b) => ({ value: b.id, label: `${'— '.repeat(b.depth)}${b.name}` }))}
            value={branchId}
            onChange={(id) => {
              if (!id || id === branchId) return;
              setChosenBranch(id);
              form.setFieldValue('seriesId', null);
              form.setFieldValue('episodeNumber', '');
              setNewSeries(EMPTY_NEW_SERIES);
            }}
            allowDeselect={false}
            disabled={Boolean(draftId)}
            maw={480}
          />
        )}
        <TypeChoice value={kind} onChange={chooseKind} onBatch={leaveToBatch} error={errors.kind} />
        {isEpisode && kind && (
          <div>
            <Title order={4} mb={4}>
              {kind === 'podcast' ? 'Quel podcast ?' : 'Quelle série ?'}
            </Title>
            <Text size="sm" c="dimmed" mb="md">
              {kind === 'podcast' ? 'Choisissez le podcast auquel ajouter cet épisode.' : 'Choisissez la série à compléter : l’épisode se place à la suite.'}
            </Text>
            <SeriesPicker
              kind={kind}
              branchId={branchId}
              seriesList={seriesList}
              loading={data.series.isLoading}
              isManager={data.isManager}
              seriesId={v.seriesId}
              episodeNumber={v.episodeNumber}
              onSelect={selectSeries}
              onEpisodeChange={(n) => form.setFieldValue('episodeNumber', n)}
              newSeries={newSeries}
              onNewSeriesChange={setNewSeries}
              error={errors.series}
            />
          </div>
        )}
      </Stack>
    </EditorCard>,
    <EditorCard key="file" title="Le fichier" description="L’enregistrement audio ou la vidéo du message. Écoutez-le avant de l’envoyer.">
      <Stack gap="md">
        <FileSection
          orgId={org.id}
          branchId={branchId}
          mediaId={v.mediaId}
          media={media.data}
          local={local}
          title={v.title}
          onLocalFile={onLocalFile}
          onProgress={onProgress}
          onUploaded={onUploaded}
          onPickLibrary={onPickLibrary}
        />
        {errors.file && (
          <Text size="sm" c="orange.8" role="alert">
            {errors.file}
          </Text>
        )}
        {upload && (
          <Text size="sm" c="dimmed">
            Vous pouvez passer à l’étape suivante pendant l’envoi : il continue en arrière-plan. Gardez seulement cette page ouverte.
          </Text>
        )}
      </Stack>
    </EditorCard>,
    <EditorCard
      key="info"
      title="Informations"
      description={
        isEpisode
          ? 'Chaque épisode porte son propre message : donnez-lui un titre et, si possible, une petite description.'
          : 'Le titre est obligatoire ; tout le reste est facultatif mais aide les fidèles à trouver ce message.'
      }
    >
      <InfoFields
        form={form}
        episode={isEpisode}
        seriesLabel={selectedSeries ? `${w.of} « ${selectedSeries.title} »` : undefined}
        branchId={branchId}
        teaching={t}
        themes={data.themes.data ?? []}
        extraThemes={data.extraThemes}
        isManager={data.isManager}
        preacherOptions={data.preacherOptions}
        today={today}
        forceOpen={Boolean(focusField && MORE_FIELDS.includes(focusField))}
      />
    </EditorCard>,
    <EditorCard key="publish" title="Publication" description="Quand les fidèles pourront-ils écouter ce message ?">
      <PublishChoice
        value={plan}
        onChange={(p) => {
          setPlan(p);
          setErrors((e) => ({ ...e, plan: null }));
        }}
        tz={tz}
        needsApproval={needsApproval}
        verified={verified}
        error={errors.plan}
      />
    </EditorCard>,
    <EditorCard key="review" title="Vérifier et envoyer" description="Un dernier coup d’œil : tout peut encore être modifié.">
      <ReviewPanel blockers={blockers} rows={rows} player={player} preview={preview} onGo={goTo} />
    </EditorCard>,
  ];

  const primaryLabel = plan.mode === 'DRAFT' ? 'Enregistrer le brouillon' : needsApproval ? 'Envoyer pour validation' : plan.mode === 'SCHEDULE' ? 'Programmer la publication' : 'Publier maintenant';
  const primaryIcon = plan.mode === 'DRAFT' ? <IconDeviceFloppy size={20} /> : plan.mode === 'SCHEDULE' ? <IconCalendarClock size={20} /> : <IconSend size={20} />;
  const primaryDisabled = blockers.length > 0;

  const summaryRows = [
    { label: 'Type', value: kindText },
    { label: 'Fichier', value: fileText },
    { label: 'Titre', value: v.title.trim() || '—' },
    { label: 'Prédicateur', value: preacherLabel },
    { label: 'Date du message', value: v.preachedOn ? dayjs(v.preachedOn).format('D MMM YYYY') : '—' },
    ...(publishable.length > 1 && branchName ? [{ label: 'Branche', value: branchName }] : []),
    { label: 'Publication', value: planText },
  ];

  return (
    <div className={`${editorClasses.editor} ${classes.form}`}>
      <Group justify="space-between" align="flex-end" mb="md" wrap="wrap" gap="xs">
        <div>
          <Title order={2}>{v.title.trim() || (isEpisode ? 'Nouvel épisode' : 'Nouveau message')}</Title>
          <Text c="dimmed" size="sm" mt={4}>
            Suivez les étapes ; vous pouvez revenir en arrière à tout moment sans rien perdre.
          </Text>
        </div>
        {!isWide && saveIndicator}
      </Group>

      <Stepper
        active={step}
        onStepClick={(i) => (i <= maxStep ? goStep(i) : undefined)}
        allowNextStepsSelect={false}
        size={isPhone ? 'xs' : 'sm'}
        iconSize={isPhone ? 30 : 38}
        mb="lg"
      >
        {STEPS.map((st, i) => (
          <Stepper.Step
            key={st.label}
            label={isPhone ? undefined : `${i + 1}. ${st.label}`}
            description={isPhone ? undefined : st.description}
            aria-label={`Étape ${i + 1} : ${st.label}`}
            allowStepSelect={i <= maxStep}
          />
        ))}
      </Stepper>
      {isPhone && (
        <Text fw={700} mb="sm">
          Étape {step + 1} sur {STEPS.length} · {STEPS[step].label}
        </Text>
      )}

      {!isWide && (
        <Card radius="lg" p="sm" mb="md" aria-label="Résumé">
          <Text size="sm" lineClamp={2}>
            <b>{kindText}</b> · {fileText}
            {v.title.trim() ? ` · « ${v.title.trim()} »` : ''} · {planText}
          </Text>
        </Card>
      )}

      <Grid gap="lg">
        <Grid.Col span={{ base: 12, md: isWide ? 8 : 12 }}>
          {stepContent.map((c, i) => (
            <div key={i} hidden={i !== step}>
              {c}
            </div>
          ))}
        </Grid.Col>
        {isWide && (
          <Grid.Col span={4}>
            <Card radius="xl" p="lg" className={classes.summary} aria-label="Résumé">
              <Title order={4} mb="sm">
                Résumé
              </Title>
              <Stack gap="xs">
                {summaryRows.map((r) => (
                  <div key={r.label}>
                    <Text size="xs" c="dimmed">
                      {r.label}
                    </Text>
                    <Text size="sm" fw={600} lineClamp={2}>
                      {r.value}
                    </Text>
                  </div>
                ))}
                <Divider my={4} />
                {saveIndicator}
              </Stack>
            </Card>
          </Grid.Col>
        )}
      </Grid>

      <Group justify="space-between" className={editorClasses.stickyBar} wrap="nowrap" gap="sm">
        {step > 0 ? (
          <Button size="lg" variant="default" leftSection={<IconArrowLeft size={18} />} onClick={() => goStep(step - 1)} disabled={busy}>
            Retour
          </Button>
        ) : (
          <span />
        )}
        {step < LAST ? (
          <Group gap="sm" wrap="nowrap">
            {step === 1 && !v.mediaId && !upload && (
              <Button size="lg" variant="subtle" color="gray" onClick={() => goStep(2)} visibleFrom="sm">
                Ajouter le fichier plus tard
              </Button>
            )}
            <Button size="lg" rightSection={<IconArrowRight size={18} />} loading={busy || editor.saving} onClick={() => void next()}>
              Suivant
            </Button>
          </Group>
        ) : (
          <Stack gap={4} align="flex-end" style={{ minWidth: 0 }}>
            <Button size="lg" leftSection={primaryIcon} loading={busy} disabled={primaryDisabled} onClick={() => void finish()}>
              {primaryLabel}
            </Button>
            {primaryDisabled && (
              <Text size="xs" c="dimmed" ta="right">
                {upload ? 'Patientez : le fichier est en cours d’envoi.' : 'Complétez les points indiqués ci-dessus.'}
              </Text>
            )}
          </Stack>
        )}
      </Group>
    </div>
  );
}
