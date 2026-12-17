import { Button, SimpleGrid, Stack, Tabs } from '@mantine/core';
import { IconClockHour4, IconPackage, IconPlus, IconQrcode, IconReceipt2, IconShoppingBag, IconTruckDelivery } from '@tabler/icons-react';
import { useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { useMyOrganizations } from '@/api/hooks';
import { useShopStats } from '@/api/shop';
import { LoadingState } from '@/components/LoadingState';
import { PageHeader } from '@/components/PageHeader';
import { StatCard } from '@/components/StatCard';
import { useT } from '@/i18n';
import { useOrg } from '@/layouts/OrgContext';
import { formatMoney } from '@/utils/format';
import { OrdersTable } from './shop/OrdersTable';
import { PickupModal } from './shop/PickupModal';
import { ProductsTab } from './shop/ProductsTab';

const SHOP_ROLES = ['ORG_ADMIN', 'BRANCH_ADMIN', 'TREASURER'];

/** Boutique du ministère : chiffres du jour, produits (catalogue et stock), commandes et retrait au comptoir. */
export function ShopPage() {
  const { org } = useOrg();
  const { t } = useT();
  const mine = useMyOrganizations();
  const roles = mine.data?.find((m) => m.id === org.id)?.roles ?? [];
  const allowed = roles.some((r) => SHOP_ROLES.includes(r.role));
  // Le catalogue est réservé à l'administrateur du ministère et aux responsables de branche (stock)
  const seesProducts = org.isOrgAdmin || roles.some((r) => r.role === 'BRANCH_ADMIN');
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'products' && seesProducts ? 'products' : params.get('tab') === 'orders' || !seesProducts ? 'orders' : 'products';
  const [pickup, setPickup] = useState(false);
  const stats = useShopStats(org.id, allowed);

  if (mine.isLoading) return <LoadingState />;
  if (!allowed) return <Navigate to={`/o/${org.id}`} replace />;

  const s = stats.data;
  const symbol = s?.currencySymbol ?? org.country.currencyCode;
  const newButton = (
    <Button component={Link} to={`/o/${org.id}/shop/products/new`} leftSection={<IconPlus size={18} />}>
      {t('shop.newProduct')}
    </Button>
  );

  return (
    <>
      <PageHeader
        title={t('shop.title')}
        description={t('shop.description')}
        actions={
          <>
            <Button size="md" color="teal" leftSection={<IconQrcode size={20} />} onClick={() => setPickup(true)}>
              {t('shop.pickup.button')}
            </Button>
            {org.isOrgAdmin && tab === 'products' && newButton}
          </>
        }
      />
      <Stack gap="lg">
        <SimpleGrid cols={{ base: 2, md: 4 }}>
          <StatCard label={t('shop.stats.toPrepare')} icon={IconClockHour4} value={s ? s.toPrepare : '—'} caption={t('shop.stats.toPrepareHint')} />
          <StatCard label={t('shop.stats.ready')} icon={IconTruckDelivery} value={s ? s.ready : '—'} caption={t('shop.stats.readyHint')} />
          <StatCard label={t('shop.stats.revenue')} icon={IconReceipt2} value={s ? formatMoney(s.monthRevenue, symbol) : '—'} caption={t('shop.stats.revenueHint')} />
          <StatCard label={t('shop.stats.orders')} icon={IconShoppingBag} value={s ? s.monthOrders : '—'} caption={t('shop.stats.ordersHint')} />
        </SimpleGrid>

        <Tabs
          keepMounted={false}
          value={tab}
          onChange={(v) =>
            setParams(
              (p) => {
                p.set('tab', v === 'products' ? 'products' : 'orders');
                return p;
              },
              { replace: true },
            )
          }
        >
          <Tabs.List mb="md">
            {seesProducts && (
              <Tabs.Tab value="products" leftSection={<IconPackage size={16} />}>
                {t('shop.tabs.products')}
              </Tabs.Tab>
            )}
            <Tabs.Tab value="orders" leftSection={<IconShoppingBag size={16} />}>
              {t('shop.tabs.orders')}
            </Tabs.Tab>
          </Tabs.List>
          {seesProducts && (
            <Tabs.Panel value="products">
              <ProductsTab orgId={org.id} canCreate={org.isOrgAdmin} newButton={newButton} />
            </Tabs.Panel>
          )}
          <Tabs.Panel value="orders">
            <OrdersTable orgId={org.id} prefix="o_" />
          </Tabs.Panel>
        </Tabs>
      </Stack>
      <PickupModal orgId={org.id} opened={pickup} onClose={() => setPickup(false)} />
    </>
  );
}
