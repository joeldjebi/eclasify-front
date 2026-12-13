import { Button, Card, Group, Select, SimpleGrid, Stack, Switch, Text, Textarea, TextInput, Title } from '@mantine/core';
import type { UseFormReturnType } from '@mantine/form';
import { IconAlertCircle, IconCheck, IconCloudUpload, IconMessageCircle, IconPhotoOff } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { api } from '@/api/client';
import type { Media, PublicTheme, Series, Teaching } from '@/api/types';
import { CoverPreview } from '@/components/CoverPreview';
import { MediaUploader } from '@/components/MediaUploader';
import { formatDuration, formatNumber, formatPercent } from '@/utils/format';
import { notifyError, notifySuccess } from '@/utils/notify';
import dayjs from 'dayjs';
import { BibleReferencesField, SeriesField, ThemeChipsField } from './fields';
import type { SaveState, TeachingForm } from './useTeachingEditor';
import { MAX_THEMES } from './useTeachingEditor';

type Form = UseFormReturnType<TeachingForm>;

/** Carte de section avec un grand titre et une phrase d'explication. */
export function EditorCard({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <Card radius="xl" p={{ base: 'md', sm: 'xl' }}>
      <Stack gap={4} mb="lg">
        <Title order={3}>{title}</Title>
        {description && (
          <Text c="dimmed" size="sm">
            {description}
          </Text>
        )}
      </Stack>
      {children}
    </Card>
  );
}

// ── 1. Le message (audio ou vidéo) ─────────────

export function MessageSection({ form, branchId }: { form: Form; branchId: string }) {
  return (
    <MediaUploader
      branchId={branchId}
      kind="SERMON"
      mediaId={form.values.mediaId}
      onUploaded={(m) => form.setFieldValue('mediaId', m.id)}
    />
  );
}

// ── 2. Informations ───────────────────────────

export function InfoSection({
  form,
  branchId,
  series,
  themes,
  isManager,
  preacherOptions,
  extraThemes = [],
}: {
  form: Form;
  branchId: string;
  series: Series[];
  themes: PublicTheme[];
  isManager: boolean;
  preacherOptions: { value: string; label: string }[];
  /** Thèmes déjà rattachés mais désactivés depuis (pour pouvoir les retirer) */
  extraThemes?: { id: string; name: string; iconKey: string }[];
}) {
  return (
    <Stack gap="xl">
      <TextInput
        label="Titre du message"
        description="Le titre que les fidèles verront dans l’application."
        placeholder="Ex : La foi qui déplace les montagnes"
        withAsterisk
        size="md"
        maxLength={150}
        {...form.getInputProps('title')}
      />
      {isManager ? (
        <Select
          label="Prédicateur"
          description="La personne qui a prêché ce message."
          data={preacherOptions}
          size="md"
          allowDeselect={false}
          {...form.getInputProps('preacherId')}
          value={form.values.preacherId ?? preacherOptions[0]?.value ?? null}
        />
      ) : (
        <div>
          <Text fw={600}>Prédicateur</Text>
          <Text size="sm" c="dimmed">
            {preacherOptions.find((o) => o.value === form.values.preacherId)?.label ?? preacherOptions[0]?.label ?? 'Vous'}
          </Text>
        </div>
      )}
      <Textarea
        label="Courte présentation"
        description="Facultatif. Deux ou trois phrases pour donner envie d’écouter."
        placeholder="Ex : Dans ce message, le pasteur nous montre comment garder la foi dans l’épreuve."
        autosize
        minRows={3}
        maxRows={8}
        size="md"
        maxLength={2000}
        {...form.getInputProps('description')}
      />
      <BibleReferencesField value={form.values.bibleReferences} onChange={(v) => form.setFieldValue('bibleReferences', v)} />
      <ThemeChipsField
        themes={[...themes, ...extraThemes]}
        value={form.values.themeIds}
        onChange={(v) => form.setFieldValue('themeIds', v)}
        max={MAX_THEMES}
      />
      <SeriesField
        branchId={branchId}
        series={series}
        canCreate={isManager}
        seriesId={form.values.seriesId}
        episodeNumber={form.values.episodeNumber}
        onSeriesChange={(v) => form.setFieldValue('seriesId', v)}
        onEpisodeChange={(v) => form.setFieldValue('episodeNumber', v)}
      />
    </Stack>
  );
}

// ── 3. Image ──────────────────────────────────

export function ImageSection({ form, branchId, teaching }: { form: Form; branchId: string; teaching?: Teaching }) {
  // Image tout juste envoyée (pas encore enregistrée) : aperçu à partir de l'original
  const pendingCoverId = form.values.coverId && form.values.coverId !== teaching?.coverId ? form.values.coverId : null;
  const pendingCover = useQuery({
    queryKey: ['media', pendingCoverId],
    queryFn: () => api.get<Media>(`/media/${pendingCoverId}`),
    enabled: Boolean(pendingCoverId),
  });
  const t = teaching;
  return (
    <Stack gap="lg">
      <MediaUploader branchId={branchId} kind="IMAGE" mediaId={form.values.coverId} onUploaded={(m) => form.setFieldValue('coverId', m.id)} compact />
      {form.values.coverId && (
        <Button variant="subtle" color="gray" leftSection={<IconPhotoOff size={18} />} onClick={() => form.setFieldValue('coverId', null)} style={{ alignSelf: 'flex-start' }}>
          Retirer l’image
        </Button>
      )}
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
        <CoverPreview seed={t?.id ?? 'nouveau'} title={form.values.title || 'Titre'} squareUrl={null} wideUrl={null} source={null} />
      )}
      <Text size="sm" c="dimmed">
        Pas d’image ? Pas de souci : on utilisera automatiquement l’image de la série, sinon une image tirée de la vidéo, sinon le logo de
        votre ministère, sinon une couverture de couleur avec le titre.
      </Text>
    </Stack>
  );
}

/** « Enregistré ✓ », « Enregistrement… », « Modifications non enregistrées ». */
export function SaveIndicator({ state, savedAt, dirty, autosave }: { state: SaveState; savedAt: Date | null; dirty: boolean; autosave: boolean }) {
  if (state === 'saving')
    return (
      <Group gap={6} c="dimmed">
        <IconCloudUpload size={16} />
        <Text size="sm">Enregistrement…</Text>
      </Group>
    );
  if (state === 'error')
    return (
      <Group gap={6} c="red.7">
        <IconAlertCircle size={16} />
        <Text size="sm">Non enregistré : vérifiez votre connexion</Text>
      </Group>
    );
  if (dirty)
    return (
      <Text size="sm" c="orange.8">
        {autosave ? 'Enregistrement automatique dans un instant…' : 'Modifications non enregistrées'}
      </Text>
    );
  if (savedAt)
    return (
      <Group gap={6} c="green.8">
        <IconCheck size={16} />
        <Text size="sm">Enregistré à {dayjs(savedAt).format('HH:mm')}</Text>
      </Group>
    );
  return null;
}

// ── Cartes secondaires (fiche existante) ──────

export function StatsCard({ teaching: t, orgId }: { teaching: Teaching; orgId: string }) {
  if (!t.stats) return null;
  const s = t.stats;
  return (
    <Card radius="xl">
      <Group justify="space-between" mb="sm">
        <Title order={4}>Audience</Title>
        <Button component={Link} to={`/o/${orgId}/audience?q=${encodeURIComponent(t.title)}`} variant="subtle" size="xs">
          Détails
        </Button>
      </Group>
      <SimpleGrid cols={2} spacing="sm" verticalSpacing="sm">
        <MiniStat label="Écoutes" value={s.listens} />
        <MiniStat label="Auditeurs qualifiés" value={s.uniqueListeners ?? 0} />
        <MiniStat label="J’aime" value={s.likes ?? 0} />
        <MiniStat label="Partages ouverts" value={s.openedShares ?? 0} />
      </SimpleGrid>
      <Text size="sm" c="dimmed" mt="sm">
        {formatDuration(s.secondsListened)} écoutées au total
        {s.completionRate !== null && s.completionRate !== undefined ? ` · ${formatPercent(s.completionRate)} écouté jusqu’au bout` : ''}
      </Text>
      <Text size="xs" c="dimmed" mt={4}>
        Auditeur qualifié : au moins 25 % ou 10 min d’écoute. L’équipe de l’église n’est pas comptée.
      </Text>
    </Card>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <Text size="lg" fw={700}>
        {formatNumber(value)}
      </Text>
      <Text size="xs" c="dimmed">
        {label}
      </Text>
    </div>
  );
}

/** Commentaires des fidèles : activation, nombre et accès à la modération. */
export function CommentsCard({ teaching: t, orgId }: { teaching: Teaching; orgId: string }) {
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
    <Card radius="xl">
      <Group justify="space-between" mb="xs">
        <Title order={4}>Commentaires</Title>
        <Text size="sm" c="dimmed">
          {formatNumber(t.commentCount ?? 0)} visible{(t.commentCount ?? 0) > 1 ? 's' : ''}
        </Text>
      </Group>
      <Switch
        size="md"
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
          {formatNumber(t.stats.comments)} commentaire(s) de fidèles depuis la publication (hors équipe).
        </Text>
      )}
      <Button component={Link} to={`/o/${orgId}/comments?teaching=${t.id}`} variant="light" mt="md" leftSection={<IconMessageCircle size={16} />}>
        Modérer les commentaires
      </Button>
    </Card>
  );
}
