import { Button, Card, Group, Modal, SegmentedControl, Stack, Table, Text, Textarea, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { IconPlus } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/api/client';
import type { Branch, Series, SeriesType } from '@/api/types';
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
                  <Table.Td fw={500}>{s.title}</Table.Td>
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
    initialValues: { title: '', description: '', type: 'SERIES' as SeriesType },
    validate: { title: (v) => (v.trim().length >= 2 ? null : 'Titre requis') },
  });
  const [openedFor, setOpenedFor] = useState<typeof editing>(null);
  if (editing !== openedFor) {
    setOpenedFor(editing);
    form.setValues(
      existing
        ? { title: existing.title, description: existing.description ?? '', type: existing.type }
        : { title: '', description: '', type: 'SERIES' },
    );
  }

  const save = useMutation({
    mutationFn: (v: typeof form.values) => {
      const body = { ...v, title: v.title.trim(), description: v.description.trim() || undefined };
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
          <Button type="submit" loading={save.isPending}>
            Enregistrer
          </Button>
        </Stack>
      </form>
    </Modal>
  );
}
