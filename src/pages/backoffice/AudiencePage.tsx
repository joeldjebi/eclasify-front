import { SegmentedControl, SimpleGrid, Text } from '@mantine/core';
import { IconChartBar, IconHeart, IconMessageCircle, IconProgressCheck, IconShare3, IconUserCheck } from '@tabler/icons-react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { api } from '@/api/client';
import { useBranches } from '@/api/hooks';
import type { AudiencePage as AudienceData, AudienceRow } from '@/api/types';
import { DataTable, type DataTableColumn, FilterSelect, useTableState } from '@/components/DataTable';
import { PageHeader } from '@/components/PageHeader';
import { StatCard } from '@/components/StatCard';
import { useOrg } from '@/layouts/OrgContext';
import { useT } from '@/i18n';
import { formatDate, formatDuration, formatNumber, formatPercent, fullName } from '@/utils/format';
import { branchOptions } from '@/utils/tree';

const DEFAULT_FILTERS = { days: '30', branch: '', kind: '' };

/** Audience par enseignement : tableau triable sur toutes les colonnes, période de 7, 30 ou 90 jours. */
export function AudiencePage() {
  const { org } = useOrg();
  const navigate = useNavigate();
  const { t } = useT();
  const branches = useBranches(org.id);
  const table = useTableState({ defaultFilters: DEFAULT_FILTERS, defaultSort: { key: 'uniqueListeners', direction: 'desc' } });
  const f = table.filters;

  const query = useQuery({
    queryKey: ['organizations', org.id, 'audience', f, table.debouncedSearch, table.page, table.limit, table.sort],
    queryFn: () =>
      api.get<AudienceData>(`/organizations/${org.id}/audience`, {
        days: f.days,
        branchId: f.branch || undefined,
        kind: f.kind || undefined,
        search: table.debouncedSearch || undefined,
        page: table.page,
        limit: table.limit,
        ...table.sortParams,
      }),
    placeholderData: keepPreviousData,
  });
  const totals = query.data?.totals;

  const stat = (key: keyof AudienceRow['stats'], header: string, extra: Partial<DataTableColumn<AudienceRow>> = {}): DataTableColumn<AudienceRow> => ({
    key,
    header,
    numeric: true,
    sortable: true,
    wrapHeader: true,
    width: 104,
    value: (r) => r.stats[key],
    ...extra,
  });

  // Colonnes essentielles toujours visibles ; les autres apparaissent quand la place le permet
  // (toutes restent dans l'export CSV).
  const columns: DataTableColumn<AudienceRow>[] = [
    {
      key: 'title',
      header: t('audience.colTeaching'),
      sortable: true,
      card: 'title',
      value: (r) => r.title,
      render: (r) => (
        <div style={{ minWidth: 220, maxWidth: 420 }}>
          <Text fw={600} size="sm" lineClamp={2}>
            {r.title}
          </Text>
          <Text size="xs" c="dimmed" lineClamp={1}>
            {fullName(r.preacher)} · {r.branch.name}
            {r.publishedAt ? ` · ${formatDate(r.publishedAt)}` : ''}
            {r.status === 'ARCHIVED' ? ` · ${t('audience.archived')}` : ''}
          </Text>
        </div>
      ),
    },
    { key: 'publishedAt', header: t('audience.colPublishedAt'), exportOnly: true, value: (r) => r.publishedAt },
    stat('uniqueListeners', t('audience.colUniqueListeners')),
    stat('qualifiedListens', t('audience.colQualifiedListens'), { visibleFrom: 'lg' }),
    stat('listens', t('audience.colPlays'), { visibleFrom: 'xl' }),
    stat('likes', t('audience.likes'), { visibleFrom: 'sm' }),
    stat('openedShares', t('audience.openedShares'), { visibleFrom: 'lg' }),
    stat('comments', t('audience.comments'), { visibleFrom: 'xl', width: 120 }),
    stat('completionRate', t('audience.completion'), { render: (r) => formatPercent(r.stats.completionRate) }),
    stat('secondsListened', t('audience.colListeningTime'), { visibleFrom: 'xl', render: (r) => formatDuration(r.stats.secondsListened) }),
  ];

  return (
    <>
      <PageHeader
        title={t('audience.title')}
        description={t('audience.description')}
        actions={
          <SegmentedControl
            value={f.days}
            onChange={(v) => table.setFilter('days', v)}
            data={[
              { value: '7', label: t('audience.days', { count: 7 }) },
              { value: '30', label: t('audience.days', { count: 30 }) },
              { value: '90', label: t('audience.days', { count: 90 }) },
            ]}
            aria-label={t('audience.period')}
          />
        }
      />
      <SimpleGrid cols={{ base: 2, md: 3, lg: 5 }} mb="lg">
        <StatCard label={t('audience.qualifiedListeners')} value={formatNumber(totals?.uniqueListeners)} caption={t('audience.qualifiedListensCount', { count: totals?.qualifiedListens ?? 0 })} icon={IconUserCheck} />
        <StatCard label={t('audience.likes')} value={formatNumber(totals?.likes)} icon={IconHeart} />
        <StatCard label={t('audience.openedShares')} value={formatNumber(totals?.openedShares)} caption={t('audience.outOfLinks', { count: totals?.shares ?? 0 })} icon={IconShare3} />
        <StatCard label={t('audience.comments')} value={formatNumber(totals?.comments ?? 0)} icon={IconMessageCircle} />
        <StatCard label={t('audience.completion')} value={formatPercent(totals?.completionRate)} caption={t('audience.ofStartedPlays')} icon={IconProgressCheck} />
      </SimpleGrid>
      <DataTable
        columns={columns}
        data={query.data?.items}
        total={query.data?.total}
        rowKey={(r) => r.id}
        unit={[t('audience.unitOne'), t('audience.unitOther')]}
        state={table}
        loading={query.isLoading}
        fetching={query.isFetching}
        error={query.error}
        onRetry={() => void query.refetch()}
        search={{ placeholder: t('audience.searchPlaceholder') }}
        filters={
          <>
            {(branches.data?.length ?? 0) > 1 && (
              <FilterSelect label={t('audience.allBranches')} value={f.branch} onChange={(v) => table.setFilter('branch', v)} data={branchOptions(branches.data ?? [])} />
            )}
            <FilterSelect
              label={t('audience.audioAndVideo')}
              value={f.kind}
              onChange={(v) => table.setFilter('kind', v)}
              data={[
                { value: 'AUDIO', label: t('labels.mediaKind.AUDIO') },
                { value: 'VIDEO', label: t('labels.mediaKind.VIDEO') },
              ]}
              w={150}
            />
          </>
        }
        empty={{
          icon: IconChartBar,
          title: t('audience.emptyTitle'),
          description: t('audience.emptyDescription'),
        }}
        onRowClick={(r) => navigate(`/o/${org.id}/teachings/${r.id}`)}
        rowLabel={(r) => t('audience.openRow', { title: r.title })}
        exportName={`audience-${f.days}j`}
        minWidth={720}
        scrollX
      />
      <Text size="xs" c="dimmed" mt="sm">
        {t('audience.footnote')}
      </Text>
    </>
  );
}
