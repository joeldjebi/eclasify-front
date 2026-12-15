import { Anchor, Button, Group, Modal, Stack, Text, Textarea, Tooltip } from '@mantine/core';
import { modals } from '@mantine/modals';
import { IconBroadcast, IconExternalLink, IconEye, IconEyeOff, IconPlayerStop } from '@tabler/icons-react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '@/api/client';
import type { LiveManaged, Paginated } from '@/api/types';
import { DataTable, type DataTableColumn, useTableState } from '@/components/DataTable';
import { LiveStatusBadge, PlatformIcon } from '@/components/Live';
import { StatusBadge } from '@/components/StatusBadge';
import { LiveTrustSwitch } from '@/components/lives/LiveTrustSwitch';
import { formatDateTime, formatShortDate } from '@/utils/format';
import { livePlatforms, liveStatusLabels } from '@/utils/lives';
import { notifyError, notifySuccess } from '@/utils/notify';

type ModerationAction = 'end' | 'hide' | 'unhide';

/** Lives du ministère (tous statuts, masqués compris) : terminer, masquer avec motif, réafficher. */
export function LivesTab({ orgId }: { orgId: string }) {
  const queryClient = useQueryClient();
  const table = useTableState({ prefix: 'l_' });
  const [hiding, setHiding] = useState<LiveManaged | null>(null);
  const [reason, setReason] = useState('');

  const query = useQuery({
    queryKey: ['admin', 'organizations', orgId, 'lives', table.page, table.limit],
    queryFn: () => api.get<Paginated<LiveManaged>>(`/admin/organizations/${orgId}/lives`, { page: table.page, limit: table.limit }),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });

  const moderate = useMutation({
    mutationFn: ({ live, action, reason }: { live: LiveManaged; action: ModerationAction; reason?: string }) =>
      api.patch<LiveManaged>(`/admin/lives/${live.id}/moderation`, { action, reason }),
    onSuccess: async (_l, { action }) => {
      notifySuccess(action === 'end' ? 'Live terminé.' : action === 'hide' ? 'Live masqué dans l’application.' : 'Live de nouveau visible.');
      setHiding(null);
      setReason('');
      await queryClient.invalidateQueries({ queryKey: ['admin', 'organizations', orgId, 'lives'] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] });
    },
    onError: notifyError,
  });

  const confirmEnd = (l: LiveManaged) =>
    modals.openConfirmModal({
      title: 'Terminer ce live ?',
      children: (
        <Text size="sm">
          « {l.title} » ne sera plus affiché en direct dans l’application. La diffusion sur {livePlatforms[l.platform].label} n’est pas interrompue.
        </Text>
      ),
      labels: { confirm: 'Terminer le live', cancel: 'Annuler' },
      onConfirm: () => moderate.mutate({ live: l, action: 'end' }),
    });

  const columns: DataTableColumn<LiveManaged>[] = [
    {
      key: 'title',
      header: 'Live',
      card: 'title',
      value: (l) => l.title,
      render: (l) => (
        <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
          <PlatformIcon platform={l.platform} size={32} />
          <div style={{ minWidth: 0 }}>
            <Text fw={600} size="sm" truncate maw={320}>
              {l.title}
            </Text>
            <Text size="xs" c="dimmed" truncate maw={340}>
              {livePlatforms[l.platform].label} · {l.branch?.name ?? 'Tout le ministère'}
            </Text>
          </div>
        </Group>
      ),
    },
    { key: 'status', header: 'Statut', value: (l) => liveStatusLabels[l.status].label, render: (l) => <LiveStatusBadge status={l.status} /> },
    {
      key: 'hidden',
      header: 'Visibilité',
      value: (l) =>
        l.reviewStatus === 'PENDING'
          ? 'À valider'
          : l.reviewStatus === 'REJECTED'
            ? `Refusé : ${l.reviewReason ?? ''}`
            : l.hiddenByAdmin
              ? `Masqué : ${l.adminHiddenReason ?? ''}`
              : 'Visible',
      render: (l) =>
        l.reviewStatus === 'PENDING' ? (
          <Anchor component={Link} to="/admin/lives" size="sm" onClick={(e) => e.stopPropagation()}>
            <StatusBadge value={{ label: 'À valider', color: 'blue' }} />
          </Anchor>
        ) : l.reviewStatus === 'REJECTED' ? (
          <Tooltip label={l.reviewReason ?? 'Sans motif'} multiline w={280}>
            <span>
              <StatusBadge value={{ label: 'Refusé', color: 'gray' }} />
            </span>
          </Tooltip>
        ) : l.hiddenByAdmin ? (
          <Tooltip label={`${l.adminHiddenReason ?? 'Sans motif'}${l.adminHiddenAt ? ` (le ${formatDateTime(l.adminHiddenAt)})` : ''}`} multiline w={280}>
            <span>
              <StatusBadge value={{ label: 'Masqué', color: 'orange' }} />
            </span>
          </Tooltip>
        ) : (
          <Text size="sm" c="dimmed">
            Visible
          </Text>
        ),
    },
    { key: 'scheduledAt', header: 'Prévu', visibleFrom: 'md', value: (l) => l.scheduledAt, render: (l) => formatShortDate(l.scheduledAt) },
    { key: 'startedAt', header: 'Début', visibleFrom: 'sm', value: (l) => l.startedAt, render: (l) => formatShortDate(l.startedAt) },
    { key: 'endedAt', header: 'Fin', visibleFrom: 'lg', value: (l) => l.endedAt, render: (l) => formatShortDate(l.endedAt) },
    {
      key: 'url',
      header: 'Lien',
      visibleFrom: 'sm',
      value: (l) => l.url,
      render: (l) => (
        <Anchor href={l.url} target="_blank" rel="noopener noreferrer" size="sm" onClick={(e) => e.stopPropagation()} display="inline-flex" style={{ alignItems: 'center', gap: 4 }}>
          Ouvrir <IconExternalLink size={14} />
        </Anchor>
      ),
    },
  ];

  return (
    <>
      <LiveTrustSwitch orgId={orgId} />
      <DataTable
        columns={columns}
        data={query.data?.items}
        total={query.data?.total}
        rowKey={(l) => l.id}
        unit={['live', 'lives']}
        state={table}
        loading={query.isLoading}
        fetching={query.isFetching}
        error={query.error}
        onRetry={() => void query.refetch()}
        empty={{ icon: IconBroadcast, title: 'Aucun live pour l’instant', description: 'Les lives YouTube, Facebook et TikTok relayés par ce ministère apparaîtront ici.' }}
        rowActions={(l) => [
          { label: `Ouvrir sur ${livePlatforms[l.platform].label}`, icon: IconExternalLink, onClick: () => window.open(l.url, '_blank', 'noopener,noreferrer') },
          { label: 'Terminer', icon: IconPlayerStop, hidden: l.status === 'ENDED', onClick: () => confirmEnd(l) },
          {
            label: 'Masquer',
            icon: IconEyeOff,
            hidden: l.hiddenByAdmin,
            onClick: () => {
              setReason('');
              setHiding(l);
            },
          },
          { label: 'Réafficher', icon: IconEye, hidden: !l.hiddenByAdmin, onClick: () => moderate.mutate({ live: l, action: 'unhide' }) },
        ]}
        exportName="lives-ministere"
      />

      <Modal opened={hiding !== null} onClose={() => setHiding(null)} title="Masquer le live">
        <Stack>
          <Text size="sm">
            « {hiding?.title} » ne sera plus visible dans l’application. Le ministère verra le motif dans son back-office ; vous pourrez le réafficher à tout moment.
          </Text>
          <Textarea
            label="Motif (communiqué au ministère)"
            required
            minRows={3}
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.currentTarget.value)}
            description="Entre 3 et 500 caractères."
            data-autofocus
          />
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setHiding(null)}>
              Annuler
            </Button>
            <Button
              color="orange"
              leftSection={<IconEyeOff size={16} />}
              disabled={reason.trim().length < 3}
              loading={moderate.isPending}
              onClick={() => hiding && moderate.mutate({ live: hiding, action: 'hide', reason: reason.trim() })}
            >
              Masquer le live
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}
