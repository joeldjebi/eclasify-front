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
import { formatDate, formatDuration, formatNumber, formatPercent, fullName } from '@/utils/format';
import { branchOptions } from '@/utils/tree';

const DEFAULT_FILTERS = { days: '30', branch: '', kind: '' };

/** Audience par enseignement : tableau triable sur toutes les colonnes, période de 7, 30 ou 90 jours. */
export function AudiencePage() {
  const { org } = useOrg();
  const navigate = useNavigate();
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
    value: (r) => r.stats[key],
    ...extra,
  });

  const columns: DataTableColumn<AudienceRow>[] = [
    {
      key: 'title',
      header: 'Enseignement',
      sortable: true,
      card: 'title',
      value: (r) => r.title,
      render: (r) => (
        <div style={{ minWidth: 0, maxWidth: 340 }}>
          <Text fw={600} lineClamp={1}>
            {r.title}
          </Text>
          <Text size="xs" c="dimmed" lineClamp={1}>
            {fullName(r.preacher)} · {r.branch.name}
            {r.status === 'ARCHIVED' ? ' · archivé' : ''}
          </Text>
        </div>
      ),
    },
    { key: 'publishedAt', header: 'Publié le', sortable: true, visibleFrom: 'xl', value: (r) => r.publishedAt, render: (r) => formatDate(r.publishedAt) },
    stat('uniqueListeners', 'Auditeurs uniques'),
    stat('qualifiedListens', 'Écoutes qualifiées', { visibleFrom: 'md' }),
    stat('listens', 'Lectures', { visibleFrom: 'lg' }),
    stat('likes', 'J’aime'),
    stat('openedShares', 'Partages ouverts', { visibleFrom: 'sm' }),
    stat('comments', 'Commentaires', { visibleFrom: 'md' }),
    stat('completionRate', 'Écoute complète', { render: (r) => formatPercent(r.stats.completionRate) }),
    stat('secondsListened', 'Temps d’écoute', { visibleFrom: 'xl', render: (r) => formatDuration(r.stats.secondsListened) }),
  ];

  return (
    <>
      <PageHeader
        title="Audience"
        description="Ce que les fidèles écoutent, aiment et partagent. L’équipe de l’église n’est pas comptée."
        actions={
          <SegmentedControl
            value={f.days}
            onChange={(v) => table.setFilter('days', v)}
            data={[
              { value: '7', label: '7 jours' },
              { value: '30', label: '30 jours' },
              { value: '90', label: '90 jours' },
            ]}
            aria-label="Période"
          />
        }
      />
      <SimpleGrid cols={{ base: 2, md: 3, lg: 5 }} mb="lg">
        <StatCard label="Auditeurs qualifiés" value={formatNumber(totals?.uniqueListeners)} caption={`${formatNumber(totals?.qualifiedListens)} écoute(s) qualifiée(s)`} icon={IconUserCheck} />
        <StatCard label="J’aime" value={formatNumber(totals?.likes)} icon={IconHeart} />
        <StatCard label="Partages ouverts" value={formatNumber(totals?.openedShares)} caption={`sur ${formatNumber(totals?.shares)} lien(s)`} icon={IconShare3} />
        <StatCard label="Commentaires" value={formatNumber(totals?.comments ?? 0)} icon={IconMessageCircle} />
        <StatCard label="Écoute complète" value={formatPercent(totals?.completionRate)} caption="des lectures commencées" icon={IconProgressCheck} />
      </SimpleGrid>
      <DataTable
        columns={columns}
        data={query.data?.items}
        total={query.data?.total}
        rowKey={(r) => r.id}
        unit={['enseignement', 'enseignements']}
        state={table}
        loading={query.isLoading}
        fetching={query.isFetching}
        error={query.error}
        onRetry={() => void query.refetch()}
        search={{ placeholder: 'Rechercher un titre…' }}
        filters={
          <>
            {(branches.data?.length ?? 0) > 1 && (
              <FilterSelect label="Toutes les branches" value={f.branch} onChange={(v) => table.setFilter('branch', v)} data={branchOptions(branches.data ?? [])} />
            )}
            <FilterSelect
              label="Audio et vidéo"
              value={f.kind}
              onChange={(v) => table.setFilter('kind', v)}
              data={[
                { value: 'AUDIO', label: 'Audio' },
                { value: 'VIDEO', label: 'Vidéo' },
              ]}
              w={150}
            />
          </>
        }
        empty={{
          icon: IconChartBar,
          title: 'Pas encore de statistiques',
          description: 'Publiez un enseignement : ses écoutes, J’aime et partages apparaîtront ici.',
        }}
        onRowClick={(r) => navigate(`/o/${org.id}/teachings/${r.id}`)}
        rowLabel={(r) => `Ouvrir ${r.title}`}
        exportName={`audience-${f.days}j`}
        minWidth={980}
      />
      <Text size="xs" c="dimmed" mt="sm">
        Auditeur qualifié : au moins 25 % du message ou 10 minutes d’écoute. Écoute complète : part des lectures commencées par des fidèles
        connectés et terminées sur la période.
      </Text>
    </>
  );
}
