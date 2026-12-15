import { Alert, Anchor, Button, Card, Grid, Group, Modal, Select, Stack, Stepper, Text, Textarea, Title } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { modals } from '@mantine/modals';
import { IconArchive, IconArrowLeft, IconArrowRight, IconCheck, IconDeviceFloppy, IconSend, IconX } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { api } from '@/api/client';
import { useBranches, useMyOrganizations, useThemes } from '@/api/hooks';
import type { Branch, BranchRole, Media, Member, Series, Teaching } from '@/api/types';
import { useAuth } from '@/auth/AuthContext';
import { ErrorState, LoadingState } from '@/components/LoadingState';
import { StatusBadge } from '@/components/StatusBadge';
import { useOrg } from '@/layouts/OrgContext';
import { fullName } from '@/utils/format';
import { teachingDisplayStatus } from '@/utils/labels';
import { notifyError, notifySuccess } from '@/utils/notify';
import { buildTree, flattenTree, subtreeIds } from '@/utils/tree';
import { AppPreview } from './teaching-editor/AppPreview';
import classes from './teaching-editor/editor.module.css';
import { PublishPanel } from './teaching-editor/PublishPanel';
import {
  CommentsCard,
  EditorCard,
  ImageSection,
  InfoSection,
  MessageSection,
  SaveIndicator,
  StatsCard,
} from './teaching-editor/sections';
import { titleFromFileName } from './series-batch/filename';
import { ImpactCard } from '@/components/testimonies/ImpactCard';
import { statusSentence } from './teaching-editor/status';
import { useTeachingEditor } from './teaching-editor/useTeachingEditor';

const PUBLISHER_ROLES: BranchRole[] = ['ORG_ADMIN', 'BRANCH_ADMIN', 'PREACHER'];

const STEPS = [
  { label: 'Votre message', description: 'Audio ou vidéo' },
  { label: 'Informations', description: 'Titre, thèmes…' },
  { label: 'Image', description: 'Facultatif' },
  { label: 'Vérifier et publier', description: 'Aperçu' },
];

/**
 * Création (parcours guidé en 4 étapes) et modification (sections en cartes, barre d'actions
 * toujours visible) d'un enseignement. Pensé pour des pasteurs et secrétaires peu habitués à
 * l'informatique, souvent sur téléphone : gros boutons, phrases simples, enregistrement automatique.
 */
export function TeachingEditPage({ embedded = false }: { embedded?: boolean } = {}) {
  const { org } = useOrg();
  const { user } = useAuth();
  const { teachingId } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isPhone = useMediaQuery('(max-width: 40em)');
  const isNew = !teachingId;
  const base = `/o/${org.id}`;

  const teaching = useQuery({
    queryKey: ['teachings', teachingId],
    queryFn: () => api.get<Teaching>(`/teachings/${teachingId}`),
    enabled: !isNew,
  });
  const t = teaching.data;

  // Branches où je peux publier (rôle direct ou hérité d'une branche parente)
  const mine = useMyOrganizations();
  const branches = useBranches(org.id);
  const tree = flattenTree(buildTree(branches.data ?? []));
  const roleBranchIds = (mine.data?.find((m) => m.id === org.id)?.roles ?? []).filter((r) => PUBLISHER_ROLES.includes(r.role)).map((r) => r.branchId);
  const publishable = tree.filter((b) => b.isActive && roleBranchIds.some((id) => subtreeIds(tree.find((x) => x.id === id) ?? b).includes(b.id)));
  const fromUrl = params.get('branch');
  const [chosenBranch, setChosenBranch] = useState<string | null>(null);
  const branchId = isNew ? (chosenBranch ?? (publishable.some((b) => b.id === fromUrl) ? fromUrl : (publishable[0]?.id ?? null))) : (t?.branchId ?? null);

  const branch = useQuery({
    queryKey: ['branches', branchId],
    queryFn: () => api.get<Branch>(`/branches/${branchId}`),
    enabled: Boolean(branchId),
  });
  const myRoles = branch.data?.myRoles ?? [];
  const isManager = myRoles.includes('ORG_ADMIN') || myRoles.includes('BRANCH_ADMIN');
  const series = useQuery({
    queryKey: ['branches', branchId, 'series'],
    queryFn: () => api.get<Series[]>(`/branches/${branchId}/series`),
    enabled: Boolean(branchId),
  });
  const members = useQuery({
    queryKey: ['branches', branchId, 'members'],
    queryFn: () => api.get<Member[]>(`/branches/${branchId}/members`),
    enabled: Boolean(branchId) && isManager,
  });
  const themes = useThemes();

  const editor = useTeachingEditor({ teaching: t, branchId });
  const { form } = editor;

  const media = useQuery({
    queryKey: ['media', form.values.mediaId],
    queryFn: () => api.get<Media>(`/media/${form.values.mediaId}`),
    enabled: Boolean(form.values.mediaId),
    refetchInterval: (q) => (q.state.data?.status === 'PROCESSING' ? 3000 : false),
  });

  // Parcours guidé : création, ou reprise d'un brouillon (?etape=…)
  const stepParam = params.get('etape');
  const wizard = isNew || (stepParam !== null && t?.status === 'DRAFT');
  const [stepState, setStepState] = useState(0);
  const step = isNew ? stepState : Math.min(3, Math.max(0, Number(stepParam) || 0));
  const goStep = (n: number) => {
    if (isNew) setStepState(n);
    else setParams((p) => {
      p.set('etape', String(n));
      return p;
    }, { replace: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const [publishOpen, setPublishOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);

  const action = useMutation({
    mutationFn: ({ path, body }: { path: string; body?: unknown; success: string }) => api.post<Teaching>(`/teachings/${t?.id}/${path}`, body ?? {}),
    onSuccess: async (updated, v) => {
      notifySuccess(updated.status === 'PENDING_APPROVAL' && v.path === 'publish' ? 'Envoyé à votre responsable pour validation.' : v.success);
      setPublishOpen(false);
      setRejectOpen(false);
      queryClient.setQueryData(['teachings', updated.id], (old: Teaching | undefined) => (old ? { ...old, ...updated } : updated));
      await queryClient.invalidateQueries({ queryKey: ['organizations'] });
      await queryClient.invalidateQueries({ queryKey: ['teachings', updated.id] });
    },
    onError: notifyError,
  });

  if (!isNew && teaching.isLoading) return <LoadingState />;
  if (teaching.error) return <ErrorState error={teaching.error} />;
  if (isNew && (mine.isLoading || branches.isLoading)) return <LoadingState />;
  if (isNew && !branchId) {
    return <ErrorState error={new Error('Vous n’avez pas de rôle de prédicateur ou de responsable : demandez à votre administrateur de vous ajouter à une branche.')} />;
  }
  if (!branchId) return <LoadingState />;

  // Prédicateurs possibles : moi, et les membres de la branche qui peuvent publier
  const preacherOptions = [
    ...(user ? [{ value: user.id, label: `${fullName(user)} (moi)` }] : []),
    ...(members.data ?? []).filter((m) => PUBLISHER_ROLES.includes(m.role) && m.user.id !== user?.id).map((m) => ({ value: m.user.id, label: fullName(m.user) })),
    ...(t && t.preacherId !== user?.id && !members.data?.some((m) => m.user.id === t.preacherId) ? [{ value: t.preacherId, label: fullName(t.preacher) }] : []),
  ].filter((o, i, all) => all.findIndex((x) => x.value === o.value) === i);
  const extraThemes = (t?.themes ?? []).filter((th) => !themes.data?.some((x) => x.id === th.id)).map((th) => ({ ...th, name: `${th.name} (désactivé)` }));

  const needsApproval = org.requireContentApproval && !org.isOrgAdmin;
  const blockers = [
    ...(org.verificationStatus !== 'VERIFIED' ? ['Votre ministère doit d’abord être vérifié par l’équipe Eclesify.'] : []),
    ...(!form.values.mediaId ? ['Ajoutez l’audio ou la vidéo du message (étape « Votre message »).'] : []),
    ...(media.data?.status === 'PROCESSING' ? ['Le fichier est encore en préparation : patientez quelques minutes. Vous pouvez enregistrer comme brouillon en attendant.'] : []),
    ...(media.data?.status === 'FAILED' ? ['Le fichier n’a pas pu être lu : envoyez-en un autre.'] : []),
    ...(form.values.title.trim().length < 2 ? ['Donnez un titre au message.'] : []),
  ];

  /** Enregistre puis publie (ou programme). */
  const publish = async (scheduledAt?: string) => {
    const saved = await editor.save();
    if (!saved) return;
    try {
      const updated = await api.post<Teaching>(`/teachings/${saved.id}/publish`, scheduledAt ? { scheduledAt } : {});
      notifySuccess(
        updated.status === 'PENDING_APPROVAL'
          ? 'Envoyé à votre responsable pour validation.'
          : scheduledAt
            ? 'Publication programmée.'
            : 'Votre message est publié : il est visible dans l’application.',
      );
      await queryClient.invalidateQueries({ queryKey: ['organizations'] });
      await queryClient.invalidateQueries({ queryKey: ['teachings', saved.id] });
      setPublishOpen(false);
      editor.allowLeave();
      navigate(`${base}/teachings/${saved.id}`, { replace: true });
    } catch (e) {
      notifyError(e);
    }
  };

  /**
   * Étape suivante : le brouillon est enregistré sur le serveur à chaque « Continuer ».
   * Dès que le fichier est envoyé, le titre est pré-rempli d'après son nom pour créer le brouillon.
   */
  const next = async () => {
    if (step === 0 && isNew && form.values.mediaId) {
      if (form.values.title.trim().length < 2) {
        const guess = titleFromFileName(media.data?.originalName ?? '').title;
        if (guess.length >= 2) form.setFieldValue('title', guess.slice(0, 150));
        else {
          goStep(1);
          return;
        }
      }
      await new Promise((r) => setTimeout(r, 0));
      const saved = await editor.save();
      if (!saved) return goStep(1);
      notifySuccess('Brouillon enregistré.');
      editor.allowLeave();
      navigate(`${base}/teachings/${saved.id}?etape=1`, { replace: true });
      return;
    }
    if (step === 0 && t) {
      if (!(await editor.save())) return;
    }
    if (step === 1) {
      const saved = await editor.save();
      if (!saved) return;
      if (isNew) {
        notifySuccess('Brouillon enregistré.');
        editor.allowLeave();
        navigate(`${base}/teachings/${saved.id}?etape=2`, { replace: true });
        return;
      }
    } else if (step === 2 && t) {
      if (!(await editor.save())) return;
    }
    goStep(step + 1);
  };

  const saveDraftAndLeave = async () => {
    if (form.values.title.trim().length < 2) {
      form.validate();
      goStep(1);
      return;
    }
    const saved = await editor.save();
    if (!saved) return;
    notifySuccess('Brouillon enregistré. Vous le retrouverez dans « Enseignements ».');
    editor.allowLeave();
    navigate(`${base}/teachings?status=DRAFT`);
  };

  const backLink = (
    <Anchor component={Link} to={`${base}/teachings`} size="md" mb="sm" display="inline-flex" style={{ alignItems: 'center', gap: 6 }}>
      <IconArrowLeft size={16} /> Tous les enseignements
    </Anchor>
  );

  const selectedSeries = series.data?.find((s) => s.id === form.values.seriesId);
  const preview = (
    <AppPreview
      seed={t?.id ?? 'nouveau'}
      title={form.values.title}
      preacherName={preacherOptions.find((o) => o.value === (form.values.preacherId ?? user?.id))?.label.replace(' (moi)', '') ?? fullName(user)}
      preacherTitle={form.values.preacherId && form.values.preacherId !== user?.id ? t?.preacher.preacherTitle : user?.preacherTitle}
      orgName={org.acronym ?? org.name}
      coverUrl={form.values.coverId === t?.coverId ? t?.coverUrl : null}
      fallbackUrl={org.logoUrl}
      durationSec={media.data?.durationSec}
      kind={media.data?.kind === 'VIDEO' ? 'VIDEO' : media.data ? 'AUDIO' : null}
      seriesTitle={selectedSeries?.title}
      episodeNumber={form.values.episodeNumber}
      themes={[...(themes.data ?? []), ...extraThemes].filter((th) => form.values.themeIds.includes(th.id)).map((th) => th.name)}
    />
  );

  // ── Parcours guidé ─────────────────────────
  if (wizard) {
    return (
      <div className={classes.editor} style={{ maxWidth: 920 }}>
        {!embedded && backLink}
        <Group justify="space-between" align="flex-end" mb="lg" wrap="wrap">
          <div>
            <Title order={embedded ? 2 : 1}>{isNew ? 'Une prédication' : form.values.title || 'Brouillon'}</Title>
            <Text c="dimmed" mt={4}>
              Suivez les étapes : vous pouvez revenir en arrière à tout moment. {t ? 'Vos changements sont enregistrés automatiquement.' : ''}
            </Text>
          </div>
          {t && <SaveIndicator state={editor.saveState} savedAt={editor.savedAt} dirty={editor.dirty} autosave={editor.canAutosave} />}
        </Group>

        <Stepper
          active={step}
          onStepClick={(n) => (n <= 1 || t ? goStep(n) : undefined)}
          allowNextStepsSelect={Boolean(t)}
          size={isPhone ? 'xs' : 'sm'}
          mb="xl"
          iconSize={isPhone ? 30 : 40}
        >
          {STEPS.map((s) => (
            <Stepper.Step key={s.label} label={isPhone ? undefined : s.label} description={isPhone ? undefined : s.description} aria-label={s.label} />
          ))}
        </Stepper>
        {isPhone && (
          <Text fw={700} mb="sm">
            Étape {step + 1} sur 4 · {STEPS[step].label}
          </Text>
        )}

        {step === 0 && (
          <EditorCard title="Votre message" description="Commencez par envoyer l’enregistrement audio ou la vidéo de la prédication.">
            <Stack gap="lg">
              {isNew && publishable.length > 1 && (
                <Select
                  label="Branche"
                  description="L’église ou la branche où ce message a été prêché."
                  size="md"
                  data={publishable.map((b) => ({ value: b.id, label: `${'— '.repeat(b.depth)}${b.name}` }))}
                  value={branchId}
                  onChange={(v) => v && setChosenBranch(v)}
                  allowDeselect={false}
                  disabled={Boolean(form.values.mediaId)}
                />
              )}
              <MessageSection form={form} branchId={branchId} />
            </Stack>
          </EditorCard>
        )}
        {step === 1 && (
          <EditorCard title="Informations" description="Les champs marqués d’un * sont obligatoires ; tout le reste est facultatif.">
            <InfoSection
              form={form}
              branchId={branchId}
              series={series.data ?? []}
              themes={themes.data ?? []}
              extraThemes={extraThemes}
              isManager={isManager}
              preacherOptions={preacherOptions}
            />
          </EditorCard>
        )}
        {step === 2 && (
          <EditorCard title="Image" description="Une belle image rend votre message plus visible dans l’application. Cette étape est facultative.">
            <ImageSection form={form} branchId={branchId} teaching={t} />
          </EditorCard>
        )}
        {step === 3 && (
          <EditorCard title="Vérifier et publier" description="Voici comment les fidèles verront votre message dans l’application.">
            <Grid gap="xl">
              <Grid.Col span={{ base: 12, sm: 5 }}>{preview}</Grid.Col>
              <Grid.Col span={{ base: 12, sm: 7 }}>
                <PublishPanel blockers={blockers} needsApproval={needsApproval} tz={org.country.timezone} loading={editor.saving} onPublish={(at) => void publish(at)} onSaveDraft={() => void saveDraftAndLeave()} />
              </Grid.Col>
            </Grid>
          </EditorCard>
        )}

        {step < 3 && (
          <Group justify="space-between" mt="lg" className={classes.stickyBar} wrap="nowrap">
            {step > 0 ? (
              <Button size="lg" variant="default" leftSection={<IconArrowLeft size={18} />} onClick={() => goStep(step - 1)}>
                Retour
              </Button>
            ) : (
              <span />
            )}
            <Group gap="sm" wrap="nowrap">
              {step === 0 && !form.values.mediaId && (
                <Button size="lg" variant="subtle" color="gray" onClick={() => goStep(1)} visibleFrom="sm">
                  Plus tard
                </Button>
              )}
              <Button size="lg" rightSection={<IconArrowRight size={18} />} loading={editor.saving} onClick={() => void next()}>
                Continuer
              </Button>
            </Group>
          </Group>
        )}
      </div>
    );
  }

  // ── Fiche existante ────────────────────────
  if (!t) return <LoadingState />;
  const canPublish = t.status === 'DRAFT' || t.status === 'ARCHIVED';
  const canReview = t.status === 'PENDING_APPROVAL' && org.isOrgAdmin;
  const archived = t.status === 'ARCHIVED';
  const sentence = statusSentence(t);

  return (
    <div className={classes.editor}>
      {backLink}
      <Stack gap={8} mb="lg">
        <Group gap="sm" wrap="wrap">
          <Title order={1}>{t.title}</Title>
          <StatusBadge value={teachingDisplayStatus(t)} dot />
        </Group>
        <Text c={`${sentence.color}.8`} fw={500}>
          {sentence.text}
        </Text>
        {branch.data && (
          <Text size="sm" c="dimmed">
            Branche : {branch.data.name}
          </Text>
        )}
      </Stack>

      {t.reviewNote && (
        <Alert color="orange" mb="lg" radius="lg" title="Message de votre responsable">
          {t.reviewNote}
        </Alert>
      )}
      {archived && (
        <Alert color="gray" mb="lg" radius="lg">
          Un message archivé ne peut pas être modifié. Republiez-le d’abord avec le bouton « Publier ».
        </Alert>
      )}

      <Grid gap="lg">
        <Grid.Col span={{ base: 12, lg: 8 }}>
          <fieldset disabled={archived} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
            <Stack gap="lg">
              <EditorCard title="Votre message" description="L’enregistrement audio ou la vidéo de la prédication.">
                <MessageSection form={form} branchId={branchId} />
              </EditorCard>
              <EditorCard title="Informations">
                <InfoSection
                  form={form}
                  branchId={branchId}
                  series={series.data ?? []}
                  themes={themes.data ?? []}
                  extraThemes={extraThemes}
                  isManager={isManager}
                  preacherOptions={preacherOptions}
                />
              </EditorCard>
              <EditorCard title="Image" description="Facultatif : une image rend votre message plus visible.">
                <ImageSection form={form} branchId={branchId} teaching={t} />
              </EditorCard>
            </Stack>
          </fieldset>
        </Grid.Col>
        <Grid.Col span={{ base: 12, lg: 4 }}>
          <Stack gap="lg">
            <Card radius="xl">
              <Title order={4} mb="sm">
                Aperçu dans l’application
              </Title>
              {preview}
            </Card>
            <StatsCard teaching={t} orgId={org.id} />
            {t.status === 'PUBLISHED' && <ImpactCard teachingId={t.id} orgId={org.id} />}
            <CommentsCard teaching={t} orgId={org.id} />
          </Stack>
        </Grid.Col>
      </Grid>

      {/* Barre d'actions toujours visible */}
      <Group justify="space-between" className={classes.stickyBar} wrap="wrap" gap="sm">
        <SaveIndicator state={editor.saveState} savedAt={editor.savedAt} dirty={editor.dirty} autosave={editor.canAutosave} />
        <Group gap="sm" wrap="wrap" justify="flex-end" style={{ flex: 1 }}>
          {!archived && (
            <Button
              size="md"
              variant="subtle"
              color="gray"
              leftSection={<IconArchive size={18} />}
              onClick={() =>
                modals.openConfirmModal({
                  title: 'Archiver ce message ?',
                  children: <Text size="sm">Il disparaîtra de l’application. Vous pourrez le republier plus tard.</Text>,
                  labels: { confirm: 'Archiver', cancel: 'Annuler' },
                  confirmProps: { color: 'red' },
                  onConfirm: () => action.mutate({ path: 'archive', success: 'Message archivé : il n’apparaît plus dans l’application.' }),
                })
              }
            >
              Archiver
            </Button>
          )}
          {!archived && !editor.canAutosave && (
            <Button size="md" variant={editor.dirty ? 'filled' : 'default'} leftSection={<IconDeviceFloppy size={18} />} loading={editor.saving} disabled={!editor.dirty} onClick={() => void editor.save()}>
              Enregistrer
            </Button>
          )}
          {canReview && (
            <>
              <Button size="md" color="red" variant="light" leftSection={<IconX size={18} />} onClick={() => setRejectOpen(true)}>
                Refuser
              </Button>
              <Button size="md" color="green" leftSection={<IconCheck size={18} />} loading={action.isPending} onClick={() => action.mutate({ path: 'approve', success: 'Message validé et publié.' })}>
                Valider
              </Button>
            </>
          )}
          {canPublish && (
            <Button size="md" leftSection={<IconSend size={18} />} onClick={() => setPublishOpen(true)}>
              {archived ? 'Republier' : 'Publier'}
            </Button>
          )}
        </Group>
      </Group>

      <Modal opened={publishOpen} onClose={() => setPublishOpen(false)} title={<Text fw={700}>Publier « {t.title} »</Text>} size="lg">
        <PublishPanel blockers={blockers} needsApproval={needsApproval} tz={org.country.timezone} loading={editor.saving || action.isPending} onPublish={(at) => void publish(at)} />
      </Modal>
      <RejectModal
        opened={rejectOpen}
        onClose={() => setRejectOpen(false)}
        loading={action.isPending}
        onReject={(note) => action.mutate({ path: 'reject', body: { note }, success: 'Message renvoyé au prédicateur avec votre commentaire.' })}
      />
    </div>
  );
}

function RejectModal({ opened, onClose, onReject, loading }: { opened: boolean; onClose: () => void; onReject: (note: string) => void; loading: boolean }) {
  const [note, setNote] = useState('');
  return (
    <Modal opened={opened} onClose={onClose} title={<Text fw={700}>Refuser ce message</Text>}>
      <Stack>
        <Textarea
          label="Expliquez au prédicateur ce qu’il faut changer"
          placeholder="Ex : le son est coupé au début, merci de renvoyer le fichier."
          minRows={3}
          size="md"
          value={note}
          onChange={(e) => setNote(e.currentTarget.value)}
          error={note && note.trim().length < 3 ? 'Écrivez au moins quelques mots.' : null}
        />
        <Button size="md" color="red" loading={loading} disabled={note.trim().length < 3} onClick={() => onReject(note.trim())}>
          Renvoyer en brouillon
        </Button>
      </Stack>
    </Modal>
  );
}
