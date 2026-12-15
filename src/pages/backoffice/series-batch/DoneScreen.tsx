import { Button, Card, Group, Loader, Stack, Text, ThemeIcon, Title } from '@mantine/core';
import { IconAlertTriangle, IconCircleCheck, IconHourglassHigh, IconList, IconPlaylist, IconPlus } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { api } from '@/api/client';
import type { Media, SeriesDraftPublishResult } from '@/api/types';
import { formatPlanned } from './schedule';

/** Écran de fin : « 8 épisodes envoyés », état de préparation des fichiers et liens utiles. */
export function DoneScreen({ result, base, branchId, tz, onAgain }: { result: SeriesDraftPublishResult; base: string; branchId: string | null; tz: string; onAgain: () => void }) {
  const n = result.count;
  const pending = result.status === 'PENDING_APPROVAL';
  const headline = `${n} épisode${n > 1 ? 's' : ''} ${pending ? `envoyé${n > 1 ? 's' : ''} pour validation` : `envoyé${n > 1 ? 's' : ''}`}`;
  const sub = pending
    ? 'Votre responsable les a reçus : ils apparaîtront dans l’application dès qu’il les aura validés.'
    : result.scheduledCount === n
      ? 'Tous les épisodes sont programmés : ils apparaîtront automatiquement aux dates prévues.'
      : result.scheduledCount > 0
        ? `${n - result.scheduledCount} publié${n - result.scheduledCount > 1 ? 's' : ''} maintenant, ${result.scheduledCount} programmé${result.scheduledCount > 1 ? 's' : ''}.`
        : 'Ils apparaissent dans l’application dès que leur préparation est terminée.';

  return (
    <Card radius="xl" p={{ base: 'lg', sm: 'xl' }}>
      <Stack align="center" ta="center" gap="xs" mb="lg">
        <ThemeIcon size={72} radius="xl" color="green" variant="light">
          <IconCircleCheck size={44} stroke={1.5} />
        </ThemeIcon>
        <Title order={2}>{headline}</Title>
        <Text c="dimmed" maw={520}>
          {result.seriesType === 'PODCAST' ? 'Podcast' : 'Série'} « {result.seriesTitle} ». {sub}
        </Text>
      </Stack>

      <Stack gap="xs" mb="xl" aria-label="Préparation des fichiers">
        {result.episodes.map((e) => (
          <Group key={e.id} justify="space-between" wrap="nowrap" gap="sm" p="sm" style={{ border: '1px solid var(--app-border)', borderRadius: 14 }}>
            <div style={{ minWidth: 0 }}>
              <Text fw={600} truncate>
                {e.episodeNumber ? `${e.episodeNumber}. ` : ''}
                {e.title}
              </Text>
              {e.scheduledAt && (
                <Text size="sm" c="dimmed">
                  {formatPlanned(e.scheduledAt, tz)}
                </Text>
              )}
            </div>
            {e.media && <MediaState mediaId={e.media.id} initial={e.media.status} />}
          </Group>
        ))}
      </Stack>

      <Group justify="center" gap="sm" wrap="wrap">
        <Button component={Link} to={`${base}/series`} size="md" leftSection={<IconPlaylist size={18} />}>
          Voir la série
        </Button>
        <Button component={Link} to={`${base}/teachings${branchId ? `?branch=${branchId}&series=${result.seriesId}` : ''}`} size="md" variant="default" leftSection={<IconList size={18} />}>
          Voir dans la liste des enseignements
        </Button>
        <Button size="md" variant="subtle" leftSection={<IconPlus size={18} />} onClick={onAgain}>
          Envoyer une autre série
        </Button>
      </Group>
    </Card>
  );
}

/** État de préparation d'un fichier, suivi toutes les 4 s tant qu'il est en cours. */
function MediaState({ mediaId, initial }: { mediaId: string; initial: Media['status'] }) {
  const media = useQuery({
    queryKey: ['media', mediaId],
    queryFn: () => api.get<Media>(`/media/${mediaId}`),
    refetchInterval: (q) => {
      const s = q.state.data?.status ?? initial;
      return s === 'PROCESSING' || s === 'UPLOADED' ? 4000 : false;
    },
  });
  const status = media.data?.status ?? initial;
  if (status === 'READY')
    return (
      <Group gap={6} c="green.8" wrap="nowrap">
        <IconCircleCheck size={18} />
        <Text size="sm">Prêt</Text>
      </Group>
    );
  if (status === 'FAILED')
    return (
      <Group gap={6} c="orange.8" wrap="nowrap">
        <IconAlertTriangle size={18} />
        <Text size="sm">Fichier illisible : remplacez-le depuis sa fiche</Text>
      </Group>
    );
  return (
    <Group gap={6} c="blue.7" wrap="nowrap">
      {media.isFetching ? <Loader size={14} /> : <IconHourglassHigh size={18} />}
      <Text size="sm">En préparation…</Text>
    </Group>
  );
}
