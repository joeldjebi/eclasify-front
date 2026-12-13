import { Anchor, Button, Code, Collapse, Group, Text, TextInput } from '@mantine/core';
import { IconHistory, IconX } from '@tabler/icons-react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import type { AdminAuditEntry, AdminAuditPage } from '@/api/admin';
import { api } from '@/api/client';
import type { AdminOrganization, Paginated } from '@/api/types';
import { DataTable, type DataTableColumn, FilterSelect, useTableState } from '@/components/DataTable';
import { PageHeader } from '@/components/PageHeader';
import { UserAvatar } from '@/components/UserAvatar';
import { auditActionFamilies, auditTargetLink, describeAudit } from '@/utils/adminLabels';
import { formatDateTime, fullName } from '@/utils/format';

const DEFAULT_FILTERS = { action: '', entityType: '', entityId: '', actor: '', organizationId: '', from: '', to: '' };

/** Phrase lisible + détails techniques repliables. */
function AuditDescription({ e }: { e: AdminAuditEntry }) {
  const [open, setOpen] = useState(false);
  const target = auditTargetLink(e);
  const hasData = e.data && Object.keys(e.data).length > 0;
  return (
    <div style={{ minWidth: 0 }}>
      <Text size="sm">{describeAudit(e)}</Text>
      <Group gap="sm">
        {target && (
          <Anchor component={Link} to={target} size="xs" onClick={(ev) => ev.stopPropagation()}>
            Voir l’élément
          </Anchor>
        )}
        {hasData && (
          <Anchor
            component="button"
            type="button"
            size="xs"
            c="dimmed"
            onClick={(ev) => {
              ev.stopPropagation();
              setOpen((o) => !o);
            }}
          >
            {open ? 'Masquer les détails' : 'Détails'}
          </Anchor>
        )}
      </Group>
      {hasData && (
        <Collapse expanded={open}>
          <Code block mt={4} style={{ whiteSpace: 'pre-wrap', maxWidth: 520 }}>
            {JSON.stringify(e.data, null, 2)}
          </Code>
        </Collapse>
      )}
    </div>
  );
}

/** Journal d'activité global : qui a fait quoi, sur toute la plateforme. */
export function AdminAuditLogsPage() {
  const table = useTableState({ defaultFilters: DEFAULT_FILTERS });
  const f = table.filters;
  const orgs = useQuery({
    queryKey: ['admin', 'organizations', 'options'],
    queryFn: () => api.get<Paginated<AdminOrganization>>('/admin/organizations', { limit: 100, sort: 'name', order: 'asc' }),
    staleTime: 5 * 60_000,
  });
  const query = useQuery({
    queryKey: ['admin', 'audit-logs', f, table.page, table.limit],
    queryFn: () =>
      api.get<AdminAuditPage>('/admin/audit-logs', {
        action: f.action || undefined,
        entityType: f.entityType || undefined,
        entityId: f.entityId || undefined,
        actor: f.actor || undefined,
        organizationId: f.organizationId || undefined,
        from: f.from || undefined,
        to: f.to || undefined,
        page: table.page,
        limit: table.limit,
      }),
    placeholderData: keepPreviousData,
  });

  const columns: DataTableColumn<AdminAuditEntry>[] = [
    { key: 'createdAt', header: 'Date', width: 170, card: 'subtitle', value: (e) => e.createdAt, render: (e) => <Text size="sm">{formatDateTime(e.createdAt)}</Text> },
    {
      key: 'action',
      header: 'Action',
      card: 'title',
      value: (e) => describeAudit(e),
      render: (e) => <AuditDescription e={e} />,
    },
    {
      key: 'actor',
      header: 'Auteur',
      visibleFrom: 'md',
      value: (e) => (e.actor ? fullName(e.actor) : 'Système'),
      render: (e) =>
        e.actor ? (
          <Group gap="xs" wrap="nowrap">
            <UserAvatar user={e.actor} size={26} />
            <Anchor
              size="sm"
              component="button"
              type="button"
              onClick={(ev) => {
                ev.stopPropagation();
                table.setFilter('actor', e.actor!.id);
              }}
            >
              {fullName(e.actor)}
            </Anchor>
          </Group>
        ) : (
          <Text size="sm" c="dimmed">
            Système
          </Text>
        ),
    },
    {
      key: 'organization',
      header: 'Ministère',
      visibleFrom: 'lg',
      value: (e) => e.organization?.name ?? null,
      render: (e) =>
        e.organization ? (
          <Anchor component={Link} to={`/admin/organizations/${e.organization.id}`} size="sm">
            {e.organization.acronym ?? e.organization.name}
          </Anchor>
        ) : (
          '—'
        ),
    },
  ];

  const specific = [f.entityId && 'cet élément', f.actor && 'cette personne'].filter(Boolean);

  return (
    <>
      <PageHeader
        title="Journal d’activité"
        description="Toutes les actions importantes, sur toute la plateforme. Les adresses IP ne sont pas enregistrées dans ce journal."
      />
      {specific.length > 0 && (
        <Group mb="sm">
          <Button
            size="xs"
            variant="light"
            rightSection={<IconX size={14} />}
            onClick={() => table.setFilters({ entityId: '', actor: '', entityType: '' })}
          >
            Filtré sur {specific.join(' et ')} — tout afficher
          </Button>
        </Group>
      )}
      <DataTable
        columns={columns}
        data={query.data?.items}
        total={query.data?.total}
        rowKey={(e) => e.id}
        unit={['action', 'actions']}
        state={table}
        loading={query.isLoading}
        fetching={query.isFetching}
        error={query.error}
        onRetry={() => void query.refetch()}
        filters={
          <>
            <FilterSelect
              label="Toutes les actions"
              value={f.action}
              onChange={(v) => table.setFilter('action', v)}
              data={auditActionFamilies}
              w={210}
            />
            <FilterSelect
              label="Tous les ministères"
              value={f.organizationId}
              onChange={(v) => table.setFilter('organizationId', v)}
              data={(orgs.data?.items ?? []).map((o) => ({ value: o.id, label: o.acronym ? `${o.acronym} — ${o.name}` : o.name }))}
              w={220}
            />
            <TextInput type="date" aria-label="Du" value={f.from} onChange={(e) => table.setFilter('from', e.currentTarget.value)} w={{ base: '100%', xs: 150 }} />
            <TextInput type="date" aria-label="Au" value={f.to} onChange={(e) => table.setFilter('to', e.currentTarget.value)} w={{ base: '100%', xs: 150 }} />
          </>
        }
        empty={{ icon: IconHistory, title: 'Aucune action', description: 'Aucune action ne correspond à ces filtres.' }}
        exportName="journal-activite"
        toolbar
      />
    </>
  );
}
