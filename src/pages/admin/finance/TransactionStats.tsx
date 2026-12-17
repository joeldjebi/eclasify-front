import { BarChart } from '@mantine/charts';
import { Anchor, Card, Group, Progress, SimpleGrid, Skeleton, Stack, Table, Text, Title } from '@mantine/core';
import { Link } from 'react-router';
import type { TxStats, TxType } from '@/api/finance';
import { formatMoney, formatNumber, formatPercent } from '@/utils/format';
import { compact, txStatus, txType, typeColor } from './constants';

type Money = (n: number, code: string) => string;

const Stat = ({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) => (
  <div>
    <Text size="xs" c="dimmed">
      {label}
    </Text>
    <Text fw={600} size="sm" style={{ fontVariantNumeric: 'tabular-nums' }}>
      {value}
    </Text>
    {hint && (
      <Text size="xs" c="dimmed">
        {hint}
      </Text>
    )}
  </div>
);

const BUCKET_LABEL = { day: 'jour', week: 'semaine', month: 'mois' } as const;

function bucketName(bucket: string, unit: TxStats['bucket']) {
  const d = new Date(`${bucket}T00:00:00Z`);
  if (unit === 'month') return d.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit', timeZone: 'UTC' });
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

/** Statistiques de la période filtrée : par type, par statut, courbe dans le temps et tops. */
export function TransactionStats({ stats, loading, money }: { stats: TxStats | undefined; loading: boolean; money: Money }) {
  if (!stats) return loading ? <Skeleton h={220} radius="lg" /> : null;
  const currencies = [...new Set(stats.byType.map((r) => r.currency))];

  return (
    <Stack gap="lg" mb="lg">
      {currencies.map((cur) => {
        const rows = stats.byType.filter((r) => r.currency === cur);
        const statuses = stats.byStatus.filter((s) => s.currency === cur);
        const statusTotal = statuses.reduce((n, s) => n + s.count, 0);
        const series = stats.series.filter((s) => s.currency === cur);
        const buckets = [...new Set(series.map((s) => s.bucket))].sort();
        const types = [...new Set(series.map((s) => s.type))] as TxType[];
        const data = buckets.map((b) => ({
          label: bucketName(b, stats.bucket),
          ...Object.fromEntries(types.map((t) => [txType[t], series.find((s) => s.bucket === b && s.type === t)?.total ?? 0])),
        }));
        return (
          <Stack key={cur} gap="md">
            {currencies.length > 1 && <Title order={4}>Devise : {cur}</Title>}
            <SimpleGrid cols={{ base: 1, md: rows.length > 1 ? 2 : 1 }}>
              {rows.map((r) => (
                <Card key={r.type} p="md">
                  <Group justify="space-between" mb="sm">
                    <Text fw={600}>{txType[r.type]}s</Text>
                    <Text size="xs" c="dimmed">
                      {formatNumber(r.succeeded)} réussi(s) sur {formatNumber(r.attempted)} tentés
                    </Text>
                  </Group>
                  <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="md">
                    <Stat label="Montant (prix)" value={money(r.price, cur)} />
                    <Stat label="Frais de service" value={money(r.fee, cur)} />
                    <Stat label="Total encaissé" value={money(r.total, cur)} />
                    <Stat label="Net pour les églises" value={money(r.net, cur)} />
                    <Stat label="Nombre réussi" value={formatNumber(r.succeeded)} />
                    <Stat label="Panier moyen" value={money(Math.round(r.averageBasket), cur)} />
                    <Stat label="Taux de réussite" value={formatPercent(r.successRate)} hint="réussis / tentés (hors en cours)" />
                    <Stat label="Payeurs distincts" value={formatNumber(r.payers)} />
                  </SimpleGrid>
                </Card>
              ))}
            </SimpleGrid>

            <SimpleGrid cols={{ base: 1, lg: 3 }}>
              <Card p="md" style={{ gridColumn: 'span 1' }}>
                <Title order={5} mb="sm">
                  Répartition par statut
                </Title>
                <Stack gap="xs">
                  {statuses.map((s) => (
                    <div key={s.status}>
                      <Group justify="space-between">
                        <Text size="sm">{txStatus[s.status].label}</Text>
                        <Text size="sm" style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {formatNumber(s.count)} · {money(s.total, cur)}
                        </Text>
                      </Group>
                      <Progress value={statusTotal ? (s.count / statusTotal) * 100 : 0} color={txStatus[s.status].color} size="sm" />
                    </div>
                  ))}
                </Stack>
              </Card>
              <Card p="md" style={{ gridColumn: 'span 2' }}>
                <Title order={5} mb="xs">
                  Encaissé par {BUCKET_LABEL[stats.bucket]}
                </Title>
                {data.length === 0 ? (
                  <Text size="sm" c="dimmed">
                    Aucun paiement réussi sur cette période.
                  </Text>
                ) : (
                  <BarChart
                    h={220}
                    data={data}
                    dataKey="label"
                    type="stacked"
                    withLegend
                    legendProps={{ verticalAlign: 'bottom', height: 40 }}
                    series={types.map((t) => ({ name: txType[t], color: typeColor[t] }))}
                    gridAxis="y"
                    tickLine="none"
                    valueFormatter={(v) => formatMoney(v, cur)}
                    yAxisProps={{ tickFormatter: compact, width: 48 }}
                    xAxisProps={{ interval: 'preserveStartEnd', minTickGap: 16 }}
                  />
                )}
              </Card>
            </SimpleGrid>

            <SimpleGrid cols={{ base: 1, lg: 3 }}>
              <TopCard title="Top 10 des ministères" empty={stats.topMinistries.every((r) => r.currency !== cur)}>
                {stats.topMinistries
                  .filter((r) => r.currency === cur)
                  .map((r) => (
                    <Table.Tr key={r.id}>
                      <Table.Td>
                        <Anchor component={Link} to={`/admin/organizations/${r.id}`} size="sm" lineClamp={1}>
                          {r.name}
                        </Anchor>
                      </Table.Td>
                      <Table.Td ta="right">{formatNumber(r.count)}</Table.Td>
                      <Table.Td ta="right">{money(r.total, cur)}</Table.Td>
                    </Table.Tr>
                  ))}
              </TopCard>
              <TopCard title="Top 10 des enseignements (semences)" empty={stats.topTeachings.every((r) => r.currency !== cur)}>
                {stats.topTeachings
                  .filter((r) => r.currency === cur)
                  .map((r) => (
                    <Table.Tr key={`${r.kind}${r.id}`}>
                      <Table.Td>
                        {r.kind === 'TEACHING' ? (
                          <Anchor component={Link} to={`/admin/teachings?open=${r.id}`} size="sm" lineClamp={1}>
                            {r.title}
                          </Anchor>
                        ) : (
                          <Text size="sm" lineClamp={1}>
                            {r.title} (live)
                          </Text>
                        )}
                        <Text size="xs" c="dimmed" lineClamp={1}>
                          {r.organization}
                        </Text>
                      </Table.Td>
                      <Table.Td ta="right">{formatNumber(r.count)}</Table.Td>
                      <Table.Td ta="right">{money(r.total, cur)}</Table.Td>
                    </Table.Tr>
                  ))}
              </TopCard>
              <TopCard title="Top 10 des produits (achats)" empty={stats.topProducts.every((r) => r.currency !== cur)} countLabel="Qté">
                {stats.topProducts
                  .filter((r) => r.currency === cur)
                  .map((r) => (
                    <Table.Tr key={r.id}>
                      <Table.Td>
                        <Text size="sm" lineClamp={1}>
                          {r.title}
                        </Text>
                        <Text size="xs" c="dimmed" lineClamp={1}>
                          {r.organization}
                        </Text>
                      </Table.Td>
                      <Table.Td ta="right">{formatNumber(r.quantity)}</Table.Td>
                      <Table.Td ta="right">{money(r.amount, cur)}</Table.Td>
                    </Table.Tr>
                  ))}
              </TopCard>
            </SimpleGrid>
          </Stack>
        );
      })}
    </Stack>
  );
}

function TopCard({ title, empty, children, countLabel = 'Nb' }: { title: string; empty: boolean; children: React.ReactNode; countLabel?: string }) {
  return (
    <Card p="md">
      <Title order={5} mb="xs">
        {title}
      </Title>
      {empty ? (
        <Text size="sm" c="dimmed">
          Aucune donnée sur cette période.
        </Text>
      ) : (
        <Table verticalSpacing={4} withRowBorders={false}>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Nom</Table.Th>
              <Table.Th ta="right">{countLabel}</Table.Th>
              <Table.Th ta="right">Montant</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>{children}</Table.Tbody>
        </Table>
      )}
    </Card>
  );
}
