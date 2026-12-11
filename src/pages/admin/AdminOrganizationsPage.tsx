import { Card, Group, Pagination, SegmentedControl, Table, Text, TextInput } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { IconSearch } from '@tabler/icons-react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '@/api/client';
import type { AdminOrganization, Paginated, VerificationStatus } from '@/api/types';
import { ErrorState, LoadingState } from '@/components/LoadingState';
import { PageHeader } from '@/components/PageHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { formatDate } from '@/utils/format';
import { verificationLabels } from '@/utils/labels';

const LIMIT = 20;

export function AdminOrganizationsPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<VerificationStatus | 'ALL'>('PENDING');
  const [search, setSearch] = useState('');
  const [debounced] = useDebouncedValue(search, 300);
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: ['admin', 'organizations', status, debounced, page],
    queryFn: () =>
      api.get<Paginated<AdminOrganization>>('/admin/organizations', {
        status: status === 'ALL' ? undefined : status,
        search: debounced,
        page,
        limit: LIMIT,
      }),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader title="Ministères" description="Vérifiez les ministères avant qu'ils puissent publier et recevoir des semences." />
      <Card withBorder radius="lg" p={0}>
        <Group p="md" justify="space-between">
          <SegmentedControl
            value={status}
            onChange={(v) => {
              setStatus(v as VerificationStatus | 'ALL');
              setPage(1);
            }}
            data={[
              { value: 'PENDING', label: 'En attente' },
              { value: 'VERIFIED', label: 'Vérifiés' },
              { value: 'REJECTED', label: 'Refusés' },
              { value: 'SUSPENDED', label: 'Suspendus' },
              { value: 'ALL', label: 'Tous' },
            ]}
          />
          <TextInput
            placeholder="Rechercher un nom"
            leftSection={<IconSearch size={16} />}
            value={search}
            onChange={(e) => {
              setSearch(e.currentTarget.value);
              setPage(1);
            }}
            w={260}
          />
        </Group>
        {query.isLoading ? (
          <LoadingState />
        ) : query.error ? (
          <ErrorState error={query.error} />
        ) : query.data && query.data.items.length === 0 ? (
          <Text c="dimmed" ta="center" py="xl">
            Aucun ministère dans cette catégorie.
          </Text>
        ) : (
          <Table highlightOnHover verticalSpacing="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Ministère</Table.Th>
                <Table.Th>Pays</Table.Th>
                <Table.Th>Branches</Table.Th>
                <Table.Th>Inscrit le</Table.Th>
                <Table.Th>Statut</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {query.data?.items.map((org) => (
                <Table.Tr key={org.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/admin/organizations/${org.id}`)}>
                  <Table.Td fw={500}>{org.name}</Table.Td>
                  <Table.Td>{org.country.name}</Table.Td>
                  <Table.Td>{org._count?.branches ?? '—'}</Table.Td>
                  <Table.Td>{formatDate(org.createdAt)}</Table.Td>
                  <Table.Td>
                    <StatusBadge value={verificationLabels[org.verificationStatus]} />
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
