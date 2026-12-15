import { Button, Card, Group, Stack, Text, ThemeIcon } from '@mantine/core';
import { modals } from '@mantine/modals';
import { IconMicrophone, IconPlayerPlay, IconPlaylist, IconTrash } from '@tabler/icons-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSeriesDrafts } from './drafts';
import { useTeachingDrafts } from '../teaching-form/drafts';
import { api } from '@/api/client';
import type { SeriesDraftSummary } from '@/api/types';
import { formatShortDate } from '@/utils/format';
import { notifyError, notifySuccess } from '@/utils/notify';
import { clearLocalDraft, readLocalDraft } from './useSeriesBatch';


const episodes = (n: number) => (n === 0 ? 'aucun épisode pour l’instant' : n === 1 ? '1 épisode' : `${n} épisodes`);

/**
 * « Brouillons en cours » : envois de séries commencés et pas encore envoyés, avec
 * « Reprendre » et « Recommencer » (suppression confirmée), et — si `onResumeTeaching` est
 * fourni — mes messages seuls en préparation. Rien n'est affiché s'il n'y en a pas.
 */
export function DraftResumeBanner({
  orgId,
  onResume,
  onResumeTeaching,
  title = 'Vous avez un envoi en cours',
}: {
  orgId: string;
  onResume: (seriesId: string) => void;
  /** Reprendre un message seul (ou un épisode) commencé dans le formulaire « Nouvel enseignement » */
  onResumeTeaching?: (teachingId: string) => void;
  title?: string;
}) {
  const queryClient = useQueryClient();
  const drafts = useSeriesDrafts(orgId);
  const teachingDrafts = useTeachingDrafts(orgId);
  const singles = onResumeTeaching ? (teachingDrafts.data ?? []) : [];
  const discard = useMutation({
    mutationFn: (d: SeriesDraftSummary) => api.delete<{ deletedEpisodes: number; deletedSeries: boolean }>(`/series/${d.seriesId}/draft`),
    onSuccess: async (_r, d) => {
      if (readLocalDraft(orgId)?.series.seriesId === d.seriesId) clearLocalDraft(orgId);
      notifySuccess('Brouillon supprimé. Les fichiers envoyés restent dans votre médiathèque.');
      await queryClient.invalidateQueries({ queryKey: ['organizations', orgId] });
    },
    onError: notifyError,
  });

  if (!drafts.data?.length && !singles.length) return null;

  const confirmDiscard = (d: SeriesDraftSummary) =>
    modals.openConfirmModal({
      title: `Recommencer à zéro ?`,
      children: (
        <Text size="sm">
          Le brouillon de « {d.seriesTitle} » ({episodes(d.episodeCount)}) sera supprimé
          {d.createdSeries ? ', ainsi que la série si elle est encore vide' : ''}. Les fichiers déjà envoyés restent dans votre médiathèque.
        </Text>
      ),
      labels: { confirm: 'Supprimer le brouillon', cancel: 'Garder le brouillon' },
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
          <Text fw={700}>{title}</Text>
          <Text size="sm" c="dimmed">
            Reprenez là où vous vous êtes arrêté : les fichiers déjà envoyés n’ont pas à être renvoyés.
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
                  {d.series ? `${d.series.type === 'PODCAST' ? 'Épisode du podcast' : 'Épisode de la série'} « ${d.series.title} »` : 'Message'} : « {d.title} »
                </Text>
                <Text size="sm" c="dimmed">
                  {d.media ? (d.media.kind === 'VIDEO' ? 'vidéo' : 'audio') : 'fichier à ajouter'} · {d.branch.name} · enregistré {formatShortDate(d.updatedAt)}
                  {d.reviewNote ? ' · à corriger' : ''}
                </Text>
              </div>
            </Group>
            <Button leftSection={<IconPlayerPlay size={16} />} onClick={() => onResumeTeaching?.(d.id)}>
              Reprendre
            </Button>
          </Group>
        ))}
        {(drafts.data ?? []).map((d) => (
          <Group key={d.id} justify="space-between" wrap="wrap" gap="sm" p="sm" style={{ background: 'var(--app-bg)', borderRadius: 14 }}>
            <div style={{ minWidth: 0 }}>
              <Text fw={600} truncate>
                {d.seriesType === 'PODCAST' ? 'Podcast' : 'Série'} « {d.seriesTitle} »
              </Text>
              <Text size="sm" c="dimmed">
                {episodes(d.episodeCount)} · {d.branch.name} · enregistré {formatShortDate(d.updatedAt)}
              </Text>
            </div>
            <Group gap="xs">
              <Button variant="subtle" color="gray" leftSection={<IconTrash size={16} />} onClick={() => confirmDiscard(d)} loading={discard.isPending && discard.variables?.id === d.id}>
                Recommencer
              </Button>
              <Button leftSection={<IconPlayerPlay size={16} />} onClick={() => onResume(d.seriesId)}>
                Reprendre le brouillon
              </Button>
            </Group>
          </Group>
        ))}
      </Stack>
    </Card>
  );
}
