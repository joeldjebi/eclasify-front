import { Button, Card, Group, Pagination, SegmentedControl, Table, Text } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '@/api/client';
import type { Paginated, Teaching, TeachingStatus } from '@/api/types';
import { BranchPicker } from '@/components/BranchPicker';
import { useSelectedBranch } from '@/components/useSelectedBranch';
import { ErrorState, LoadingState } from '@/components/LoadingState';
import { PageHeader } from '@/components/PageHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { useOrg } from '@/layouts/OrgContext';
import { formatDate, formatDuration, fullName } from '@/utils/format';
import { teachingStatusLabels } from '@/utils/labels';

const LIMIT = 20;

export function TeachingsPage() {
  const { org } = useOrg();
  const navigate = useNavigate();
  const { branchId, select } = useSelectedBranch();
  const [status, setStatus] = useState<TeachingStatus | 'ALL'>('ALL');
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: ['branches', branchId, 'teachings', status, page],
    queryFn: () =>
      api.get<Paginated<Teaching>>(`/branches/${branchId}/teachings`, {
        status: status === 'ALL' ? undefined : status,
        page,
        limit: LIMIT,
      }),
    enabled: Boolean(branchId),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader
        title="Enseignements"
        actions={
          <Button component={Link} to={`/o/${org.id}/teachings/new?branch=${branchId ?? ''}`} leftSection={<IconPlus size={16} />}>
            Nouvel enseignement
          </Button>
        }
      />
      <Card withBorder radius="lg" p={0}>
        <Group p="md" justify="space-between" align="flex-end">
          <BranchPicker
            value={branchId}
            onChange={(id) => {
              select(id);
              setPage(1);
            }}
          />
          <SegmentedControl
            value={status}
            onChange={(v) => {
              setStatus(v as TeachingStatus | 'ALL');
              setPage(1);
            }}
            data={[
              { value: 'ALL', label: 'Tous' },
              { value: 'DRAFT', label: 'Brouillons' },
              { value: 'PENDING_APPROVAL', label: 'En attente' },
              { value: 'PUBLISHED', label: 'Publiés' },
              { value: 'ARCHIVED', label: 'Archivés' },
            ]}
          />
        </Group>
        {query.isLoading || !branchId ? (
          <LoadingState />
        ) : query.error ? (
          <ErrorState error={query.error} />
        ) : query.data?.items.length === 0 ? (
          <Text c="dimmed" ta="center" py="xl">
            Aucun enseignement pour le moment.
          </Text>
        ) : (
          <Table highlightOnHover verticalSpacing="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Titre</Table.Th>
                <Table.Th>Prédicateur</Table.Th>
                <Table.Th>Série</Table.Th>
                <Table.Th>Durée</Table.Th>
                <Table.Th>Publication</Table.Th>
                <Table.Th>Statut</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {query.data?.items.map((t) => (
                <Table.Tr key={t.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/o/${org.id}/teachings/${t.id}`)}>
                  <Table.Td fw={500}>{t.title}</Table.Td>
                  <Table.Td>{fullName(t.preacher)}</Table.Td>
                  <Table.Td>{t.series?.title ?? '—'}</Table.Td>
                  <Table.Td>{formatDuration(t.media?.durationSec)}</Table.Td>
                  <Table.Td>{formatDate(t.publishedAt)}</Table.Td>
                  <Table.Td>
                    <StatusBadge value={teachingStatusLabels[t.status]} />
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}
        {query.data && query.data.total > LIMIT && (
          <Group justify="center" p="md">
            <Pagination total={Math.ceil(query.data.total / LIMIT)} value={page} onChange={setPage} />
          </Group>
        )}
      </Card>
    </>
  );
}
