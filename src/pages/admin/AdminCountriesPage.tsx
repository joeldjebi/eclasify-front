import { Button, Card, Table, Text } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { api } from '@/api/client';
import type { Country } from '@/api/types';
import { ErrorState, LoadingState } from '@/components/LoadingState';
import { PageHeader } from '@/components/PageHeader';
import { StatusBadge } from '@/components/StatusBadge';

export function AdminCountriesPage() {
  const navigate = useNavigate();
  const query = useQuery({
    queryKey: ['admin', 'countries'],
    queryFn: () => api.get<Country[]>('/admin/countries'),
  });

  return (
    <>
      <PageHeader
        title="Pays"
        description="Seuls les pays actifs sont proposés aux églises et aux fidèles."
        actions={
          <Button component={Link} to="/admin/countries/new" leftSection={<IconPlus size={16} />}>
            Ajouter un pays
          </Button>
        }
      />
      <Card withBorder radius="lg" p={0}>
        {query.isLoading ? (
          <LoadingState />
        ) : query.error ? (
          <ErrorState error={query.error} />
        ) : (
          <Table highlightOnHover verticalSpacing="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Pays</Table.Th>
                <Table.Th>Indicatif</Table.Th>
                <Table.Th>Devise</Table.Th>
                <Table.Th>Moyens de paiement</Table.Th>
                <Table.Th>Commission</Table.Th>
                <Table.Th>Statut</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {query.data?.map((c) => (
                <Table.Tr key={c.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/admin/countries/${c.id}`)}>
                  <Table.Td fw={500}>
                    {c.flag} {c.name}
                  </Table.Td>
                  <Table.Td>{c.phoneCode}</Table.Td>
                  <Table.Td>
                    {c.currencyCode} ({c.currencySymbol})
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm">{c.paymentMethods.filter((m) => m.isActive).map((m) => m.name).join(', ') || '—'}</Text>
                  </Table.Td>
                  <Table.Td>{c.commissionRate ? `${Number(c.commissionRate)} %` : <Text c="orange" size="sm">À définir</Text>}</Table.Td>
                  <Table.Td>
                    <StatusBadge value={c.isActive ? { label: 'Actif', color: 'green' } : { label: 'Inactif', color: 'gray' }} />
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
