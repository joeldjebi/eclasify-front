import { Avatar, Badge, Button, Group, Text, Tooltip } from '@mantine/core';
import { IconExternalLink, IconEye, IconEyeOff, IconMicrophone, IconMovie, IconMusic, IconPlaylist, IconStar, IconX } from '@tabler/icons-react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import type { AdminOrgBranch, AdminOrgSeries, AdminTeachingRow } from '@/api/admin';
import { api } from '@/api/client';
import type { Paginated } from '@/api/types';
import { DataTable, type DataTableColumn, FilterChips, FilterSelect, useTableState } from '@/components/DataTable';
import { StatusBadge } from '@/components/StatusBadge';
import { formatDuration, formatNumber, formatShortDate } from '@/utils/format';
import { seriesTypeLabels, teachingDisplayStatus } from '@/utils/labels';
import { AdminTeachingDrawer } from '../AdminTeachingDrawer';
import type { OpenTab } from './shared';

const TEACHING_FILTERS = { status: '', branchId: '', preacherId: '', seriesId: '', kind: '', hidden: '' };

/** Prédications du ministère : statut, audience, masquage par Eclesify ; fiche en panneau latéral. */
export function TeachingsTab({ orgId }: { orgId: string }) {
  const [params, setParams] = useSearchParams();
  const openId = params.get('open');
  const setOpen = (id: string | null) =>
    setParams(
      (p) => {
        if (id) p.set('open', id);
        else p.delete('open');
        return p;
      },
      { replace: true },
    );
  const table = useTableState({ prefix: 'p_', defaultFilters: TEACHING_FILTERS, defaultSort: { key: 'createdAt', direction: 'desc' } });
  const f = table.filters;
  const branches = useQuery({
    queryKey: ['admin', 'organizations', orgId, 'branches'],
    queryFn: () => api.get<{ items: AdminOrgBranch[]; total: number }>(`/admin/organizations/${orgId}/branches`),
    staleTime: 60_000,
  });
  const query = useQuery({
    queryKey: ['admin', 'teachings', 'organization', orgId, f, table.debouncedSearch, table.page, table.limit, table.sort],
    queryFn: () =>
      api.get<Paginated<AdminTeachingRow>>('/admin/teachings', {
        organizationId: orgId,
        search: table.debouncedSearch || undefined,
        status: f.status || undefined,
        branchId: f.branchId || undefined,
        preacherId: f.preacherId || undefined,
        seriesId: f.seriesId || undefined,
        kind: f.kind || undefined,
        hidden: f.hidden || undefined,
        page: table.page,
        limit: table.limit,
        ...table.sortParams,
      }),
    placeholderData: keepPreviousData,
  });

  const columns: DataTableColumn<AdminTeachingRow>[] = [
    {
      key: 'title',
      header: 'Enseignement',
      sortable: true,
      card: 'title',
      value: (t) => t.title,
      render: (t) => (
        <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
          <Avatar src={t.coverUrl} radius="md" size={40} color="blue" variant="light">
            {t.mediaKind === 'VIDEO' ? <IconMovie size={18} /> : <IconMusic size={18} />}
          </Avatar>
          <div style={{ minWidth: 0 }}>
            <Group gap={6} wrap="nowrap">
              <Text fw={600} size="sm" truncate maw={320}>
                {t.title}
              </Text>
              {t.isHero && (
                <Tooltip label="À la une">
                  <IconStar size={14} color="var(--app-accent)" />
                </Tooltip>
              )}
            </Group>
            <Text size="xs" c="dimmed" truncate maw={340}>
              {t.preacher.name} · {t.branch.name}
              {t.series ? ` · ${t.series.title}` : ''}
              {t.durationSec ? ` · ${formatDuration(t.durationSec)}` : ''}
            </Text>
          </div>
        </Group>
      ),
    },
    {
      key: 'status',
      header: 'Statut',
      value: (t) => teachingDisplayStatus(t).label,
      render: (t) => <StatusBadge value={teachingDisplayStatus(t)} dot />,
    },
    {
      key: 'hidden',
      header: 'Masquage',
      visibleFrom: 'sm',
      value: (t) => (t.hiddenByAdmin ? `Oui : ${t.adminHiddenReason ?? ''}` : 'Non'),
      render: (t) =>
        t.hiddenByAdmin ? (
          <Tooltip label={t.adminHiddenReason ?? 'Sans motif'} multiline w={260}>
            <span>
              <StatusBadge value={{ label: 'Masqué', color: 'orange' }} />
            </span>
          </Tooltip>
        ) : (
          <Text size="sm" c="dimmed">
            Non
          </Text>
        ),
    },
    { key: 'listens', header: 'Écoutes', numeric: true, visibleFrom: 'sm', value: (t) => t.counts.qualifiedListens },
    { key: 'likes', header: 'J’aime', numeric: true, visibleFrom: 'lg', value: (t) => t.counts.likes },
    { key: 'shares', header: 'Partages', numeric: true, visibleFrom: 'xl', value: (t) => t.counts.shares ?? 0 },
    { key: 'downloads', header: 'Téléch.', numeric: true, visibleFrom: 'xl', value: (t) => t.counts.downloads ?? 0 },
    { key: 'comments', header: 'Comm.', numeric: true, visibleFrom: 'lg', value: (t) => t.counts.comments },
    { key: 'publishedAt', header: 'Publiée', sortable: true, visibleFrom: 'md', value: (t) => t.publishedAt, render: (t) => formatShortDate(t.publishedAt) },
  ];

  const branchName = branches.data?.items.find((b) => b.id === f.branchId)?.name;
  const scoped = [f.preacherId && 'ce pasteur', f.seriesId && 'cette série'].filter(Boolean);

  return (
    <>
      <Group mb="md" justify="space-between" wrap="wrap" gap="sm">
        <FilterChips
          label="Statut"
          value={f.status}
          onChange={(v) => table.setFilter('status', v)}
          options={[
            { value: '', label: 'Toutes' },
            { value: 'PUBLISHED', label: 'Publiées' },
            { value: 'PENDING_APPROVAL', label: 'À valider' },
            { value: 'DRAFT', label: 'Brouillons' },
            { value: 'ARCHIVED', label: 'Archivées' },
          ]}
        />
        {scoped.length > 0 && (
          <Button size="xs" variant="light" rightSection={<IconX size={14} />} onClick={() => table.setFilters({ preacherId: '', seriesId: '' })}>
            Filtré sur {scoped.join(' et ')} — tout afficher
          </Button>
        )}
      </Group>
      <DataTable
        columns={columns}
        data={query.data?.items}
        total={query.data?.total}
        rowKey={(t) => t.id}
        unit={['prédication', 'prédications']}
        state={table}
        loading={query.isLoading}
        fetching={query.isFetching}
        error={query.error}
        onRetry={() => void query.refetch()}
        search={{ placeholder: 'Rechercher un titre…' }}
        filters={
          <>
            {(branches.data?.items.length ?? 0) > 1 && (
              <FilterSelect
                label="Toutes les branches"
                value={f.branchId}
                onChange={(v) => table.setFilter('branchId', v)}
                data={(branches.data?.items ?? []).map((b) => ({ value: b.id, label: b.isMain ? `${b.name} (église mère)` : b.name }))}
                w={220}
              />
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
            <FilterSelect
              label="Visibilité"
              value={f.hidden}
              onChange={(v) => table.setFilter('hidden', v)}
              data={[
                { value: 'true', label: 'Masquées par Eclesify' },
                { value: 'false', label: 'Non masquées' },
              ]}
              w={190}
            />
          </>
        }
        empty={{
          icon: IconMicrophone,
          title: table.isFiltered || table.debouncedSearch ? 'Aucune prédication ne correspond' : 'Aucune prédication pour l’instant',
          description:
            table.isFiltered || table.debouncedSearch
              ? `Essayez une autre recherche ou retirez des filtres${branchName ? ` (branche ${branchName})` : ''}.`
              : 'Les prédications du ministère apparaîtront ici dès leur dépôt.',
        }}
        onRowClick={(t) => setOpen(t.id)}
        rowLabel={(t) => `Ouvrir ${t.title}`}
        rowActions={(t) => [
          { label: 'Ouvrir la fiche', icon: t.hiddenByAdmin ? IconEyeOff : IconEye, onClick: () => setOpen(t.id) },
          { label: 'Ouvrir dans Prédications', icon: IconExternalLink, onClick: () => window.open(`/admin/teachings?open=${t.id}`, '_blank') },
        ]}
        rowStyle={(t) => (t.hiddenByAdmin ? { opacity: 0.8 } : undefined)}
        exportName="predications-ministere"
      />
      <AdminTeachingDrawer teachingId={openId} onClose={() => setOpen(null)} />
    </>
  );
}

const SERIES_FILTERS = { type: '' };

/** Séries et podcasts du ministère. */
export function SeriesTab({ orgId, openTab }: { orgId: string; openTab: OpenTab }) {
  const table = useTableState({ prefix: 's_', defaultFilters: SERIES_FILTERS });
  const query = useQuery({
    queryKey: ['admin', 'organizations', orgId, 'series', table.filters, table.debouncedSearch, table.page, table.limit],
    queryFn: () =>
      api.get<Paginated<AdminOrgSeries>>(`/admin/organizations/${orgId}/series`, {
        type: table.filters.type || undefined,
        search: table.debouncedSearch || undefined,
        page: table.page,
        limit: table.limit,
      }),
    placeholderData: keepPreviousData,
  });

  const columns: DataTableColumn<AdminOrgSeries>[] = [
    {
      key: 'title',
      header: 'Série',
      card: 'title',
      value: (s) => s.title,
      render: (s) => (
        <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
          <Avatar src={s.coverUrl} radius="md" size={40} color="blue" variant="light">
            <IconPlaylist size={18} />
          </Avatar>
          <div style={{ minWidth: 0 }}>
            <Group gap={6} wrap="nowrap">
              <Text fw={600} size="sm" truncate maw={300}>
                {s.title}
              </Text>
              <Badge size="xs" variant="light" color={s.type === 'PODCAST' ? 'violet' : 'blue'} radius="sm" tt="none">
                {s.type === 'PODCAST' ? 'Podcast' : 'Série'}
              </Badge>
            </Group>
            <Text size="xs" c="dimmed" truncate maw={340}>
              {s.branch.isMain ? 'Église mère' : s.branch.name}
              {s.description ? ` · ${s.description}` : ''}
            </Text>
          </div>
        </Group>
      ),
    },
    {
      key: 'episodes',
      header: 'Épisodes publiés',
      numeric: true,
      value: (s) => s.published,
      render: (s) => `${formatNumber(s.published)} / ${formatNumber(s.episodes)}`,
    },
    { key: 'listens', header: 'Écoutes', numeric: true, visibleFrom: 'sm', value: (s) => s.listens },
    { key: 'last', header: 'Dernier épisode', visibleFrom: 'md', value: (s) => s.lastPublishedAt, render: (s) => formatShortDate(s.lastPublishedAt) },
    { key: 'type', header: 'Type', card: 'hidden', exportable: true, visibleFrom: 'xl', value: (s) => seriesTypeLabels[s.type] },
    { key: 'createdAt', header: 'Créée', visibleFrom: 'lg', value: (s) => s.createdAt, render: (s) => formatShortDate(s.createdAt) },
  ];

  return (
    <>
      <Group mb="md">
        <FilterChips
          label="Type"
          value={table.filters.type}
          onChange={(v) => table.setFilter('type', v)}
          options={[
            { value: '', label: 'Toutes' },
            { value: 'SERIES', label: 'Séries' },
            { value: 'PODCAST', label: 'Podcasts' },
          ]}
        />
      </Group>
      <DataTable
        columns={columns}
        data={query.data?.items}
        total={query.data?.total}
        rowKey={(s) => s.id}
        unit={['série', 'séries']}
        state={table}
        loading={query.isLoading}
        fetching={query.isFetching}
        error={query.error}
        onRetry={() => void query.refetch()}
        search={{ placeholder: 'Rechercher une série…' }}
        empty={{
          icon: IconPlaylist,
          title: table.isFiltered || table.debouncedSearch ? 'Aucune série ne correspond' : 'Aucune série pour l’instant',
          description: table.isFiltered || table.debouncedSearch ? 'Essayez une autre recherche.' : 'Le ministère peut regrouper ses prédications en séries ou en podcasts.',
        }}
        onRowClick={(s) => openTab('teachings', { p_seriesId: s.id })}
        rowLabel={(s) => `Voir les épisodes de ${s.title}`}
        rowActions={(s) => [{ label: 'Voir les épisodes', icon: IconMicrophone, onClick: () => openTab('teachings', { p_seriesId: s.id }) }]}
        exportName="series"
      />
    </>
  );
}
