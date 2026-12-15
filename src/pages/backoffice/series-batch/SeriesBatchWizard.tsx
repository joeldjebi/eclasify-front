import { Alert, Button, Card, Grid, Group, Stack, Stepper, Text, Title } from '@mantine/core';
import { useMediaQuery, useWindowEvent } from '@mantine/hooks';
import { modals } from '@mantine/modals';
import { IconArrowLeft, IconArrowRight, IconCalendarClock, IconDeviceFloppy, IconInfoCircle, IconSend } from '@tabler/icons-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useBlocker, useNavigate, useSearchParams } from 'react-router';
import { api } from '@/api/client';
import { useBranches, useMyOrganizations, useThemes } from '@/api/hooks';
import type { Branch, BranchRole, Member, Series, SeriesDraft, SeriesDraftPublishResult } from '@/api/types';
import { useAuth } from '@/auth/AuthContext';
import { LoadingState } from '@/components/LoadingState';
import { useOrg } from '@/layouts/OrgContext';
import { formatDuration, fullName } from '@/utils/format';
import { notifyError, notifySuccess } from '@/utils/notify';
import { buildTree, flattenTree, subtreeIds } from '@/utils/tree';
import editorClasses from '../teaching-editor/editor.module.css';
import { EditorCard } from '../teaching-editor/sections';
import { DoneScreen } from './DoneScreen';
import { seriesDraftsKey } from './drafts';
import { EpisodesStep } from './EpisodesStep';
import { PublishStep } from './PublishStep';
import { type Blocker, ReviewStep } from './ReviewStep';
import { overrideToIso, plannedDates } from './schedule';
import { SeriesStep } from './SeriesStep';
import { DraftSaveIndicator, SummaryCard } from './SummaryCard';
import { clearLocalDraft, readLocalDraft, useSeriesBatch } from './useSeriesBatch';

const PUBLISHER_ROLES: BranchRole[] = ['ORG_ADMIN', 'BRANCH_ADMIN', 'PREACHER'];

const STEPS = [
  { label: 'La série', description: 'Nom, image, prédicateur' },
  { label: 'Les épisodes', description: 'Fichiers, titres, descriptions' },
  { label: 'Publication', description: 'Quand publier ?' },
  { label: 'Vérifier et envoyer', description: 'Récapitulatif' },
];

/**
 * Assistant « Une série / un podcast » : plusieurs épisodes envoyés en une fois. Le brouillon est
 * enregistré sur le serveur à chaque « Suivant » (et dès la fin de chaque envoi de fichier), et
 * dans le navigateur au fil de la saisie ; l'envoi final publie tout en une seule opération.
 */
export function SeriesBatchWizard({ resumeSeriesId: resumeProp }: { resumeSeriesId: string | null }) {
  // Seul le brouillon demandé à l'ouverture est repris (l'adresse change ensuite à chaque étape)
  const [resumeSeriesId] = useState(resumeProp);
  const { org } = useOrg();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const isPhone = useMediaQuery('(max-width: 40em)');
  const isWide = useMediaQuery('(min-width: 62em)');
  const tz = org.country.timezone;
  const base = `/o/${org.id}`;
  const batch = useSeriesBatch({ orgId: org.id, tz, userId: user?.id });
  const { series: s, episodes, plan, step, setStep } = batch;

  const [busy, setBusy] = useState(false);
  const [maxStep, setMaxStep] = useState(0);
  const [errors, setErrors] = useState<{ title?: string; seriesId?: string; plan?: string | null; episodes?: string }>({});
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const [focusDescription, setFocusDescription] = useState(false);
  const [result, setResult] = useState<SeriesDraftPublishResult | null>(null);
  const [resumeMissing, setResumeMissing] = useState(false);

  // ── Branches où je peux publier ─────────────
  const mine = useMyOrganizations();
  const branches = useBranches(org.id);
  const tree = flattenTree(buildTree(branches.data ?? []));
  const roleBranchIds = (mine.data?.find((m) => m.id === org.id)?.roles ?? []).filter((r) => PUBLISHER_ROLES.includes(r.role)).map((r) => r.branchId);
  const publishable = tree.filter((b) => b.isActive && roleBranchIds.some((id) => subtreeIds(tree.find((x) => x.id === id) ?? b).includes(b.id)));
  const branchId = s.branchId;

  useEffect(() => {
    if (!s.branchId && publishable.length) {
      const fromUrl = params.get('branch');
      batch.setSeries((cur) => ({ ...cur, branchId: publishable.some((b) => b.id === fromUrl) ? fromUrl : publishable[0].id }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publishable.length, s.branchId]);

  const branch = useQuery({ queryKey: ['branches', branchId], queryFn: () => api.get<Branch>(`/branches/${branchId}`), enabled: Boolean(branchId) });
  const myRoles = branch.data?.myRoles ?? [];
  const isManager = myRoles.includes('ORG_ADMIN') || myRoles.includes('BRANCH_ADMIN');
  const seriesList = useQuery({ queryKey: ['branches', branchId, 'series'], queryFn: () => api.get<Series[]>(`/branches/${branchId}/series`), enabled: Boolean(branchId) });
  const members = useQuery({ queryKey: ['branches', branchId, 'members'], queryFn: () => api.get<Member[]>(`/branches/${branchId}/members`), enabled: Boolean(branchId) && isManager });
  const themes = useThemes();

  // Une personne sans droit de créer une série commence par « série existante »
  useEffect(() => {
    if (branch.data && !isManager && !s.seriesId && s.choice === 'new') batch.setSeries((cur) => ({ ...cur, choice: 'existing' }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branch.data, isManager]);

  const preacherOptions = [
    ...(user ? [{ value: user.id, label: `${fullName(user)} (moi)` }] : []),
    ...(members.data ?? []).filter((m) => PUBLISHER_ROLES.includes(m.role) && m.user.id !== user?.id).map((m) => ({ value: m.user.id, label: fullName(m.user) })),
  ].filter((o, i, all) => all.findIndex((x) => x.value === o.value) === i);
  const preacherName = (id: string | null) => {
    const target = id ?? s.preacherId ?? user?.id ?? null;
    return preacherOptions.find((o) => o.value === target)?.label.replace(' (moi)', '') ?? fullName(user);
  };

  // ── Reprise d'un brouillon ──────────────────
  const restoredOnce = useRef(false);
  const [resumeLoading, setResumeLoading] = useState(Boolean(resumeSeriesId));
  useEffect(() => {
    if (restoredOnce.current) return;
    restoredOnce.current = true;
    if (!resumeSeriesId) {
      const local = readLocalDraft(org.id);
      if (local && !local.series.seriesId && local.series.title.trim()) batch.restoreFromLocal(local);
      return;
    }
    api
      .get<{ draft: SeriesDraft | null }>(`/series/${resumeSeriesId}/draft`)
      .then(
        ({ draft }) => {
          if (draft) {
            batch.restoreFromServer(draft);
            setMaxStep(3);
          } else setResumeMissing(true);
        },
        (e) => {
          notifyError(e);
          setResumeMissing(true);
        },
      )
      .finally(() => setResumeLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Heure courante (dates passées), rafraîchie chaque minute
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  // ── Quitter la page pendant des envois ──────
  const leaving = useRef(false);
  useWindowEvent('beforeunload', (e) => {
    if (batch.uploading > 0 && !leaving.current) e.preventDefault();
  });
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !leaving.current &&
      batch.uploading > 0 &&
      (currentLocation.pathname !== nextLocation.pathname || new URLSearchParams(nextLocation.search).get('mode') !== 'serie'),
  );
  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    modals.openConfirmModal({
      title: 'Des fichiers sont encore en cours d’envoi',
      children: (
        <Text size="sm">
          Si vous quittez maintenant, les envois en cours s’arrêtent et il faudra rajouter ces fichiers. Ce qui est déjà envoyé reste enregistré dans
          le brouillon.
        </Text>
      ),
      labels: { confirm: 'Quitter quand même', cancel: 'Rester et attendre' },
      confirmProps: { color: 'orange' },
      onConfirm: () => blocker.proceed(),
      onCancel: () => blocker.reset(),
      onClose: () => blocker.state === 'blocked' && blocker.reset(),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocker.state]);

  // Lien « Aller à l'épisode » : défilement et focus sur son titre
  useEffect(() => {
    if (step !== 1 || !focusKey) return;
    const id = requestAnimationFrame(() => {
      document.getElementById(`episode-${focusKey}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      document.getElementById(`${focusDescription ? 'episode-desc' : 'episode-title'}-${focusKey}`)?.focus({ preventScroll: true });
    });
    const clear = setTimeout(() => setFocusKey(null), 4000);
    return () => {
      cancelAnimationFrame(id);
      clearTimeout(clear);
    };
  }, [step, focusKey, focusDescription]);

  if (mine.isLoading || branches.isLoading || resumeLoading) return <LoadingState />;
  if (!publishable.length) {
    return (
      <Alert color="blue" radius="lg" icon={<IconInfoCircle size={20} />}>
        Vous n’avez pas de rôle de prédicateur ou de responsable : demandez à votre administrateur de vous ajouter à une branche.
      </Alert>
    );
  }

  const needsApproval = org.requireContentApproval && !org.isOrgAdmin;
  const branchName = publishable.find((b) => b.id === branchId)?.name;

  const goStep = (n: number) => {
    setStep(n);
    setMaxStep((m) => Math.max(m, n));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  /** Enregistre sans bloquer : en cas d'échec, l'indicateur propose de réessayer. */
  const saveQuietly = () => void batch.saveDraft().catch(() => undefined);

  // ── Ce qui manque avant l'envoi ─────────────
  const planned = plannedDates(plan, episodes.length, tz);
  const blockers: Blocker[] = [];
  if (org.verificationStatus !== 'VERIFIED' && plan.mode !== 'DRAFT') blockers.push({ text: 'Votre ministère doit d’abord être vérifié par l’équipe Eclesify (vous pouvez garder l’envoi en brouillon en attendant).', step: 2 });
  if (episodes.length === 0) blockers.push({ text: 'Ajoutez au moins un épisode.', step: 1 });
  const inFlight = batch.uploading;
  if (inFlight > 0) blockers.push({ text: `${inFlight} fichier${inFlight > 1 ? 's sont' : ' est'} encore en cours d’envoi : patientez un instant, le bouton s’activera tout seul.` });
  episodes.forEach((e, i) => {
    const n = i + 1;
    if (e.upload.state === 'error') blockers.push({ text: `Épisode ${n} : l’envoi du fichier n’a pas abouti. Réessayez ou retirez-le.`, episodeKey: e.key });
    if (e.mediaStatus === 'FAILED') blockers.push({ text: `Épisode ${n} : le fichier n’a pas pu être lu. Retirez-le et envoyez-en un autre.`, episodeKey: e.key });
    if (e.title.trim().length < 2) blockers.push({ text: `Épisode ${n} : ajoutez un titre.`, episodeKey: e.key });
    if (plan.mode !== 'DRAFT') {
      const iso = overrideToIso(e.dateOverride, tz) ?? planned[i];
      if (iso && new Date(iso).getTime() <= now + 60_000) blockers.push({ text: `Épisode ${n} : la date de publication est passée.`, episodeKey: e.dateOverride ? e.key : undefined, step: e.dateOverride ? undefined : 2 });
    }
  });
  if (plan.mode === 'SCHEDULE' && (!plan.startDate || !plan.time)) blockers.push({ text: 'Indiquez le jour et l’heure du premier épisode.', step: 2 });

  // ── Navigation entre les étapes ─────────────
  const next = async () => {
    if (step === 0) {
      if (s.choice === 'new' && s.title.trim().length < 2) return setErrors({ title: 'Donnez un nom à la série (au moins 2 lettres).' });
      if (s.choice === 'existing' && !s.seriesId) return setErrors({ seriesId: 'Choisissez la série à compléter.' });
      setErrors({});
      setBusy(true);
      let seriesIdNow = s.seriesId;
      try {
        if (s.choice === 'new') {
          const body = { title: s.title.trim(), description: s.description.trim() || undefined, type: s.type, language: s.language, coverId: s.coverId ?? undefined };
          if (!s.seriesId) {
            const created = await api.post<Series>(`/branches/${branchId}/series`, { ...body, draft: true });
            batch.setSeries((cur) => ({ ...cur, seriesId: created.id, createdSeries: true }));
            seriesIdNow = created.id;
          } else {
            await api.patch<Series>(`/series/${s.seriesId}`, { ...body, coverId: s.coverId });
          }
          await queryClient.invalidateQueries({ queryKey: ['branches', branchId, 'series'] });
        }
        await batch.saveDraft(seriesIdNow).catch(() => null);
        const id = seriesIdNow;
        if (id) {
          setParams(
            (p) => {
              p.set('mode', 'serie');
              p.set('serie', id);
              return p;
            },
            { replace: true },
          );
        }
        await queryClient.invalidateQueries({ queryKey: seriesDraftsKey(org.id) });
        goStep(1);
      } catch (e) {
        notifyError(e);
      } finally {
        setBusy(false);
      }
      return;
    }
    if (step === 1) {
      if (episodes.length === 0) return setErrors({ episodes: 'Ajoutez au moins un fichier audio ou vidéo pour continuer.' });
      setErrors({});
      saveQuietly();
      goStep(2);
      return;
    }
    if (step === 2) {
      if (plan.mode === 'SCHEDULE') {
        if (!plan.startDate || !plan.time) return setErrors({ plan: 'Indiquez le jour et l’heure du premier épisode.' });
        if (planned[0] && new Date(planned[0]).getTime() <= Date.now() + 60_000) return setErrors({ plan: 'Choisissez une date et une heure à venir.' });
      }
      setErrors({});
      saveQuietly();
      goStep(3);
    }
  };

  const finish = async () => {
    setBusy(true);
    try {
      await batch.saveDraft();
      if (plan.mode === 'DRAFT') {
        notifySuccess('Brouillon enregistré. Reprenez-le quand vous voulez depuis « Nouvel enseignement ».');
        leaving.current = true;
        clearLocalDraft(org.id);
        await queryClient.invalidateQueries({ queryKey: ['organizations', org.id] });
        navigate(`${base}/teachings?status=DRAFT`);
        return;
      }
      const res = await api.post<SeriesDraftPublishResult>(`/series/${s.seriesId}/draft/publish`, { expectedCount: episodes.length });
      leaving.current = true;
      clearLocalDraft(org.id);
      setResult(res);
      notifySuccess(res.status === 'PENDING_APPROVAL' ? 'Épisodes envoyés à votre responsable pour validation.' : 'Épisodes envoyés.');
      await queryClient.invalidateQueries({ queryKey: ['organizations'] });
      await queryClient.invalidateQueries({ queryKey: ['branches', branchId, 'series'] });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      notifyError(e);
    } finally {
      setBusy(false);
    }
  };

  if (result) {
    return (
      <DoneScreen
        result={result}
        base={base}
        branchId={branchId}
        tz={tz}
        onAgain={() => {
          batch.reset();
          setResult(null);
          setMaxStep(0);
          leaving.current = false;
          setParams({ mode: 'serie' }, { replace: true });
        }}
      />
    );
  }

  const n = episodes.length;
  const primaryLabel =
    plan.mode === 'DRAFT'
      ? 'Enregistrer le brouillon'
      : needsApproval
        ? `Envoyer pour validation (${n})`
        : plan.mode === 'SCHEDULE'
          ? `Programmer ${n > 1 ? `les ${n} épisodes` : 'l’épisode'}`
          : `Publier ${n > 1 ? `les ${n} épisodes` : 'l’épisode'}`;
  const primaryDisabled = plan.mode === 'DRAFT' ? inFlight > 0 : blockers.length > 0;
  const total = episodes.reduce((sum, e) => sum + (e.durationSec ?? 0), 0);
  const doneCount = episodes.filter((e) => e.upload.state === 'done').length;

  const stepContent = [
    <EditorCard key="s" title="La série" description="Choisissez une série existante ou créez-en une. Ces informations s’appliquent à tous les épisodes.">
      <SeriesStep
        batch={batch}
        branchOptions={publishable.map((b) => ({ value: b.id, label: `${'— '.repeat(b.depth)}${b.name}` }))}
        seriesList={seriesList.data ?? []}
        isManager={isManager}
        preacherOptions={preacherOptions}
        themes={themes.data ?? []}
        errors={errors}
      />
    </EditorCard>,
    <EditorCard key="e" title="Les épisodes" description="Ajoutez tous les fichiers d’un coup et écoutez-les. Chaque épisode porte son propre message : donnez-lui un titre et, si possible, une petite description.">
      {errors.episodes && (
        <Alert color="orange" radius="lg" mb="md">
          {errors.episodes}
        </Alert>
      )}
      <EpisodesStep batch={batch} isManager={isManager} preacherOptions={preacherOptions} defaultPreacherLabel={preacherName(null)} tz={tz} focusKey={focusKey} />
    </EditorCard>,
    <EditorCard key="p" title="Publication" description="Quand les fidèles pourront-ils écouter ces épisodes ?">
      <PublishStep batch={batch} tz={tz} needsApproval={needsApproval} planError={errors.plan} />
    </EditorCard>,
    <EditorCard key="v" title="Vérifier et envoyer" description="Dernier coup d’œil avant l’envoi. Vous pouvez encore écouter chaque épisode.">
      <ReviewStep
        batch={batch}
        tz={tz}
        needsApproval={needsApproval}
        blockers={plan.mode === 'DRAFT' ? blockers.filter((b) => !b.text.startsWith('Votre ministère')) : blockers}
        branchName={branchName}
        preacherName={preacherName}
        onGo={(b) => {
          if (b.episodeKey) {
            setFocusKey(b.episodeKey);
            setFocusDescription(b.focus === 'description');
            setStep(1);
          } else if (b.step !== undefined) goStep(b.step);
        }}
      />
    </EditorCard>,
  ];

  return (
    <div className={editorClasses.editor}>
      {resumeMissing && (
        <Alert color="blue" radius="lg" mb="md" icon={<IconInfoCircle size={20} />} withCloseButton onClose={() => setResumeMissing(false)}>
          Ce brouillon a déjà été envoyé ou supprimé. Vous pouvez commencer un nouvel envoi.
        </Alert>
      )}
      <Group justify="space-between" align="flex-end" mb="md" wrap="wrap" gap="xs">
        <div>
          <Title order={2}>{s.title.trim() ? `${s.type === 'PODCAST' ? 'Podcast' : 'Série'} « ${s.title.trim()} »` : 'Nouvelle série ou nouveau podcast'}</Title>
          <Text c="dimmed" size="sm" mt={4}>
            Suivez les étapes ; le brouillon est enregistré à chaque étape et vous pouvez revenir en arrière à tout moment.
          </Text>
        </div>
        {!isWide && <DraftSaveIndicator save={batch.save} onRetry={saveQuietly} />}
      </Group>

      <Stepper
        active={step}
        onStepClick={(i) => (i <= maxStep && (i === 0 || s.seriesId) ? goStep(i) : undefined)}
        allowNextStepsSelect={false}
        size={isPhone ? 'xs' : 'sm'}
        iconSize={isPhone ? 30 : 40}
        mb="lg"
      >
        {STEPS.map((st, i) => (
          <Stepper.Step key={st.label} label={isPhone ? undefined : `${i + 1}. ${st.label}`} description={isPhone ? undefined : st.description} aria-label={st.label} allowStepSelect={i <= maxStep && (i === 0 || Boolean(s.seriesId))} />
        ))}
      </Stepper>
      {isPhone && (
        <Text fw={700} mb="sm">
          Étape {step + 1} sur 4 · {STEPS[step].label}
        </Text>
      )}

      {!isWide && (
        <Card radius="lg" p="sm" mb="md" aria-label="Résumé">
          <Text size="sm">
            <b>{n}</b> épisode{n > 1 ? 's' : ''} · {total ? formatDuration(total) : 'durée —'} · envois {doneCount}/{n}
            {s.title.trim() ? ` · ${s.title.trim()}` : ''}
          </Text>
        </Card>
      )}

      <Grid gap="lg">
        <Grid.Col span={{ base: 12, md: 8 }}>{stepContent[step]}</Grid.Col>
        {isWide && (
          <Grid.Col span={{ base: 12, md: 4 }}>
            <SummaryCard batch={batch} branchName={branchName} needsApproval={needsApproval} />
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
        {step < 3 ? (
          <Button size="lg" rightSection={<IconArrowRight size={18} />} loading={busy} onClick={() => void next()}>
            Suivant
          </Button>
        ) : (
          <Stack gap={4} align="flex-end" style={{ minWidth: 0 }}>
            <Button
              size="lg"
              leftSection={plan.mode === 'DRAFT' ? <IconDeviceFloppy size={20} /> : plan.mode === 'SCHEDULE' ? <IconCalendarClock size={20} /> : <IconSend size={20} />}
              loading={busy}
              disabled={primaryDisabled}
              onClick={() => void finish()}
            >
              {primaryLabel}
            </Button>
            {primaryDisabled && (
              <Text size="xs" c="dimmed" ta="right">
                {inFlight > 0 ? 'Patientez : des fichiers sont encore en cours d’envoi.' : 'Voir les points à compléter ci-dessus.'}
              </Text>
            )}
          </Stack>
        )}
      </Group>
    </div>
  );
}
