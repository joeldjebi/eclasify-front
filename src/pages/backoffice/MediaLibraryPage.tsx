import { Anchor, Group, Stack, Text, Tooltip } from '@mantine/core';
import { modals } from '@mantine/modals';
import { IconFolder, IconMovie, IconMusic, IconPhoto, IconRefresh, IconTrash } from '@tabler/icons-react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { api } from '@/api/client';
import type { LibraryMedia, MediaLibraryPage as MediaPage } from '@/api/types';
import { DataTable, type DataTableColumn, FilterChips, FilterSelect, useTableState } from '@/components/DataTable';
import { PageHeader } from '@/components/PageHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { useAuth } from '@/auth/AuthContext';
import { useOrg } from '@/layouts/OrgContext';
import { runBulk } from '@/utils/bulk';
import { formatBytes, formatDuration, formatNumber, formatShortDate, fullName } from '@/utils/format';
import { mediaKindLabels, mediaStatusLabels } from '@/utils/labels';
import { notifyError, notifySuccess } from '@/utils/notify';

const DEFAULT_FILTERS = { status: '', kind: '', inUse: '' };
const kindIcons = { AUDIO: IconMusic, VIDEO: IconMovie, IMAGE: IconPhoto, DOCUMENT: IconFolder };

/** Médiathèque : fichiers envoyés, état de leur préparation, utilisation ; relance et suppression. */
export function MediaLibraryPage() {
  const { org } = useOrg();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const table = useTableState({ defaultFilters: DEFAULT_FILTERS, defaultSort: { key: 'createdAt', direction: 'desc' } });
  const f = table.filters;
  const base = `/o/${org.id}`;

  const query = useQuery({
    queryKey: ['organizations', org.id, 'media', f, table.debouncedSearch, table.page, table.limit, table.sort],
    queryFn: () =>
      api.get<MediaPage>(`/organizations/${org.id}/media`, {
        status: f.status === 'PROCESSING' ? 'PROCESSING' : f.status || undefined,
        kind: f.kind || undefined,
        inUse: f.inUse || undefined,
        search: table.debouncedSearch || undefined,
        page: table.page,
        limit: table.limit,
        ...table.sortParams,
      }),
    placeholderData: keepPreviousData,
    // Actualisation tant que des fichiers sont en préparation
    refetchInterval: (q) => (q.state.data?.items.some((m) => m.status === 'PROCESSING') ? 5000 : false),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['organizations', org.id, 'media'] });
  const canManage = (m: LibraryMedia) => org.isOrgAdmin || m.uploadedBy?.id === user?.id;

  const retry = (m: LibraryMedia) =>
    api.post(`/media/${m.id}/retry`).then(async () => {
      notifySuccess('Préparation relancée.');
      await refresh();
    }, notifyError);

  const remove = (m: LibraryMedia) =>
    modals.openConfirmModal({
      title: 'Supprimer ce fichier ?',
      children: <Text size="sm">« {m.originalName ?? 'Fichier'} » sera supprimé définitivement.</Text>,
      labels: { confirm: 'Supprimer', cancel: 'Annuler' },
      confirmProps: { color: 'red' },
      onConfirm: () =>
        void api.delete(`/media/${m.id}`).then(async () => {
          notifySuccess('Fichier supprimé.');
          await refresh();
        }, notifyError),
    });

  const columns: DataTableColumn<LibraryMedia>[] = [
    {
      key: 'originalName',
      header: 'Fichier',
      sortable: true,
      card: 'title',
      value: (m) => m.originalName,
      render: (m) => {
        const KindIcon = kindIcons[m.kind];
        return (
          <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
            <KindIcon size={22} stroke={1.6} color="var(--mantine-color-blue-6)" style={{ flexShrink: 0 }} />
            <div style={{ minWidth: 0 }}>
              <Text fw={600} truncate maw={360}>
                {m.originalName ?? 'Sans nom'}
              </Text>
              <Text size="xs" c="dimmed">
                {mediaKindLabels[m.kind]} · envoyé par {m.uploadedBy ? fullName(m.uploadedBy) : '—'}
              </Text>
            </div>
          </Group>
        );
      },
    },
    {
      key: 'status',
      header: 'État',
      value: (m) => mediaStatusLabels[m.status].label,
      render: (m) =>
        m.status === 'FAILED' && m.error ? (
          <Tooltip label={m.error} multiline w={260}>
            <span>
              <StatusBadge value={mediaStatusLabels.FAILED} dot />
            </span>
          </Tooltip>
        ) : (
          <StatusBadge value={m.status === 'PROCESSING' ? { label: 'En préparation', color: 'blue' } : mediaStatusLabels[m.status]} dot />
        ),
    },
    {
      key: 'usage',
      header: 'Utilisé par',
      visibleFrom: 'md',
      value: (m) => [...m.usage.teachings.map((t) => t.title), ...m.usage.series.map((s) => `Série ${s.title}`), ...(m.usage.isLogo ? ['Logo'] : [])].join(', '),
      render: (m) =>
        m.inUse ? (
          <Stack gap={2}>
            {m.usage.teachings.slice(0, 2).map((t) => (
              <Anchor key={t.id} component={Link} to={`${base}/teachings/${t.id}`} size="sm" lineClamp={1} onClick={(e) => e.stopPropagation()}>
                {t.title}
              </Anchor>
            ))}
            {m.usage.series.slice(0, 1).map((s) => (
              <Text key={s.id} size="sm">
                Série « {s.title} »
              </Text>
            ))}
            {m.usage.isLogo && <Text size="sm">Logo du ministère</Text>}
            {m.usage.teachings.length > 2 && (
              <Text size="xs" c="dimmed">
                + {m.usage.teachings.length - 2} autre(s)
              </Text>
            )}
          </Stack>
        ) : (
          <Text size="sm" c="dimmed">
            Inutilisé
          </Text>
        ),
    },
    { key: 'durationSec', header: 'Durée', numeric: true, sortable: true, visibleFrom: 'sm', value: (m) => m.durationSec, render: (m) => formatDuration(m.durationSec) },
    { key: 'sizeBytes', header: 'Taille', numeric: true, sortable: true, value: (m) => m.sizeBytes, render: (m) => formatBytes(m.sizeBytes) },
    { key: 'createdAt', header: 'Envoyé', sortable: true, visibleFrom: 'lg', value: (m) => m.createdAt, render: (m) => formatShortDate(m.createdAt) },
  ];

  const counts = query.data?.counts;

  return (
    <>
      <PageHeader
        title="Médiathèque"
        description={
          query.data
            ? `Tous les fichiers envoyés par votre équipe : ${formatNumber(query.data.counts.ALL)} fichier(s), ${formatBytes(query.data.totalBytes)} au total.`
            : 'Tous les fichiers envoyés par votre équipe.'
        }
      />
      <Group mb="md">
        <FilterChips
          label="État"
          value={f.status}
          onChange={(v) => table.setFilter('status', v)}
          options={[
            { value: '', label: 'Tous', count: counts?.ALL },
            { value: 'READY', label: 'Prêts', count: counts?.READY },
            { value: 'PROCESSING', label: 'En préparation', count: counts?.PROCESSING },
            { value: 'FAILED', label: 'En échec', count: counts?.FAILED },
          ]}
        />
      </Group>
      <DataTable
        columns={columns}
        data={query.data?.items}
        total={query.data?.total}
        rowKey={(m) => m.id}
        unit={['fichier', 'fichiers']}
        state={table}
        loading={query.isLoading}
        fetching={query.isFetching}
        error={query.error}
        onRetry={() => void query.refetch()}
        search={{ placeholder: 'Rechercher un nom de fichier…' }}
        filters={
          <>
            <FilterSelect
              label="Tous les types"
              value={f.kind}
              onChange={(v) => table.setFilter('kind', v)}
              data={[
                { value: 'AUDIO', label: 'Audio' },
                { value: 'VIDEO', label: 'Vidéo' },
                { value: 'IMAGE', label: 'Images' },
              ]}
              w={160}
            />
            <FilterSelect
              label="Utilisés ou non"
              value={f.inUse}
              onChange={(v) => table.setFilter('inUse', v)}
              data={[
                { value: 'true', label: 'Utilisés' },
                { value: 'false', label: 'Inutilisés' },
              ]}
              w={170}
            />
          </>
        }
        empty={{
          icon: IconFolder,
          title: 'Aucun fichier pour le moment',
          description: 'Les audios, vidéos et images envoyés depuis la fiche d’un enseignement ou d’une série apparaîtront ici.',
        }}
        rowActions={(m) => [
          { label: 'Relancer la préparation', icon: IconRefresh, hidden: !(m.status === 'FAILED' && m.kind !== 'IMAGE' && canManage(m)), onClick: () => void retry(m) },
          { label: 'Supprimer', icon: IconTrash, color: 'red', hidden: !canManage(m), disabled: m.inUse || m.status === 'PROCESSING', onClick: () => remove(m) },
        ]}
        bulkActions={[
          {
            label: 'Supprimer les fichiers inutilisés',
            icon: IconTrash,
            color: 'red',
            disabled: (rows) => !rows.some((m) => !m.inUse && canManage(m)),
            confirm: (rows) =>
              `${rows.filter((m) => !m.inUse && canManage(m)).length} fichier(s) inutilisé(s) seront supprimés définitivement. Les fichiers utilisés sont ignorés.`,
            onClick: async (rows) => {
              await runBulk(
                rows.filter((m) => !m.inUse && canManage(m)),
                (m) => api.delete(`/media/${m.id}`),
                { done: (n) => `${n} fichier(s) supprimé(s).`, label: (m) => m.originalName ?? m.id },
              );
              await refresh();
            },
          },
        ]}
        exportName="mediatheque"
      />
    </>
  );
}
