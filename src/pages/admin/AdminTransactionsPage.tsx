import { Anchor, Button, Select, Stack, Text, TextInput } from '@mantine/core';
import { IconArrowsExchange, IconEye, IconX } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { Link, useSearchParams } from 'react-router';
import { api } from '@/api/client';
import { type TxRow, type TxStatus, type TxType, useAdminTransactionStats, useAdminTransactions, useCurrencyFormats } from '@/api/finance';
import type { AdminOrganization, Paginated } from '@/api/types';
import { DataTable, type DataTableColumn, FilterSelect, useTableState } from '@/components/DataTable';
import { PageHeader } from '@/components/PageHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { formatDateTime, formatMoney } from '@/utils/format';
import { txStatus, txType } from './finance/constants';
import { TransactionDrawer } from './finance/TransactionDrawer';
import { TransactionStats } from './finance/TransactionStats';

const DEFAULT_FILTERS = { type: '', status: '', organizationId: '', country: '', method: '', from: '', to: '' };

const TYPE_OPTIONS = (Object.keys(txType) as TxType[]).map((t) => ({ value: t, label: txType[t] }));
const STATUS_OPTIONS = (Object.keys(txStatus) as TxStatus[]).map((s) => ({ value: s, label: txStatus[s].label }));

const iso = (d: dayjs.Dayjs) => d.format('YYYY-MM-DD');
const PRESETS: Record<string, () => { from: string; to: string }> = {
  '7d': () => ({ from: iso(dayjs().subtract(6, 'day')), to: iso(dayjs()) }),
  '30d': () => ({ from: iso(dayjs().subtract(29, 'day')), to: iso(dayjs()) }),
  month: () => ({ from: iso(dayjs().startOf('month')), to: iso(dayjs()) }),
  lastMonth: () => ({ from: iso(dayjs().subtract(1, 'month').startOf('month')), to: iso(dayjs().subtract(1, 'month').endOf('month')) }),
  year: () => ({ from: iso(dayjs().startOf('year')), to: iso(dayjs()) }),
};
const PRESET_OPTIONS = [
  { value: '7d', label: '7 derniers jours' },
  { value: '30d', label: '30 derniers jours' },
  { value: 'month', label: 'Ce mois-ci' },
  { value: 'lastMonth', label: 'Mois dernier' },
  { value: 'year', label: 'Cette année' },
];

/** Transactions : semences, achats et billets de tous les ministères, avec statistiques de la période. */
export function AdminTransactionsPage() {
  const table = useTableState({ defaultFilters: DEFAULT_FILTERS, defaultSort: { key: 'createdAt', direction: 'desc' } });
  const f = table.filters;
  const [params, setParams] = useSearchParams();
  const open = params.get('open');
  const setOpen = (id: string | null) =>
    setParams(
      (p) => {
        if (id) p.set('open', id);
        else p.delete('open');
        return p;
      },
      { replace: true },
    );

  const filterParams = { type: f.type, organizationId: f.organizationId, country: f.country, method: f.method, from: f.from, to: f.to, q: table.debouncedSearch };
  const list = useAdminTransactions({
    ...filterParams,
    status: f.status,
    page: table.page,
    limit: table.limit,
    ...(table.sort ? { sort: table.sort.key, order: table.sort.direction } : {}),
  });
  const stats = useAdminTransactionStats(filterParams);

  const { countries, currency } = useCurrencyFormats();
  const money = (n: number, code: string) => formatMoney(n, currency(code));
  const countryOptions = countries.map((c) => ({ value: c.iso2, label: c.name }));
  const methods = new Map<string, string>();
  for (const c of countries) for (const m of c.paymentMethods) if (!methods.has(m.code)) methods.set(m.code, m.name);
  const methodOptions = [...methods].map(([value, label]) => ({ value, label }));
  const orgs = useQuery({
    queryKey: ['admin', 'organizations', 'options'],
    queryFn: () => api.get<Paginated<AdminOrganization>>('/admin/organizations', { limit: 100, sort: 'name', order: 'asc' }),
    staleTime: 5 * 60_000,
  });
  const orgOptions = (orgs.data?.items ?? []).map((o) => ({ value: o.id, label: o.name }));

  const columns: DataTableColumn<TxRow>[] = [
    {
      key: 'createdAt',
      header: 'Date',
      sortable: true,
      width: 150,
      card: 'subtitle',
      value: (p) => p.createdAt,
      render: (p) => <Text size="sm">{formatDateTime(p.createdAt)}</Text>,
    },
    { key: 'type', header: 'Type', sortable: true, width: 90, value: (p) => txType[p.type] },
    {
      key: 'reference',
      header: 'Référence',
      visibleFrom: 'lg',
      card: 'hidden',
      value: (p) => p.reference,
      render: (p) => (
        <Stack gap={0}>
          <Text size="xs" ff="monospace">
            {p.reference}
          </Text>
          {p.orderNumber && (
            <Text size="xs" c="dimmed">
              {p.orderNumber}
            </Text>
          )}
        </Stack>
      ),
    },
    { key: 'receiptNumber', header: 'N° de reçu', exportOnly: true, value: (p) => p.receiptNumber ?? '' },
    { key: 'orderNumber', header: 'N° de commande', exportOnly: true, value: (p) => p.orderNumber ?? '' },
    {
      key: 'organization',
      header: 'Bénéficiaire',
      sortable: true,
      card: 'title',
      value: (p) => p.organization?.name ?? (p.intercessor ? `Intercesseur ${p.intercessor.displayName}` : ''),
      render: (p) =>
        p.organization ? (
          <Anchor component={Link} to={`/admin/organizations/${p.organization.id}`} size="sm" lineClamp={1} onClick={(e) => e.stopPropagation()}>
            {p.organization.name}
          </Anchor>
        ) : (
          <Text size="sm" lineClamp={1}>
            Intercesseur {p.intercessor?.displayName ?? '—'}
          </Text>
        ),
    },
    { key: 'branch', header: 'Branche', visibleFrom: 'xl', value: (p) => p.branch?.name ?? '' },
    { key: 'country', header: 'Pays', exportOnly: true, value: (p) => p.country },
    {
      key: 'payer',
      header: 'Payeur',
      visibleFrom: 'md',
      value: (p) => p.payer?.name ?? p.payer?.phone ?? '',
      render: (p) =>
        p.payer ? (
          <Stack gap={0}>
            <Text size="sm" lineClamp={1}>
              {p.payer.name ?? p.payer.phone}
            </Text>
            {p.payer.name && p.payer.phone && (
              <Text size="xs" c="dimmed">
                {p.payer.phone}
              </Text>
            )}
          </Stack>
        ) : (
          <Text size="sm" c="dimmed">
            —
          </Text>
        ),
    },
    { key: 'payerPhone', header: 'Téléphone du payeur', exportOnly: true, value: (p) => p.payer?.phone ?? '' },
    {
      key: 'target',
      header: 'Cible',
      visibleFrom: 'lg',
      value: (p) => `${p.target.title ?? ''}${p.target.quantity ? ` ×${p.target.quantity}` : ''}`,
      render: (p) => (
        <Text size="sm" lineClamp={1} maw={220}>
          {p.target.title ?? '—'}
          {p.target.quantity ? ` × ${p.target.quantity}` : ''}
        </Text>
      ),
    },
    { key: 'targetQuantity', header: 'Quantité', exportOnly: true, value: (p) => p.target.quantity ?? '' },
    {
      key: 'amount',
      header: 'Prix',
      sortable: true,
      numeric: true,
      visibleFrom: 'sm',
      value: (p) => p.amount,
      render: (p) => <Text size="sm" ta="right">{money(p.amount, p.currencyCode)}</Text>,
    },
    {
      key: 'serviceFee',
      header: 'Frais',
      numeric: true,
      visibleFrom: 'xl',
      value: (p) => p.serviceFee,
      render: (p) => (
        <Text size="sm" ta="right" c={p.serviceFee > 0 ? undefined : 'dimmed'}>
          {p.serviceFee > 0 ? money(p.serviceFee, p.currencyCode) : '—'}
        </Text>
      ),
    },
    {
      key: 'total',
      header: 'Total',
      sortable: true,
      numeric: true,
      value: (p) => p.total,
      render: (p) => (
        <Text size="sm" fw={600} ta="right">
          {money(p.total, p.currencyCode)}
        </Text>
      ),
    },
    {
      key: 'net',
      header: 'Net église',
      numeric: true,
      visibleFrom: 'xl',
      value: (p) => p.net,
      render: (p) => <Text size="sm" ta="right">{money(p.net, p.currencyCode)}</Text>,
    },
    { key: 'currencyCode', header: 'Devise', exportOnly: true, value: (p) => p.currencyCode },
    {
      key: 'status',
      header: 'Statut',
      sortable: true,
      width: 130,
      value: (p) => txStatus[p.status].label,
      render: (p) => <StatusBadge value={txStatus[p.status]} dot />,
    },
    { key: 'method', header: 'Moyen', visibleFrom: 'xl', value: (p) => p.paymentMethod?.name ?? '' },
    { key: 'paidAt', header: 'Payé le', exportOnly: true, value: (p) => p.paidAt ?? '' },
  ];

  const dated = Boolean(f.from || f.to);

  return (
    <>
      <PageHeader
        title="Transactions"
        description="Semences, achats de la boutique et billets de tous les ministères : statistiques de la période, liste complète et détail de chaque paiement."
      />
      <TransactionStats stats={stats.data} loading={stats.isLoading} money={money} />
      <DataTable
        columns={columns}
        data={list.data?.items}
        total={list.data?.total}
        rowKey={(p) => p.id}
        rowLabel={(p) => p.reference}
        unit={['transaction', 'transactions']}
        state={table}
        loading={list.isLoading}
        fetching={list.isFetching}
        error={list.error}
        onRetry={() => void list.refetch()}
        search={{ placeholder: 'Référence, reçu, n° de commande, payeur, téléphone…' }}
        scrollX
        filters={
          <>
            <FilterSelect label="Tous les types" value={f.type} onChange={(v) => table.setFilter('type', v)} data={TYPE_OPTIONS} w={150} />
            <FilterSelect label="Tous les statuts" value={f.status} onChange={(v) => table.setFilter('status', v)} data={STATUS_OPTIONS} w={160} />
            <FilterSelect label="Tous les ministères" value={f.organizationId} onChange={(v) => table.setFilter('organizationId', v)} data={orgOptions} w={210} />
            <FilterSelect label="Tous les pays" value={f.country} onChange={(v) => table.setFilter('country', v)} data={countryOptions} w={160} />
            <FilterSelect label="Tous les moyens" value={f.method} onChange={(v) => table.setFilter('method', v)} data={methodOptions} w={170} />
            <Select
              aria-label="Période"
              placeholder="Période"
              data={PRESET_OPTIONS}
              value={null}
              onChange={(v) => v && table.setFilters(PRESETS[v]())}
              w={{ base: '100%', xs: 170 }}
              comboboxProps={{ withinPortal: true }}
            />
            <TextInput type="date" aria-label="Du" value={f.from} onChange={(e) => table.setFilter('from', e.currentTarget.value)} w={{ base: '100%', xs: 150 }} />
            <TextInput type="date" aria-label="Au" value={f.to} onChange={(e) => table.setFilter('to', e.currentTarget.value)} w={{ base: '100%', xs: 150 }} />
            {dated && (
              <Button variant="subtle" size="xs" leftSection={<IconX size={14} />} onClick={() => table.setFilters({ from: '', to: '' })}>
                Toutes les dates
              </Button>
            )}
          </>
        }
        onRowClick={(p) => setOpen(p.id)}
        rowActions={(p) => [{ label: 'Voir le détail', icon: IconEye, onClick: () => setOpen(p.id) }]}
        empty={{
          icon: IconArrowsExchange,
          title: table.isFiltered ? 'Aucune transaction' : 'Aucune transaction pour le moment',
          description: table.isFiltered ? 'Aucune transaction ne correspond à ces filtres.' : 'Les semences et les achats des fidèles apparaîtront ici.',
        }}
        exportName="transactions"
        toolbar
      />
      <TransactionDrawer id={open} onClose={() => setOpen(null)} />
    </>
  );
}
