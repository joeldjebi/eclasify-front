import { Button, Text } from '@mantine/core';
import { IconPlus, IconWorld } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { api } from '@/api/client';
import type { Country } from '@/api/types';
import { DataTable, type DataTableColumn, useTableState } from '@/components/DataTable';
import { PageHeader } from '@/components/PageHeader';
import { StatusBadge } from '@/components/StatusBadge';

export function AdminCountriesPage() {
  const navigate = useNavigate();
  const table = useTableState({ defaultSort: { key: 'name', direction: 'asc' } });
  const query = useQuery({
    queryKey: ['admin', 'countries'],
    queryFn: () => api.get<Country[]>('/admin/countries'),
  });

  const columns: DataTableColumn<Country>[] = [
    { key: 'name', header: 'Pays', sortable: true, card: 'title', value: (c) => c.name, render: (c) => <Text fw={500}>{`${c.flag ?? ''} ${c.name}`.trim()}</Text> },
    { key: 'nameEn', header: 'En anglais', visibleFrom: 'md', value: (c) => c.nameEn ?? '', render: (c) => <Text size="sm" c={c.nameEn ? undefined : 'dimmed'}>{c.nameEn ?? 'À traduire'}</Text> },
    { key: 'phoneCode', header: 'Indicatif', sortable: true, value: (c) => c.phoneCode },
    { key: 'currency', header: 'Devise', sortable: true, value: (c) => `${c.currencyCode} (${c.currencySymbol})` },
    {
      key: 'paymentMethods',
      header: 'Moyens de paiement',
      visibleFrom: 'md',
      value: (c) => c.paymentMethods.filter((m) => m.isActive).map((m) => m.name).join(', ') || null,
    },
    {
      key: 'serviceFees',
      header: 'Frais de service',
      sortable: true,
      visibleFrom: 'md',
      value: (c) => (c.providerFeesPaidBy === 'PLATFORM' ? Number(c.seedServiceFeeRate) : -1),
      render: (c) =>
        c.providerFeesPaidBy === 'PLATFORM' ? (
        <Text size="sm">
          Semences {Number(c.seedServiceFeeRate)} % · Boutique {Number(c.shopServiceFeeRate)} % · Billets {Number(c.ticketServiceFeeRate)} %
        </Text>
        ) : (
          <Text size="sm" c="dimmed">
            Désactivés (frais FineoPay payés par le fidèle)
          </Text>
        ),
    },
    {
      key: 'status',
      header: 'Statut',
      sortable: true,
      value: (c) => (c.isActive ? 'Actif' : 'Inactif'),
      render: (c) => <StatusBadge value={c.isActive ? { label: 'Actif', color: 'green' } : { label: 'Inactif', color: 'gray' }} />,
    },
  ];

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
      <DataTable
        columns={columns}
        data={query.data}
        rowKey={(c) => c.id}
        unit={['pays', 'pays']}
        state={table}
        mode="client"
        sortMode="client"
        loading={query.isLoading}
        error={query.error}
        onRetry={() => void query.refetch()}
        search={{ placeholder: 'Rechercher un pays…', text: (c) => `${c.name} ${c.nameEn ?? ''} ${c.iso2} ${c.currencyCode}` }}
        empty={{
          icon: IconWorld,
          title: 'Aucun pays',
          description: 'Ajoutez un premier pays pour ouvrir Eclesify aux églises de ce pays.',
          action: (
            <Button component={Link} to="/admin/countries/new" leftSection={<IconPlus size={16} />}>
              Ajouter un pays
            </Button>
          ),
        }}
        onRowClick={(c) => navigate(`/admin/countries/${c.id}`)}
        rowLabel={(c) => `Modifier ${c.name}`}
        exportName="pays"
      />
    </>
  );
}
