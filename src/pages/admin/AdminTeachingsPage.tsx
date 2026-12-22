import { Badge, Group, Text, Tooltip } from '@mantine/core';
import { IconEyeOff, IconFlag, IconMicrophone, IconMovie, IconMusic, IconStar } from '@tabler/icons-react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import type { AdminTeaching } from '@/api/admin';
import { api } from '@/api/client';
import { useThemes } from '@/api/hooks';
import type { AdminOrganization, Paginated } from '@/api/types';
import { DataTable, type DataTableColumn, FilterChips, FilterSelect, useTableState } from '@/components/DataTable';
import { PageHeader } from '@/components/PageHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { formatDuration, formatNumber, formatShortDate } from '@/utils/format';
import { teachingDisplayStatus } from '@/utils/labels';
import { adminServantsKey, type AdminServantList } from '@/api/servants';
import { AdminTeachingDrawer } from './AdminTeachingDrawer';

/** Genres d'un contenu (les films, documentaires et dramas viennent des ministères). */
const GENRES: Record<string, string> = { MESSAGE: 'Message', FILM: 'Film', DOCUMENTARY: 'Documentaire', DRAMA: 'Drama' };

const DEFAULT_FILTERS = { status: '', organizationId: '', servantId: '', reported: '', theme: '', kind: '', featured: '', hidden: '', genre: '', filmReview: '' };

/** Toutes les prédications de la plateforme, tous statuts et tous ministères. */
export function AdminTeachingsPage() {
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
  const themes = useThemes();
  const orgs = useQuery({
    queryKey: ['admin', 'organizations', 'options'],
    queryFn: () => api.get<Paginated<AdminOrganization>>('/admin/organizations', { limit: 100, sort: 'name', order: 'asc' }),
    staleTime: 5 * 60_000,
  });
  const servants = useQuery({
    queryKey: [...adminServantsKey, 'options'],
    queryFn: () => api.get<AdminServantList>('/admin/servants', { limit: 100 }),
    staleTime: 5 * 60_000,
  });
  const table = useTableState({ defaultFilters: DEFAULT_FILTERS, defaultSort: { key: 'createdAt', direction: 'desc' } });
  const f = table.filters;

  const query = useQuery({
    queryKey: ['admin', 'teachings', f, table.debouncedSearch, table.page, table.limit, table.sort],
    queryFn: () =>
      api.get<Paginated<AdminTeaching>>('/admin/teachings', {
        search: table.debouncedSearch || undefined,
        status: f.status || undefined,
        organizationId: f.organizationId || undefined,
        servantId: f.servantId || undefined,
        reported: f.reported || undefined,
        theme: f.theme || undefined,
        kind: f.kind || undefined,
        featured: f.featured || undefined,
        hidden: f.hidden || undefined,
        genre: f.genre || undefined,
        filmReview: f.filmReview || undefined,
        page: table.page,
        limit: table.limit,
        ...table.sortParams,
      }),
    placeholderData: keepPreviousData,
  });

  const columns: DataTableColumn<AdminTeaching>[] = [
    {
      key: 'title',
      header: 'Enseignement',
      sortable: true,
      card: 'title',
      value: (t) => t.title,
      render: (t) => (
        <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
          {t.mediaKind === 'VIDEO' ? (
            <IconMovie size={20} stroke={1.6} color="var(--mantine-color-blue-6)" style={{ flexShrink: 0 }} />
          ) : (
            <IconMusic size={20} stroke={1.6} color="var(--mantine-color-blue-6)" style={{ flexShrink: 0 }} />
          )}
          <div style={{ minWidth: 0 }}>
            <Group gap={6} wrap="nowrap">
              <Text fw={600} truncate maw={340}>
                {t.title}
              </Text>
              {t.isHero && (
                <Tooltip label="À la une">
                  <IconStar size={15} color="var(--app-accent)" />
                </Tooltip>
              )}
              {(t.counts.reports ?? 0) > 0 && (
                <Tooltip label={`${t.counts.reports} signalement(s)`}>
                  <Badge size="xs" color="red" variant="light" leftSection={<IconFlag size={10} />}>
                    {t.counts.reports}
                  </Badge>
                </Tooltip>
              )}
              {t.genre && t.genre !== 'MESSAGE' && (
                <Badge size="xs" color="grape" variant="light">
                  {GENRES[t.genre]}
                </Badge>
              )}
              {t.hiddenByAdmin && (
                <Tooltip label={`Masqué : ${t.adminHiddenReason ?? ''}`}>
                  <IconEyeOff size={15} color="var(--mantine-color-orange-6)" />
                </Tooltip>
              )}
            </Group>
            <Text size="xs" c="dimmed" truncate maw={340}>
              {t.servant ? `${t.servant.displayName} · ${t.servant.type.name}` : `${t.preacher.name} · ${t.organization.acronym ?? t.organization.name}`}
              {t.durationSec ? ` · ${formatDuration(t.durationSec)}` : ''}
            </Text>
          </div>
        </Group>
      ),
    },
    {
      key: 'status',
      header: 'Statut',
      value: (t) => (t.hiddenByAdmin ? 'Masqué' : teachingDisplayStatus(t).label),
      render: (t) =>
        t.hiddenByAdmin ? <StatusBadge value={{ label: 'Masqué', color: 'orange' }} dot /> : <StatusBadge value={teachingDisplayStatus(t)} dot />,
    },
    {
      key: 'reports',
      header: 'Signalements',
      numeric: true,
      visibleFrom: 'md',
      value: (t) => t.counts.reports ?? 0,
    },
    { key: 'listens', header: 'Écoutes', numeric: true, visibleFrom: 'md', value: (t) => t.counts.qualifiedListens },
    { key: 'likes', header: 'J’aime', numeric: true, visibleFrom: 'lg', value: (t) => t.counts.likes },
    { key: 'publishedAt', header: 'Publié', sortable: true, visibleFrom: 'sm', value: (t) => t.publishedAt, render: (t) => formatShortDate(t.publishedAt) },
    { key: 'createdAt', header: 'Créé', sortable: true, visibleFrom: 'xl', value: (t) => t.createdAt, render: (t) => formatShortDate(t.createdAt) },
  ];

  return (
    <>
      <PageHeader
        title="Prédications"
        description={
          query.data ? `${formatNumber(query.data.total)} enseignement(s), tous ministères confondus.` : 'Tous les enseignements, tous ministères confondus.'
        }
      />
      <Group mb="md">
        <FilterChips
          label="Statut"
          value={f.status}
          onChange={(v) => table.setFilter('status', v)}
          options={[
            { value: '', label: 'Tous' },
            { value: 'PUBLISHED', label: 'Publiés' },
            { value: 'PENDING_APPROVAL', label: 'À valider' },
            { value: 'DRAFT', label: 'Brouillons' },
            { value: 'ARCHIVED', label: 'Archivés' },
          ]}
        />
        <FilterChips
          label="Films"
          value={f.filmReview}
          onChange={(v) => table.setFilter('filmReview', v)}
          options={[
            { value: '', label: 'Tous' },
            { value: 'true', label: 'Premiers films à valider' },
          ]}
        />
        <FilterChips
          label="Signalements"
          value={f.reported}
          onChange={(v) => table.setFilter('reported', v)}
          options={[
            { value: '', label: 'Tous' },
            { value: 'true', label: 'Signalés' },
          ]}
        />
      </Group>
      <DataTable
        columns={columns}
        data={query.data?.items}
        total={query.data?.total}
        rowKey={(t) => t.id}
        unit={['enseignement', 'enseignements']}
        state={table}
        loading={query.isLoading}
        fetching={query.isFetching}
        error={query.error}
        onRetry={() => void query.refetch()}
        search={{ placeholder: 'Rechercher un titre…' }}
        filters={
          <>
            <FilterSelect
              label="Tous les ministères"
              value={f.organizationId}
              onChange={(v) => table.setFilter('organizationId', v)}
              data={(orgs.data?.items ?? []).map((o) => ({ value: o.id, label: o.acronym ? `${o.acronym} — ${o.name}` : o.name }))}
              w={220}
            />
            <FilterSelect
              label="Tous les serviteurs"
              value={f.servantId}
              onChange={(v) => table.setFilter('servantId', v)}
              data={(servants.data?.items ?? []).map((s) => ({ value: s.id, label: `${s.displayName} (${s.type.name})` }))}
              w={220}
            />
            <FilterSelect
              label="Tous les thèmes"
              value={f.theme}
              onChange={(v) => table.setFilter('theme', v)}
              data={(themes.data ?? []).map((t) => ({ value: t.slug, label: t.name }))}
              w={170}
            />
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
              label="Tous les genres"
              value={f.genre}
              onChange={(v) => table.setFilter('genre', v)}
              data={Object.entries(GENRES).map(([value, label]) => ({ value, label }))}
              w={170}
            />
            <FilterSelect
              label="Visibilité"
              value={f.hidden}
              onChange={(v) => table.setFilter('hidden', v)}
              data={[
                { value: 'true', label: 'Masqués par Eclesify' },
                { value: 'false', label: 'Non masqués' },
              ]}
              w={190}
            />
            <FilterSelect
              label="Mise en avant"
              value={f.featured}
              onChange={(v) => table.setFilter('featured', v)}
              data={[
                { value: 'true', label: 'Mis en avant' },
                { value: 'false', label: 'Non mis en avant' },
              ]}
              w={170}
            />
          </>
        }
        empty={{ icon: IconMicrophone, title: 'Aucun enseignement trouvé', description: 'Essayez une autre recherche ou retirez des filtres.' }}
        onRowClick={(t) => setOpen(t.id)}
        rowLabel={(t) => `Ouvrir ${t.title}`}
        exportName="predications"
      />
      <AdminTeachingDrawer teachingId={openId} onClose={() => setOpen(null)} />
    </>
  );
}
