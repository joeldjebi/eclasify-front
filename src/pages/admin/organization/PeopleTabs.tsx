import { Group, Stack, Text } from '@mantine/core';
import { IconMicrophone, IconUser, IconUsers } from '@tabler/icons-react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import type { AdminOrgMember, AdminOrgPreacher } from '@/api/admin';
import { api } from '@/api/client';
import type { Paginated } from '@/api/types';
import { DataTable, type DataTableColumn, FilterChips, useTableState } from '@/components/DataTable';
import { StatusBadge } from '@/components/StatusBadge';
import { UserAvatar } from '@/components/UserAvatar';
import { formatDate, formatNumber, formatShortDate } from '@/utils/format';
import { orgRoleLabels } from '@/utils/adminLabels';
import { RoleBadge, type OpenTab } from './shared';

const TEAM_FILTERS = { role: '' };

const accountStatus = {
  ACTIVE: null,
  SUSPENDED: { label: 'Compte suspendu', color: 'orange' },
  DELETED: { label: 'Compte supprimé', color: 'gray' },
} as const;

/** Personne : photo, nom, coordonnées. */
function PersonCell({ p, subtitle }: { p: { name: string; firstName: string | null; lastName: string | null; avatarUrl: string | null; phone: string | null; email: string | null; status: keyof typeof accountStatus }; subtitle?: string | null }) {
  const status = accountStatus[p.status];
  return (
    <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
      <UserAvatar user={p} size={36} />
      <div style={{ minWidth: 0 }}>
        <Group gap={6} wrap="nowrap">
          <Text fw={600} size="sm" truncate maw={240}>
            {p.name}
          </Text>
          {status && <StatusBadge value={status} />}
        </Group>
        <Text size="xs" c="dimmed" truncate maw={300}>
          {subtitle ?? ([p.phone, p.email].filter(Boolean).join(' · ') || 'Pas de coordonnées')}
        </Text>
      </div>
    </Group>
  );
}

/** Équipe : tous les membres (tout rôle de branche) et leurs rôles. */
export function TeamTab({ orgId }: { orgId: string }) {
  const navigate = useNavigate();
  const table = useTableState({ prefix: 'e_', defaultFilters: TEAM_FILTERS });
  const query = useQuery({
    queryKey: ['admin', 'organizations', orgId, 'team', table.filters, table.debouncedSearch, table.page, table.limit],
    queryFn: () =>
      api.get<Paginated<AdminOrgMember>>(`/admin/organizations/${orgId}/team`, {
        role: table.filters.role || undefined,
        search: table.debouncedSearch || undefined,
        page: table.page,
        limit: table.limit,
      }),
    placeholderData: keepPreviousData,
  });

  const columns: DataTableColumn<AdminOrgMember>[] = [
    { key: 'name', header: 'Membre', card: 'title', value: (m) => m.name, render: (m) => <PersonCell p={m} /> },
    {
      key: 'roles',
      header: 'Rôles',
      value: (m) => m.roles.map((r) => `${orgRoleLabels[r.role].label} (${r.branch.isMain ? 'Église mère' : r.branch.name})`).join(', '),
      render: (m) => (
        <Group gap={6} wrap="wrap" maw={420}>
          {m.roles.map((r) => (
            <RoleBadge key={r.id} role={r.role} branch={r.branch} />
          ))}
        </Group>
      ),
    },
    { key: 'phone', header: 'Téléphone', visibleFrom: 'xl', card: 'hidden', value: (m) => m.phone },
    { key: 'email', header: 'E-mail', visibleFrom: 'xl', card: 'hidden', value: (m) => m.email },
    { key: 'since', header: 'Dans l’équipe depuis', visibleFrom: 'md', value: (m) => m.since, render: (m) => formatDate(m.since) },
  ];

  return (
    <>
      <Group mb="md">
        <FilterChips
          label="Rôle"
          value={table.filters.role}
          onChange={(v) => table.setFilter('role', v)}
          options={[
            { value: '', label: 'Tous' },
            { value: 'ORG_ADMIN', label: 'Administrateurs' },
            { value: 'BRANCH_ADMIN', label: 'Responsables de branche' },
            { value: 'PREACHER', label: 'Prédicateurs' },
            { value: 'TREASURER', label: 'Trésoriers' },
          ]}
        />
      </Group>
      <DataTable
        columns={columns}
        data={query.data?.items}
        total={query.data?.total}
        rowKey={(m) => m.id}
        unit={['membre', 'membres']}
        state={table}
        loading={query.isLoading}
        fetching={query.isFetching}
        error={query.error}
        onRetry={() => void query.refetch()}
        search={{ placeholder: 'Nom, téléphone ou e-mail…' }}
        empty={{
          icon: IconUsers,
          title: table.isFiltered ? 'Personne ne correspond' : 'Aucun membre dans l’équipe',
          description: table.isFiltered ? 'Essayez un autre nom ou retirez le filtre de rôle.' : 'Les membres apparaîtront ici dès que le ministère invitera son équipe.',
        }}
        onRowClick={(m) => navigate(`/admin/users/${m.id}`)}
        rowLabel={(m) => `Ouvrir la fiche de ${m.name}`}
        rowActions={(m) => [{ label: 'Fiche du compte', icon: IconUser, onClick: () => navigate(`/admin/users/${m.id}`) }]}
        exportName="equipe"
      />
    </>
  );
}

/** Pasteurs : prédicateurs du ministère et l'audience de leurs enseignements. */
export function PreachersTab({ orgId, openTab }: { orgId: string; openTab: OpenTab }) {
  const navigate = useNavigate();
  const table = useTableState({ prefix: 'pa_' });
  const query = useQuery({
    queryKey: ['admin', 'organizations', orgId, 'preachers', table.debouncedSearch, table.page, table.limit],
    queryFn: () =>
      api.get<Paginated<AdminOrgPreacher>>(`/admin/organizations/${orgId}/preachers`, {
        search: table.debouncedSearch || undefined,
        page: table.page,
        limit: table.limit,
      }),
    placeholderData: keepPreviousData,
  });

  const columns: DataTableColumn<AdminOrgPreacher>[] = [
    {
      key: 'name',
      header: 'Pasteur',
      card: 'title',
      value: (p) => p.name,
      render: (p) => <PersonCell p={p} subtitle={[p.title, p.branches.map((b) => b.name).join(', ')].filter(Boolean).join(' · ') || null} />,
    },
    {
      key: 'published',
      header: 'Publiées',
      numeric: true,
      value: (p) => p.published,
      render: (p) => (
        <Stack gap={0} align="flex-end">
          <Text size="sm">{formatNumber(p.published)}</Text>
          {p.teachings > p.published && (
            <Text size="xs" c="dimmed">
              sur {formatNumber(p.teachings)}
            </Text>
          )}
        </Stack>
      ),
    },
    { key: 'listens', header: 'Écoutes', numeric: true, value: (p) => p.listens },
    { key: 'followers', header: 'Abonnés', numeric: true, visibleFrom: 'sm', value: (p) => p.followers },
    { key: 'last', header: 'Dernière publication', visibleFrom: 'md', value: (p) => p.lastPublishedAt, render: (p) => formatShortDate(p.lastPublishedAt) },
    { key: 'phone', header: 'Téléphone', visibleFrom: 'xl', card: 'hidden', value: (p) => p.phone },
  ];

  return (
    <DataTable
      columns={columns}
      data={query.data?.items}
      total={query.data?.total}
      rowKey={(p) => p.id}
      unit={['pasteur', 'pasteurs']}
      state={table}
      loading={query.isLoading}
      fetching={query.isFetching}
      error={query.error}
      onRetry={() => void query.refetch()}
      search={{ placeholder: 'Rechercher un pasteur…' }}
      empty={{
        icon: IconMicrophone,
        title: table.debouncedSearch ? 'Aucun pasteur ne correspond' : 'Aucun pasteur pour l’instant',
        description: table.debouncedSearch ? 'Essayez un autre nom.' : 'Les prédicateurs apparaîtront ici dès qu’ils auront un rôle ou une prédication dans ce ministère.',
      }}
      onRowClick={(p) => openTab('teachings', { p_preacherId: p.id })}
      rowLabel={(p) => `Voir les prédications de ${p.name}`}
      rowActions={(p) => [
        { label: 'Voir ses prédications', icon: IconMicrophone, onClick: () => openTab('teachings', { p_preacherId: p.id }) },
        { label: 'Fiche du compte', icon: IconUser, onClick: () => navigate(`/admin/users/${p.id}`) },
      ]}
      exportName="pasteurs"
    />
  );
}
