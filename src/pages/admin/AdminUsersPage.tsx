import { Group, Text } from '@mantine/core';
import { IconUsers } from '@tabler/icons-react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import type { AdminUser } from '@/api/admin';
import { api } from '@/api/client';
import { useActiveCountries } from '@/api/hooks';
import type { Paginated } from '@/api/types';
import { DataTable, type DataTableColumn, FilterChips, FilterSelect, useTableState } from '@/components/DataTable';
import { PageHeader } from '@/components/PageHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { UserAvatar } from '@/components/UserAvatar';
import { accountStatusLabels, userRoleLabels } from '@/utils/adminLabels';
import { formatShortDate, fullName } from '@/utils/format';

const DEFAULT_FILTERS = { status: '', role: '', country: '' };

/** Tous les comptes de la plateforme : recherche, filtres, accès à la fiche. */
export function AdminUsersPage() {
  const navigate = useNavigate();
  const countries = useActiveCountries();
  const table = useTableState({ defaultFilters: DEFAULT_FILTERS, defaultSort: { key: 'createdAt', direction: 'desc' } });
  const f = table.filters;

  const query = useQuery({
    queryKey: ['admin', 'users', f, table.debouncedSearch, table.page, table.limit, table.sort],
    queryFn: () =>
      api.get<Paginated<AdminUser>>('/admin/users', {
        search: table.debouncedSearch || undefined,
        status: f.status || undefined,
        role: f.role || undefined,
        country: f.country || undefined,
        page: table.page,
        limit: table.limit,
        ...table.sortParams,
      }),
    placeholderData: keepPreviousData,
  });

  const columns: DataTableColumn<AdminUser>[] = [
    {
      key: 'name',
      header: 'Personne',
      sortable: true,
      card: 'title',
      value: (u) => fullName(u),
      render: (u) => (
        <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
          <UserAvatar user={u} size={36} />
          <div style={{ minWidth: 0 }}>
            <Text fw={600} truncate maw={260}>
              {fullName(u)}
            </Text>
            <Text size="xs" c="dimmed" truncate maw={260}>
              {[u.phone, u.email].filter(Boolean).join(' · ') || '—'}
            </Text>
          </div>
        </Group>
      ),
    },
    {
      key: 'roles',
      header: 'Profil',
      value: (u) => u.roles.map((r) => userRoleLabels[r]).join(', '),
      render: (u) => (
        <div>
          <Text size="sm">{u.roles.map((r) => userRoleLabels[r]).join(' · ')}</Text>
          {u.organizations.length > 0 && (
            <Text size="xs" c="dimmed" truncate maw={220}>
              {u.organizations.map((o) => o.acronym ?? o.name).join(', ')}
            </Text>
          )}
        </div>
      ),
    },
    { key: 'country', header: 'Pays', visibleFrom: 'md', value: (u) => u.country?.name ?? null },
    {
      key: 'status',
      header: 'Statut',
      value: (u) => accountStatusLabels[u.accountStatus].label,
      render: (u) => <StatusBadge value={accountStatusLabels[u.accountStatus]} dot />,
    },
    { key: 'createdAt', header: 'Inscrit', sortable: true, visibleFrom: 'sm', value: (u) => u.createdAt, render: (u) => formatShortDate(u.createdAt) },
  ];

  return (
    <>
      <PageHeader title="Utilisateurs" description="Fidèles, prédicateurs, équipes d’église et Super Admins." />
      <Group mb="md">
        <FilterChips
          label="Statut"
          value={f.status}
          onChange={(v) => table.setFilter('status', v)}
          options={[
            { value: '', label: 'Tous' },
            { value: 'ACTIVE', label: 'Actifs' },
            { value: 'SUSPENDED', label: 'Suspendus' },
            { value: 'DELETION_SCHEDULED', label: 'Suppression programmée' },
            { value: 'DELETED', label: 'Supprimés' },
          ]}
        />
      </Group>
      <DataTable
        columns={columns}
        data={query.data?.items}
        total={query.data?.total}
        rowKey={(u) => u.id}
        unit={['compte', 'comptes']}
        state={table}
        loading={query.isLoading}
        fetching={query.isFetching}
        error={query.error}
        onRetry={() => void query.refetch()}
        search={{ placeholder: 'Nom, téléphone ou e-mail…' }}
        filters={
          <>
            <FilterSelect
              label="Tous les profils"
              value={f.role}
              onChange={(v) => table.setFilter('role', v)}
              data={(Object.keys(userRoleLabels) as (keyof typeof userRoleLabels)[]).map((r) => ({ value: r, label: userRoleLabels[r] }))}
              w={190}
            />
            <FilterSelect
              label="Tous les pays"
              value={f.country}
              onChange={(v) => table.setFilter('country', v)}
              data={(countries.data ?? []).map((c) => ({ value: c.iso2, label: c.name }))}
              w={170}
            />
          </>
        }
        empty={{ icon: IconUsers, title: 'Aucun compte trouvé', description: 'Essayez une autre recherche ou retirez des filtres.' }}
        onRowClick={(u) => navigate(`/admin/users/${u.id}`)}
        rowLabel={(u) => `Ouvrir la fiche de ${fullName(u)}`}
        exportName="utilisateurs"
      />
    </>
  );
}
