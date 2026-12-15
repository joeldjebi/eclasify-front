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
import { useT } from '@/i18n';
import { formatDuration, formatNumber, formatPercent, timeFormat } from '@/utils/format';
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
  const { t } = useT();
  const item = teaching;
  return (
    <Stack gap="lg">
      <MediaUploader branchId={branchId} kind="IMAGE" mediaId={form.values.coverId} onUploaded={(m) => form.setFieldValue('coverId', m.id)} compact />
      {form.values.coverId && (
        <Button variant="subtle" color="gray" leftSection={<IconPhotoOff size={18} />} onClick={() => form.setFieldValue('coverId', null)} style={{ alignSelf: 'flex-start' }}>
          {t('series.removeImage')}
        </Button>
      )}
      {pendingCoverId ? (
        <CoverPreview
          seed={item?.id ?? 'nouveau'}
          title={form.values.title || t('series.colTitle')}
          squareUrl={pendingCover.data?.previewUrl}
          wideUrl={pendingCover.data?.previewUrl}
          source="teaching"
          note={t('series.previewBeforeSave')}
        />
      ) : item && !(item.coverId && !form.values.coverId) ? (
        <CoverPreview seed={item.id} title={item.series?.title ?? item.title} squareUrl={item.coverUrl} wideUrl={item.coverWideUrl} source={item.coverSource} />
      ) : (
        <CoverPreview seed={item?.id ?? 'nouveau'} title={form.values.title || t('series.colTitle')} squareUrl={null} wideUrl={null} source={null} />
      )}
      <Text size="sm" c="dimmed">
        {t('teachingEdit.image.fallbackHelp')}
      </Text>
    </Stack>
  );
}

/** « Enregistré ✓ », « Enregistrement… », « Modifications non enregistrées ». */
export function SaveIndicator({ state, savedAt, dirty, autosave }: { state: SaveState; savedAt: Date | null; dirty: boolean; autosave: boolean }) {
  const { t } = useT();
  if (state === 'saving')
    return (
      <Group gap={6} c="dimmed">
        <IconCloudUpload size={16} />
        <Text size="sm">{t('teachingEdit.save.saving')}</Text>
      </Group>
    );
  if (state === 'error')
    return (
      <Group gap={6} c="red.7">
        <IconAlertCircle size={16} />
        <Text size="sm">{t('teachingEdit.save.error')}</Text>
      </Group>
    );
  if (dirty)
    return (
      <Text size="sm" c="orange.8">
        {autosave ? t('teachingEdit.save.autosaveSoon') : t('teachingEdit.save.unsaved')}
      </Text>
    );
  if (savedAt)
    return (
      <Group gap={6} c="green.8">
        <IconCheck size={16} />
        <Text size="sm">{t('teachingEdit.save.savedAt', { time: dayjs(savedAt).format(timeFormat()) })}</Text>
      </Group>
    );
  return null;
}

// ── Cartes secondaires (fiche existante) ──────

export function StatsCard({ teaching: item, orgId }: { teaching: Teaching; orgId: string }) {
  const { t } = useT();
  if (!item.stats) return null;
  const s = item.stats;
  return (
    <Card radius="xl">
      <Group justify="space-between" mb="sm">
        <Title order={4}>{t('nav.audience')}</Title>
        <Button component={Link} to={`/o/${orgId}/audience?q=${encodeURIComponent(item.title)}`} variant="subtle" size="xs">
          {t('teachingEdit.stats.details')}
        </Button>
      </Group>
      <SimpleGrid cols={2} spacing="sm" verticalSpacing="sm">
        <MiniStat label={t('teachingEdit.stats.listens')} value={s.listens} />
        <MiniStat label={t('teachingEdit.stats.qualified')} value={s.uniqueListeners ?? 0} />
        <MiniStat label={t('teachingEdit.stats.likes')} value={s.likes ?? 0} />
        <MiniStat label={t('teachingEdit.stats.shares')} value={s.openedShares ?? 0} />
      </SimpleGrid>
      <Text size="sm" c="dimmed" mt="sm">
        {t('teachingEdit.stats.totalListened', { duration: formatDuration(s.secondsListened) })}
        {s.completionRate !== null && s.completionRate !== undefined ? ` · ${t('teachingEdit.stats.completion', { percent: formatPercent(s.completionRate) })}` : ''}
      </Text>
      <Text size="xs" c="dimmed" mt={4}>
        {t('teachingEdit.stats.qualifiedHelp')}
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
export function CommentsCard({ teaching: item, orgId }: { teaching: Teaching; orgId: string }) {
  const { t } = useT();
  return (
    <Card radius="xl">
      <Group justify="space-between" mb="xs">
        <Title order={4}>{t('nav.comments')}</Title>
        <Text size="sm" c="dimmed">
          {t('teachingEdit.comments.visible', { count: item.commentCount ?? 0 })}
        </Text>
      </Group>
      <Text size="sm" c="dimmed">
        {item.commentsEnabled ? t('teachingEdit.comments.enabled') : t('teachingEdit.comments.disabled')}{' '}
        {t('teachingEdit.comments.settingHint')}
      </Text>
      {item.stats?.comments !== undefined && (
        <Text size="xs" c="dimmed" mt="sm">
          {t('teachingEdit.comments.sincePublication', { count: item.stats.comments })}
        </Text>
      )}
      <Button component={Link} to={`/o/${orgId}/comments?teaching=${item.id}`} variant="light" mt="md" leftSection={<IconMessageCircle size={16} />}>
        {t('teachingEdit.comments.moderate')}
      </Button>
    </Card>
  );
}
