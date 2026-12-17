import { Alert, Button, Divider, Group, Modal, Stack, Tabs, Text, TextInput } from '@mantine/core';
import { IconAlertCircle, IconCamera, IconCircleCheck, IconKeyboard } from '@tabler/icons-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/api/client';
import { friendlyError } from '@/api/errors';
import { type PickupResult, shopKey } from '@/api/shop';
import { useT } from '@/i18n';
import { formatMoney, fullName } from '@/utils/format';
import { PICKUP_CODE_LENGTH, type PickupPayload, normalizePickupCode, parsePickupInput } from './pickupInput';
import { QrScanner } from './QrScanner';

/** Retrait au comptoir : code saisi ou QR scanné → commande remise à l'acheteur. */
export function PickupModal({ orgId, opened, onClose }: { orgId: string; opened: boolean; onClose: () => void }) {
  const { t } = useT();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<string>('code');
  const [code, setCode] = useState('');
  const [result, setResult] = useState<PickupResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Change à chaque nouveau scan pour relancer la caméra
  const [scanKey, setScanKey] = useState(0);

  const pickup = useMutation({
    mutationFn: (payload: PickupPayload) => api.post<PickupResult>(`/organizations/${orgId}/shop/orders/pickup`, payload),
    onSuccess: async (r) => {
      setResult(r);
      setError(null);
      await queryClient.invalidateQueries({ queryKey: shopKey(orgId) });
    },
    onError: (e) => setError(friendlyError(e)),
  });

  const reset = () => {
    setResult(null);
    setError(null);
    setCode('');
    setScanKey((k) => k + 1);
  };
  const close = () => {
    onClose();
    reset();
    setTab('code');
  };

  const submitCode = () => {
    const normalized = normalizePickupCode(code);
    if (normalized.length < 4) {
      setError(t('shop.pickup.codeTooShort'));
      return;
    }
    pickup.mutate({ code: normalized });
  };

  const onScan = (text: string) => {
    const payload = parsePickupInput(text);
    if (!payload) {
      setError(t('shop.pickup.scanUnknown'));
      return;
    }
    pickup.mutate(payload);
  };

  const o = result?.order;
  return (
    <Modal opened={opened} onClose={close} title={t('shop.pickup.title')} centered size="md">
      {o ? (
        <Stack gap="md">
          <Alert color="green" variant="light" radius="lg" icon={<IconCircleCheck size={20} />} title={t('shop.pickup.doneTitle')}>
            {t('shop.pickup.doneText', { number: o.number })}
          </Alert>
          <Stack gap={2}>
            <Text fw={600}>{fullName(result.buyer)}</Text>
            {result.buyer.phone && (
              <Text size="sm" c="dimmed">
                {result.buyer.phone}
              </Text>
            )}
          </Stack>
          <Divider />
          <Stack gap={6}>
            {o.items.map((i) => (
              <Group key={i.id} justify="space-between" wrap="nowrap" align="flex-start">
                <Text size="sm">
                  {i.quantity} × {i.productTitle}
                  {i.variantName ? ` · ${i.variantName}` : ''}
                </Text>
                <Text size="sm">{formatMoney(i.lineTotal, o)}</Text>
              </Group>
            ))}
          </Stack>
          <Group justify="flex-end" mt="xs">
            <Button variant="default" onClick={close}>
              {t('common.close')}
            </Button>
            <Button onClick={reset}>{t('shop.pickup.another')}</Button>
          </Group>
        </Stack>
      ) : (
        <Stack gap="md">
          <Tabs
            value={tab}
            onChange={(v) => {
              setTab(v ?? 'code');
              setError(null);
              setScanKey((k) => k + 1);
            }}
          >
            <Tabs.List grow mb="md">
              <Tabs.Tab value="code" leftSection={<IconKeyboard size={16} />}>
                {t('shop.pickup.tabCode')}
              </Tabs.Tab>
              <Tabs.Tab value="scan" leftSection={<IconCamera size={16} />}>
                {t('shop.pickup.tabScan')}
              </Tabs.Tab>
            </Tabs.List>
            <Tabs.Panel value="code">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submitCode();
                }}
              >
                <Stack gap="md">
                  <TextInput
                    label={t('shop.pickup.codeLabel')}
                    description={t('shop.pickup.codeHelp', { n: PICKUP_CODE_LENGTH })}
                    value={code}
                    onChange={(e) => {
                      setCode(normalizePickupCode(e.currentTarget.value).slice(0, 12));
                      setError(null);
                    }}
                    maxLength={14}
                    autoFocus
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    size="lg"
                    styles={{ input: { fontFamily: 'monospace', letterSpacing: '0.3em', textAlign: 'center', textTransform: 'uppercase' } }}
                  />
                  <Button type="submit" size="md" loading={pickup.isPending} disabled={code.length < 4}>
                    {t('shop.pickup.validate')}
                  </Button>
                </Stack>
              </form>
            </Tabs.Panel>
            <Tabs.Panel value="scan">{tab === 'scan' && !pickup.isPending && !error && <QrScanner key={scanKey} onScan={onScan} />}</Tabs.Panel>
          </Tabs>
          {error && (
            <Alert color="orange" variant="light" radius="lg" icon={<IconAlertCircle size={18} />}>
              {error}
              {tab === 'scan' && (
                <Button mt="xs" size="xs" variant="light" display="block" onClick={() => reset()}>
                  {t('shop.pickup.scanAgain')}
                </Button>
              )}
            </Alert>
          )}
        </Stack>
      )}
    </Modal>
  );
}
