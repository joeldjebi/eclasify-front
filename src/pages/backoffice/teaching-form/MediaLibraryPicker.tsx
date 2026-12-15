import { Badge, Box, Button, Group, Modal, SegmentedControl, Skeleton, Stack, Text, TextInput, UnstyledButton } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { IconMovie, IconMusic, IconSearch } from '@tabler/icons-react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/api/client';
import type { LibraryMedia, MediaLibraryPage } from '@/api/types';
import { ErrorState } from '@/components/LoadingState';
import { formatBytes, formatDuration, formatShortDate } from '@/utils/format';
import classes from './form.module.css';

const PAGE = 12;

/**
 * « Choisir dans la médiathèque » : un audio ou une vidéo déjà envoyé (par exemple par un
 * collègue), sans le renvoyer. Les fichiers illisibles ne sont pas proposés.
 */
export function MediaLibraryPicker({
  orgId,
  opened,
  onClose,
  onPick,
  currentId,
}: {
  orgId: string;
  opened: boolean;
  onClose: () => void;
  onPick: (m: LibraryMedia) => void;
  currentId: string | null;
}) {
  const [kind, setKind] = useState<'AUDIO' | 'VIDEO'>('AUDIO');
  const [search, setSearch] = useState('');
  const [debounced] = useDebouncedValue(search, 300);
  const [limit, setLimit] = useState(PAGE);

  const query = useQuery({
    queryKey: ['organizations', orgId, 'media', 'picker', kind, debounced, limit],
    queryFn: () =>
      api.get<MediaLibraryPage>(`/organizations/${orgId}/media`, {
        kind,
        search: debounced.trim() || undefined,
        sort: 'createdAt',
        order: 'desc',
        limit,
      }),
    enabled: opened,
    placeholderData: keepPreviousData,
  });
  const items = (query.data?.items ?? []).filter((m) => m.status !== 'FAILED');

  return (
    <Modal opened={opened} onClose={onClose} title={<Text fw={700}>Choisir dans la médiathèque</Text>} size="lg">
      <Stack gap="md">
        <Text size="sm" c="dimmed">
          Les fichiers déjà envoyés par votre équipe. Choisissez-en un : il ne sera pas renvoyé.
        </Text>
        <Group gap="sm" wrap="wrap">
          <SegmentedControl
            value={kind}
            onChange={(v) => {
              setKind(v as 'AUDIO' | 'VIDEO');
              setLimit(PAGE);
            }}
            data={[
              { value: 'AUDIO', label: 'Audios' },
              { value: 'VIDEO', label: 'Vidéos' },
            ]}
          />
          <TextInput
            aria-label="Rechercher un fichier"
            placeholder="Rechercher par nom de fichier"
            leftSection={<IconSearch size={16} />}
            value={search}
            onChange={(e) => {
              setSearch(e.currentTarget.value);
              setLimit(PAGE);
            }}
            style={{ flex: 1, minWidth: 200 }}
            data-autofocus
          />
        </Group>

        {query.error ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : query.isLoading ? (
          <Stack gap="xs" aria-busy="true">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} height={58} radius="md" />
            ))}
          </Stack>
        ) : items.length === 0 ? (
          <Text c="dimmed" ta="center" py="lg">
            {debounced ? `Aucun fichier ne correspond à « ${debounced} ».` : kind === 'AUDIO' ? 'Aucun audio dans la médiathèque pour l’instant.' : 'Aucune vidéo dans la médiathèque pour l’instant.'}
          </Text>
        ) : (
          <Stack gap="xs">
            {items.map((m) => {
              const Icon = m.kind === 'VIDEO' ? IconMovie : IconMusic;
              const used = m.usage.teachings[0];
              return (
                <UnstyledButton
                  key={m.id}
                  className={classes.mediaRow}
                  onClick={() => {
                    onPick(m);
                    onClose();
                  }}
                  aria-label={`Choisir « ${m.originalName ?? 'fichier'} »`}
                >
                  <Icon size={24} stroke={1.6} color="var(--mantine-color-blue-6)" style={{ flexShrink: 0 }} />
                  <Box style={{ flex: 1, minWidth: 0 }}>
                    <Text fw={600} truncate>
                      {m.originalName ?? 'Fichier sans nom'}
                    </Text>
                    <Text size="xs" c="dimmed" truncate>
                      {formatBytes(m.sizeBytes)}
                      {m.durationSec ? ` · ${formatDuration(m.durationSec)}` : ''} · envoyé {formatShortDate(m.createdAt)}
                      {used ? ` · déjà utilisé pour « ${used.title} »` : ''}
                    </Text>
                  </Box>
                  {m.id === currentId ? (
                    <Badge variant="light">Choisi</Badge>
                  ) : m.status !== 'READY' ? (
                    <Badge variant="light" color="gray">
                      en préparation
                    </Badge>
                  ) : null}
                </UnstyledButton>
              );
            })}
            {(query.data?.total ?? 0) > limit && (
              <Button variant="subtle" onClick={() => setLimit((l) => l + PAGE)} loading={query.isFetching}>
                Voir plus de fichiers
              </Button>
            )}
          </Stack>
        )}
      </Stack>
    </Modal>
  );
}
