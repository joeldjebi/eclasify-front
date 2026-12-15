import { Badge, Box, Button, Group, Modal, SegmentedControl, Skeleton, Stack, Text, TextInput, UnstyledButton } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { IconMovie, IconMusic, IconSearch } from '@tabler/icons-react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/api/client';
import type { LibraryMedia, MediaLibraryPage } from '@/api/types';
import { ErrorState } from '@/components/LoadingState';
import { useT } from '@/i18n';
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
  const { t } = useT();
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
    <Modal opened={opened} onClose={onClose} title={<Text fw={700}>{t('teachingForm.library.title')}</Text>} size="lg">
      <Stack gap="md">
        <Text size="sm" c="dimmed">
          {t('teachingForm.library.intro')}
        </Text>
        <Group gap="sm" wrap="wrap">
          <SegmentedControl
            value={kind}
            onChange={(v) => {
              setKind(v as 'AUDIO' | 'VIDEO');
              setLimit(PAGE);
            }}
            data={[
              { value: 'AUDIO', label: t('teachingForm.library.audios') },
              { value: 'VIDEO', label: t('teachingForm.library.videos') },
            ]}
          />
          <TextInput
            aria-label={t('teachingForm.library.searchLabel')}
            placeholder={t('teachingForm.library.searchPlaceholder')}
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
            {debounced
              ? t('teachingForm.library.noMatch', { search: debounced })
              : kind === 'AUDIO'
                ? t('teachingForm.library.noAudio')
                : t('teachingForm.library.noVideo')}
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
                  aria-label={t('teachingForm.library.pick', { name: m.originalName ?? t('teachingForm.library.file') })}
                >
                  <Icon size={24} stroke={1.6} color="var(--mantine-color-blue-6)" style={{ flexShrink: 0 }} />
                  <Box style={{ flex: 1, minWidth: 0 }}>
                    <Text fw={600} truncate>
                      {m.originalName ?? t('teachingForm.library.unnamed')}
                    </Text>
                    <Text size="xs" c="dimmed" truncate>
                      {formatBytes(m.sizeBytes)}
                      {m.durationSec ? ` · ${formatDuration(m.durationSec)}` : ''} · {t('teachingForm.library.uploaded', { date: formatShortDate(m.createdAt) })}
                      {used ? ` · ${t('teachingForm.library.alreadyUsed', { title: used.title })}` : ''}
                    </Text>
                  </Box>
                  {m.id === currentId ? (
                    <Badge variant="light">{t('teachingForm.library.chosen')}</Badge>
                  ) : m.status !== 'READY' ? (
                    <Badge variant="light" color="gray">
                      {t('teachingForm.library.preparing')}
                    </Badge>
                  ) : null}
                </UnstyledButton>
              );
            })}
            {(query.data?.total ?? 0) > limit && (
              <Button variant="subtle" onClick={() => setLimit((l) => l + PAGE)} loading={query.isFetching}>
                {t('teachingForm.library.more')}
              </Button>
            )}
          </Stack>
        )}
      </Stack>
    </Modal>
  );
}
