import { Alert, Anchor, Card, Code, Divider, Drawer, Group, SimpleGrid, Skeleton, Stack, Table, Text } from '@mantine/core';
import { IconAlertCircle } from '@tabler/icons-react';
import { Link } from 'react-router';
import { useAdminTransaction, useCurrencyFormats } from '@/api/finance';
import { StatusBadge } from '@/components/StatusBadge';
import { formatDateTime, formatMoney } from '@/utils/format';
import { ledgerTypeLabels } from '../withdrawals/constants';
import { feeBearerLabels, txStatus, txType } from './constants';

const STEP_LABELS: Record<string, string> = {
  CREATED: 'Paiement créé',
  PENDING: 'En attente de paiement',
  SUCCEEDED: 'Payé',
  FAILED: 'Échoué',
  EXPIRED: 'Expiré',
  REFUNDED: 'Remboursé',
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <Text size="xs" c="dimmed">
        {label}
      </Text>
      <Text size="sm" component="div">
        {children}
      </Text>
    </div>
  );
}

const Mono = ({ children }: { children: React.ReactNode }) => (
  <Text span ff="monospace" size="sm" style={{ wordBreak: 'break-all' }}>
    {children}
  </Text>
);

/** Détail complet d'un paiement : identifiants, chronologie, montants, registre, notification FineoPay. */
export function TransactionDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const detail = useAdminTransaction(id);
  const { currency } = useCurrencyFormats();
  const p = detail.data;
  const money = (n: number | null | undefined) => (p ? formatMoney(n, currency(p.currencyCode)) : '—');
  const a = p?.amounts;

  return (
    <Drawer opened={Boolean(id)} onClose={onClose} position="right" size="lg" title={<Text fw={600} fz="lg">Détail du paiement</Text>}>
      {detail.isError && !p ? (
        <Alert color="orange" variant="light" icon={<IconAlertCircle size={18} />}>
          Le détail n’a pas pu être chargé. Fermez ce panneau et réessayez.
        </Alert>
      ) : !p || !a ? (
        <Stack aria-busy="true">
          <Skeleton h={24} w="60%" />
          <Skeleton h={160} />
        </Stack>
      ) : (
        <Stack gap="md">
          <Group justify="space-between" align="flex-start">
            <Stack gap={2}>
              <Text fz={28} fw={700} lh={1.1}>
                {money(a.total)}
              </Text>
              <Text size="sm" c="dimmed">
                {txType[p.type]} · créé le {formatDateTime(p.createdAt)}
              </Text>
            </Stack>
            <StatusBadge value={txStatus[p.status]} dot />
          </Group>

          {p.failureReason && (
            <Alert color="red" variant="light" title="Motif d’échec">
              {p.failureReason}
            </Alert>
          )}

          <SimpleGrid cols={2}>
            <Field label="Référence interne">
              <Mono>{p.reference}</Mono>
            </Field>
            <Field label="Référence FineoPay">{p.providerReference ? <Mono>{p.providerReference}</Mono> : '—'}</Field>
            <Field label="N° de reçu">{p.receiptNumber ? <Mono>{p.receiptNumber}</Mono> : '—'}</Field>
            <Field label="N° de commande">
              {p.order ? (
                <Anchor component={Link} to={`/admin/shop?tab=orders&o_q=${p.order.number}`}>
                  {p.order.number}
                </Anchor>
              ) : (
                '—'
              )}
            </Field>
            <Field label="Moyen de paiement">{p.paymentMethod?.name ?? '—'}</Field>
            <Field label="Pays">{p.country}</Field>
            {p.organization ? (
              <>
                <Field label="Ministère">
                  <Anchor component={Link} to={`/admin/organizations/${p.organization.id}`}>
                    {p.organization.name}
                  </Anchor>
                </Field>
                <Field label="Branche">{p.branch?.name ?? '—'}</Field>
              </>
            ) : (
              <Field label="Intercesseur bénéficiaire">
                {p.intercessor ? (
                  <Anchor component={Link} to={`/admin/intercessors?open=${p.intercessor.id}`}>
                    {p.intercessor.displayName}
                  </Anchor>
                ) : (
                  '—'
                )}
              </Field>
            )}
            <Field label={p.target.kind === 'PRODUCTS' ? 'Commande' : p.target.kind === 'LIVE' ? 'Live' : p.target.kind === 'INTERCESSOR' ? 'Offrande' : 'Enseignement'}>
              {p.target.kind === 'TEACHING' && p.target.id ? (
                <Anchor component={Link} to={`/admin/teachings?open=${p.target.id}`}>
                  {p.target.title}
                </Anchor>
              ) : (
                (p.target.title ?? '—')
              )}
            </Field>
            {p.message && <Field label="Message du fidèle">{p.message}</Field>}
          </SimpleGrid>

          <Divider label="Payeur" labelPosition="left" />
          <SimpleGrid cols={2}>
            <Field label="Nom">
              {p.payer?.id ? (
                <Anchor component={Link} to={`/admin/users/${p.payer.id}`}>
                  {p.payer.name}
                </Anchor>
              ) : (
                (p.payer?.name ?? '—')
              )}
            </Field>
            <Field label="Téléphone">{p.payer?.phone ?? '—'}</Field>
            <Field label="E-mail">{p.payer?.email ?? '—'}</Field>
          </SimpleGrid>

          <Divider label="Chronologie" labelPosition="left" />
          <Stack gap={4}>
            {p.timeline.map((s) => (
              <Group key={s.step} justify="space-between" wrap="nowrap">
                <Text size="sm" c={s.reached === false ? 'dimmed' : undefined}>
                  {STEP_LABELS[s.step] ?? s.step}
                </Text>
                <Text size="sm" c="dimmed">
                  {s.at ? formatDateTime(s.at) : s.step === 'PENDING' ? 'date non conservée' : '—'}
                </Text>
              </Group>
            ))}
            {p.expiresAt && p.status !== 'SUCCEEDED' && (
              <Group justify="space-between">
                <Text size="sm">Expire le</Text>
                <Text size="sm" c="dimmed">
                  {formatDateTime(p.expiresAt)}
                </Text>
              </Group>
            )}
          </Stack>

          <Divider label="Montants" labelPosition="left" />
          <Card withBorder p="sm" radius="md">
            <Table withRowBorders={false} verticalSpacing={4}>
              <Table.Tbody>
                <Row label={p.type === 'PURCHASE' ? 'Prix des articles' : 'Prix'} value={money(a.price)} />
                <Row
                  label={`Frais de service${a.serviceFeeRate ? ` (${a.serviceFeeRate} %)` : ''}`}
                  value={money(a.serviceFee)}
                  hint={a.legacyCommission ? 'Ancien paiement : pas de frais de service' : a.feeBearer ? `payés par : ${feeBearerLabels[a.feeBearer].toLowerCase()}` : undefined}
                />
                <Row label="Total payé par le fidèle" value={money(a.total)} bold />
                <Row
                  label="Frais FineoPay payés par"
                  value={a.providerFeesPaidBy === 'PAYER' ? 'Le fidèle (page FineoPay)' : a.providerFeesPaidBy === 'PLATFORM' ? 'La plateforme (inclus dans les frais de service)' : 'Non renseigné (ancien paiement)'}
                />
                <Row label="Frais FineoPay estimés" value={a.providerFeeEstimate === null ? '—' : money(a.providerFeeEstimate)} hint={a.providerFeeRate ? `taux ${a.providerFeeRate} %` : undefined} />
                <Row label="Frais FineoPay rapportés" value={a.providerFeeReported === null ? '—' : money(a.providerFeeReported)} />
                <Row label="Commission Eclesify estimée" value={a.ecclesifyEstimate === null ? '—' : money(a.ecclesifyEstimate)} hint="frais de service − frais FineoPay estimés" />
                {a.legacyCommission && (
                  <Row
                    label="Ancienne commission"
                    value={a.legacyCommission.amount === null ? '—' : money(a.legacyCommission.amount)}
                    hint={a.legacyCommission.rate ? `taux ${a.legacyCommission.rate} %` : undefined}
                  />
                )}
                <Row label="Net pour l’église" value={money(a.net)} bold />
              </Table.Tbody>
            </Table>
          </Card>

          {p.order && (
            <>
              <Divider label={`Commande ${p.order.number}`} labelPosition="left" />
              <Table withRowBorders={false} verticalSpacing={2}>
                <Table.Tbody>
                  {p.order.items.map((i, k) => (
                    <Table.Tr key={k}>
                      <Table.Td>
                        {i.productTitle} <Text span c="dimmed">· {i.variantName}</Text>
                      </Table.Td>
                      <Table.Td ta="right">
                        {i.quantity} × {money(i.unitPrice)}
                      </Table.Td>
                      <Table.Td ta="right">{money(i.lineTotal)}</Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </>
          )}

          <Divider label="Écritures du registre" labelPosition="left" />
          {p.ledgerEntries.length === 0 ? (
            <Text size="sm" c="dimmed">
              Aucune écriture : le paiement n’a pas (encore) été encaissé.
            </Text>
          ) : (
            <Table.ScrollContainer minWidth={420}>
              <Table verticalSpacing={4}>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Type</Table.Th>
                    <Table.Th>Portefeuille</Table.Th>
                    <Table.Th ta="right">Montant</Table.Th>
                    <Table.Th>Date</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {p.ledgerEntries.map((e) => (
                    <Table.Tr key={e.id}>
                      <Table.Td>{ledgerTypeLabels[e.type] ?? e.type}</Table.Td>
                      <Table.Td>{e.wallet.ownerType === 'PLATFORM' ? 'Eclesify' : e.wallet.ownerType === 'INTERCESSOR' ? `Intercesseur ${e.wallet.intercessor?.displayName ?? ''}`.trim() : (e.wallet.branch?.name ?? 'Branche')}</Table.Td>
                      <Table.Td ta="right" c={e.amount < 0 ? 'red' : undefined}>
                        {formatMoney(e.amount, currency(e.wallet.currencyCode))}
                      </Table.Td>
                      <Table.Td>{formatDateTime(e.createdAt)}</Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          )}

          <Divider label="Notification FineoPay" labelPosition="left" />
          {p.providerPayload ? (
            <Code block>{JSON.stringify(p.providerPayload, null, 2)}</Code>
          ) : (
            <Text size="sm" c="dimmed">
              Aucune notification reçue.
            </Text>
          )}
        </Stack>
      )}
    </Drawer>
  );
}

function Row({ label, value, hint, bold }: { label: string; value: React.ReactNode; hint?: string; bold?: boolean }) {
  return (
    <Table.Tr>
      <Table.Td>
        <Text size="sm">{label}</Text>
        {hint && (
          <Text size="xs" c="dimmed">
            {hint}
          </Text>
        )}
      </Table.Td>
      <Table.Td ta="right">
        <Text size="sm" fw={bold ? 700 : 500}>
          {value}
        </Text>
      </Table.Td>
    </Table.Tr>
  );
}
