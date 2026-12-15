import { Alert, Button, Group, Text, Tooltip } from '@mantine/core';
import { modals } from '@mantine/modals';
import { IconBroadcast, IconExternalLink, IconInfoCircle, IconPencil, IconPlayerPlay, IconPlayerStop, IconPlus, IconTrash } from '@tabler/icons-react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Navigate } from 'react-router';
import { api } from '@/api/client';
import { useBranches, useMyOrganizations } from '@/api/hooks';
import type { LiveManaged, LiveStatus, Paginated } from '@/api/types';
import { DataTable, type DataTableColumn, FilterChips, useTableState } from '@/components/DataTable';
import { LiveStatusBadge, PlatformIcon, PlatformLabel } from '@/components/Live';
import { LoadingState } from '@/components/LoadingState';
import { PageHeader } from '@/components/PageHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { useOrg } from '@/layouts/OrgContext';
import { useT } from '@/i18n';
import { formatDateTime } from '@/utils/format';
import { livePlatforms, liveStatusLabels } from '@/utils/lives';
import { notifyError, notifySuccess } from '@/utils/notify';
import { branchOptions, buildTree, flattenTree, subtreeIds } from '@/utils/tree';
import { LiveFormModal, type LiveEditing } from './LiveFormModal';

const DEFAULT_FILTERS = { status: '' };

/** Branches où l'utilisateur gère les lives (administrateur : toutes ; responsable : ses branches et leurs sous-branches). */
function useLiveScope() {
  const { org } = useOrg();
  const mine = useMyOrganizations();
  const branches = useBranches(org.id);
  return useMemo(() => {
    const all = branches.data ?? [];
    if (org.isOrgAdmin) return { canManage: true, ids: new Set(all.map((b) => b.id)), branches: all, isLoading: branches.isLoading };
    const roots = (mine.data?.find((m) => m.id === org.id)?.roles ?? []).filter((r) => r.role === 'BRANCH_ADMIN').map((r) => r.branchId);
    const ids = new Set(flattenTree(buildTree(all)).filter((n) => roots.includes(n.id)).flatMap(subtreeIds));
    return { canManage: ids.size > 0, ids, branches: all.filter((b) => ids.has(b.id)), isLoading: branches.isLoading || mine.isLoading };
  }, [org.isOrgAdmin, org.id, mine.data, mine.isLoading, branches.data, branches.isLoading]);
}

/** Date affichée selon le statut : prévue, début ou fin. */
function LiveDate({ live }: { live: LiveManaged }) {
  const { t } = useT();
  const [label, iso] =
    live.status === 'SCHEDULED'
      ? [t('lives.dateScheduled'), live.scheduledAt]
      : live.status === 'LIVE'
        ? [t('lives.dateSince'), live.startedAt ?? live.scheduledAt]
        : [t('lives.dateAired'), live.startedAt ?? live.scheduledAt ?? live.endedAt];
  return (
    <div>
      <Text size="xs" c="dimmed">
        {label}
      </Text>
      <Text size="sm">{formatDateTime(iso)}</Text>
    </div>
  );
}

/** Lives YouTube, Facebook et TikTok relayés dans l'application (administrateurs et responsables de branche). */
export function LivesPage() {
  const { org } = useOrg();
  const { t } = useT();
  const queryClient = useQueryClient();
  const scope = useLiveScope();
  const [editing, setEditing] = useState<LiveEditing>(null);
  const table = useTableState({ defaultFilters: DEFAULT_FILTERS });
  const status = table.filters.status as LiveStatus | '';
  const queryKey = ['organizations', org.id, 'live-streams'];

  const lives = useQuery({
    queryKey: [...queryKey, status, table.page, table.limit],
    queryFn: () =>
      api.get<Paginated<LiveManaged> & { liveTrusted?: boolean }>(`/organizations/${org.id}/live-streams`, {
        status: status || undefined,
        page: table.page,
        limit: table.limit,
      }),
    placeholderData: keepPreviousData,
    enabled: scope.canManage,
    // Les lives programmés démarrent et se terminent tout seuls
    refetchInterval: 60_000,
  });

  const action = useMutation({
    mutationFn: ({ live, to }: { live: LiveManaged; to: 'start' | 'end' }) => api.post<LiveManaged>(`/live-streams/${live.id}/${to}`),
    onSuccess: async (_l, { to }) => {
      notifySuccess(to === 'start' ? t('lives.startedToast') : t('lives.endedToast'));
      await queryClient.invalidateQueries({ queryKey });
    },
    onError: notifyError,
  });

  const canManage = (l: LiveManaged) => org.isOrgAdmin || (l.branchId !== null && scope.ids.has(l.branchId));

  const confirmEnd = (l: LiveManaged) =>
    modals.openConfirmModal({
      title: t('lives.endTitle'),
      children: <Text size="sm">{t('lives.endText', { title: l.title, platform: livePlatforms[l.platform].label })}</Text>,
      labels: { confirm: t('lives.endConfirm'), cancel: t('lives.notYet') },
      onConfirm: () => action.mutate({ live: l, to: 'end' }),
    });

  const remove = (l: LiveManaged) =>
    modals.openConfirmModal({
      title: t('lives.removeTitle', { title: l.title }),
      children: <Text size="sm">{t('lives.removeText', { platform: livePlatforms[l.platform].label })}</Text>,
      labels: { confirm: t('lives.removeConfirm'), cancel: t('common.cancel') },
      onConfirm: () =>
        void api.delete(`/live-streams/${l.id}`).then(async () => {
          notifySuccess(t('lives.removedToast'));
          await queryClient.invalidateQueries({ queryKey });
        }, notifyError),
    });

  // Choix de la branche dans le formulaire : « Tout le ministère » réservé à l'administrateur
  const formBranches = useMemo(
    () => [
      ...(org.isOrgAdmin ? [{ value: null, label: t('lives.wholeMinistry') }] : []),
      ...branchOptions(scope.branches).map((o) => ({ value: o.value as string | null, label: o.label })),
    ],
    [org.isOrgAdmin, scope.branches, t],
  );

  if (scope.isLoading) return <LoadingState />;
  if (!scope.canManage) return <Navigate to={`/o/${org.id}`} replace />;

  const columns: DataTableColumn<LiveManaged>[] = [
    {
      key: 'title',
      header: t('lives.colLive'),
      card: 'title',
      value: (l) => l.title,
      render: (l) => (
        <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
          <PlatformIcon platform={l.platform} size={34} />
          <div style={{ minWidth: 0 }}>
            <Group gap={6} wrap="nowrap">
              <Text fw={600} lineClamp={1}>
                {l.title}
              </Text>
              {l.reviewStatus === 'PENDING' && (
                <Tooltip multiline w={280} label={t('lives.pendingTooltip')}>
                  <span>
                    <StatusBadge value={{ label: t('lives.pendingBadge'), color: 'blue' }} />
                  </span>
                </Tooltip>
              )}
              {l.reviewStatus === 'REJECTED' && (
                <Tooltip multiline w={280} label={l.reviewReason ? t('lives.rejectedTooltipReason', { reason: l.reviewReason }) : t('lives.rejectedTooltip')}>
                  <span>
                    <StatusBadge value={{ label: t('lives.rejectedBadge'), color: 'orange' }} />
                  </span>
                </Tooltip>
              )}
              {l.hiddenByAdmin && (
                <Tooltip multiline w={280} label={l.adminHiddenReason ? t('lives.hiddenTooltipReason', { reason: l.adminHiddenReason }) : t('lives.hiddenTooltip')}>
                  <span>
                    <StatusBadge value={{ label: t('lives.hiddenBadge'), color: 'orange' }} />
                  </span>
                </Tooltip>
              )}
            </Group>
            {l.reviewStatus === 'REJECTED' && l.reviewReason ? (
              <Text size="xs" c="orange.8" lineClamp={2}>
                {t('lives.rejectedReason', { reason: l.reviewReason })}
              </Text>
            ) : (
              l.description && (
                <Text size="xs" c="dimmed" lineClamp={1}>
                  {l.description}
                </Text>
              )
            )}
          </div>
        </Group>
      ),
    },
    { key: 'platform', header: t('lives.colPlatform'), visibleFrom: 'md', value: (l) => livePlatforms[l.platform].label, render: (l) => <PlatformLabel platform={l.platform} /> },
    { key: 'branch', header: t('lives.colBranch'), visibleFrom: 'sm', value: (l) => l.branch?.name ?? t('lives.wholeMinistry') },
    { key: 'status', header: t('lives.colStatus'), value: (l) => liveStatusLabels[l.status].label, render: (l) => <LiveStatusBadge status={l.status} /> },
    {
      key: 'date',
      header: t('lives.colDate'),
      visibleFrom: 'sm',
      value: (l) => (l.status === 'SCHEDULED' ? l.scheduledAt : (l.startedAt ?? l.scheduledAt)),
      render: (l) => <LiveDate live={l} />,
    },
    {
      key: 'actions',
      header: t('lives.colAction'),
      exportable: false,
      render: (l) =>
        !canManage(l) ? null : l.status === 'SCHEDULED' ? (
          <Button
            size="xs"
            leftSection={<IconPlayerPlay size={14} />}
            loading={action.isPending && action.variables?.live.id === l.id}
            onClick={(e) => {
              e.stopPropagation();
              action.mutate({ live: l, to: 'start' });
            }}
          >
            {t('lives.goLive')}
          </Button>
        ) : l.status === 'LIVE' ? (
          <Button
            size="xs"
            variant="light"
            color="gray"
            leftSection={<IconPlayerStop size={14} />}
            loading={action.isPending && action.variables?.live.id === l.id}
            onClick={(e) => {
              e.stopPropagation();
              confirmEnd(l);
            }}
          >
            {t('lives.end')}
          </Button>
        ) : null,
    },
  ];

  const filtered = Boolean(status);

  return (
    <>
      <PageHeader
        title={t('lives.title')}
        description={t('lives.description')}
        actions={
          <Button size="md" leftSection={<IconPlus size={18} />} onClick={() => setEditing('new')}>
            {t('lives.newLive')}
          </Button>
        }
      />
      {lives.data && lives.data.liveTrusted === false && (
        <Alert variant="light" color="blue" radius="lg" mb="md" icon={<IconInfoCircle size={18} />}>
          {t('lives.reviewNotice')}
        </Alert>
      )}
      <DataTable
        columns={columns}
        data={lives.data?.items}
        total={lives.data?.total}
        rowKey={(l) => l.id}
        unit={[t('lives.unitOne'), t('lives.unitOther')]}
        state={table}
        loading={lives.isLoading}
        fetching={lives.isFetching}
        error={lives.error}
        onRetry={() => void lives.refetch()}
        filters={
          <FilterChips
            label={t('lives.colStatus')}
            value={table.filters.status}
            onChange={(v) => table.setFilter('status', v)}
            options={[
              { value: '', label: t('common.all') },
              { value: 'LIVE', label: t('lives.status.LIVE') },
              { value: 'SCHEDULED', label: t('lives.filterScheduled') },
              { value: 'ENDED', label: t('lives.filterEnded') },
            ]}
          />
        }
        empty={{
          icon: IconBroadcast,
          title: filtered ? t('lives.emptyFilteredTitle') : t('lives.emptyTitle'),
          description: filtered ? t('lives.emptyFilteredText') : t('lives.emptyText'),
          action: !filtered && (
            <Button leftSection={<IconPlus size={16} />} onClick={() => setEditing('new')}>
              {t('lives.addLive')}
            </Button>
          ),
        }}
        onRowClick={(l) => canManage(l) && setEditing(l)}
        rowLabel={(l) => t('lives.editRow', { title: l.title })}
        rowActions={(l) => [
          { label: t('lives.goLive'), icon: IconPlayerPlay, hidden: !canManage(l) || l.status !== 'SCHEDULED', onClick: () => action.mutate({ live: l, to: 'start' }) },
          { label: t('lives.end'), icon: IconPlayerStop, hidden: !canManage(l) || l.status !== 'LIVE', onClick: () => confirmEnd(l) },
          { label: t('common.edit'), icon: IconPencil, hidden: !canManage(l), onClick: () => setEditing(l) },
          { label: t('lives.openOn', { platform: livePlatforms[l.platform].label }), icon: IconExternalLink, onClick: () => window.open(l.url, '_blank', 'noopener,noreferrer') },
          { label: t('common.remove'), icon: IconTrash, divider: true, hidden: !canManage(l), onClick: () => remove(l) },
        ]}
        exportName="lives"
      />
      <LiveFormModal editing={editing} onClose={() => setEditing(null)} branchOptions={formBranches} needsReview={lives.data?.liveTrusted === false} />
    </>
  );
}
