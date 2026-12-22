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
import type { AgeRating, Branch, ContentLanguage, Media, Series, SeriesType, TeachingListPage } from '@/api/types';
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
import { useT } from '@/i18n';
import { defaultContentLanguage } from '@/utils/languages';
import { notifyError, notifySuccess } from '@/utils/notify';
import { FilmFields } from './teaching-form/FilmFields';

const DEFAULT_FILTERS = { type: '' };

export function SeriesPage() {
  const { org } = useOrg();
  const queryClient = useQueryClient();
  const { t } = useT();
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
      title: t('series.deleteTitle', { title: s.title }),
      children: <Text size="sm">{t('series.deleteText')}</Text>,
      labels: { confirm: t('common.delete'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: () =>
        void api.delete(`/series/${s.id}`).then(async () => {
          notifySuccess(t('series.deleted'));
          await queryClient.invalidateQueries({ queryKey: ['branches', branchId, 'series'] });
        }, notifyError),
    });

  const columns: DataTableColumn<Series>[] = [
    {
      key: 'title',
      header: t('series.colTitle'),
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
            <Tooltip multiline w={260} label={t('series.noImageHint', { source: coverSourceLabels[s.coverSource ?? 'none'] })}>
              <span>
                <StatusBadge value={{ label: t('series.noImage'), color: 'gray' }} />
              </span>
            </Tooltip>
          )}
        </Group>
      ),
    },
    { key: 'type', header: t('series.colType'), value: (s) => seriesTypeLabels[s.type], render: (s) => <StatusBadge value={{ label: seriesTypeLabels[s.type], color: s.type === 'PODCAST' ? 'violet' : s.type === 'DRAMA' ? 'grape' : 'blue' }} /> },
    { key: 'teachings', header: t('series.colEpisodes'), numeric: true, sortable: true, value: (s) => s._count?.teachings ?? 0 },
    { key: 'createdAt', header: t('series.colCreated'), sortable: true, visibleFrom: 'sm', value: (s) => s.createdAt, render: (s) => formatDate(s.createdAt) },
  ];

  return (
    <>
      <PageHeader
        title={t('series.title')}
        description={t('series.description')}
        actions={
          isManager && (
            <Button size="md" leftSection={<IconPlus size={18} />} onClick={() => setEditing('new')}>
              {t('series.new')}
            </Button>
          )
        }
      />
      <Group justify="space-between" align="flex-end" mb="md" wrap="wrap">
        <FilterChips
          label={t('series.colType')}
          value={table.filters.type}
          onChange={(v) => table.setFilter('type', v)}
          options={[
            { value: '', label: t('series.filterAll') },
            { value: 'SERIES', label: t('series.filterSeries') },
            { value: 'PODCAST', label: t('series.filterPodcasts') },
            ...(org.kind !== 'SERVANT_CHANNEL' ? [{ value: 'DRAMA', label: t('series.filterDramas') }] : []),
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
          unit={[t('series.unitOne'), t('series.unitOther')]}
          state={table}
          mode="client"
          loading={series.isLoading}
          fetching={series.isFetching}
          error={series.error}
          onRetry={() => void series.refetch()}
          search={{ placeholder: t('series.searchPlaceholder') }}
          empty={{
            icon: IconPlaylist,
            title: t('series.emptyTitle'),
            description: t('series.emptyText'),
            action: isManager && (
              <Button leftSection={<IconPlus size={16} />} onClick={() => setEditing('new')}>
                {t('series.create')}
              </Button>
            ),
          }}
          onRowClick={(s) => setEpisodesOf(s)}
          rowLabel={(s) => t('series.viewEpisodes', { title: s.title })}
          rowActions={(s) => [
            { label: t('series.episodesOrder'), icon: IconListNumbers, onClick: () => setEpisodesOf(s) },
            { label: t('common.edit'), icon: IconPencil, hidden: !isManager, onClick: () => setEditing(s) },
            {
              label: t('common.delete'),
              icon: IconTrash,
              color: 'red',
              divider: true,
              hidden: !isManager,
              disabled: (s._count?.teachings ?? 0) > 0,
              onClick: () => remove(s),
            },
          ]}
          exportName={t('series.exportName')}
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
  const { t } = useT();
  const episodes = useQuery({
    queryKey: ['branches', series?.branchId, 'teachings', 'series', series?.id],
    queryFn: () =>
      api.get<TeachingListPage>(`/branches/${series!.branchId}/teachings`, { seriesId: series!.id, sort: 'episodeNumber', order: 'asc', limit: 100 }),
    enabled: Boolean(series),
  });
  const [order, setOrder] = useState<string[] | null>(null);
  const items = episodes.data?.items ?? [];
  const ids = order ?? items.map((ep) => ep.id);
  const sorted = ids.map((id) => items.find((ep) => ep.id === id)!).filter(Boolean);

  const save = useMutation({
    mutationFn: () => api.patch(`/series/${series!.id}/episodes`, { teachingIds: ids }),
    onSuccess: async () => {
      notifySuccess(t('series.orderSaved'));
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
            {t('series.noEpisodes')}
          </Text>
          <Button component={Link} to={`/o/${orgId}/teachings/new?branch=${series?.branchId}`} leftSection={<IconPlus size={16} />}>
            {t('teachings.new')}
          </Button>
        </Stack>
      ) : (
        <Stack gap="xs">
          <Text size="sm" c="dimmed">
            {t('series.orderHint')} {canReorder ? t('series.orderHintArrows') : ''}
          </Text>
          {sorted.map((ep, i) => (
            <Group key={ep.id} wrap="nowrap" gap="sm" p="sm" style={{ border: '1px solid var(--app-border)', borderRadius: 12 }}>
              <Text fw={700} w={28} ta="right" c="dimmed">
                {i + 1}
              </Text>
              <div style={{ flex: 1, minWidth: 0 }}>
                <Text fw={600} truncate component={Link} to={`/o/${orgId}/teachings/${ep.id}`} c="dark" style={{ display: 'block' }}>
                  {ep.title}
                </Text>
                <Group gap={6}>
                  <StatusBadge value={teachingDisplayStatus(ep)} />
                  <Text size="xs" c="dimmed">
                    {formatDuration(ep.media?.durationSec)}
                  </Text>
                </Group>
              </div>
              {canReorder && (
                <Group gap={2} wrap="nowrap">
                  <ActionIcon variant="subtle" color="gray" size="lg" aria-label={t('series.moveUp', { title: ep.title })} disabled={i === 0} onClick={() => move(i, -1)}>
                    <IconArrowUp size={18} />
                  </ActionIcon>
                  <ActionIcon variant="subtle" color="gray" size="lg" aria-label={t('series.moveDown', { title: ep.title })} disabled={i === sorted.length - 1} onClick={() => move(i, 1)}>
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
                  {t('common.cancel')}
                </Button>
              )}
              <Button loading={save.isPending} disabled={!order} onClick={() => save.mutate()}>
                {t('series.saveOrder')}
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
  const { t } = useT();
  const { org } = useOrg();
  const existing = editing !== 'new' ? editing : null;
  const form = useForm({
    initialValues: {
      title: '',
      description: '',
      type: 'SERIES' as SeriesType,
      coverId: null as string | null,
      language: defaultContentLanguage() as ContentLanguage,
      ageRating: null as AgeRating | null,
      posterId: null as string | null,
    },
    validate: { title: (v) => (v.trim().length >= 2 ? null : t('series.titleRequired')) },
  });
  const [openedFor, setOpenedFor] = useState<typeof editing>(null);
  if (editing !== openedFor) {
    setOpenedFor(editing);
    form.setValues(
      existing
        ? {
            title: existing.title,
            description: existing.description ?? '',
            type: existing.type,
            coverId: existing.coverId,
            language: existing.language ?? 'fr',
            ageRating: existing.ageRating ?? null,
            posterId: existing.posterId ?? null,
          }
        : { title: '', description: '', type: 'SERIES', coverId: null, language: defaultContentLanguage(), ageRating: null, posterId: null },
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
      const empty = existing ? null : undefined;
      const drama = v.type === 'DRAMA';
      const body = {
        ...v,
        title: v.title.trim(),
        description: v.description.trim() || undefined,
        coverId: v.coverId ?? empty,
        // Âge et affiche : propres aux dramas
        ageRating: drama ? (v.ageRating ?? empty) : undefined,
        posterId: drama ? (v.posterId ?? empty) : undefined,
      };
      return existing ? api.patch(`/series/${existing.id}`, body) : api.post(`/branches/${branchId}/series`, body);
    },
    onSuccess: async () => {
      notifySuccess(t('series.saved'));
      onClose();
      await queryClient.invalidateQueries({ queryKey: ['branches', branchId, 'series'] });
    },
    onError: notifyError,
  });

  return (
    <Modal opened={editing !== null} onClose={onClose} title={existing ? t('series.editTitle') : t('series.new')} size="lg">
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack>
          <SegmentedControl
            data={[
              { value: 'SERIES', label: t('labels.seriesType.SERIES') },
              { value: 'PODCAST', label: t('labels.seriesType.PODCAST') },
              ...(org.kind !== 'SERVANT_CHANNEL' || existing?.type === 'DRAMA' ? [{ value: 'DRAMA', label: t('labels.seriesType.DRAMA') }] : []),
            ]}
            {...form.getInputProps('type')}
          />
          {form.values.type === 'DRAMA' && (
            <Text size="sm" c="dimmed">
              {t('series.dramaHint')}
            </Text>
          )}
          <TextInput label={t('series.colTitle')} {...form.getInputProps('title')} />
          <Textarea label={t('series.descriptionLabel')} minRows={3} {...form.getInputProps('description')} />
          <ContentLanguageField
            id="series-language"
            label={t('series.language')}
            description={existing ? t('series.languageHintExisting') : t('series.languageHintNew')}
            value={form.values.language}
            onChange={(language) => form.setFieldValue('language', language)}
          />
          <Text fw={600} size="sm">
            {t('series.coverLabel')}
          </Text>
          <MediaUploader branchId={branchId} kind="IMAGE" compact mediaId={form.values.coverId} onUploaded={(m) => form.setFieldValue('coverId', m.id)} />
          {form.values.coverId && (
            <Button variant="subtle" color="gray" size="xs" leftSection={<IconPhotoOff size={14} />} onClick={() => form.setFieldValue('coverId', null)} style={{ alignSelf: 'flex-start' }}>
              {t('series.removeImage')}
            </Button>
          )}
          {pendingCoverId ? (
            <CoverPreview
              seed={existing?.id ?? 'nouvelle'}
              title={form.values.title || t('series.colTitle')}
              squareUrl={pendingCover.data?.previewUrl}
              wideUrl={pendingCover.data?.previewUrl}
              source="series"
              note={t('series.previewBeforeSave')}
            />
          ) : existing && !(existing.coverId && !form.values.coverId) ? (
            <CoverPreview seed={existing.id} title={existing.title} squareUrl={existing.coverUrl} wideUrl={existing.coverWideUrl} source={existing.coverSource} />
          ) : (
            <CoverPreview
              seed={existing?.id ?? 'nouvelle'}
              title={form.values.title || t('series.colTitle')}
              squareUrl={null}
              wideUrl={null}
              source={null}
              note={t('series.fallbackNote')}
            />
          )}
          {form.values.type === 'DRAMA' && (
            <FilmFields
              branchId={branchId}
              ageRating={form.values.ageRating}
              onAgeRating={(a) => form.setFieldValue('ageRating', a)}
              posterId={form.values.posterId}
              posterUrl={existing && form.values.posterId === existing.posterId ? existing.posterUrl : null}
              onPoster={(id) => form.setFieldValue('posterId', id)}
              access="FREE"
            />
          )}
          <Button type="submit" loading={save.isPending}>
            {t('common.save')}
          </Button>
        </Stack>
      </form>
    </Modal>
  );
}
