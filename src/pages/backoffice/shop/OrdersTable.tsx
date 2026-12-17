import { Button, Text, TextInput } from '@mantine/core';
import { IconCheck, IconEye, IconShoppingBag, IconX } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/api/client';
import type { Branch } from '@/api/types';
import {
  ORDER_STATUSES,
  type OrderStatus,
  type ShopOrder,
  exclusiveEnd,
  inclusiveStart,
  orderItemSummary,
  orderQuantity,
  shopKey,
  useShopOrders,
} from '@/api/shop';
import { DataTable, type DataTableColumn, FilterSelect, useTableState } from '@/components/DataTable';
import { useT } from '@/i18n';
import { branchOptions } from '@/utils/tree';
import { formatDateTime, formatMoney, fullName } from '@/utils/format';
import { notifyError, notifySuccess } from '@/utils/notify';
import { OrderDrawer } from './OrderDrawer';
import { OrderStatusBadge } from './OrderStatusBadge';

const FILTERS = { status: '', branch: '', org: '', from: '', to: '' };

/**
 * Tableau des commandes. Ministère : `orgId` (filtre par branche, « Marquer prête »). Super Admin :
 * `orgId` absent, `orgOptions` pour filtrer par ministère.
 */
export function OrdersTable({
  orgId,
  orgOptions,
  enabled = true,
  prefix = '',
}: {
  orgId?: string;
  orgOptions?: { value: string; label: string }[];
  enabled?: boolean;
  prefix?: string;
}) {
  const { t } = useT();
  const queryClient = useQueryClient();
  const table = useTableState({ prefix, defaultFilters: FILTERS, defaultSort: { key: 'createdAt', direction: 'desc' } });
  const f = table.filters;
  const branches = useQuery({
    queryKey: ['organizations', orgId, 'branches'],
    queryFn: () => api.get<Branch[]>(`/organizations/${orgId}/branches`),
    enabled: Boolean(orgId),
  });
  const [openId, setOpenId] = useState<string | null>(null);

  const list = useShopOrders(
    orgId ?? null,
    {
      page: table.page,
      limit: table.limit,
      status: f.status as OrderStatus | '',
      branchId: f.branch || undefined,
      organizationId: orgId ? undefined : f.org || undefined,
      from: inclusiveStart(f.from),
      to: exclusiveEnd(f.to),
      q: table.debouncedSearch || undefined,
      ...(table.sort ? { sort: table.sort.key, order: table.sort.direction } : {}),
    },
    enabled,
  );

  const ready = useMutation({
    mutationFn: (id: string) => api.post<ShopOrder>(`/organizations/${orgId}/shop/orders/${id}/ready`),
    onSuccess: async () => {
      notifySuccess(t('shop.orders.readyDone'));
      await queryClient.invalidateQueries({ queryKey: shopKey(orgId!) });
    },
    onError: notifyError,
  });

  const money = (n: number, o: ShopOrder) => formatMoney(n, o);
  const columns: DataTableColumn<ShopOrder>[] = [
    {
      key: 'number',
      header: t('shop.orders.number'),
      sortable: true,
      card: 'title',
      value: (o) => o.number,
      render: (o) => (
        <Text size="sm" fw={600} ff="monospace">
          {o.number}
        </Text>
      ),
    },
    {
      key: 'createdAt',
      header: t('shop.orders.date'),
      sortable: true,
      width: 150,
      card: 'subtitle',
      value: (o) => o.createdAt,
      render: (o) => <Text size="sm">{formatDateTime(o.createdAt)}</Text>,
    },
    {
      key: 'buyer',
      header: t('shop.orders.buyer'),
      value: (o) => fullName(o.buyer),
      render: (o) => (
        <div>
          <Text size="sm" lineClamp={1}>
            {fullName(o.buyer)}
          </Text>
          {o.buyer.phone && (
            <Text size="xs" c="dimmed">
              {o.buyer.phone}
            </Text>
          )}
        </div>
      ),
    },
    {
      key: 'phone',
      header: t('shop.orders.phone'),
      exportOnly: true,
      value: (o) => o.buyer.phone ?? '',
    },
    ...(orgId
      ? []
      : [
          {
            key: 'organization',
            header: t('shop.orders.organization'),
            visibleFrom: 'md' as const,
            value: (o: ShopOrder) => o.organization.name,
          },
        ]),
    {
      key: 'item',
      header: t('shop.orders.item'),
      visibleFrom: 'sm',
      value: (o) => orderItemSummary(o),
      render: (o) => (
        <Text size="sm" lineClamp={2} maw={240}>
          {orderItemSummary(o)}
        </Text>
      ),
    },
    {
      key: 'quantity',
      header: t('shop.orders.quantity'),
      numeric: true,
      visibleFrom: 'sm',
      value: (o) => orderQuantity(o),
    },
    {
      key: 'total',
      header: t('shop.orders.total'),
      sortable: true,
      numeric: true,
      value: (o) => o.total,
      render: (o) => (
        <Text size="sm" fw={600} ta="right">
          {money(o.total, o)}
        </Text>
      ),
    },
    {
      key: 'branch',
      header: t('shop.orders.branch'),
      visibleFrom: 'lg',
      value: (o) => o.branch.name,
    },
    {
      key: 'status',
      header: t('shop.orders.status'),
      width: 170,
      value: (o) => t(`shop.orderStatus.${o.status}`),
      render: (o) => <OrderStatusBadge status={o.status} />,
    },
    {
      key: 'paidAt',
      header: t('shop.orders.paidAt'),
      exportOnly: true,
      value: (o) => o.paidAt ?? '',
    },
    {
      key: 'pickedUpAt',
      header: t('shop.orders.pickedUpAt'),
      exportOnly: true,
      value: (o) => o.pickedUpAt ?? '',
    },
  ];

  const open = list.data?.items.find((o) => o.id === openId) ?? null;
  const dated = Boolean(f.from || f.to);

  return (
    <>
      <DataTable
        columns={columns}
        data={list.data?.items}
        total={list.data?.total}
        rowKey={(o) => o.id}
        rowLabel={(o) => t('shop.orders.open', { number: o.number })}
        unit={[t('shop.orders.unitOne'), t('shop.orders.unitOther')]}
        state={table}
        loading={list.isLoading}
        fetching={list.isFetching}
        error={list.error}
        onRetry={() => void list.refetch()}
        search={{ placeholder: t('shop.orders.search') }}
        scrollX
        filters={
          <>
            <FilterSelect
              label={t('shop.orders.statusDefault')}
              value={f.status}
              onChange={(v) => table.setFilter('status', v)}
              data={ORDER_STATUSES.map((s) => ({ value: s, label: t(`shop.orderStatus.${s}`) }))}
              w={220}
            />
            {orgId && (branches.data?.length ?? 0) > 1 && (
              <FilterSelect
                label={t('shop.orders.allBranches')}
                value={f.branch}
                onChange={(v) => table.setFilter('branch', v)}
                data={branchOptions(branches.data ?? [])}
                w={210}
              />
            )}
            {!orgId && orgOptions && (
              <FilterSelect label={t('shop.orders.allOrganizations')} value={f.org} onChange={(v) => table.setFilter('org', v)} data={orgOptions} w={220} />
            )}
            <TextInput
              type="date"
              aria-label={t('shop.orders.from')}
              value={f.from}
              onChange={(e) => table.setFilter('from', e.currentTarget.value)}
              w={{ base: '100%', xs: 150 }}
            />
            <TextInput
              type="date"
              aria-label={t('shop.orders.to')}
              value={f.to}
              onChange={(e) => table.setFilter('to', e.currentTarget.value)}
              w={{ base: '100%', xs: 150 }}
            />
            {dated && (
              <Button variant="subtle" size="xs" leftSection={<IconX size={14} />} onClick={() => table.setFilters({ from: '', to: '' })}>
                {t('shop.orders.allDates')}
              </Button>
            )}
          </>
        }
        onRowClick={(o) => setOpenId(o.id)}
        rowActions={(o) => [
          { label: t('shop.orders.view'), icon: IconEye, onClick: () => setOpenId(o.id) },
          {
            label: t('shop.orders.markReady'),
            icon: IconCheck,
            hidden: !orgId || o.status !== 'PAID',
            disabled: ready.isPending,
            onClick: () => ready.mutate(o.id),
          },
        ]}
        empty={{
          icon: IconShoppingBag,
          title: t('shop.orders.emptyTitle'),
          description: table.isFiltered ? t('shop.orders.emptyFiltered') : t('shop.orders.emptyDescription'),
        }}
        exportName={t('shop.orders.exportName')}
        toolbar
      />
      <OrderDrawer
        order={open}
        onClose={() => setOpenId(null)}
        onReady={orgId ? (o) => ready.mutate(o.id) : undefined}
        readyLoading={ready.isPending}
      />
    </>
  );
}
