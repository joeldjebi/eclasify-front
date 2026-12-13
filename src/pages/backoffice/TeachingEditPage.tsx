import {
  Alert,
  Anchor,
  Button,
  Card,
  Grid,
  Group,
  Modal,
  MultiSelect,
  NumberInput,
  Radio,
  Select,
  SimpleGrid,
  Stack,
  Switch,
  TagsInput,
  Text,
  Textarea,
  TextInput,
  Title,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { modals } from '@mantine/modals';
import { IconArchive, IconArrowLeft, IconCheck, IconMessageCircle, IconPhotoOff, IconSend, IconX } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { api } from '@/api/client';
import { useThemes } from '@/api/hooks';
import type { Branch, BranchRole, Media, Member, Series, Teaching } from '@/api/types';
import { CoverPreview } from '@/components/CoverPreview';
import { ErrorState, LoadingState } from '@/components/LoadingState';
import { MediaUpload } from '@/components/MediaUpload';
import { PageHeader } from '@/components/PageHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { useAuth } from '@/auth/AuthContext';
import { useOrg } from '@/layouts/OrgContext';
import { formatDateTime, formatDuration, fullName } from '@/utils/format';
import { teachingStatusLabels } from '@/utils/labels';
import { notifyError, notifySuccess } from '@/utils/notify';

const PUBLISHER_ROLES: BranchRole[] = ['ORG_ADMIN', 'BRANCH_ADMIN', 'PREACHER'];

interface TeachingForm {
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

/** Nombre maximal de thèmes par enseignement (règle de l'API). */
const MAX_THEMES = 3;

export function TeachingEditPage() {
  const { org } = useOrg();
  const { user } = useAuth();
  const { teachingId } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isNew = !teachingId;
  const [publishOpen, setPublishOpen] = useState(false);
  const [openedAt] = useState(() => Date.now());
  const [rejectOpen, setRejectOpen] = useState(false);

  const teaching = useQuery({
    queryKey: ['teachings', teachingId],
    queryFn: () => api.get<Teaching>(`/teachings/${teachingId}`),
    enabled: !isNew,
  });
  const branchId = isNew ? params.get('branch') : (teaching.data?.branchId ?? null);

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

  const form = useForm<TeachingForm>({
    initialValues: {
      title: '',
      description: '',
      bibleReferences: [],
      seriesId: null,
      episodeNumber: '',
      preacherId: null,
      mediaId: null,
      coverId: null,
      themeIds: [],
    },
    validate: { title: (v) => (v.trim().length >= 2 ? null : 'Titre requis') },
  });

  useEffect(() => {
    if (teaching.data) {
      const t = teaching.data;
      form.setValues({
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
      form.resetDirty();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teaching.data]);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['teachings'] }).then(() =>
    queryClient.invalidateQueries({ queryKey: ['branches', branchId, 'teachings'] }),
  );

  const save = useMutation({
    mutationFn: (v: TeachingForm) => {
      const body = {
        title: v.title.trim(),
        description: v.description.trim() || undefined,
        bibleReferences: v.bibleReferences,
        seriesId: v.seriesId ?? undefined,
        episodeNumber: v.episodeNumber === '' ? undefined : v.episodeNumber,
        preacherId: v.preacherId ?? undefined,
        mediaId: v.mediaId ?? undefined,
        // null retire l'image (l'app reprend alors l'image de secours)
        coverId: v.coverId ?? (isNew ? undefined : null),
        themeIds: v.themeIds,
      };
      return isNew
        ? api.post<Teaching>(`/branches/${branchId}/teachings`, body)
        : api.patch<Teaching>(`/teachings/${teachingId}`, body);
    },
    onSuccess: async (t) => {
      notifySuccess(isNew ? 'Brouillon créé.' : 'Modifications enregistrées.');
      await invalidate();
      if (isNew) navigate(`/o/${org.id}/teachings/${t.id}`, { replace: true });
      else form.resetDirty();
    },
    onError: notifyError,
  });

  const action = useMutation({
    mutationFn: ({ path, body }: { path: string; body?: unknown; success: string }) =>
      api.post<Teaching>(`/teachings/${teachingId}/${path}`, body ?? {}),
    onSuccess: async (t, v) => {
      notifySuccess(t.status === 'PENDING_APPROVAL' && v.path === 'publish' ? 'Envoyé à l’église mère pour validation.' : v.success);
      setPublishOpen(false);
      setRejectOpen(false);
      await invalidate();
    },
    onError: notifyError,
  });

  // Image tout juste envoyée (pas encore enregistrée) : aperçu à partir de l'original
  const pendingCoverId = form.values.coverId && form.values.coverId !== teaching.data?.coverId ? form.values.coverId : null;
  const pendingCover = useQuery({
    queryKey: ['media', pendingCoverId],
    queryFn: () => api.get<Media>(`/media/${pendingCoverId}`),
    enabled: Boolean(pendingCoverId),
  });

  if (!isNew && teaching.isLoading) return <LoadingState />;
  if (teaching.error) return <ErrorState error={teaching.error} />;
  if (!branchId) return <ErrorState error={new Error('Choisissez d’abord une branche.')} />;

  const t = teaching.data;
  const canPublish = t && (t.status === 'DRAFT' || t.status === 'ARCHIVED');
  const canReview = t?.status === 'PENDING_APPROVAL' && org.isOrgAdmin;

  // Prédicateurs possibles : moi, et les membres de la branche qui peuvent publier
  const preacherOptions = [
    ...(user ? [{ value: user.id, label: `${fullName(user)} (moi)` }] : []),
    ...(members.data ?? [])
      .filter((m) => PUBLISHER_ROLES.includes(m.role) && m.user.id !== user?.id)
      .map((m) => ({ value: m.user.id, label: fullName(m.user) })),
    ...(t && t.preacherId !== user?.id && !members.data?.some((m) => m.user.id === t.preacherId)
      ? [{ value: t.preacherId, label: fullName(t.preacher) }]
      : []),
  ].filter((o, i, all) => all.findIndex((x) => x.value === o.value) === i);

  // Thèmes actifs, plus ceux déjà rattachés mais désactivés depuis (pour pouvoir les retirer)
  const themeOptions = [
    ...(themes.data ?? []).map((th) => ({ value: th.id, label: th.name })),
    ...(t?.themes ?? [])
      .filter((th) => !themes.data?.some((x) => x.id === th.id))
      .map((th) => ({ value: th.id, label: `${th.name} (désactivé)` })),
  ];

  return (
    <>
      <Anchor component={Link} to={`/o/${org.id}/teachings?branch=${branchId}`} size="sm" mb="sm" display="inline-flex" style={{ alignItems: 'center', gap: 4 }}>
        <IconArrowLeft size={14} /> Enseignements
      </Anchor>
      <PageHeader
        title={isNew ? 'Nouvel enseignement' : t?.title}
        description={branch.data ? `Branche : ${branch.data.name}` : undefined}
        actions={t && <StatusBadge value={teachingStatusLabels[t.status]} />}
      />

      {t?.reviewNote && (
        <Alert color="orange" mb="lg" title="Retour de l’église mère">
          {t.reviewNote}
        </Alert>
      )}
      {t?.status === 'PUBLISHED' && t.publishedAt && new Date(t.publishedAt).getTime() > openedAt && (
        <Alert color="blue" mb="lg">
          Publication programmée le {formatDateTime(t.publishedAt)}.
        </Alert>
      )}

      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Grid>
          <Grid.Col span={{ base: 12, md: 8 }}>
            <Card withBorder radius="lg">
              <Stack>
                <TextInput label="Titre" placeholder="La foi qui déplace les montagnes" {...form.getInputProps('title')} />
                <Textarea label="Description" minRows={4} autosize {...form.getInputProps('description')} />
                <TagsInput label="Versets de référence" placeholder="Jean 3:16 puis Entrée" {...form.getInputProps('bibleReferences')} />
                <Group grow align="flex-start">
                  <Select
                    label="Série ou podcast"
                    placeholder="Aucune"
                    clearable
                    data={(series.data ?? []).map((s) => ({ value: s.id, label: s.title }))}
                    {...form.getInputProps('seriesId')}
                  />
                  <NumberInput label="Épisode n°" min={1} disabled={!form.values.seriesId} {...form.getInputProps('episodeNumber')} />
                </Group>
                <MultiSelect
                  label="Thèmes"
                  description={`Jusqu’à ${MAX_THEMES} thèmes : ils aident les fidèles à trouver ce message selon leur besoin.`}
                  placeholder={form.values.themeIds.length ? undefined : 'Choisir des thèmes'}
                  data={themeOptions}
                  maxValues={MAX_THEMES}
                  searchable
                  clearable
                  nothingFoundMessage="Aucun thème"
                  {...form.getInputProps('themeIds')}
                />
                {isManager && (
                  <Select label="Prédicateur" placeholder="Moi" data={preacherOptions} {...form.getInputProps('preacherId')} />
                )}
              </Stack>
            </Card>
          </Grid.Col>
          <Grid.Col span={{ base: 12, md: 4 }}>
            <Stack>
              <Card withBorder radius="lg">
                <Stack>
                  <MediaUpload
                    branchId={branchId}
                    kind="SERMON"
                    label="Audio ou vidéo de l’enseignement"
                    mediaId={form.values.mediaId}
                    onUploaded={(m) => form.setFieldValue('mediaId', m.id)}
                  />
                  <MediaUpload
                    branchId={branchId}
                    kind="IMAGE"
                    label="Image d’illustration (pochette)"
                    mediaId={form.values.coverId}
                    onUploaded={(m) => form.setFieldValue('coverId', m.id)}
                  />
                  {form.values.coverId ? (
                    <Button variant="subtle" color="gray" size="xs" leftSection={<IconPhotoOff size={14} />} onClick={() => form.setFieldValue('coverId', null)} style={{ alignSelf: 'flex-start' }}>
                      Retirer l’image
                    </Button>
                  ) : (
                    <Text size="xs" c="dimmed">
                      Ajoutez une image pour être plus visible. Elle est recadrée automatiquement en carré et en 16:9.
                    </Text>
                  )}
                </Stack>
              </Card>
              <Card withBorder radius="lg">
                {pendingCoverId ? (
                  <CoverPreview
                    seed={t?.id ?? 'nouveau'}
                    title={form.values.title || 'Titre'}
                    squareUrl={pendingCover.data?.previewUrl}
                    wideUrl={pendingCover.data?.previewUrl}
                    source="teaching"
                    note="aperçu avant enregistrement"
                  />
                ) : t && !(t.coverId && !form.values.coverId) ? (
                  <CoverPreview seed={t.id} title={t.series?.title ?? t.title} squareUrl={t.coverUrl} wideUrl={t.coverWideUrl} source={t.coverSource} />
                ) : (
                  <CoverPreview
                    seed={t?.id ?? 'nouveau'}
                    title={form.values.title || 'Titre'}
                    squareUrl={null}
                    wideUrl={null}
                    source={null}
                    note="enregistrez pour voir l’image de secours (image de la série, miniature de la vidéo ou logo du ministère)"
                  />
                )}
              </Card>
              {t?.stats && (
                <Card withBorder radius="lg">
                  <Title order={5} mb="xs">
                    Audience
                  </Title>
                  <SimpleGrid cols={2} spacing="sm" verticalSpacing="sm">
                    <MiniStat label="Écoutes" value={t.stats.listens} />
                    <MiniStat label="Auditeurs qualifiés" value={t.stats.uniqueListeners ?? 0} />
                    <MiniStat label="J’aime" value={t.stats.likes ?? 0} />
                    <MiniStat label="Partages ouverts" value={t.stats.openedShares ?? 0} />
                  </SimpleGrid>
                  <Text size="sm" c="dimmed" mt="sm">
                    {formatDuration(t.stats.secondsListened)} écoutées au total
                    {t.stats.completionRate !== null && t.stats.completionRate !== undefined
                      ? ` · ${Math.round(t.stats.completionRate * 100)} % écouté jusqu’au bout`
                      : ''}
                  </Text>
                  <Text size="xs" c="dimmed" mt={4}>
                    Auditeur qualifié : au moins 25 % ou 10 min d’écoute. L’équipe de l’église n’est pas comptée.
                  </Text>
                </Card>
              )}
              {t && <CommentsCard teaching={t} orgId={org.id} />}
            </Stack>
          </Grid.Col>
        </Grid>

        <Group justify="space-between" mt="lg">
          <Group>
            {t && t.status !== 'ARCHIVED' && (
              <Button
                variant="subtle"
                color="gray"
                leftSection={<IconArchive size={16} />}
                onClick={() =>
                  modals.openConfirmModal({
                    title: 'Archiver cet enseignement ?',
                    children: <Text size="sm">Il disparaîtra de l’app. Vous pourrez le republier plus tard.</Text>,
                    labels: { confirm: 'Archiver', cancel: 'Annuler' },
                    onConfirm: () => action.mutate({ path: 'archive', success: 'Enseignement archivé.' }),
                  })
                }
              >
                Archiver
              </Button>
            )}
          </Group>
          <Group>
            {t?.status !== 'ARCHIVED' && (
              <Button type="submit" variant={isNew ? 'filled' : 'default'} loading={save.isPending} disabled={!isNew && !form.isDirty()}>
                {isNew ? 'Créer le brouillon' : 'Enregistrer'}
              </Button>
            )}
            {canPublish && (
              <Button leftSection={<IconSend size={16} />} disabled={form.isDirty()} onClick={() => setPublishOpen(true)}>
                Publier
              </Button>
            )}
            {canReview && (
              <>
                <Button color="red" variant="light" leftSection={<IconX size={16} />} onClick={() => setRejectOpen(true)}>
                  Refuser
                </Button>
                <Button color="green" leftSection={<IconCheck size={16} />} loading={action.isPending} onClick={() => action.mutate({ path: 'approve', success: 'Enseignement validé et publié.' })}>
                  Valider
                </Button>
              </>
            )}
          </Group>
        </Group>
        {form.isDirty() && canPublish && (
          <Text size="xs" c="dimmed" ta="right" mt={4}>
            Enregistrez vos modifications avant de publier.
          </Text>
        )}
      </form>

      <PublishModal
        opened={publishOpen}
        onClose={() => setPublishOpen(false)}
        loading={action.isPending}
        onPublish={(scheduledAt) =>
          action.mutate({ path: 'publish', body: scheduledAt ? { scheduledAt } : {}, success: scheduledAt ? 'Publication programmée.' : 'Enseignement publié.' })
        }
      />
      <RejectModal
        opened={rejectOpen}
        onClose={() => setRejectOpen(false)}
        loading={action.isPending}
        onReject={(note) => action.mutate({ path: 'reject', body: { note }, success: 'Enseignement renvoyé au prédicateur.' })}
      />
    </>
  );
}

function PublishModal({ opened, onClose, onPublish, loading }: { opened: boolean; onClose: () => void; onPublish: (scheduledAt?: string) => void; loading: boolean }) {
  const [when, setWhen] = useState<'now' | 'later'>('now');
  const [date, setDate] = useState('');
  const [error, setError] = useState<string | null>(null);

  const confirm = () => {
    if (when === 'now') return onPublish();
    const scheduled = new Date(date);
    if (Number.isNaN(scheduled.getTime()) || scheduled.getTime() <= Date.now()) {
      setError('Choisissez une date dans le futur.');
      return;
    }
    onPublish(scheduled.toISOString());
  };
  return (
    <Modal opened={opened} onClose={onClose} title="Publier l’enseignement">
      <Stack>
        <Radio.Group value={when} onChange={(v) => setWhen(v as 'now' | 'later')}>
          <Stack gap="xs">
            <Radio value="now" label="Maintenant" />
            <Radio value="later" label="À une date précise" />
          </Stack>
        </Radio.Group>
        {when === 'later' && (
          <TextInput
            type="datetime-local"
            label="Date et heure"
            value={date}
            error={error}
            onChange={(e) => {
              setDate(e.currentTarget.value);
              setError(null);
            }}
          />
        )}
        <Button loading={loading} disabled={when === 'later' && !date} onClick={confirm}>
          Confirmer
        </Button>
      </Stack>
    </Modal>
  );
}

function RejectModal({ opened, onClose, onReject, loading }: { opened: boolean; onClose: () => void; onReject: (note: string) => void; loading: boolean }) {
  const [note, setNote] = useState('');
  return (
    <Modal opened={opened} onClose={onClose} title="Refuser l’enseignement">
      <Stack>
        <Textarea label="Motif transmis au prédicateur" minRows={3} value={note} onChange={(e) => setNote(e.currentTarget.value)} />
        <Button color="red" loading={loading} disabled={note.trim().length < 3} onClick={() => onReject(note.trim())}>
          Renvoyer en brouillon
        </Button>
      </Stack>
    </Modal>
  );
}

/** Commentaires des fidèles : activation, nombre et accès à la modération. */
function CommentsCard({ teaching: t, orgId }: { teaching: Teaching; orgId: string }) {
  const queryClient = useQueryClient();
  const toggle = useMutation({
    mutationFn: (commentsEnabled: boolean) => api.patch<Teaching>(`/teachings/${t.id}`, { commentsEnabled }),
    onSuccess: async (updated) => {
      notifySuccess(updated.commentsEnabled ? 'Commentaires autorisés.' : 'Commentaires désactivés.');
      await queryClient.invalidateQueries({ queryKey: ['teachings', t.id] });
    },
    onError: notifyError,
  });
  const archived = t.status === 'ARCHIVED';
  return (
    <Card withBorder radius="lg">
      <Group justify="space-between" mb="xs">
        <Title order={5}>Commentaires</Title>
        <Text size="sm" c="dimmed">
          {(t.commentCount ?? 0).toLocaleString('fr-FR')} visible{(t.commentCount ?? 0) > 1 ? 's' : ''}
        </Text>
      </Group>
      <Switch
        label="Autoriser les commentaires"
        description={
          t.commentsEnabled
            ? 'Les fidèles connectés peuvent commenter et répondre dans l’app.'
            : 'Les commentaires sont masqués dans l’app ; ils réapparaîtront si vous les réactivez.'
        }
        checked={t.commentsEnabled}
        disabled={toggle.isPending || archived}
        onChange={(e) => toggle.mutate(e.currentTarget.checked)}
      />
      {t.stats?.comments !== undefined && (
        <Text size="xs" c="dimmed" mt="sm">
          {t.stats.comments.toLocaleString('fr-FR')} commentaire(s) de fidèles depuis la publication (hors équipe).
        </Text>
      )}
      <Button
        component={Link}
        to={`/o/${orgId}/comments?teaching=${t.id}`}
        variant="light"
        size="xs"
        mt="md"
        leftSection={<IconMessageCircle size={14} />}
      >
        Modérer les commentaires
      </Button>
    </Card>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <Text size="lg" fw={700}>
        {value.toLocaleString('fr-FR')}
      </Text>
      <Text size="xs" c="dimmed">
        {label}
      </Text>
    </div>
  );
}
