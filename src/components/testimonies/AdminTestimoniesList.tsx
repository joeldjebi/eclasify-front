import { Group, Pagination, Skeleton, Stack, Text, TextInput } from '@mantine/core';
import { modals } from '@mantine/modals';
import { IconHeartHandshake, IconSearch } from '@tabler/icons-react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/api/client';
import { type AdminTestimoniesPage, type ModeratedTestimony, TESTIMONIES_KEY } from '@/api/testimonies';
import type { AdminOrganization, Paginated } from '@/api/types';
import { FilterChips, FilterSelect, useTableState } from '@/components/DataTable';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/LoadingState';
import { notifyError, notifySuccess } from '@/utils/notify';
import { ReasonModal } from './ReasonModal';
import { TestimonyCard } from './TestimonyCard';

const ADMIN_HIDE_REASONS = [
  'Contient une promesse médicale',
  'Contient des informations personnelles',
  'Propos irrespectueux',
  'Hors sujet',
] as const;

const DEFAULT_FILTERS = { status: '', hidden: '', organizationId: '' };

/**
 * Super Admin : témoignages de tous les ministères (ou d'un seul avec `organizationId`),
 * filtrables par statut et visibilité ; masquer (motif obligatoire) ou réafficher.
 */
export function AdminTestimoniesList({ organizationId }: { organizationId?: string }) {
  const queryClient = useQueryClient();
  const table = useTableState({ defaultFilters: DEFAULT_FILTERS, defaultLimit: 10 });
  const f = table.filters;
  const orgFilter = organizationId ?? (f.organizationId || undefined);
  const [hiding, setHiding] = useState<ModeratedTestimony | null>(null);

  const orgs = useQuery({
    queryKey: ['admin', 'organizations', 'options'],
    queryFn: () => api.get<Paginated<AdminOrganization>>('/admin/organizations', { limit: 100, sort: 'name', order: 'asc' }),
    staleTime: 5 * 60_000,
    enabled: !organizationId,
  });

  const query = useQuery({
    queryKey: [TESTIMONIES_KEY, 'admin', orgFilter, f.status, f.hidden, table.debouncedSearch, table.page, table.limit],
    queryFn: () =>
      api.get<AdminTestimoniesPage>('/admin/testimonies', {
        organizationId: orgFilter,
        status: f.status || undefined,
        hidden: f.hidden || undefined,
        search: table.debouncedSearch || undefined,
        page: table.page,
        limit: table.limit,
      }),
    placeholderData: keepPreviousData,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: [TESTIMONIES_KEY] });

  const visibility = useMutation({
    mutationFn: ({ id, hidden, reason }: { id: string; hidden: boolean; reason?: string }) =>
      api.patch<ModeratedTestimony>(`/admin/testimonies/${id}/visibility`, { hidden, reason }),
    onSuccess: async (_t, v) => {
      notifySuccess(v.hidden ? 'Témoignage masqué dans l’application.' : 'Témoignage réaffiché.');
      setHiding(null);
      await refresh();
    },
    onError: notifyError,
  });

  const confirmUnhide = (t: ModeratedTestimony) =>
    modals.openConfirmModal({
      title: 'Réafficher ce témoignage ?',
      children: (
        <Text size="sm">
          {t.status === 'APPROVED'
            ? 'Il redeviendra visible dans l’application.'
            : 'Il ne sera visible qu’après validation par l’église.'}
        </Text>
      ),
      labels: { confirm: 'Réafficher', cancel: 'Annuler' },
      onConfirm: () => visibility.mutate({ id: t.id, hidden: false }),
    });

  const counts = query.data?.counts;
  const total = query.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / table.limit));

  return (
    <>
      <Stack gap="sm" mb="md">
        <Group gap="sm" wrap="wrap">
          <FilterChips
            label="Statut"
            value={f.status}
            onChange={(v) => table.setFilter('status', v)}
            options={[
              { value: '', label: 'Tous' },
              { value: 'PENDING', label: 'À valider', count: counts?.PENDING },
              { value: 'APPROVED', label: 'Publiés', count: counts?.APPROVED },
              { value: 'REJECTED', label: 'Refusés', count: counts?.REJECTED },
            ]}
          />
        </Group>
        <Group gap="sm" wrap="wrap">
          <TextInput
            aria-label="Rechercher"
            placeholder="Rechercher dans les témoignages…"
            leftSection={<IconSearch size={16} />}
            value={table.search}
            onChange={(e) => table.setSearch(e.currentTarget.value)}
            w={{ base: '100%', xs: 280 }}
          />
          {!organizationId && (
            <FilterSelect
              label="Tous les ministères"
              value={f.organizationId}
              onChange={(v) => table.setFilter('organizationId', v)}
              data={(orgs.data?.items ?? []).map((o) => ({ value: o.id, label: o.acronym ? `${o.acronym} — ${o.name}` : o.name }))}
              w={240}
            />
          )}
          <FilterSelect
            label="Visibles et masqués"
            value={f.hidden}
            onChange={(v) => table.setFilter('hidden', v)}
            data={[
              { value: 'false', label: 'Visibles' },
              { value: 'true', label: `Masqués${counts ? ` (${counts.HIDDEN})` : ''}` },
            ]}
            w={200}
          />
        </Group>
      </Stack>

      {query.isLoading ? (
        <Stack gap="md">
          {[0, 1].map((i) => (
            <Skeleton key={i} height={220} radius="xl" />
          ))}
        </Stack>
      ) : query.error ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (query.data?.items.length ?? 0) === 0 ? (
        <EmptyState
          icon={IconHeartHandshake}
          title={table.isFiltered ? 'Aucun témoignage pour ces filtres' : 'Aucun témoignage pour le moment'}
          description="Les témoignages écrits par les fidèles, relus par leur église, apparaîtront ici."
        />
      ) : (
        <Stack gap="md" maw={860}>
          <Text size="sm" c="dimmed">
            {total} témoignage{total > 1 ? 's' : ''}
          </Text>
          {query.data!.items.map((t) => (
            <TestimonyCard
              key={t.id}
              testimony={t}
              showOrganization={!organizationId}
              teachingLink={`/admin/teachings?open=${t.teaching.id}`}
              busy={visibility.isPending && visibility.variables?.id === t.id}
              onHide={() => setHiding(t)}
              onUnhide={() => confirmUnhide(t)}
            />
          ))}
          {pages > 1 && <Pagination value={table.page} onChange={table.setPage} total={pages} style={{ alignSelf: 'center' }} />}
        </Stack>
      )}

      <ReasonModal
        opened={hiding !== null}
        title="Masquer ce témoignage ?"
        description="Il disparaîtra de l’application, et l’église ne pourra pas le republier. Le motif est visible par l’église et noté dans le journal d’activité."
        reasons={ADMIN_HIDE_REASONS}
        confirmLabel="Masquer"
        loading={visibility.isPending}
        onClose={() => setHiding(null)}
        onConfirm={(reason) => hiding && visibility.mutate({ id: hiding.id, hidden: true, reason })}
      />
    </>
  );
}
