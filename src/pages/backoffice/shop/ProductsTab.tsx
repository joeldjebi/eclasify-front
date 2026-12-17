import { Avatar, Badge, Group, Stack, Text } from '@mantine/core';
import { IconBoxSeam, IconPencil, IconPackage } from '@tabler/icons-react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { api } from '@/api/client';
import {
  PRODUCT_CATEGORIES,
  PRODUCT_STATUSES,
  type ProductCategory,
  type ProductStatus,
  type ShopProductRow,
  productStatusColor,
  shopKey,
} from '@/api/shop';
import type { Paginated } from '@/api/types';
import { DataTable, type DataTableColumn, FilterSelect, useTableState } from '@/components/DataTable';
import { StatusBadge } from '@/components/StatusBadge';
import { useT } from '@/i18n';
import { formatMoney, formatNumber } from '@/utils/format';

const FILTERS = { status: '', category: '' };

/** Produits du ministère : photo, titre, catégorie, prix, stock, statut, masquage par Eclesify. */
export function ProductsTab({ orgId, canCreate, newButton }: { orgId: string; canCreate: boolean; newButton: React.ReactNode }) {
  const { t } = useT();
  const navigate = useNavigate();
  const table = useTableState({ prefix: 'p_', defaultFilters: FILTERS, defaultSort: null });
  const f = table.filters;
  const base = `/o/${orgId}/shop/products`;

  const list = useQuery({
    queryKey: [...shopKey(orgId), 'products', f, table.debouncedSearch, table.page, table.limit],
    queryFn: () =>
      api.get<Paginated<ShopProductRow>>(`/organizations/${orgId}/shop/products`, {
        status: f.status || undefined,
        category: f.category || undefined,
        q: table.debouncedSearch || undefined,
        page: table.page,
        limit: table.limit,
      }),
    placeholderData: keepPreviousData,
  });

  const columns: DataTableColumn<ShopProductRow>[] = [
    {
      key: 'title',
      header: t('shop.products.product'),
      card: 'title',
      value: (p) => p.title,
      render: (p) => (
        <Group gap="sm" wrap="nowrap">
          <Avatar src={p.image} radius="md" size={44}>
            <IconPackage size={20} />
          </Avatar>
          <Text size="sm" fw={600} lineClamp={2} maw={280}>
            {p.title}
          </Text>
        </Group>
      ),
    },
    {
      key: 'category',
      header: t('shop.products.category'),
      visibleFrom: 'sm',
      value: (p) => t(`shop.category.${p.category}`),
    },
    {
      key: 'price',
      header: t('shop.products.price'),
      numeric: true,
      value: (p) => p.priceMin,
      render: (p) => (
        <Text size="sm" ta="right">
          {p.priceMin === null ? '—' : `${p.variantCount > 1 ? t('shop.products.from') + ' ' : ''}${formatMoney(p.priceMin, p.currencySymbol)}`}
        </Text>
      ),
    },
    {
      key: 'stock',
      header: t('shop.products.stock'),
      numeric: true,
      value: (p) => `${p.available}/${p.reserved}`,
      render: (p) => (
        <Stack gap={0} align="flex-end">
          <Text size="sm" fw={600} c={p.available === 0 ? 'red' : undefined}>
            {t('shop.products.available', { n: formatNumber(p.available) })}
          </Text>
          <Text size="xs" c="dimmed">
            {t('shop.products.reservedCount', { n: formatNumber(p.reserved) })}
          </Text>
        </Stack>
      ),
    },
    {
      key: 'status',
      header: t('shop.products.status'),
      width: 170,
      value: (p) => t(`shop.productStatus.${p.status}`),
      render: (p) => (
        <Stack gap={4} align="flex-start">
          <StatusBadge dot value={{ label: t(`shop.productStatus.${p.status}`), color: productStatusColor[p.status] }} />
          {p.isHidden && (
            <Badge color="orange" variant="light" size="sm">
              {t('shop.products.hidden')}
            </Badge>
          )}
        </Stack>
      ),
    },
    {
      key: 'hiddenReason',
      header: t('shop.products.hiddenReason'),
      visibleFrom: 'lg',
      value: (p) => (p.isHidden ? (p.hiddenReason ?? '') : ''),
      render: (p) =>
        p.isHidden ? (
          <Text size="sm" lineClamp={2} maw={240} c="dimmed">
            {p.hiddenReason}
          </Text>
        ) : (
          '—'
        ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={list.data?.items}
      total={list.data?.total}
      rowKey={(p) => p.id}
      rowLabel={(p) => t('shop.products.open', { title: p.title })}
      unit={[t('shop.products.unitOne'), t('shop.products.unitOther')]}
      state={table}
      loading={list.isLoading}
      fetching={list.isFetching}
      error={list.error}
      onRetry={() => void list.refetch()}
      search={{ placeholder: t('shop.products.search') }}
      filters={
        <>
          <FilterSelect
            label={t('shop.products.allStatuses')}
            value={f.status}
            onChange={(v) => table.setFilter('status', v)}
            data={PRODUCT_STATUSES.map((s: ProductStatus) => ({ value: s, label: t(`shop.productStatus.${s}`) }))}
            w={190}
          />
          <FilterSelect
            label={t('shop.products.allCategories')}
            value={f.category}
            onChange={(v) => table.setFilter('category', v)}
            data={PRODUCT_CATEGORIES.map((c: ProductCategory) => ({ value: c, label: t(`shop.category.${c}`) }))}
            w={190}
          />
        </>
      }
      onRowClick={(p) => navigate(`${base}/${p.id}`)}
      rowActions={(p) => [
        { label: canCreate ? t('common.edit') : t('shop.products.view'), icon: IconPencil, onClick: () => navigate(`${base}/${p.id}`) },
        { label: t('shop.products.manageStock'), icon: IconBoxSeam, onClick: () => navigate(`${base}/${p.id}?tab=stock`) },
      ]}
      empty={{
        icon: IconPackage,
        title: t('shop.products.emptyTitle'),
        description: table.isFiltered ? t('shop.products.emptyFiltered') : canCreate ? t('shop.products.emptyDescription') : t('shop.products.emptyReader'),
        action: !table.isFiltered && canCreate ? newButton : undefined,
      }}
      exportName={t('shop.products.exportName')}
      toolbar
    />
  );
}
