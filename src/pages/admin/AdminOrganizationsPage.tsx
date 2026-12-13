import { Group, Text } from '@mantine/core';
import { IconBuildingChurch, IconHistory } from '@tabler/icons-react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { usePendingCounts } from '@/api/admin';
import { api } from '@/api/client';
import { useActiveCountries } from '@/api/hooks';
import type { AdminOrganization, Paginated } from '@/api/types';
import { DataTable, type DataTableColumn, FilterChips, FilterSelect, useTableState } from '@/components/DataTable';
import { OrgLogo } from '@/components/OrgLogo';
import { OrgName } from '@/components/OrgName';
import { PageHeader } from '@/components/PageHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { formatShortDate } from '@/utils/format';
import { verificationLabels } from '@/utils/labels';

// File d'attente de vérification par défaut ; « ALL » pour tous les ministères
const DEFAULT_FILTERS = { status: 'PENDING', country: '' };

export function AdminOrganizationsPage() {
  const navigate = useNavigate();
  const countries = useActiveCountries();
  const counts = usePendingCounts().data?.organizationsByStatus;
  const table = useTableState({ defaultFilters: DEFAULT_FILTERS, defaultSort: { key: 'createdAt', direction: 'desc' } });
  const f = table.filters;

  const query = useQuery({
    queryKey: ['admin', 'organizations', f, table.debouncedSearch, table.page, table.limit, table.sort],
    queryFn: () =>
      api.get<Paginated<AdminOrganization>>('/admin/organizations', {
        status: f.status === 'ALL' ? undefined : f.status,
        country: f.country || undefined,
        search: table.debouncedSearch || undefined,
        page: table.page,
        limit: table.limit,
        ...table.sortParams,
      }),
    placeholderData: keepPreviousData,
  });

  const columns: DataTableColumn<AdminOrganization>[] = [
    {
      key: 'name',
      header: 'Ministère',
      sortable: true,
      card: 'title',
      value: (o) => o.name,
      render: (org) => (
        <Group gap="md" wrap="nowrap">
          <OrgLogo name={org.name} acronym={org.acronym} logoUrl={org.logoUrl} size={40} radius={10} color={org.verificationStatus === 'VERIFIED' ? 'blue' : 'gray'} />
          <div style={{ minWidth: 0 }}>
            <Text fw={600} component="div">
              <OrgName name={org.name} acronym={org.acronym} />
            </Text>
            <Text size="sm" c="dimmed">
              {org._count?.branches ?? 0} branche(s)
            </Text>
          </div>
        </Group>
      ),
    },
    { key: 'country', header: 'Pays', visibleFrom: 'sm', value: (o) => o.country.name },
    {
      key: 'status',
      header: 'Statut',
      value: (o) => verificationLabels[o.verificationStatus].label,
      render: (o) => <StatusBadge value={verificationLabels[o.verificationStatus]} dot />,
    },
    { key: 'createdAt', header: 'Inscrit', sortable: true, visibleFrom: 'md', value: (o) => o.createdAt, render: (o) => formatShortDate(o.createdAt) },
  ];

  return (
    <>
      <PageHeader title="Ministères" description="Vérifiez les ministères avant qu'ils puissent publier et recevoir des semences." />
      <Group mb="md">
        <FilterChips
          label="Statut de vérification"
          value={f.status}
          onChange={(v) => table.setFilter('status', v)}
          options={[
            { value: 'PENDING', label: 'En attente', count: counts?.PENDING },
            { value: 'VERIFIED', label: 'Vérifiés', count: counts?.VERIFIED },
            { value: 'REJECTED', label: 'Refusés', count: counts?.REJECTED },
            { value: 'SUSPENDED', label: 'Suspendus', count: counts?.SUSPENDED },
            { value: 'ALL', label: 'Tous' },
          ]}
        />
      </Group>
      <DataTable
        columns={columns}
        data={query.data?.items}
        total={query.data?.total}
        rowKey={(o) => o.id}
        unit={['ministère', 'ministères']}
        state={table}
        loading={query.isLoading}
        fetching={query.isFetching}
        error={query.error}
        onRetry={() => void query.refetch()}
        search={{ placeholder: 'Rechercher un ministère…' }}
        filters={
          <FilterSelect
            label="Tous les pays"
            value={f.country}
            onChange={(v) => table.setFilter('country', v)}
            data={(countries.data ?? []).map((c) => ({ value: c.iso2, label: c.name }))}
            w={170}
          />
        }
        empty={{
          icon: IconBuildingChurch,
          title: f.status === 'PENDING' ? 'Aucun ministère en attente' : 'Aucun ministère trouvé',
          description: f.status === 'PENDING' ? 'Tout est à jour : aucune vérification à faire.' : 'Essayez une autre recherche ou retirez des filtres.',
        }}
        onRowClick={(o) => navigate(`/admin/organizations/${o.id}`)}
        rowLabel={(o) => `Ouvrir ${o.name}`}
        rowActions={(o) => [
          { label: 'Ouvrir la fiche', icon: IconBuildingChurch, onClick: () => navigate(`/admin/organizations/${o.id}`) },
          { label: 'Journal d’activité', icon: IconHistory, onClick: () => navigate(`/admin/audit-logs?organizationId=${o.id}`) },
        ]}
        exportName="ministeres"
      />
    </>
  );
}
