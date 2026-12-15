import { Button, Card, Group, Stack, Text, ThemeIcon } from '@mantine/core';
import { modals } from '@mantine/modals';
import { IconMicrophone, IconPlayerPlay, IconPlaylist, IconTrash } from '@tabler/icons-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSeriesDrafts } from './drafts';
import { useTeachingDrafts } from '../teaching-form/drafts';
import { api } from '@/api/client';
import type { SeriesDraftSummary } from '@/api/types';
import { t as translate, useT } from '@/i18n';
import { formatShortDate } from '@/utils/format';
import { notifyError, notifySuccess } from '@/utils/notify';
import { clearLocalDraft, readLocalDraft } from './useSeriesBatch';


const episodes = (n: number) => translate('seriesBatch.drafts.episodes', { count: n });

/**
 * « Brouillons en cours » : envois de séries commencés et pas encore envoyés, avec
 * « Reprendre » et « Recommencer » (suppression confirmée), et — si `onResumeTeaching` est
 * fourni — mes messages seuls en préparation. Rien n'est affiché s'il n'y en a pas.
 */
export function DraftResumeBanner({
  orgId,
  onResume,
  onResumeTeaching,
  title,
}: {
  orgId: string;
  onResume: (seriesId: string) => void;
  /** Reprendre un message seul (ou un épisode) commencé dans le formulaire « Nouvel enseignement » */
  onResumeTeaching?: (teachingId: string) => void;
  title?: string;
}) {
  const queryClient = useQueryClient();
  const { t } = useT();
  const drafts = useSeriesDrafts(orgId);
  const teachingDrafts = useTeachingDrafts(orgId);
  const singles = onResumeTeaching ? (teachingDrafts.data ?? []) : [];
  const discard = useMutation({
    mutationFn: (d: SeriesDraftSummary) => api.delete<{ deletedEpisodes: number; deletedSeries: boolean }>(`/series/${d.seriesId}/draft`),
    onSuccess: async (_r, d) => {
      if (readLocalDraft(orgId)?.series.seriesId === d.seriesId) clearLocalDraft(orgId);
      notifySuccess(t('seriesBatch.drafts.deleted'));
      await queryClient.invalidateQueries({ queryKey: ['organizations', orgId] });
    },
    onError: notifyError,
  });

  if (!drafts.data?.length && !singles.length) return null;

  const confirmDiscard = (d: SeriesDraftSummary) =>
    modals.openConfirmModal({
      title: t('seriesBatch.drafts.restartTitle'),
      children: (
        <Text size="sm">
          {t(d.createdSeries ? 'seriesBatch.drafts.restartTextWithSeries' : 'seriesBatch.drafts.restartText', {
            title: d.seriesTitle,
            episodes: episodes(d.episodeCount),
          })}
        </Text>
      ),
      labels: { confirm: t('seriesBatch.drafts.confirmDelete'), cancel: t('seriesBatch.drafts.keep') },
      confirmProps: { color: 'red' },
      onConfirm: () => discard.mutate(d),
    });

  return (
    <Card radius="xl" p="lg" mb="lg" withBorder style={{ borderColor: 'var(--app-accent)', background: 'var(--app-accent-soft)' }}>
      <Group gap="sm" mb="sm" wrap="nowrap">
        <ThemeIcon radius="xl" size={40} variant="white">
          <IconPlaylist size={22} />
        </ThemeIcon>
        <div>
          <Text fw={700}>{title ?? t('seriesBatch.drafts.defaultTitle')}</Text>
          <Text size="sm" c="dimmed">
            {t('seriesBatch.drafts.intro')}
          </Text>
        </div>
      </Group>
      <Stack gap="xs">
        {singles.map((d) => (
          <Group key={d.id} justify="space-between" wrap="wrap" gap="sm" p="sm" style={{ background: 'var(--app-bg)', borderRadius: 14 }}>
            <Group gap="sm" wrap="nowrap" style={{ minWidth: 0, flex: 1 }}>
              <IconMicrophone size={20} color="var(--app-accent-text)" style={{ flexShrink: 0 }} />
              <div style={{ minWidth: 0 }}>
                <Text fw={600} truncate>
                  {t('seriesBatch.drafts.singleLine', {
                    context: d.series
                      ? t(d.series.type === 'PODCAST' ? 'seriesBatch.drafts.podcastEpisode' : 'seriesBatch.drafts.seriesEpisode', { title: d.series.title })
                      : t('seriesBatch.drafts.message'),
                    title: d.title,
                  })}
                </Text>
                <Text size="sm" c="dimmed">
                  {d.media ? t(d.media.kind === 'VIDEO' ? 'seriesBatch.drafts.video' : 'seriesBatch.drafts.audio') : t('seriesBatch.drafts.fileToAdd')} · {d.branch.name} ·{' '}
                  {t('seriesBatch.drafts.saved', { date: formatShortDate(d.updatedAt) })}
                  {d.reviewNote ? ` · ${t('seriesBatch.drafts.toFix')}` : ''}
                </Text>
              </div>
            </Group>
            <Button leftSection={<IconPlayerPlay size={16} />} onClick={() => onResumeTeaching?.(d.id)}>
              {t('seriesBatch.drafts.resume')}
            </Button>
          </Group>
        ))}
        {(drafts.data ?? []).map((d) => (
          <Group key={d.id} justify="space-between" wrap="wrap" gap="sm" p="sm" style={{ background: 'var(--app-bg)', borderRadius: 14 }}>
            <div style={{ minWidth: 0 }}>
              <Text fw={600} truncate>
                {t('seriesBatch.kindTitle', { kind: d.seriesType === 'PODCAST' ? t('labels.seriesType.PODCAST') : t('seriesBatch.series'), title: d.seriesTitle })}
              </Text>
              <Text size="sm" c="dimmed">
                {episodes(d.episodeCount)} · {d.branch.name} · {t('seriesBatch.drafts.saved', { date: formatShortDate(d.updatedAt) })}
              </Text>
            </div>
            <Group gap="xs">
              <Button variant="subtle" color="gray" leftSection={<IconTrash size={16} />} onClick={() => confirmDiscard(d)} loading={discard.isPending && discard.variables?.id === d.id}>
                {t('seriesBatch.drafts.restart')}
              </Button>
              <Button leftSection={<IconPlayerPlay size={16} />} onClick={() => onResume(d.seriesId)}>
                {t('seriesBatch.drafts.resumeDraft')}
              </Button>
            </Group>
          </Group>
        ))}
      </Stack>
    </Card>
  );
}
