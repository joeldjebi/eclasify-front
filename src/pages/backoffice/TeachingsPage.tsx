import { Button, Group, Text, Tooltip } from '@mantine/core';
import { modals } from '@mantine/modals';
import {
  IconArchive,
  IconChartBar,
  IconExternalLink,
  IconMessageCircle,
  IconMicrophone,
  IconMovie,
  IconPlus,
  IconSend,
} from '@tabler/icons-react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { api } from '@/api/client';
import { useBranches, useThemes } from '@/api/hooks';
import type { OrgPreacher, Series, Teaching, TeachingListPage, TeachingTab } from '@/api/types';
import { useAuth } from '@/auth/AuthContext';
import { DataTable, type DataTableColumn, FilterChips, FilterSelect, useTableState } from '@/components/DataTable';
import { ItemIcon } from '@/components/ItemIcon';
import { PageHeader } from '@/components/PageHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { useOrg } from '@/layouts/OrgContext';
import { runBulk } from '@/utils/bulk';
import { coverSourceLabels, lacksOwnImage } from '@/utils/covers';
import { formatDate, formatDateTime, formatDuration, formatShortDate, fullName } from '@/utils/format';
import { isScheduled, teachingDisplayStatus } from '@/utils/labels';
import { notifyError, notifySuccess } from '@/utils/notify';
import { branchOptions } from '@/utils/tree';
import { useT } from '@/i18n';
import { DraftResumeBanner } from './series-batch/DraftResumeBanner';

const TAB_VALUES: TeachingTab[] = ['ALL', 'PUBLISHED', 'SCHEDULED', 'DRAFT', 'PENDING_APPROVAL', 'ARCHIVED'];

const DEFAULT_FILTERS = { status: 'ALL', branch: '', series: '', theme: '', preacher: '', kind: '' };

/** Paramètres d'API correspondant à l'onglet choisi. */
function statusParams(tab: string) {
  if (tab === 'PUBLISHED') return { status: 'PUBLISHED', scheduled: false };
  if (tab === 'SCHEDULED') return { scheduled: true };
  if (tab === 'ALL') return {};
  return { status: tab };
}

export function TeachingsPage() {
  const { org } = useOrg();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { t } = useT();
  const branches = useBranches(org.id);
  const themes = useThemes();
  const table = useTableState({ defaultFilters: DEFAULT_FILTERS, defaultSort: { key: 'createdAt', direction: 'desc' } });
  const f = table.filters;
  const base = `/o/${org.id}`;

  const query = useQuery({
    queryKey: ['organizations', org.id, 'teachings', 'list', f, table.debouncedSearch, table.page, table.limit, table.sort],
    queryFn: () =>
      api.get<TeachingListPage>(`/organizations/${org.id}/teachings`, {
        ...statusParams(f.status),
        branchId: f.branch || undefined,
        includeDescendants: f.branch ? true : undefined,
        seriesId: f.series && f.series !== 'NONE' ? f.series : undefined,
        noSeries: f.series === 'NONE' ? true : undefined,
        themeId: f.theme || undefined,
        preacherId: f.preacher || undefined,
        kind: f.kind || undefined,
        search: table.debouncedSearch || undefined,
        page: table.page,
        limit: table.limit,
        ...table.sortParams,
      }),
    placeholderData: keepPreviousData,
  });

  // Séries de la branche filtrée (la liste des séries est rangée par branche)
  const series = useQuery({
    queryKey: ['branches', f.branch, 'series'],
    queryFn: () => api.get<Series[]>(`/branches/${f.branch}/series`),
    enabled: Boolean(f.branch),
  });
  const preachers = useQuery({
    queryKey: ['organizations', org.id, 'preachers'],
    queryFn: () => api.get<OrgPreacher[]>(`/organizations/${org.id}/preachers`),
    enabled: org.isOrgAdmin,
    staleTime: 5 * 60_000,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['organizations', org.id, 'teachings'] });

  const publishNow = (item: Teaching) =>
    api.post<Teaching>(`/teachings/${item.id}/publish`, {}).then(async (r) => {
      notifySuccess(r.status === 'PENDING_APPROVAL' ? t('teachings.sentForApproval') : t('teachings.published', { title: item.title }));
      await refresh();
    }, notifyError);

  const confirmArchive = (item: Teaching) =>
    modals.openConfirmModal({
      title: t('teachings.archiveTitle', { title: item.title }),
      children: <Text size="sm">{t('teachings.archiveText')}</Text>,
      labels: { confirm: t('teachings.archive'), cancel: t('common.cancel') },
      onConfirm: () =>
        void api.post(`/teachings/${item.id}/archive`).then(async () => {
          notifySuccess(t('teachings.archived'));
          await refresh();
        }, notifyError),
    });

  const columns: DataTableColumn<Teaching>[] = [
    {
      key: 'title',
      header: t('teachings.colTitle'),
      sortable: true,
      card: 'title',
      value: (item) => item.title,
      render: (item) => (
        <Group gap="md" wrap="nowrap" style={{ minWidth: 0 }}>
          {item.coverUrl ? (
            <img src={item.coverUrl} alt="" width={44} height={44} style={{ borderRadius: 10, objectFit: 'cover', flexShrink: 0 }} />
          ) : (
            <ItemIcon icon={item.media?.kind === 'VIDEO' ? IconMovie : IconMicrophone} color={item.status === 'PUBLISHED' ? 'blue' : 'gray'} />
          )}
          <div style={{ minWidth: 0 }}>
            <Group gap={8} wrap="nowrap">
              <Text fw={600} lineClamp={2}>
                {item.title}
              </Text>
              {lacksOwnImage(item.coverSource) && (
                <Tooltip multiline w={260} label={t('teachings.noImageHint', { source: coverSourceLabels[item.coverSource ?? 'none'] })}>
                  <span>
                    <StatusBadge value={{ label: t('teachings.noImage'), color: 'gray' }} />
                  </span>
                </Tooltip>
              )}
            </Group>
            <Text size="sm" c="dimmed" truncate>
              {item.series ? `${item.series.title}${item.episodeNumber ? ` · ${t('teachings.episode', { n: item.episodeNumber })}` : ''}` : t('teachings.noSeries')}
            </Text>
          </div>
        </Group>
      ),
    },
    {
      key: 'preacher',
      header: t('teachings.colPreacher'),
      visibleFrom: 'md',
      value: (item) => fullName(item.preacher),
      render: (item) => (
        <div>
          <Text size="sm">{fullName(item.preacher)}</Text>
          <Text size="xs" c="dimmed">
            {item.branch.name}
          </Text>
        </div>
      ),
    },
    {
      key: 'status',
      header: t('teachings.colStatus'),
      value: (item) => teachingDisplayStatus(item).label,
      render: (item) =>
        isScheduled(item) ? (
          <Tooltip label={t('teachings.visibleOn', { date: formatDateTime(item.publishedAt) })}>
            <span>
              <StatusBadge value={teachingDisplayStatus(item)} dot />
            </span>
          </Tooltip>
        ) : (
          <StatusBadge value={teachingDisplayStatus(item)} dot />
        ),
    },
    {
      key: 'publishedAt',
      header: t('teachings.colPublication'),
      sortable: true,
      visibleFrom: 'sm',
      value: (item) => item.publishedAt,
      render: (item) => (isScheduled(item) ? <Text size="sm" c="blue.7">{formatDateTime(item.publishedAt)}</Text> : formatDate(item.publishedAt)),
    },
    {
      key: 'duration',
      header: t('teachings.colDuration'),
      numeric: true,
      visibleFrom: 'lg',
      value: (item) => item.media?.durationSec ?? null,
      render: (item) => formatDuration(item.media?.durationSec),
    },
    {
      key: 'updatedAt',
      header: t('teachings.colUpdated'),
      sortable: true,
      visibleFrom: 'xl',
      value: (item) => item.updatedAt,
      render: (item) => formatShortDate(item.updatedAt),
    },
  ];

  const counts = query.data?.counts;
  const newHref = `${base}/teachings/new${f.branch ? `?branch=${f.branch}` : ''}`;

  return (
    <>
      <PageHeader
        title={t('teachings.title')}
        description={t('teachings.description')}
        actions={
          <Button component={Link} to={newHref} leftSection={<IconPlus size={18} />} size="md">
            {t('teachings.new')}
          </Button>
        }
      />
      <DraftResumeBanner
        orgId={org.id}
        title={t('teachings.draftsInProgress')}
        onResume={(seriesId) => navigate(`${base}/teachings/new?mode=serie&serie=${seriesId}`)}
        onResumeTeaching={(id) => navigate(`${base}/teachings/new?brouillon=${id}`)}
      />
      <Group mb="md">
        <FilterChips
          label={t('teachings.colStatus')}
          value={f.status}
          onChange={(v) => table.setFilter('status', v)}
          options={TAB_VALUES.map((value) => ({ value, label: t(`teachings.tabs.${value}`), count: counts?.[value] }))}
        />
      </Group>
      <DataTable
        columns={columns}
        data={query.data?.items}
        total={query.data?.total}
        rowKey={(item) => item.id}
        unit={[t('teachings.unitOne'), t('teachings.unitOther')]}
        state={table}
        loading={query.isLoading}
        fetching={query.isFetching}
        error={query.error}
        onRetry={() => void query.refetch()}
        search={{ placeholder: t('teachings.searchPlaceholder') }}
        filters={
          <>
            {(branches.data?.length ?? 0) > 1 && (
              <FilterSelect
                label={t('teachings.allBranches')}
                value={f.branch}
                onChange={(v) => table.setFilters({ branch: v, series: '' })}
                data={branchOptions(branches.data ?? [])}
              />
            )}
            {f.branch && (
              <FilterSelect
                label={t('teachings.allSeries')}
                value={f.series}
                onChange={(v) => table.setFilter('series', v)}
                data={[{ value: 'NONE', label: t('teachings.noSeries') }, ...(series.data ?? []).map((s) => ({ value: s.id, label: s.title }))]}
              />
            )}
            <FilterSelect
              label={t('teachings.allThemes')}
              value={f.theme}
              onChange={(v) => table.setFilter('theme', v)}
              data={(themes.data ?? []).map((item) => ({ value: item.id, label: item.name }))}
              w={170}
            />
            {org.isOrgAdmin ? (
              <FilterSelect
                label={t('teachings.allPreachers')}
                value={f.preacher}
                onChange={(v) => table.setFilter('preacher', v)}
                data={(preachers.data ?? []).map((p) => ({ value: p.id, label: p.name }))}
              />
            ) : (
              user && (
                <FilterSelect
                  label={t('teachings.allPreachers')}
                  value={f.preacher}
                  onChange={(v) => table.setFilter('preacher', v)}
                  data={[{ value: user.id, label: t('teachings.mine') }]}
                  w={190}
                />
              )
            )}
            <FilterSelect
              label={t('teachings.audioVideo')}
              value={f.kind}
              onChange={(v) => table.setFilter('kind', v)}
              data={[
                { value: 'AUDIO', label: t('labels.mediaKind.AUDIO') },
                { value: 'VIDEO', label: t('labels.mediaKind.VIDEO') },
                { value: 'NONE', label: t('teachings.noFile') },
              ]}
              w={150}
            />
          </>
        }
        empty={{
          icon: IconMicrophone,
          title: t('teachings.emptyTitle'),
          description: t('teachings.emptyText'),
          action: (
            <Button component={Link} to={newHref} leftSection={<IconPlus size={16} />}>
              {t('teachings.addFirst')}
            </Button>
          ),
        }}
        onRowClick={(item) => navigate(`${base}/teachings/${item.id}`)}
        rowLabel={(item) => t('teachings.openRow', { title: item.title })}
        rowActions={(item) => [
          { label: t('teachings.open'), icon: IconExternalLink, onClick: () => navigate(`${base}/teachings/${item.id}`) },
          { label: t('teachings.publishNow'), icon: IconSend, hidden: !(item.status === 'DRAFT' || item.status === 'ARCHIVED'), onClick: () => void publishNow(item) },
          { label: t('nav.comments'), icon: IconMessageCircle, hidden: item.status !== 'PUBLISHED', onClick: () => navigate(`${base}/comments?teaching=${item.id}`) },
          { label: t('nav.audience'), icon: IconChartBar, hidden: item.status !== 'PUBLISHED', onClick: () => navigate(`${base}/audience?q=${encodeURIComponent(item.title)}`) },
          { label: t('teachings.archive'), icon: IconArchive, color: 'red', divider: true, hidden: item.status === 'ARCHIVED', onClick: () => confirmArchive(item) },
        ]}
        bulkActions={[
          {
            label: t('common.publish'),
            icon: IconSend,
            disabled: (rows) => !rows.some((item) => item.status === 'DRAFT' || item.status === 'ARCHIVED'),
            confirm: (rows) => {
              const n = rows.filter((item) => item.status === 'DRAFT' || item.status === 'ARCHIVED').length;
              return t('teachings.bulkPublishConfirm', { count: n });
            },
            onClick: async (rows) => {
              await runBulk(
                rows.filter((item) => item.status === 'DRAFT' || item.status === 'ARCHIVED'),
                (item) => api.post(`/teachings/${item.id}/publish`, {}),
                { done: (n) => t('teachings.bulkPublishDone', { count: n }), label: (item) => item.title },
              );
              await refresh();
            },
          },
          {
            label: t('teachings.archive'),
            icon: IconArchive,
            color: 'red',
            disabled: (rows) => rows.every((item) => item.status === 'ARCHIVED'),
            confirm: (rows) => t('teachings.bulkArchiveConfirm', { count: rows.filter((item) => item.status !== 'ARCHIVED').length }),
            onClick: async (rows) => {
              await runBulk(
                rows.filter((item) => item.status !== 'ARCHIVED'),
                (item) => api.post(`/teachings/${item.id}/archive`),
                { done: (n) => t('teachings.bulkArchiveDone', { count: n }), label: (item) => item.title },
              );
              await refresh();
            },
          },
        ]}
        exportName={t('teachings.exportName')}
      />
    </>
  );
}
