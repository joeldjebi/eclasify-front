import { Button, Card, Group, Modal, SegmentedControl, Stack, Table, Text, Textarea, TextInput, Tooltip } from '@mantine/core';
import { useForm } from '@mantine/form';
import { IconPhotoOff, IconPlus } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/api/client';
import type { Branch, Media, Series, SeriesType } from '@/api/types';
import { CoverPreview } from '@/components/CoverPreview';
import { coverSourceLabels } from '@/utils/covers';
import { MediaUpload } from '@/components/MediaUpload';
import { StatusBadge } from '@/components/StatusBadge';
import { BranchPicker } from '@/components/BranchPicker';
import { useSelectedBranch } from '@/components/useSelectedBranch';
import { ErrorState, LoadingState } from '@/components/LoadingState';
import { PageHeader } from '@/components/PageHeader';
import { formatDate } from '@/utils/format';
import { seriesTypeLabels } from '@/utils/labels';
import { notifyError, notifySuccess } from '@/utils/notify';

export function SeriesPage() {
  const { branchId, select } = useSelectedBranch();
  const [editing, setEditing] = useState<Series | 'new' | null>(null);

  const series = useQuery({
    queryKey: ['branches', branchId, 'series'],
    queryFn: () => api.get<Series[]>(`/branches/${branchId}/series`),
    enabled: Boolean(branchId),
  });
  const branch = useQuery({
    queryKey: ['branches', branchId],
    queryFn: () => api.get<Branch>(`/branches/${branchId}`),
    enabled: Boolean(branchId),
  });
  const isManager = Boolean(branch.data?.myRoles?.some((r) => r === 'ORG_ADMIN' || r === 'BRANCH_ADMIN'));

  return (
    <>
      <PageHeader
        title="Séries et podcasts"
        description="Regroupez vos enseignements en séries de prédications ou en podcasts."
        actions={
          isManager && (
            <Button leftSection={<IconPlus size={16} />} onClick={() => setEditing('new')}>
              Nouvelle série
            </Button>
          )
        }
      />
      <Card withBorder radius="lg" p={0}>
        <Group p="md">
          <BranchPicker value={branchId} onChange={select} />
        </Group>
        {series.isLoading || !branchId ? (
          <LoadingState />
        ) : series.error ? (
          <ErrorState error={series.error} />
        ) : series.data?.length === 0 ? (
          <Text c="dimmed" ta="center" py="xl">
            Aucune série dans cette branche.
          </Text>
        ) : (
          <Table highlightOnHover verticalSpacing="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Titre</Table.Th>
                <Table.Th>Type</Table.Th>
                <Table.Th>Enseignements</Table.Th>
                <Table.Th>Créée le</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {series.data?.map((s) => (
                <Table.Tr key={s.id} style={{ cursor: isManager ? 'pointer' : undefined }} onClick={() => isManager && setEditing(s)}>
                  <Table.Td>
                    <Group gap="sm" wrap="nowrap">
                      {s.coverUrl && <img src={s.coverUrl} alt="" width={36} height={36} style={{ borderRadius: 8, objectFit: 'cover', flexShrink: 0 }} />}
                      <Text fw={500}>{s.title}</Text>
                      {s.coverSource !== 'series' && (
                        <Tooltip
                          multiline
                          w={260}
                          label={`Ajoutez une image pour être plus visible. Image utilisée pour l’instant : ${coverSourceLabels[s.coverSource ?? 'none']}.`}
                        >
                          <span>
                            <StatusBadge value={{ label: 'Sans image', color: 'gray' }} />
                          </span>
                        </Tooltip>
                      )}
                    </Group>
                  </Table.Td>
                  <Table.Td>{seriesTypeLabels[s.type]}</Table.Td>
                  <Table.Td>{s._count?.teachings ?? 0}</Table.Td>
                  <Table.Td>{formatDate(s.createdAt)}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}
      </Card>
      {branchId && <SeriesModal branchId={branchId} editing={editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function SeriesModal({ branchId, editing, onClose }: { branchId: string; editing: Series | 'new' | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const existing = editing !== 'new' ? editing : null;
  const form = useForm({
    initialValues: { title: '', description: '', type: 'SERIES' as SeriesType, coverId: null as string | null },
    validate: { title: (v) => (v.trim().length >= 2 ? null : 'Titre requis') },
  });
  const [openedFor, setOpenedFor] = useState<typeof editing>(null);
  if (editing !== openedFor) {
    setOpenedFor(editing);
    form.setValues(
      existing
        ? { title: existing.title, description: existing.description ?? '', type: existing.type, coverId: existing.coverId }
        : { title: '', description: '', type: 'SERIES', coverId: null },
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
    <Modal opened={editing !== null} onClose={onClose} title={existing ? 'Modifier la série' : 'Nouvelle série'}>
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
          <MediaUpload
            branchId={branchId}
            kind="IMAGE"
            label="Image d’illustration (pochette)"
            mediaId={form.values.coverId}
            onUploaded={(m) => form.setFieldValue('coverId', m.id)}
          />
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
