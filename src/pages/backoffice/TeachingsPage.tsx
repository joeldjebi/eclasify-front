import { Button, Group, Text, Tooltip } from '@mantine/core';
import { modals } from '@mantine/modals';
import {
  IconArchive,
  IconChartBar,
  IconExternalLink,
  IconMessageCircle,
  IconMicrophone,
  IconMovie,
  IconPlus,
  IconSend,
} from '@tabler/icons-react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { api } from '@/api/client';
import { useBranches, useThemes } from '@/api/hooks';
import type { OrgPreacher, Series, Teaching, TeachingListPage, TeachingTab } from '@/api/types';
import { useAuth } from '@/auth/AuthContext';
import { DataTable, type DataTableColumn, FilterChips, FilterSelect, useTableState } from '@/components/DataTable';
import { ItemIcon } from '@/components/ItemIcon';
import { PageHeader } from '@/components/PageHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { useOrg } from '@/layouts/OrgContext';
import { runBulk } from '@/utils/bulk';
import { coverSourceLabels, lacksOwnImage } from '@/utils/covers';
import { formatDate, formatDateTime, formatDuration, formatShortDate, fullName } from '@/utils/format';
import { isScheduled, teachingDisplayStatus } from '@/utils/labels';
import { notifyError, notifySuccess } from '@/utils/notify';
import { branchOptions } from '@/utils/tree';
import { DraftResumeBanner } from './series-batch/DraftResumeBanner';

const TABS: { value: TeachingTab; label: string }[] = [
  { value: 'ALL', label: 'Tous' },
  { value: 'PUBLISHED', label: 'Publiés' },
  { value: 'SCHEDULED', label: 'Programmés' },
  { value: 'DRAFT', label: 'Brouillons' },
  { value: 'PENDING_APPROVAL', label: 'À valider' },
  { value: 'ARCHIVED', label: 'Archivés' },
];

const DEFAULT_FILTERS = { status: 'ALL', branch: '', series: '', theme: '', preacher: '', kind: '' };

/** Paramètres d'API correspondant à l'onglet choisi. */
function statusParams(tab: string) {
  if (tab === 'PUBLISHED') return { status: 'PUBLISHED', scheduled: false };
  if (tab === 'SCHEDULED') return { scheduled: true };
  if (tab === 'ALL') return {};
  return { status: tab };
}

export function TeachingsPage() {
  const { org } = useOrg();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const branches = useBranches(org.id);
  const themes = useThemes();
  const table = useTableState({ defaultFilters: DEFAULT_FILTERS, defaultSort: { key: 'createdAt', direction: 'desc' } });
  const f = table.filters;
  const base = `/o/${org.id}`;

  const query = useQuery({
    queryKey: ['organizations', org.id, 'teachings', 'list', f, table.debouncedSearch, table.page, table.limit, table.sort],
    queryFn: () =>
      api.get<TeachingListPage>(`/organizations/${org.id}/teachings`, {
        ...statusParams(f.status),
        branchId: f.branch || undefined,
        includeDescendants: f.branch ? true : undefined,
        seriesId: f.series && f.series !== 'NONE' ? f.series : undefined,
        noSeries: f.series === 'NONE' ? true : undefined,
        themeId: f.theme || undefined,
        preacherId: f.preacher || undefined,
        kind: f.kind || undefined,
        search: table.debouncedSearch || undefined,
        page: table.page,
        limit: table.limit,
        ...table.sortParams,
      }),
    placeholderData: keepPreviousData,
  });

  // Séries de la branche filtrée (la liste des séries est rangée par branche)
  const series = useQuery({
    queryKey: ['branches', f.branch, 'series'],
    queryFn: () => api.get<Series[]>(`/branches/${f.branch}/series`),
    enabled: Boolean(f.branch),
  });
  const preachers = useQuery({
    queryKey: ['organizations', org.id, 'preachers'],
    queryFn: () => api.get<OrgPreacher[]>(`/organizations/${org.id}/preachers`),
    enabled: org.isOrgAdmin,
    staleTime: 5 * 60_000,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['organizations', org.id, 'teachings'] });

  const publishNow = (t: Teaching) =>
    api.post<Teaching>(`/teachings/${t.id}/publish`, {}).then(async (r) => {
      notifySuccess(r.status === 'PENDING_APPROVAL' ? 'Envoyé pour validation.' : `« ${t.title} » est publié.`);
      await refresh();
    }, notifyError);

  const confirmArchive = (t: Teaching) =>
    modals.openConfirmModal({
      title: `Archiver « ${t.title} » ?`,
      children: <Text size="sm">Il disparaîtra de l’app. Vous pourrez le republier plus tard.</Text>,
      labels: { confirm: 'Archiver', cancel: 'Annuler' },
      onConfirm: () =>
        void api.post(`/teachings/${t.id}/archive`).then(async () => {
          notifySuccess('Enseignement archivé.');
          await refresh();
        }, notifyError),
    });

  const columns: DataTableColumn<Teaching>[] = [
    {
      key: 'title',
      header: 'Titre',
      sortable: true,
      card: 'title',
      value: (t) => t.title,
      render: (t) => (
        <Group gap="md" wrap="nowrap" style={{ minWidth: 0 }}>
          {t.coverUrl ? (
            <img src={t.coverUrl} alt="" width={44} height={44} style={{ borderRadius: 10, objectFit: 'cover', flexShrink: 0 }} />
          ) : (
            <ItemIcon icon={t.media?.kind === 'VIDEO' ? IconMovie : IconMicrophone} color={t.status === 'PUBLISHED' ? 'blue' : 'gray'} />
          )}
          <div style={{ minWidth: 0 }}>
            <Group gap={8} wrap="nowrap">
              <Text fw={600} lineClamp={2}>
                {t.title}
              </Text>
              {lacksOwnImage(t.coverSource) && (
                <Tooltip multiline w={260} label={`Ajoutez une image pour être plus visible. Image utilisée pour l’instant : ${coverSourceLabels[t.coverSource ?? 'none']}.`}>
                  <span>
                    <StatusBadge value={{ label: 'Sans image', color: 'gray' }} />
                  </span>
                </Tooltip>
              )}
            </Group>
            <Text size="sm" c="dimmed" truncate>
              {t.series ? `${t.series.title}${t.episodeNumber ? ` · épisode ${t.episodeNumber}` : ''}` : 'Hors série'}
            </Text>
          </div>
        </Group>
      ),
    },
    {
      key: 'preacher',
      header: 'Prédicateur',
      visibleFrom: 'md',
      value: (t) => fullName(t.preacher),
      render: (t) => (
        <div>
          <Text size="sm">{fullName(t.preacher)}</Text>
          <Text size="xs" c="dimmed">
            {t.branch.name}
          </Text>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Statut',
      value: (t) => teachingDisplayStatus(t).label,
      render: (t) =>
        isScheduled(t) ? (
          <Tooltip label={`Visible dans l’app le ${formatDateTime(t.publishedAt)}`}>
            <span>
              <StatusBadge value={teachingDisplayStatus(t)} dot />
            </span>
          </Tooltip>
        ) : (
          <StatusBadge value={teachingDisplayStatus(t)} dot />
        ),
    },
    {
      key: 'publishedAt',
      header: 'Publication',
      sortable: true,
      visibleFrom: 'sm',
      value: (t) => t.publishedAt,
      render: (t) => (isScheduled(t) ? <Text size="sm" c="blue.7">{formatDateTime(t.publishedAt)}</Text> : formatDate(t.publishedAt)),
    },
    {
      key: 'duration',
      header: 'Durée',
      numeric: true,
      visibleFrom: 'lg',
      value: (t) => t.media?.durationSec ?? null,
      render: (t) => formatDuration(t.media?.durationSec),
    },
    {
      key: 'updatedAt',
      header: 'Modifié',
      sortable: true,
      visibleFrom: 'xl',
      value: (t) => t.updatedAt,
      render: (t) => formatShortDate(t.updatedAt),
    },
  ];

  const counts = query.data?.counts;
  const newHref = `${base}/teachings/new${f.branch ? `?branch=${f.branch}` : ''}`;

  return (
    <>
      <PageHeader
        title="Enseignements"
        description="Tous les messages de vos branches : publiés, programmés, brouillons et archives."
        actions={
          <Button component={Link} to={newHref} leftSection={<IconPlus size={18} />} size="md">
            Nouvel enseignement
          </Button>
        }
      />
      <DraftResumeBanner
        orgId={org.id}
        title="Vos envois en cours"
        onResume={(seriesId) => navigate(`${base}/teachings/new?mode=serie&serie=${seriesId}`)}
        onResumeTeaching={(id) => navigate(`${base}/teachings/new?brouillon=${id}`)}
      />
      <Group mb="md">
        <FilterChips
          label="Statut"
          value={f.status}
          onChange={(v) => table.setFilter('status', v)}
          options={TABS.map((t) => ({ ...t, count: counts?.[t.value] }))}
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
        search={{ placeholder: 'Rechercher un titre, un prédicateur…' }}
        filters={
          <>
            {(branches.data?.length ?? 0) > 1 && (
              <FilterSelect
                label="Toutes les branches"
                value={f.branch}
                onChange={(v) => table.setFilters({ branch: v, series: '' })}
                data={branchOptions(branches.data ?? [])}
              />
            )}
            {f.branch && (
              <FilterSelect
                label="Toutes les séries"
                value={f.series}
                onChange={(v) => table.setFilter('series', v)}
                data={[{ value: 'NONE', label: 'Hors série' }, ...(series.data ?? []).map((s) => ({ value: s.id, label: s.title }))]}
              />
            )}
            <FilterSelect
              label="Tous les thèmes"
              value={f.theme}
              onChange={(v) => table.setFilter('theme', v)}
              data={(themes.data ?? []).map((t) => ({ value: t.id, label: t.name }))}
              w={170}
            />
            {org.isOrgAdmin ? (
              <FilterSelect
                label="Tous les prédicateurs"
                value={f.preacher}
                onChange={(v) => table.setFilter('preacher', v)}
                data={(preachers.data ?? []).map((p) => ({ value: p.id, label: p.name }))}
              />
            ) : (
              user && (
                <FilterSelect
                  label="Tous les prédicateurs"
                  value={f.preacher}
                  onChange={(v) => table.setFilter('preacher', v)}
                  data={[{ value: user.id, label: 'Mes enseignements' }]}
                  w={190}
                />
              )
            )}
            <FilterSelect
              label="Audio et vidéo"
              value={f.kind}
              onChange={(v) => table.setFilter('kind', v)}
              data={[
                { value: 'AUDIO', label: 'Audio' },
                { value: 'VIDEO', label: 'Vidéo' },
                { value: 'NONE', label: 'Sans fichier' },
              ]}
              w={150}
            />
          </>
        }
        empty={{
          icon: IconMicrophone,
          title: 'Aucun enseignement pour le moment',
          description: 'Envoyez l’audio ou la vidéo d’un message : nous vous guidons pas à pas jusqu’à la publication.',
          action: (
            <Button component={Link} to={newHref} leftSection={<IconPlus size={16} />}>
              Ajouter mon premier enseignement
            </Button>
          ),
        }}
        onRowClick={(t) => navigate(`${base}/teachings/${t.id}`)}
        rowLabel={(t) => `Ouvrir ${t.title}`}
        rowActions={(t) => [
          { label: 'Ouvrir', icon: IconExternalLink, onClick: () => navigate(`${base}/teachings/${t.id}`) },
          { label: 'Publier maintenant', icon: IconSend, hidden: !(t.status === 'DRAFT' || t.status === 'ARCHIVED'), onClick: () => void publishNow(t) },
          { label: 'Commentaires', icon: IconMessageCircle, hidden: t.status !== 'PUBLISHED', onClick: () => navigate(`${base}/comments?teaching=${t.id}`) },
          { label: 'Audience', icon: IconChartBar, hidden: t.status !== 'PUBLISHED', onClick: () => navigate(`${base}/audience?q=${encodeURIComponent(t.title)}`) },
          { label: 'Archiver', icon: IconArchive, color: 'red', divider: true, hidden: t.status === 'ARCHIVED', onClick: () => confirmArchive(t) },
        ]}
        bulkActions={[
          {
            label: 'Publier',
            icon: IconSend,
            disabled: (rows) => !rows.some((t) => t.status === 'DRAFT' || t.status === 'ARCHIVED'),
            confirm: (rows) => {
              const n = rows.filter((t) => t.status === 'DRAFT' || t.status === 'ARCHIVED').length;
              return `${n} enseignement(s) seront publiés maintenant (ou envoyés pour validation). Les autres sont ignorés. Un enseignement sans fichier prêt ne peut pas être publié.`;
            },
            onClick: async (rows) => {
              await runBulk(
                rows.filter((t) => t.status === 'DRAFT' || t.status === 'ARCHIVED'),
                (t) => api.post(`/teachings/${t.id}/publish`, {}),
                { done: (n) => `${n} enseignement(s) publié(s) ou envoyé(s) pour validation.`, label: (t) => t.title },
              );
              await refresh();
            },
          },
          {
            label: 'Archiver',
            icon: IconArchive,
            color: 'red',
            disabled: (rows) => rows.every((t) => t.status === 'ARCHIVED'),
            confirm: (rows) => `${rows.filter((t) => t.status !== 'ARCHIVED').length} enseignement(s) disparaîtront de l’app. Vous pourrez les republier plus tard.`,
            onClick: async (rows) => {
              await runBulk(
                rows.filter((t) => t.status !== 'ARCHIVED'),
                (t) => api.post(`/teachings/${t.id}/archive`),
                { done: (n) => `${n} enseignement(s) archivé(s).`, label: (t) => t.title },
              );
              await refresh();
            },
          },
        ]}
        exportName="enseignements"
      />
    </>
  );
}
