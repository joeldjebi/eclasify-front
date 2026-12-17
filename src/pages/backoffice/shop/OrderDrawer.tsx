import { Button, Divider, Drawer, Group, Image, Stack, Text } from '@mantine/core';
import { IconCheck } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import type { ShopOrder } from '@/api/shop';
import { useT } from '@/i18n';
import { formatDateTime, formatMoney, fullName } from '@/utils/format';
import { OrderStatusBadge } from './OrderStatusBadge';

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Group justify="space-between" align="flex-start" wrap="nowrap" gap="md">
      <Text size="sm" c="dimmed">
        {label}
      </Text>
      <Text size="sm" ta="right">
        {children}
      </Text>
    </Group>
  );
}

/** Détail d'une commande : acheteur, articles, montants, dates. */
export function OrderDrawer({
  order,
  onClose,
  onReady,
  readyLoading,
}: {
  order: ShopOrder | null;
  onClose: () => void;
  onReady?: (o: ShopOrder) => void;
  readyLoading?: boolean;
}) {
  const { t } = useT();
  const o = order;
  return (
    <Drawer opened={Boolean(o)} onClose={onClose} position="right" size="md" title={o ? t('shop.orders.drawerTitle', { number: o.number }) : ''}>
      {o && (
        <Stack gap="md">
          <Group justify="space-between">
            <OrderStatusBadge status={o.status} />
            {onReady && o.status === 'PAID' && (
              <Button leftSection={<IconCheck size={16} />} loading={readyLoading} onClick={() => onReady(o)}>
                {t('shop.orders.markReady')}
              </Button>
            )}
          </Group>
          <Stack gap={6}>
            <Line label={t('shop.orders.buyer')}>{fullName(o.buyer)}</Line>
            {o.buyer.phone && <Line label={t('shop.orders.phone')}>{o.buyer.phone}</Line>}
            <Line label={t('shop.orders.branch')}>{[o.branch.name, o.branch.city].filter(Boolean).join(' · ')}</Line>
            <Line label={t('shop.orders.organization')}>{o.organization.name}</Line>
          </Stack>
          <Divider />
          <Stack gap="sm">
            {o.items.map((i) => (
              <Group key={i.id} wrap="nowrap" align="flex-start">
                {i.image && <Image src={i.image} w={48} h={48} radius="md" fit="cover" alt="" />}
                <Stack gap={0} style={{ flex: 1, minWidth: 0 }}>
                  <Text size="sm" fw={600}>
                    {i.productTitle}
                  </Text>
                  <Text size="xs" c="dimmed">
                    {i.variantName} · {i.quantity} × {formatMoney(i.unitPrice, o)}
                  </Text>
                </Stack>
                <Text size="sm">{formatMoney(i.lineTotal, o)}</Text>
              </Group>
            ))}
          </Stack>
          <Divider />
          <Stack gap={6}>
            <Line label={t('shop.orders.subtotal')}>{formatMoney(o.subtotal, o)}</Line>
            <Line label={t('shop.orders.serviceFee')}>{formatMoney(o.serviceFee, o)}</Line>
            <Line label={t('shop.orders.total')}>
              <Text span fw={700} size="sm">
                {formatMoney(o.total, o)}
              </Text>
            </Line>
          </Stack>
          <Divider />
          <Stack gap={6}>
            <Line label={t('shop.orders.createdAt')}>{formatDateTime(o.createdAt)}</Line>
            {o.paidAt && <Line label={t('shop.orders.paidAt')}>{formatDateTime(o.paidAt)}</Line>}
            {o.readyAt && <Line label={t('shop.orders.readyAt')}>{formatDateTime(o.readyAt)}</Line>}
            {o.pickedUpAt && <Line label={t('shop.orders.pickedUpAt')}>{formatDateTime(o.pickedUpAt)}</Line>}
            {o.cancelledAt && <Line label={t('shop.orders.cancelledAt')}>{formatDateTime(o.cancelledAt)}</Line>}
            {o.cancelReason && <Line label={t('shop.orders.cancelReason')}>{o.cancelReason}</Line>}
            {o.receiptNumber && <Line label={t('shop.orders.receipt')}>{o.receiptNumber}</Line>}
          </Stack>
        </Stack>
      )}
    </Drawer>
  );
}
