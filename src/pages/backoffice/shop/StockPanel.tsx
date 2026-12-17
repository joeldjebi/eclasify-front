import { Alert, Badge, Button, Card, Group, NumberInput, SegmentedControl, Stack, Table, Text } from '@mantine/core';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/api/client';
import { type ShopStock, shopKey, useShopStock } from '@/api/shop';
import { ErrorState, LoadingState } from '@/components/LoadingState';
import { useT } from '@/i18n';
import { formatNumber } from '@/utils/format';
import { notifyError, notifySuccess } from '@/utils/notify';

type Mode = 'set' | 'adjust';

function StockRow({
  orgId,
  productId,
  variantId,
  branch,
  mode,
}: {
  orgId: string;
  productId: string;
  variantId: string;
  branch: ShopStock['variants'][number]['branches'][number];
  mode: Mode;
}) {
  const { t } = useT();
  const queryClient = useQueryClient();
  // Saisie : quantité exacte (par défaut la quantité actuelle) ou ajustement (+/−)
  const [typed, setTyped] = useState<number | string | null>(null);
  const value = typed ?? (mode === 'set' ? branch.quantity : '');
  const number = value === '' ? NaN : Number(value);

  const save = useMutation({
    mutationFn: () =>
      mode === 'set'
        ? api.put<ShopStock>(`/organizations/${orgId}/shop/products/${productId}/stock`, { variantId, branchId: branch.branchId, quantity: number })
        : api.post<ShopStock>(`/organizations/${orgId}/shop/products/${productId}/stock/adjust`, { variantId, branchId: branch.branchId, delta: number }),
    onSuccess: (data) => {
      queryClient.setQueryData([...shopKey(orgId), 'stock', productId], data);
      void queryClient.invalidateQueries({ queryKey: [...shopKey(orgId), 'products'] });
      setTyped(null);
      notifySuccess(t('shop.stock.saved'));
    },
    onError: notifyError,
  });

  const invalid = !Number.isInteger(number) || (mode === 'set' ? number < 0 : number === 0);
  const unchanged = mode === 'set' && number === branch.quantity;

  return (
    <Table.Tr>
      <Table.Td>
        <Text size="sm" fw={500}>
          {branch.branchName}
        </Text>
        {branch.city && (
          <Text size="xs" c="dimmed">
            {branch.city}
          </Text>
        )}
      </Table.Td>
      <Table.Td ta="right">
        <Text size="sm" fw={600}>
          {formatNumber(branch.quantity)}
        </Text>
      </Table.Td>
      <Table.Td ta="right">
        <Text size="sm" c="dimmed">
          {formatNumber(branch.reserved)}
        </Text>
      </Table.Td>
      <Table.Td>
        <Group gap="xs" wrap="nowrap" justify="flex-end">
          <NumberInput
            aria-label={mode === 'set' ? t('shop.stock.setLabel') : t('shop.stock.adjustLabel')}
            placeholder={mode === 'set' ? undefined : t('shop.stock.adjustPlaceholder')}
            value={value}
            onChange={setTyped}
            min={mode === 'set' ? 0 : -1_000_000}
            max={1_000_000}
            allowDecimal={false}
            allowNegative={mode === 'adjust'}
            w={120}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !invalid && !unchanged) save.mutate();
            }}
          />
          <Button size="sm" variant="light" loading={save.isPending} disabled={invalid || unchanged} onClick={() => save.mutate()}>
            {mode === 'set' ? t('common.save') : t('shop.stock.apply')}
          </Button>
        </Group>
      </Table.Td>
    </Table.Tr>
  );
}

/** Stock par branche : une grille par variante (disponible modifiable, réservé en lecture). */
export function StockPanel({ orgId, productId, isNew = false }: { orgId: string; productId: string | undefined; isNew?: boolean }) {
  const { t } = useT();
  const stock = useShopStock(orgId, productId);
  const [mode, setMode] = useState<Mode>('set');

  if (isNew) {
    return (
      <Alert color="blue" variant="light" radius="lg">
        {t('shop.stock.saveFirst')}
      </Alert>
    );
  }
  if (stock.isLoading) return <LoadingState />;
  if (stock.error) return <ErrorState error={stock.error} onRetry={() => void stock.refetch()} />;
  const variants = stock.data?.variants ?? [];

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-end" wrap="wrap">
        <Text size="sm" c="dimmed" maw={520}>
          {t('shop.stock.help')}
        </Text>
        <SegmentedControl
          value={mode}
          onChange={(v) => setMode(v as Mode)}
          data={[
            { value: 'set', label: t('shop.stock.modeSet') },
            { value: 'adjust', label: t('shop.stock.modeAdjust') },
          ]}
        />
      </Group>
      {variants.map((v) => (
        <Card key={`${v.id}-${mode}`} withBorder radius="lg" p="md">
          <Group gap="xs" mb="sm">
            <Text fw={600}>{v.name}</Text>
            {!v.isActive && (
              <Badge variant="light" color="gray">
                {t('shop.product.inactive')}
              </Badge>
            )}
          </Group>
          {v.branches.length === 0 ? (
            <Text size="sm" c="dimmed">
              {t('shop.stock.noBranch')}
            </Text>
          ) : (
            <Table.ScrollContainer minWidth={520}>
              <Table verticalSpacing="xs">
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>{t('shop.stock.branch')}</Table.Th>
                    <Table.Th ta="right">{t('shop.stock.available')}</Table.Th>
                    <Table.Th ta="right">{t('shop.stock.reserved')}</Table.Th>
                    <Table.Th ta="right">{mode === 'set' ? t('shop.stock.setLabel') : t('shop.stock.adjustLabel')}</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {v.branches.map((b) => (
                    <StockRow key={b.branchId} orgId={orgId} productId={stock.data!.productId} variantId={v.id} branch={b} mode={mode} />
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          )}
        </Card>
      ))}
    </Stack>
  );
}
