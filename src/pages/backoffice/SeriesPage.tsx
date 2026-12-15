import { ActionIcon, Button, Drawer, Group, Modal, SegmentedControl, Stack, Text, Textarea, TextInput, Tooltip } from '@mantine/core';
import { useForm } from '@mantine/form';
import { modals } from '@mantine/modals';
import {
  IconArrowDown,
  IconArrowUp,
  IconListNumbers,
  IconPencil,
  IconPhotoOff,
  IconPlaylist,
  IconPlus,
  IconTrash,
} from '@tabler/icons-react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '@/api/client';
import type { Branch, ContentLanguage, Media, Series, SeriesType, TeachingListPage } from '@/api/types';
import { ContentLanguageField } from '@/components/ContentLanguageField';
import { BranchPicker } from '@/components/BranchPicker';
import { CoverPreview } from '@/components/CoverPreview';
import { DataTable, type DataTableColumn, FilterChips, useTableState } from '@/components/DataTable';
import { LoadingState } from '@/components/LoadingState';
import { MediaUploader } from '@/components/MediaUploader';
import { PageHeader } from '@/components/PageHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { useSelectedBranch } from '@/components/useSelectedBranch';
import { useOrg } from '@/layouts/OrgContext';
import { coverSourceLabels } from '@/utils/covers';
import { formatDate, formatDuration } from '@/utils/format';
import { seriesTypeLabels, teachingDisplayStatus } from '@/utils/labels';
import { notifyError, notifySuccess } from '@/utils/notify';

const DEFAULT_FILTERS = { type: '' };

export function SeriesPage() {
  const { org } = useOrg();
  const queryClient = useQueryClient();
  const { branchId, select } = useSelectedBranch();
  const [editing, setEditing] = useState<Series | 'new' | null>(null);
  const [episodesOf, setEpisodesOf] = useState<Series | null>(null);
  const table = useTableState({ defaultFilters: DEFAULT_FILTERS, defaultSort: { key: 'createdAt', direction: 'desc' } });

  const series = useQuery({
    queryKey: ['branches', branchId, 'series', table.filters.type, table.debouncedSearch, table.sort],
    queryFn: () =>
      api.get<Series[]>(`/branches/${branchId}/series`, {
        type: table.filters.type || undefined,
        search: table.debouncedSearch || undefined,
        ...table.sortParams,
      }),
    enabled: Boolean(branchId),
    placeholderData: keepPreviousData,
  });
  const branch = useQuery({
    queryKey: ['branches', branchId],
    queryFn: () => api.get<Branch>(`/branches/${branchId}`),
    enabled: Boolean(branchId),
  });
  const isManager = Boolean(branch.data?.myRoles?.some((r) => r === 'ORG_ADMIN' || r === 'BRANCH_ADMIN'));

  const remove = (s: Series) =>
    modals.openConfirmModal({
      title: `Supprimer « ${s.title} » ?`,
      children: <Text size="sm">La série est vide : elle disparaîtra de l’application. Cette action est définitive.</Text>,
      labels: { confirm: 'Supprimer', cancel: 'Annuler' },
      confirmProps: { color: 'red' },
      onConfirm: () =>
        void api.delete(`/series/${s.id}`).then(async () => {
          notifySuccess('Série supprimée.');
          await queryClient.invalidateQueries({ queryKey: ['branches', branchId, 'series'] });
        }, notifyError),
    });

  const columns: DataTableColumn<Series>[] = [
    {
      key: 'title',
      header: 'Titre',
      sortable: true,
      card: 'title',
      value: (s) => s.title,
      render: (s) => (
        <Group gap="sm" wrap="nowrap">
          {s.coverUrl && <img src={s.coverUrl} alt="" width={40} height={40} style={{ borderRadius: 8, objectFit: 'cover', flexShrink: 0 }} />}
          <div style={{ minWidth: 0 }}>
            <Text fw={600} lineClamp={1}>
              {s.title}
            </Text>
            {s.description && (
              <Text size="xs" c="dimmed" lineClamp={1}>
                {s.description}
              </Text>
            )}
          </div>
          {s.coverSource !== 'series' && (
            <Tooltip multiline w={260} label={`Ajoutez une image pour être plus visible. Image utilisée pour l’instant : ${coverSourceLabels[s.coverSource ?? 'none']}.`}>
              <span>
                <StatusBadge value={{ label: 'Sans image', color: 'gray' }} />
              </span>
            </Tooltip>
          )}
        </Group>
      ),
    },
    { key: 'type', header: 'Type', value: (s) => seriesTypeLabels[s.type], render: (s) => <StatusBadge value={{ label: s.type === 'PODCAST' ? 'Podcast' : 'Série', color: s.type === 'PODCAST' ? 'violet' : 'blue' }} /> },
    { key: 'teachings', header: 'Épisodes', numeric: true, sortable: true, value: (s) => s._count?.teachings ?? 0 },
    { key: 'createdAt', header: 'Créée le', sortable: true, visibleFrom: 'sm', value: (s) => s.createdAt, render: (s) => formatDate(s.createdAt) },
  ];

  return (
    <>
      <PageHeader
        title="Séries et podcasts"
        description="Regroupez vos enseignements en séries de prédications ou en podcasts, et choisissez l’ordre des épisodes."
        actions={
          isManager && (
            <Button size="md" leftSection={<IconPlus size={18} />} onClick={() => setEditing('new')}>
              Nouvelle série
            </Button>
          )
        }
      />
      <Group justify="space-between" align="flex-end" mb="md" wrap="wrap">
        <FilterChips
          label="Type"
          value={table.filters.type}
          onChange={(v) => table.setFilter('type', v)}
          options={[
            { value: '', label: 'Toutes' },
            { value: 'SERIES', label: 'Séries de prédications' },
            { value: 'PODCAST', label: 'Podcasts' },
          ]}
        />
        <BranchPicker value={branchId} onChange={select} />
      </Group>
      {!branchId ? (
        <LoadingState />
      ) : (
        <DataTable
          columns={columns}
          data={series.data}
          rowKey={(s) => s.id}
          unit={['série', 'séries']}
          state={table}
          mode="client"
          loading={series.isLoading}
          fetching={series.isFetching}
          error={series.error}
          onRetry={() => void series.refetch()}
          search={{ placeholder: 'Rechercher une série…' }}
          empty={{
            icon: IconPlaylist,
            title: 'Aucune série dans cette branche',
            description: 'Une série regroupe plusieurs messages sur un même sujet ; un podcast, une émission régulière.',
            action: isManager && (
              <Button leftSection={<IconPlus size={16} />} onClick={() => setEditing('new')}>
                Créer une série
              </Button>
            ),
          }}
          onRowClick={(s) => setEpisodesOf(s)}
          rowLabel={(s) => `Voir les épisodes de ${s.title}`}
          rowActions={(s) => [
            { label: 'Épisodes et ordre', icon: IconListNumbers, onClick: () => setEpisodesOf(s) },
            { label: 'Modifier', icon: IconPencil, hidden: !isManager, onClick: () => setEditing(s) },
            {
              label: 'Supprimer',
              icon: IconTrash,
              color: 'red',
              divider: true,
              hidden: !isManager,
              disabled: (s._count?.teachings ?? 0) > 0,
              onClick: () => remove(s),
            },
          ]}
          exportName="series"
        />
      )}
      {branchId && <SeriesModal branchId={branchId} editing={editing} onClose={() => setEditing(null)} />}
      <EpisodesDrawer series={episodesOf} orgId={org.id} canReorder={isManager} onClose={() => setEpisodesOf(null)} />
    </>
  );
}

/** Épisodes d'une série dans l'ordre, avec flèches pour le changer (responsables). */
function EpisodesDrawer({ series, orgId, canReorder, onClose }: { series: Series | null; orgId: string; canReorder: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const episodes = useQuery({
    queryKey: ['branches', series?.branchId, 'teachings', 'series', series?.id],
    queryFn: () =>
      api.get<TeachingListPage>(`/branches/${series!.branchId}/teachings`, { seriesId: series!.id, sort: 'episodeNumber', order: 'asc', limit: 100 }),
    enabled: Boolean(series),
  });
  const [order, setOrder] = useState<string[] | null>(null);
  const items = episodes.data?.items ?? [];
  const ids = order ?? items.map((t) => t.id);
  const sorted = ids.map((id) => items.find((t) => t.id === id)!).filter(Boolean);

  const save = useMutation({
    mutationFn: () => api.patch(`/series/${series!.id}/episodes`, { teachingIds: ids }),
    onSuccess: async () => {
      notifySuccess('Ordre des épisodes enregistré.');
      setOrder(null);
      await queryClient.invalidateQueries({ queryKey: ['branches', series?.branchId] });
      await queryClient.invalidateQueries({ queryKey: ['organizations', orgId, 'teachings'] });
    },
    onError: notifyError,
  });

  const move = (index: number, delta: number) => {
    const next = [...ids];
    const [item] = next.splice(index, 1);
    next.splice(index + delta, 0, item);
    setOrder(next);
  };

  return (
    <Drawer
      opened={series !== null}
      onClose={() => {
        setOrder(null);
        onClose();
      }}
      position="right"
      size="lg"
      title={<Text fw={700}>{series?.title}</Text>}
    >
      {episodes.isLoading ? (
        <LoadingState />
      ) : sorted.length === 0 ? (
        <Stack align="center" py="xl" gap="sm">
          <Text c="dimmed" ta="center">
            Aucun épisode pour le moment. Choisissez cette série dans la fiche d’un enseignement pour l’y ajouter.
          </Text>
          <Button component={Link} to={`/o/${orgId}/teachings/new?branch=${series?.branchId}`} leftSection={<IconPlus size={16} />}>
            Nouvel enseignement
          </Button>
        </Stack>
      ) : (
        <Stack gap="xs">
          <Text size="sm" c="dimmed">
            Les fidèles écoutent les épisodes dans cet ordre. {canReorder ? 'Utilisez les flèches pour le changer, puis enregistrez.' : ''}
          </Text>
          {sorted.map((t, i) => (
            <Group key={t.id} wrap="nowrap" gap="sm" p="sm" style={{ border: '1px solid var(--app-border)', borderRadius: 12 }}>
              <Text fw={700} w={28} ta="right" c="dimmed">
                {i + 1}
              </Text>
              <div style={{ flex: 1, minWidth: 0 }}>
                <Text fw={600} truncate component={Link} to={`/o/${orgId}/teachings/${t.id}`} c="dark" style={{ display: 'block' }}>
                  {t.title}
                </Text>
                <Group gap={6}>
                  <StatusBadge value={teachingDisplayStatus(t)} />
                  <Text size="xs" c="dimmed">
                    {formatDuration(t.media?.durationSec)}
                  </Text>
                </Group>
              </div>
              {canReorder && (
                <Group gap={2} wrap="nowrap">
                  <ActionIcon variant="subtle" color="gray" size="lg" aria-label={`Monter ${t.title}`} disabled={i === 0} onClick={() => move(i, -1)}>
                    <IconArrowUp size={18} />
                  </ActionIcon>
                  <ActionIcon variant="subtle" color="gray" size="lg" aria-label={`Descendre ${t.title}`} disabled={i === sorted.length - 1} onClick={() => move(i, 1)}>
                    <IconArrowDown size={18} />
                  </ActionIcon>
                </Group>
              )}
            </Group>
          ))}
          {canReorder && (
            <Group justify="flex-end" mt="md">
              {order && (
                <Button variant="default" onClick={() => setOrder(null)}>
                  Annuler
                </Button>
              )}
              <Button loading={save.isPending} disabled={!order} onClick={() => save.mutate()}>
                Enregistrer l’ordre
              </Button>
            </Group>
          )}
        </Stack>
      )}
    </Drawer>
  );
}

function SeriesModal({ branchId, editing, onClose }: { branchId: string; editing: Series | 'new' | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const existing = editing !== 'new' ? editing : null;
  const form = useForm({
    initialValues: { title: '', description: '', type: 'SERIES' as SeriesType, coverId: null as string | null, language: 'fr' as ContentLanguage },
    validate: { title: (v) => (v.trim().length >= 2 ? null : 'Titre requis') },
  });
  const [openedFor, setOpenedFor] = useState<typeof editing>(null);
  if (editing !== openedFor) {
    setOpenedFor(editing);
    form.setValues(
      existing
        ? { title: existing.title, description: existing.description ?? '', type: existing.type, coverId: existing.coverId, language: existing.language ?? 'fr' }
        : { title: '', description: '', type: 'SERIES', coverId: null, language: 'fr' },
    );
  }

  // Image tout juste envoyée (pas encore enregistrée) : aperçu à partir de l'original
  const pendingCoverId = form.values.coverId && form.values.coverId !== existing?.coverId ? form.values.coverId : null;
  const pendingCover = useQuery({
    queryKey: ['media', pendingCoverId],
    queryFn: () => api.get<Media>(`/media/${pendingCoverId}`),
    enabled: Boolean(pendingCoverId),
  });

  const save = useMutation({
    mutationFn: (v: typeof form.values) => {
      // null retire l'image (l'app reprend alors l'image de secours)
      const body = { ...v, title: v.title.trim(), description: v.description.trim() || undefined, coverId: v.coverId ?? (existing ? null : undefined) };
      return existing ? api.patch(`/series/${existing.id}`, body) : api.post(`/branches/${branchId}/series`, body);
    },
    onSuccess: async () => {
      notifySuccess('Série enregistrée.');
      onClose();
      await queryClient.invalidateQueries({ queryKey: ['branches', branchId, 'series'] });
    },
    onError: notifyError,
  });

  return (
    <Modal opened={editing !== null} onClose={onClose} title={existing ? 'Modifier la série' : 'Nouvelle série'} size="lg">
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack>
          <SegmentedControl
            data={[
              { value: 'SERIES', label: 'Série de prédications' },
              { value: 'PODCAST', label: 'Podcast' },
            ]}
            {...form.getInputProps('type')}
          />
          <TextInput label="Titre" {...form.getInputProps('title')} />
          <Textarea label="Description" minRows={3} {...form.getInputProps('description')} />
          <ContentLanguageField
            id="series-language"
            label="Langue"
            description={existing ? 'Proposée par défaut pour les prochains épisodes (les épisodes déjà envoyés gardent la leur).' : 'Proposée par défaut pour chaque épisode.'}
            value={form.values.language}
            onChange={(language) => form.setFieldValue('language', language)}
          />
          <Text fw={600} size="sm">
            Image d’illustration (pochette)
          </Text>
          <MediaUploader branchId={branchId} kind="IMAGE" compact mediaId={form.values.coverId} onUploaded={(m) => form.setFieldValue('coverId', m.id)} />
          {form.values.coverId && (
            <Button variant="subtle" color="gray" size="xs" leftSection={<IconPhotoOff size={14} />} onClick={() => form.setFieldValue('coverId', null)} style={{ alignSelf: 'flex-start' }}>
              Retirer l’image
            </Button>
          )}
          {pendingCoverId ? (
            <CoverPreview
              seed={existing?.id ?? 'nouvelle'}
              title={form.values.title || 'Titre'}
              squareUrl={pendingCover.data?.previewUrl}
              wideUrl={pendingCover.data?.previewUrl}
              source="series"
              note="aperçu avant enregistrement"
            />
          ) : existing && !(existing.coverId && !form.values.coverId) ? (
            <CoverPreview seed={existing.id} title={existing.title} squareUrl={existing.coverUrl} wideUrl={existing.coverWideUrl} source={existing.coverSource} />
          ) : (
            <CoverPreview
              seed={existing?.id ?? 'nouvelle'}
              title={form.values.title || 'Titre'}
              squareUrl={null}
              wideUrl={null}
              source={null}
              note="enregistrez pour voir l’image de secours (miniature du premier épisode vidéo ou logo du ministère)"
            />
          )}
          <Button type="submit" loading={save.isPending}>
            Enregistrer
          </Button>
        </Stack>
      </form>
    </Modal>
  );
}
