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
  const [label, iso] =
    live.status === 'SCHEDULED'
      ? ['Prévu le', live.scheduledAt]
      : live.status === 'LIVE'
        ? ['Depuis le', live.startedAt ?? live.scheduledAt]
        : ['Diffusé le', live.startedAt ?? live.scheduledAt ?? live.endedAt];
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
      notifySuccess(to === 'start' ? 'Vous êtes en direct : les fidèles peuvent suivre le live sur Eclesify.' : 'Live terminé. Merci pour ce moment !');
      await queryClient.invalidateQueries({ queryKey });
    },
    onError: notifyError,
  });

  const canManage = (l: LiveManaged) => org.isOrgAdmin || (l.branchId !== null && scope.ids.has(l.branchId));

  const confirmEnd = (l: LiveManaged) =>
    modals.openConfirmModal({
      title: 'Terminer le live ?',
      children: <Text size="sm">« {l.title} » ne sera plus affiché « En direct » dans l’application. Pensez aussi à arrêter la diffusion sur {livePlatforms[l.platform].label}.</Text>,
      labels: { confirm: 'Terminer le live', cancel: 'Pas encore' },
      onConfirm: () => action.mutate({ live: l, to: 'end' }),
    });

  const remove = (l: LiveManaged) =>
    modals.openConfirmModal({
      title: `Retirer « ${l.title} » ?`,
      children: (
        <Text size="sm">
          Le live disparaîtra d’Eclesify. La vidéo reste disponible sur {livePlatforms[l.platform].label} : rien n’y est supprimé.
        </Text>
      ),
      labels: { confirm: 'Retirer le live', cancel: 'Annuler' },
      onConfirm: () =>
        void api.delete(`/live-streams/${l.id}`).then(async () => {
          notifySuccess('Live retiré.');
          await queryClient.invalidateQueries({ queryKey });
        }, notifyError),
    });

  // Choix de la branche dans le formulaire : « Tout le ministère » réservé à l'administrateur
  const formBranches = useMemo(
    () => [
      ...(org.isOrgAdmin ? [{ value: null, label: 'Tout le ministère' }] : []),
      ...branchOptions(scope.branches).map((o) => ({ value: o.value as string | null, label: o.label })),
    ],
    [org.isOrgAdmin, scope.branches],
  );

  if (scope.isLoading) return <LoadingState />;
  if (!scope.canManage) return <Navigate to={`/o/${org.id}`} replace />;

  const columns: DataTableColumn<LiveManaged>[] = [
    {
      key: 'title',
      header: 'Live',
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
                <Tooltip multiline w={280} label="L’équipe Eclesify relit ce live : il sera visible des fidèles dès sa validation, généralement dans la journée.">
                  <span>
                    <StatusBadge value={{ label: 'En attente de validation Eclesify', color: 'blue' }} />
                  </span>
                </Tooltip>
              )}
              {l.reviewStatus === 'REJECTED' && (
                <Tooltip multiline w={280} label={`Refusé par l’équipe Eclesify${l.reviewReason ? ` : ${l.reviewReason}` : '.'} Modifiez le lien pour le soumettre à nouveau.`}>
                  <span>
                    <StatusBadge value={{ label: 'Refusé', color: 'orange' }} />
                  </span>
                </Tooltip>
              )}
              {l.hiddenByAdmin && (
                <Tooltip multiline w={280} label={`L’équipe Eclesify a masqué ce live${l.adminHiddenReason ? ` : ${l.adminHiddenReason}` : '.'}`}>
                  <span>
                    <StatusBadge value={{ label: 'Masqué par Eclesify', color: 'orange' }} />
                  </span>
                </Tooltip>
              )}
            </Group>
            {l.reviewStatus === 'REJECTED' && l.reviewReason ? (
              <Text size="xs" c="orange.8" lineClamp={2}>
                Refusé : {l.reviewReason}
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
    { key: 'platform', header: 'Plateforme', visibleFrom: 'md', value: (l) => livePlatforms[l.platform].label, render: (l) => <PlatformLabel platform={l.platform} /> },
    { key: 'branch', header: 'Branche', visibleFrom: 'sm', value: (l) => l.branch?.name ?? 'Tout le ministère' },
    { key: 'status', header: 'Statut', value: (l) => liveStatusLabels[l.status].label, render: (l) => <LiveStatusBadge status={l.status} /> },
    {
      key: 'date',
      header: 'Date',
      visibleFrom: 'sm',
      value: (l) => (l.status === 'SCHEDULED' ? l.scheduledAt : (l.startedAt ?? l.scheduledAt)),
      render: (l) => <LiveDate live={l} />,
    },
    {
      key: 'actions',
      header: 'Action',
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
            Passer en direct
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
            Terminer
          </Button>
        ) : null,
    },
  ];

  const filtered = Boolean(status);

  return (
    <>
      <PageHeader
        title="Lives"
        description="Relayez vos cultes et émissions en direct sur YouTube, Facebook ou TikTok : vos fidèles les retrouvent dans Eclesify."
        actions={
          <Button size="md" leftSection={<IconPlus size={18} />} onClick={() => setEditing('new')}>
            Nouveau live
          </Button>
        }
      />
      {lives.data && lives.data.liveTrusted === false && (
        <Alert variant="light" color="blue" radius="lg" mb="md" icon={<IconInfoCircle size={18} />}>
          Vos lives sont relus par l’équipe Eclesify avant d’apparaître aux fidèles. Vous pouvez les préparer et les « Passer en direct » normalement : ils deviennent visibles dès leur validation.
        </Alert>
      )}
      <DataTable
        columns={columns}
        data={lives.data?.items}
        total={lives.data?.total}
        rowKey={(l) => l.id}
        unit={['live', 'lives']}
        state={table}
        loading={lives.isLoading}
        fetching={lives.isFetching}
        error={lives.error}
        onRetry={() => void lives.refetch()}
        filters={
          <FilterChips
            label="Statut"
            value={table.filters.status}
            onChange={(v) => table.setFilter('status', v)}
            options={[
              { value: '', label: 'Tous' },
              { value: 'LIVE', label: 'En direct' },
              { value: 'SCHEDULED', label: 'Programmés' },
              { value: 'ENDED', label: 'Terminés' },
            ]}
          />
        }
        empty={{
          icon: IconBroadcast,
          title: filtered ? 'Aucun live dans cette catégorie' : 'Aucun live pour le moment',
          description: filtered
            ? 'Choisissez « Tous » pour voir l’ensemble de vos lives.'
            : 'Collez le lien de votre direct YouTube, Facebook ou TikTok : il apparaîtra dans l’application, en direct ou à l’heure prévue.',
          action: !filtered && (
            <Button leftSection={<IconPlus size={16} />} onClick={() => setEditing('new')}>
              Ajouter un live
            </Button>
          ),
        }}
        onRowClick={(l) => canManage(l) && setEditing(l)}
        rowLabel={(l) => `Modifier ${l.title}`}
        rowActions={(l) => [
          { label: 'Passer en direct', icon: IconPlayerPlay, hidden: !canManage(l) || l.status !== 'SCHEDULED', onClick: () => action.mutate({ live: l, to: 'start' }) },
          { label: 'Terminer', icon: IconPlayerStop, hidden: !canManage(l) || l.status !== 'LIVE', onClick: () => confirmEnd(l) },
          { label: 'Modifier', icon: IconPencil, hidden: !canManage(l), onClick: () => setEditing(l) },
          { label: `Ouvrir sur ${livePlatforms[l.platform].label}`, icon: IconExternalLink, onClick: () => window.open(l.url, '_blank', 'noopener,noreferrer') },
          { label: 'Retirer', icon: IconTrash, divider: true, hidden: !canManage(l), onClick: () => remove(l) },
        ]}
        exportName="lives"
      />
      <LiveFormModal editing={editing} onClose={() => setEditing(null)} branchOptions={formBranches} needsReview={lives.data?.liveTrusted === false} />
    </>
  );
}
