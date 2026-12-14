import { Badge, Group, Stack, Text } from '@mantine/core';
import { IconBuildingChurch, IconMicrophone } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import type { AdminOrgBranch, OrgCurrency } from '@/api/admin';
import { api } from '@/api/client';
import { DataTable, type DataTableColumn, useTableState } from '@/components/DataTable';
import { StatusBadge } from '@/components/StatusBadge';
import { formatDate, formatMoney } from '@/utils/format';
import type { OpenTab } from './shared';

/** Branches du ministère : église mère d'abord, responsables et chiffres clés. */
export function BranchesTab({ orgId, currency, openTab }: { orgId: string; currency: OrgCurrency | undefined; openTab: OpenTab }) {
  const table = useTableState({ prefix: 'b_' });
  const query = useQuery({
    queryKey: ['admin', 'organizations', orgId, 'branches'],
    queryFn: () => api.get<{ items: AdminOrgBranch[]; total: number }>(`/admin/organizations/${orgId}/branches`),
  });

  const columns: DataTableColumn<AdminOrgBranch>[] = [
    {
      key: 'name',
      header: 'Branche',
      card: 'title',
      sortable: true,
      value: (b) => b.name,
      render: (b) => (
        <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
          <IconBuildingChurch size={20} stroke={1.6} color={b.isMain ? 'var(--app-accent)' : 'var(--app-text-secondary)'} style={{ flexShrink: 0 }} />
          <div style={{ minWidth: 0 }}>
            <Group gap={6} wrap="nowrap">
              <Text fw={600} truncate maw={260}>
                {b.name}
              </Text>
              {b.isMain && (
                <Badge size="xs" variant="light" radius="sm">
                  Église mère
                </Badge>
              )}
            </Group>
            <Text size="xs" c="dimmed" truncate maw={300}>
              {[b.city, b.address].filter(Boolean).join(' · ') || 'Adresse non renseignée'}
              {b.parentName && !b.isMain ? ` · rattachée à ${b.parentName}` : ''}
            </Text>
          </div>
        </Group>
      ),
    },
    {
      key: 'managers',
      header: 'Responsables',
      visibleFrom: 'md',
      value: (b) => b.managers.map((m) => m.name).join(', '),
      render: (b) =>
        b.managers.length ? (
          <Stack gap={0}>
            {b.managers.slice(0, 3).map((m) => (
              <Text key={`${m.id}-${m.role}`} size="sm" truncate maw={200}>
                {m.name}
              </Text>
            ))}
            {b.managers.length > 3 && (
              <Text size="xs" c="dimmed">
                et {b.managers.length - 3} autre(s)
              </Text>
            )}
          </Stack>
        ) : (
          <Text size="sm" c="dimmed">
            —
          </Text>
        ),
    },
    { key: 'published', header: 'Publiées', numeric: true, sortable: true, value: (b) => b.published },
    { key: 'members', header: 'Équipe', numeric: true, sortable: true, visibleFrom: 'sm', value: (b) => b.members },
    { key: 'followers', header: 'Abonnés', numeric: true, sortable: true, visibleFrom: 'lg', value: (b) => b.followers },
    { key: 'listens', header: 'Écoutes', numeric: true, sortable: true, visibleFrom: 'md', value: (b) => b.listens },
    {
      key: 'seeds',
      header: 'Semences',
      numeric: true,
      sortable: true,
      visibleFrom: 'lg',
      value: (b) => b.seedsAmount,
      render: (b) => (b.seedsCount ? formatMoney(b.seedsAmount, currency ?? 'FCFA') : '—'),
    },
    {
      key: 'status',
      header: 'Statut',
      value: (b) => (b.isActive ? 'Active' : 'Désactivée'),
      render: (b) => <StatusBadge value={b.isActive ? { label: 'Active', color: 'green' } : { label: 'Désactivée', color: 'gray' }} dot />,
    },
    { key: 'createdAt', header: 'Créée le', visibleFrom: 'xl', sortable: true, value: (b) => b.createdAt, render: (b) => formatDate(b.createdAt) },
  ];

  return (
    <DataTable
      mode="client"
      columns={columns}
      data={query.data?.items}
      rowKey={(b) => b.id}
      unit={['branche', 'branches']}
      state={table}
      loading={query.isLoading}
      fetching={query.isFetching}
      error={query.error}
      onRetry={() => void query.refetch()}
      search={{ placeholder: 'Rechercher une branche ou une ville…', text: (b) => `${b.name} ${b.city ?? ''} ${b.address ?? ''}` }}
      empty={{ icon: IconBuildingChurch, title: 'Aucune branche', description: 'Ce ministère n’a pas encore de branche.' }}
      rowActions={(b) => [
        { label: 'Voir ses prédications', icon: IconMicrophone, onClick: () => openTab('teachings', { p_branchId: b.id }) },
      ]}
      onRowClick={(b) => openTab('teachings', { p_branchId: b.id })}
      rowLabel={(b) => `Voir les prédications de ${b.name}`}
      rowStyle={(b) => (b.isActive ? undefined : { opacity: 0.7 })}
      exportName="branches"
    />
  );
}
