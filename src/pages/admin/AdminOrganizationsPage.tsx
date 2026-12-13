import { Group, SegmentedControl, Table, Text, TextInput } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { IconSearch } from '@tabler/icons-react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '@/api/client';
import type { AdminOrganization, Paginated, VerificationStatus } from '@/api/types';
import { ListCard } from '@/components/ListCard';
import { ErrorState, LoadingState } from '@/components/LoadingState';
import { OrgLogo } from '@/components/OrgLogo';
import { OrgName } from '@/components/OrgName';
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
      <Group justify="space-between" align="flex-end" mb="md" wrap="wrap">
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
          placeholder="Rechercher..."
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
      ) : query.error || !query.data ? (
        <ErrorState error={query.error} />
      ) : (
        <ListCard total={query.data.total} page={page} limit={LIMIT} onPageChange={setPage} unit="ministère(s)">
          {query.data.items.length === 0 ? (
            <Text c="dimmed" ta="center" py={48}>
              Aucun ministère dans cette catégorie.
            </Text>
          ) : (
            <Table highlightOnHover>
              <Table.Tbody>
                {query.data.items.map((org) => (
                  <Table.Tr key={org.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/admin/organizations/${org.id}`)}>
                    <Table.Td>
                      <Group gap="md" wrap="nowrap">
                        <OrgLogo name={org.name} acronym={org.acronym} logoUrl={org.logoUrl} size={46} radius={12} color={org.verificationStatus === 'VERIFIED' ? 'blue' : 'gray'} />
                        <div style={{ minWidth: 0 }}>
                          <Text fw={600} component="div">
                            <OrgName name={org.name} acronym={org.acronym} />
                          </Text>
                          <Text size="sm" c="dimmed">
                            {org._count?.branches ?? 0} branche(s)
                          </Text>
                        </div>
                      </Group>
                    </Table.Td>
                    <Table.Td visibleFrom="sm">
                      <Text>{org.country.name}</Text>
                      <Text size="sm" c="dimmed">
                        Inscrit le {formatDate(org.createdAt)}
                      </Text>
                    </Table.Td>
                    <Table.Td>
                      <StatusBadge value={verificationLabels[org.verificationStatus]} dot />
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          )}
        </ListCard>
      )}
    </>
  );
}
