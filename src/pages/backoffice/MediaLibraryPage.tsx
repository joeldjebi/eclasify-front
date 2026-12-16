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
import { useT } from '@/i18n';
import { useOrg } from '@/layouts/OrgContext';
import { runBulk } from '@/utils/bulk';
import { formatBytes, formatDuration, formatShortDate, fullName } from '@/utils/format';
import { mediaKindLabels, mediaStatusLabels } from '@/utils/labels';
import { notifyError, notifySuccess } from '@/utils/notify';

const DEFAULT_FILTERS = { status: '', kind: '', inUse: '' };
const kindIcons = { AUDIO: IconMusic, VIDEO: IconMovie, IMAGE: IconPhoto, DOCUMENT: IconFolder };

/** Médiathèque : fichiers envoyés, état de leur préparation, utilisation ; relance et suppression. */
export function MediaLibraryPage() {
  const { t } = useT();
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
    refetchInterval: (q) => (q.state.data?.items.some((m) => m.status === 'PROCESSING' || m.hlsStatus === 'PENDING' || m.hlsStatus === 'PROCESSING') ? 5000 : false),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['organizations', org.id, 'media'] });
  const canManage = (m: LibraryMedia) => org.isOrgAdmin || m.uploadedBy?.id === user?.id;

  const retry = (m: LibraryMedia) =>
    api.post(`/media/${m.id}/retry`).then(async () => {
      notifySuccess(t('media.retried'));
      await refresh();
    }, notifyError);

  const remove = (m: LibraryMedia) =>
    modals.openConfirmModal({
      title: t('media.deleteTitle'),
      children: <Text size="sm">{t('media.deleteBody', { name: m.originalName ?? t('media.file') })}</Text>,
      labels: { confirm: t('common.delete'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: () =>
        void api.delete(`/media/${m.id}`).then(async () => {
          notifySuccess(t('media.deleted'));
          await refresh();
        }, notifyError),
    });

  const columns: DataTableColumn<LibraryMedia>[] = [
    {
      key: 'originalName',
      header: t('media.columnFile'),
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
                {m.originalName ?? t('common.noName')}
              </Text>
              <Text size="xs" c="dimmed">
                {mediaKindLabels[m.kind]} · {t('media.uploadedBy', { name: m.uploadedBy ? fullName(m.uploadedBy) : '—' })}
              </Text>
            </div>
          </Group>
        );
      },
    },
    {
      key: 'status',
      header: t('media.columnStatus'),
      value: (m) => mediaStatusLabels[m.status].label,
      render: (m) =>
        m.status === 'FAILED' && m.error ? (
          <Tooltip label={m.error} multiline w={260}>
            <span>
              <StatusBadge value={mediaStatusLabels.FAILED} dot />
            </span>
          </Tooltip>
        ) : (
          <StatusBadge
            value={
              m.status === 'PROCESSING'
                ? { label: t('media.preparing'), color: 'blue' }
                : m.status === 'READY' && (m.hlsStatus === 'PENDING' || m.hlsStatus === 'PROCESSING')
                  ? { label: t('media.optimizing'), color: 'blue' }
                  : mediaStatusLabels[m.status]
            }
            dot
          />
        ),
    },
    {
      key: 'usage',
      header: t('media.columnUsage'),
      visibleFrom: 'md',
      value: (m) =>
        [
          ...m.usage.teachings.map((tc) => tc.title),
          ...m.usage.series.map((s) => t('media.seriesCsv', { title: s.title })),
          ...(m.usage.isLogo ? [t('media.logo')] : []),
        ].join(', '),
      render: (m) =>
        m.inUse ? (
          <Stack gap={2}>
            {m.usage.teachings.slice(0, 2).map((tc) => (
              <Anchor key={tc.id} component={Link} to={`${base}/teachings/${tc.id}`} size="sm" lineClamp={1} onClick={(e) => e.stopPropagation()}>
                {tc.title}
              </Anchor>
            ))}
            {m.usage.series.slice(0, 1).map((s) => (
              <Text key={s.id} size="sm">
                {t('media.seriesUsage', { title: s.title })}
              </Text>
            ))}
            {m.usage.isLogo && <Text size="sm">{t('media.ministryLogo')}</Text>}
            {m.usage.teachings.length > 2 && (
              <Text size="xs" c="dimmed">
                {t('media.others', { count: m.usage.teachings.length - 2 })}
              </Text>
            )}
          </Stack>
        ) : (
          <Text size="sm" c="dimmed">
            {t('media.unused')}
          </Text>
        ),
    },
    { key: 'durationSec', header: t('media.columnDuration'), numeric: true, sortable: true, visibleFrom: 'sm', value: (m) => m.durationSec, render: (m) => formatDuration(m.durationSec) },
    { key: 'sizeBytes', header: t('media.columnSize'), numeric: true, sortable: true, value: (m) => m.sizeBytes, render: (m) => formatBytes(m.sizeBytes) },
    { key: 'createdAt', header: t('media.columnUploaded'), sortable: true, visibleFrom: 'lg', value: (m) => m.createdAt, render: (m) => formatShortDate(m.createdAt) },
  ];

  const counts = query.data?.counts;

  return (
    <>
      <PageHeader
        title={t('nav.media')}
        description={
          query.data
            ? t('media.descriptionTotals', {
                count: query.data.counts.ALL,
                files: t('media.fileCount', { count: query.data.counts.ALL }),
                size: formatBytes(query.data.totalBytes),
              })
            : t('media.description')
        }
      />
      <Group mb="md">
        <FilterChips
          label={t('media.columnStatus')}
          value={f.status}
          onChange={(v) => table.setFilter('status', v)}
          options={[
            { value: '', label: t('common.all'), count: counts?.ALL },
            { value: 'READY', label: t('media.filterReady'), count: counts?.READY },
            { value: 'PROCESSING', label: t('media.preparing'), count: counts?.PROCESSING },
            { value: 'FAILED', label: t('media.filterFailed'), count: counts?.FAILED },
          ]}
        />
      </Group>
      <DataTable
        columns={columns}
        data={query.data?.items}
        total={query.data?.total}
        rowKey={(m) => m.id}
        unit={[t('media.unitOne'), t('media.unitOther')]}
        state={table}
        loading={query.isLoading}
        fetching={query.isFetching}
        error={query.error}
        onRetry={() => void query.refetch()}
        search={{ placeholder: t('media.searchPlaceholder') }}
        filters={
          <>
            <FilterSelect
              label={t('media.allTypes')}
              value={f.kind}
              onChange={(v) => table.setFilter('kind', v)}
              data={[
                { value: 'AUDIO', label: t('media.kindAudio') },
                { value: 'VIDEO', label: t('media.kindVideo') },
                { value: 'IMAGE', label: t('media.kindImages') },
              ]}
              w={160}
            />
            <FilterSelect
              label={t('media.usedOrNot')}
              value={f.inUse}
              onChange={(v) => table.setFilter('inUse', v)}
              data={[
                { value: 'true', label: t('media.used') },
                { value: 'false', label: t('media.unusedPlural') },
              ]}
              w={170}
            />
          </>
        }
        empty={{
          icon: IconFolder,
          title: t('media.emptyTitle'),
          description: t('media.emptyDescription'),
        }}
        rowActions={(m) => [
          { label: t('media.retry'), icon: IconRefresh, hidden: !(m.status === 'FAILED' && m.kind !== 'IMAGE' && canManage(m)), onClick: () => void retry(m) },
          { label: t('common.delete'), icon: IconTrash, color: 'red', hidden: !canManage(m), disabled: m.inUse || m.status === 'PROCESSING', onClick: () => remove(m) },
        ]}
        bulkActions={[
          {
            label: t('media.bulkDelete'),
            icon: IconTrash,
            color: 'red',
            disabled: (rows) => !rows.some((m) => !m.inUse && canManage(m)),
            confirm: (rows) =>
              t('media.bulkDeleteConfirm', { count: rows.filter((m) => !m.inUse && canManage(m)).length }),
            onClick: async (rows) => {
              await runBulk(
                rows.filter((m) => !m.inUse && canManage(m)),
                (m) => api.delete(`/media/${m.id}`),
                { done: (n) => t('media.bulkDeleted', { count: n }), label: (m) => m.originalName ?? m.id },
              );
              await refresh();
            },
          },
        ]}
        exportName={t('media.exportName')}
      />
    </>
  );
}
