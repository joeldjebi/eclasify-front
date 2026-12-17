import { Tabs } from '@mantine/core';
import { IconPackage, IconShoppingBag } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { api } from '@/api/client';
import type { AdminOrganization, Paginated } from '@/api/types';
import { PageHeader } from '@/components/PageHeader';
import { OrdersTable } from '@/pages/backoffice/shop/OrdersTable';
import { AdminProductsTab } from './shop/AdminProductsTab';

/** Boutique, vue Super Admin : modération des produits et commandes de tous les ministères. */
export function AdminShopPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'orders' ? 'orders' : 'products';
  // Ministères pour le filtre (100 premiers par ordre alphabétique)
  const orgs = useQuery({
    queryKey: ['admin', 'organizations', 'options'],
    queryFn: () => api.get<Paginated<AdminOrganization>>('/admin/organizations', { limit: 100, sort: 'name', order: 'asc' }),
    staleTime: 5 * 60_000,
  });
  const orgOptions = (orgs.data?.items ?? []).map((o) => ({ value: o.id, label: o.name }));

  return (
    <>
      <PageHeader
        title="Boutique"
        description="Produits et commandes de tous les ministères. Vous pouvez masquer un produit (avec un motif) ou le réafficher ; les commandes en cours continuent normalement."
      />
      <Tabs
        keepMounted={false}
        value={tab}
        onChange={(v) =>
          setParams(
            (p) => {
              p.set('tab', v === 'orders' ? 'orders' : 'products');
              return p;
            },
            { replace: true },
          )
        }
      >
        <Tabs.List mb="md">
          <Tabs.Tab value="products" leftSection={<IconPackage size={16} />}>
            Produits
          </Tabs.Tab>
          <Tabs.Tab value="orders" leftSection={<IconShoppingBag size={16} />}>
            Commandes
          </Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="products">
          <AdminProductsTab orgOptions={orgOptions} />
        </Tabs.Panel>
        <Tabs.Panel value="orders">
          <OrdersTable orgOptions={orgOptions} prefix="o_" />
        </Tabs.Panel>
      </Tabs>
    </>
  );
}
