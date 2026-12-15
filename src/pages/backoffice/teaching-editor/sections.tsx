import { Button, Card, Group, SimpleGrid, Stack, Text, Title } from '@mantine/core';
import type { UseFormReturnType } from '@mantine/form';
import { IconAlertCircle, IconCheck, IconCloudUpload, IconMessageCircle, IconPhotoOff } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { api } from '@/api/client';
import type { Media, Teaching } from '@/api/types';
import { CoverPreview } from '@/components/CoverPreview';
import { MediaUploader } from '@/components/MediaUploader';
import { formatDuration, formatNumber, formatPercent } from '@/utils/format';
import dayjs from 'dayjs';
import type { SaveState, TeachingForm } from './useTeachingEditor';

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

/** Commentaires des fidèles : état (réglé dans « Informations »), nombre et accès à la modération. */
export function CommentsCard({ teaching: t, orgId }: { teaching: Teaching; orgId: string }) {
  return (
    <Card radius="xl">
      <Group justify="space-between" mb="xs">
        <Title order={4}>Commentaires</Title>
        <Text size="sm" c="dimmed">
          {formatNumber(t.commentCount ?? 0)} visible{(t.commentCount ?? 0) > 1 ? 's' : ''}
        </Text>
      </Group>
      <Text size="sm" c="dimmed">
        {t.commentsEnabled
          ? 'Les fidèles connectés peuvent commenter et répondre dans l’app.'
          : 'Les commentaires sont masqués dans l’app ; ils réapparaîtront si vous les réactivez.'}{' '}
        Réglage dans « Informations ».
      </Text>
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
