import { Alert, Avatar, Badge, Button, Group, Modal, Stack, Text, Textarea } from '@mantine/core';
import { modals } from '@mantine/modals';
import { IconEye, IconEyeOff, IconPackage } from '@tabler/icons-react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/api/client';
import { friendlyError } from '@/api/errors';
import {
  type AdminShopProduct,
  PRODUCT_CATEGORIES,
  PRODUCT_STATUSES,
  adminShopKey,
  productStatusColor,
} from '@/api/shop';
import type { Paginated } from '@/api/types';
import { DataTable, type DataTableColumn, FilterSelect, useTableState } from '@/components/DataTable';
import { StatusBadge } from '@/components/StatusBadge';
import { formatDateTime, formatNumber, fullName } from '@/utils/format';
import { notifyError, notifySuccess } from '@/utils/notify';

const CATEGORY_LABELS: Record<string, string> = {
  BOOK: 'Livre',
  MAGAZINE: 'Magazine',
  MUSIC: 'Musique',
  BIBLE: 'Bible',
  CLOTHING: 'Vêtement',
  OTHER: 'Autre',
};
const STATUS_LABELS: Record<string, string> = { DRAFT: 'Brouillon', PUBLISHED: 'Publié', ARCHIVED: 'Archivé' };
const FILTERS = { status: '', category: '', organizationId: '', hidden: '' };

/** Produits de tous les ministères : masquer (motif obligatoire) ou réafficher. */
export function AdminProductsTab({ orgOptions }: { orgOptions: { value: string; label: string }[] }) {
  const queryClient = useQueryClient();
  const table = useTableState({ prefix: 'p_', defaultFilters: FILTERS, defaultSort: null });
  const f = table.filters;
  const [hiding, setHiding] = useState<AdminShopProduct | null>(null);
  const [reason, setReason] = useState('');
  const [hideError, setHideError] = useState<string | null>(null);

  const list = useQuery({
    queryKey: [...adminShopKey, 'products', f, table.debouncedSearch, table.page, table.limit],
    queryFn: () =>
      api.get<Paginated<AdminShopProduct>>('/admin/shop/products', {
        status: f.status || undefined,
        category: f.category || undefined,
        organizationId: f.organizationId || undefined,
        hidden: f.hidden === 'hidden' ? true : f.hidden === 'visible' ? false : undefined,
        q: table.debouncedSearch || undefined,
        page: table.page,
        limit: table.limit,
      }),
    placeholderData: keepPreviousData,
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: adminShopKey });

  const hide = useMutation({
    mutationFn: (v: { id: string; reason: string }) => api.post(`/admin/shop/products/${v.id}/hide`, { reason: v.reason }),
    onSuccess: async () => {
      notifySuccess('Produit masqué.');
      setHiding(null);
      setReason('');
      await refresh();
    },
    onError: (e) => setHideError(friendlyError(e)),
  });
  const show = useMutation({
    mutationFn: (id: string) => api.post(`/admin/shop/products/${id}/show`),
    onSuccess: async () => {
      notifySuccess('Produit de nouveau visible.');
      await refresh();
    },
    onError: notifyError,
  });

  const confirmShow = (p: AdminShopProduct) =>
    modals.openConfirmModal({
      title: 'Réafficher ce produit ?',
      children: <Text size="sm">« {p.title} » ({p.organization.name}) redeviendra visible dans la boutique, s’il est publié.</Text>,
      centered: true,
      labels: { confirm: 'Réafficher', cancel: 'Annuler' },
      onConfirm: () => show.mutate(p.id),
    });

  const columns: DataTableColumn<AdminShopProduct>[] = [
    {
      key: 'title',
      header: 'Produit',
      card: 'title',
      value: (p) => p.title,
      render: (p) => (
        <Group gap="sm" wrap="nowrap">
          <Avatar src={p.image} radius="md" size={44}>
            <IconPackage size={20} />
          </Avatar>
          <Text size="sm" fw={600} lineClamp={2} maw={260}>
            {p.title}
          </Text>
        </Group>
      ),
    },
    { key: 'organization', header: 'Ministère', value: (p) => p.organization.name },
    { key: 'category', header: 'Catégorie', visibleFrom: 'md', value: (p) => CATEGORY_LABELS[p.category] },
    {
      key: 'price',
      header: 'Prix dès',
      numeric: true,
      visibleFrom: 'sm',
      value: (p) => p.priceMin,
      render: (p) => <Text size="sm" ta="right">{p.priceMin === null ? '—' : formatNumber(p.priceMin)}</Text>,
    },
    {
      key: 'status',
      header: 'Statut',
      width: 170,
      value: (p) => STATUS_LABELS[p.status],
      render: (p) => (
        <Stack gap={4} align="flex-start">
          <StatusBadge dot value={{ label: STATUS_LABELS[p.status], color: productStatusColor[p.status] }} />
          {p.isHidden && (
            <Badge color="orange" variant="light" size="sm">
              Masqué
            </Badge>
          )}
        </Stack>
      ),
    },
    {
      key: 'hidden',
      header: 'Masqué',
      visibleFrom: 'lg',
      value: (p) => (p.isHidden ? `${p.hiddenReason ?? ''}${p.hiddenBy ? ` (${fullName(p.hiddenBy)}, ${formatDateTime(p.hiddenAt)})` : ''}` : ''),
      render: (p) =>
        p.isHidden ? (
          <Stack gap={0} maw={260}>
            <Text size="sm" lineClamp={2}>
              {p.hiddenReason}
            </Text>
            <Text size="xs" c="dimmed">
              {p.hiddenBy ? `${fullName(p.hiddenBy)} · ` : ''}
              {formatDateTime(p.hiddenAt)}
            </Text>
          </Stack>
        ) : (
          '—'
        ),
    },
    { key: 'createdAt', header: 'Créé le', visibleFrom: 'xl', value: (p) => p.createdAt, render: (p) => <Text size="sm">{formatDateTime(p.createdAt)}</Text> },
  ];

  return (
    <>
      <DataTable
        columns={columns}
        data={list.data?.items}
        total={list.data?.total}
        rowKey={(p) => p.id}
        unit={['produit', 'produits']}
        state={table}
        loading={list.isLoading}
        fetching={list.isFetching}
        error={list.error}
        onRetry={() => void list.refetch()}
        search={{ placeholder: 'Titre du produit ou ministère…' }}
        filters={
          <>
            <FilterSelect label="Tous les ministères" value={f.organizationId} onChange={(v) => table.setFilter('organizationId', v)} data={orgOptions} w={220} />
            <FilterSelect
              label="Tous les statuts"
              value={f.status}
              onChange={(v) => table.setFilter('status', v)}
              data={PRODUCT_STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] }))}
              w={170}
            />
            <FilterSelect
              label="Toutes les catégories"
              value={f.category}
              onChange={(v) => table.setFilter('category', v)}
              data={PRODUCT_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABELS[c] }))}
              w={190}
            />
            <FilterSelect
              label="Masqués ou non"
              value={f.hidden}
              onChange={(v) => table.setFilter('hidden', v)}
              data={[
                { value: 'hidden', label: 'Masqués seulement' },
                { value: 'visible', label: 'Non masqués' },
              ]}
              w={180}
            />
          </>
        }
        rowActions={(p) => [
          {
            label: 'Masquer',
            icon: IconEyeOff,
            color: 'red',
            hidden: p.isHidden,
            onClick: () => {
              setHideError(null);
              setReason('');
              setHiding(p);
            },
          },
          { label: 'Réafficher', icon: IconEye, hidden: !p.isHidden, disabled: show.isPending, onClick: () => confirmShow(p) },
        ]}
        empty={{
          icon: IconPackage,
          title: table.isFiltered ? 'Aucun produit' : 'Aucun produit pour le moment',
          description: table.isFiltered ? 'Aucun produit ne correspond à ces filtres.' : 'Les produits des ministères apparaîtront ici.',
        }}
        exportName="produits-boutique"
        toolbar
      />
      <Modal opened={Boolean(hiding)} onClose={() => setHiding(null)} title="Masquer ce produit" centered>
        {hiding && (
          <Stack gap="md">
            <Text size="sm">
              « {hiding.title} » ({hiding.organization.name}) disparaîtra de la boutique. Les commandes déjà passées continuent normalement. Le motif est visible par le ministère.
            </Text>
            <Textarea label="Motif (obligatoire)" value={reason} onChange={(e) => setReason(e.currentTarget.value)} minLength={3} maxLength={500} autosize minRows={3} data-autofocus />
            {hideError && (
              <Alert color="orange" variant="light" radius="lg">
                {hideError}
              </Alert>
            )}
            <Group justify="flex-end">
              <Button variant="default" onClick={() => setHiding(null)}>
                Annuler
              </Button>
              <Button color="red" loading={hide.isPending} disabled={reason.trim().length < 3} onClick={() => hide.mutate({ id: hiding.id, reason: reason.trim() })}>
                Masquer le produit
              </Button>
            </Group>
          </Stack>
        )}
      </Modal>
    </>
  );
}
