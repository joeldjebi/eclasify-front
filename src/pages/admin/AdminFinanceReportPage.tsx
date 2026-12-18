import { BarChart, DonutChart } from '@mantine/charts';
import { Alert, Badge, Card, Group, Select, SimpleGrid, Skeleton, Stack, Switch, Table, Text, TextInput, Title } from '@mantine/core';
import { IconAlertTriangle, IconChartBar, IconCircleCheck, IconInfoCircle } from '@tabler/icons-react';
import dayjs from 'dayjs';
import { type ReactNode, useState } from 'react';
import { usePspBalance } from '@/api/psp';
import { type CurrencyReport, type MonthRow, useFinanceReport } from '@/api/finance';
import { DataTable, type DataTableColumn, useTableState } from '@/components/DataTable';
import { PageHeader } from '@/components/PageHeader';
import { formatDate, formatMoney, formatNumber } from '@/utils/format';
import { compact, monthLabel } from './finance/constants';

const iso = (d: dayjs.Dayjs) => d.format('YYYY-MM-DD');
const PRESETS: Record<string, () => { from: string; to: string }> = {
  month: () => ({ from: iso(dayjs().startOf('month')), to: iso(dayjs().endOf('month')) }),
  lastMonth: () => ({ from: iso(dayjs().subtract(1, 'month').startOf('month')), to: iso(dayjs().subtract(1, 'month').endOf('month')) }),
  quarter: () => ({ from: iso(dayjs().subtract(2, 'month').startOf('month')), to: iso(dayjs().endOf('month')) }),
  year: () => ({ from: iso(dayjs().startOf('year')), to: iso(dayjs().endOf('year')) }),
};
const PRESET_OPTIONS = [
  { value: 'month', label: 'Mois en cours' },
  { value: 'lastMonth', label: 'Mois dernier' },
  { value: 'quarter', label: '3 derniers mois' },
  { value: 'year', label: 'Cette année' },
];

type Cur = { currencySymbol: string; currencyDecimals: number };

/** Chiffre clé avec, en comparaison, la valeur et l'évolution de la période précédente. */
function Kpi({ label, value, prev, money, hint, tone, good = 'up' }: { label: string; value: number; prev?: number | null; money: (n: number) => string; hint?: ReactNode; tone?: string; good?: 'up' | 'down' | 'none' }) {
  const delta = prev === null || prev === undefined ? null : prev === 0 ? (value === 0 ? 0 : null) : (value - prev) / Math.abs(prev);
  const better = delta === null || delta === 0 || good === 'none' ? null : good === 'up' ? delta > 0 : delta < 0;
  return (
    <Card p="md" h="100%">
      <Text size="sm" c="dimmed">
        {label}
      </Text>
      <Text fz={24} fw={700} lh={1.2} c={tone} style={{ fontVariantNumeric: 'tabular-nums' }}>
        {money(value)}
      </Text>
      {hint && (
        <Text size="xs" c="dimmed">
          {hint}
        </Text>
      )}
      {prev !== null && prev !== undefined && (
        <Text size="xs" c="dimmed" mt={4}>
          Période précédente : {money(prev)}
          {delta !== null && delta !== 0 && (
            <Text span c={better === null ? 'dimmed' : better ? 'green' : 'red'} fw={600}>
              {' '}
              ({delta > 0 ? '+' : '−'}
              {Math.abs(Math.round(delta * 100))} %)
            </Text>
          )}
        </Text>
      )}
    </Card>
  );
}

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <Stack gap="sm">
    <Title order={4}>{title}</Title>
    {children}
  </Stack>
);

/** Rapprochement en lecture seule : solde FineoPay PSP à côté de notre total ; masqué si aucun pays n'est en PSP ; n'empêche jamais l'affichage du bilan. */
function PspBalanceCard() {
  const balance = usePspBalance();
  const d = balance.data;
  if (!d?.enabled) return null;
  return (
    <Card p="md" mb="lg">
      <Group justify="space-between" mb="xs">
        <Title order={5}>Solde FineoPay PSP</Title>
        <Badge variant="light" color="gray">
          Lecture seule
        </Badge>
      </Group>
      {d.error ? (
        <Text size="sm" c="orange">
          Le solde FineoPay PSP est momentanément indisponible. Le bilan ci-dessous n’est pas affecté.
        </Text>
      ) : (
        <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }}>
          {d.items.map((i) => {
            const money = (n: number) => formatMoney(n, i.currency);
            return (
              <Stack key={i.currency} gap={2}>
                <Text size="sm" c="dimmed">
                  Devise : {i.currency}
                </Text>
                <Text size="sm">Solde FineoPay disponible : <b>{i.provider ? money(i.provider.available) : '—'}</b></Text>
                <Text size="sm">Notre total (portefeuilles ministères + plateforme) : <b>{money(i.ours.total)}</b></Text>
                <Text size="sm" c={i.gap === null || i.gap === 0 ? undefined : 'orange'}>
                  Écart : <b>{i.gap === null ? '—' : money(i.gap)}</b>
                </Text>
              </Stack>
            );
          })}
        </SimpleGrid>
      )}
      <Text size="xs" c="dimmed" mt="xs">
        Sert au rapprochement uniquement : aucun transfert n’est déclenché depuis l’application. Notre total inclut aussi les paiements encaissés via FineoPay Lien.
      </Text>
    </Card>
  );
}

/** Bilan financier de la plateforme : entrées, répartition, sorties, soldes et contrôle, par devise. */
export function AdminFinanceReportPage() {
  const [range, setRange] = useState(PRESETS.month());
  const [preset, setPreset] = useState<string | null>('month');
  const [compare, setCompare] = useState(false);
  const report = useFinanceReport({ ...range, compare });
  const data = report.data;
  const valid = range.from && range.to && range.from <= range.to;

  return (
    <>
      <PageHeader
        title="Bilan financier"
        description="Toutes les entrées et sorties d’argent de la plateforme : encaissements des fidèles, part des ministères, frais FineoPay, commission Eclesify, retraits et soldes."
      />
      <Alert color="blue" variant="light" radius="lg" icon={<IconInfoCircle size={18} />} mb="md" title="Comment les chiffres sont calculés">
        <Text size="sm">
          Tout vient des paiements réussis (selon leur date de paiement) et du registre des portefeuilles, devise par devise ; les devises ne sont jamais additionnées. L’encaissé est
          ce que les fidèles ont payé (prix + frais de service quand ils les paient). Il se partage en trois : la part des ministères (net), les frais FineoPay et la commission
          d’Eclesify (frais de service − FineoPay). Les frais FineoPay <b>estimés</b> utilisent le taux saisi dans « Pays » ; les frais <b>rapportés</b> sont la valeur renvoyée par FineoPay
          quand elle existe. Quand les frais FineoPay sont payés par le fidèle sur la page FineoPay, aucun frais de service n’est perçu. Les frais de retrait sont encaissés par Eclesify au
          versement. Les soldes sont ceux de la fin de la période ; l’écart de contrôle (encaissé − retraits versés ± ajustements − soldes) doit valoir 0. Dates en UTC.
        </Text>
      </Alert>

      <PspBalanceCard />

      <Card p="md" mb="lg">
        <Group align="flex-end" gap="md" wrap="wrap">
          <Select
            label="Période"
            data={PRESET_OPTIONS}
            placeholder="Personnalisée"
            value={preset}
            onChange={(v) => {
              setPreset(v);
              if (v) setRange(PRESETS[v]());
            }}
            w={190}
            comboboxProps={{ withinPortal: true }}
          />
          <TextInput
            type="date"
            label="Du"
            value={range.from}
            onChange={(e) => {
              setPreset(null);
              setRange({ ...range, from: e.currentTarget.value });
            }}
            w={160}
          />
          <TextInput
            type="date"
            label="Au (inclus)"
            value={range.to}
            onChange={(e) => {
              setPreset(null);
              setRange({ ...range, to: e.currentTarget.value });
            }}
            w={160}
          />
          <Switch label="Comparer avec la période précédente" checked={compare} onChange={(e) => setCompare(e.currentTarget.checked)} mb={8} />
        </Group>
        {data?.previousPeriod && compare && (
          <Text size="xs" c="dimmed" mt="xs">
            Période précédente : du {formatDate(data.previousPeriod.from)} au {formatDate(dayjs(data.previousPeriod.to).subtract(1, 'ms').toISOString())}.
          </Text>
        )}
      </Card>

      {!valid ? (
        <Alert color="orange" variant="light">
          Choisissez une période valide (la date de début ne peut pas suivre la date de fin).
        </Alert>
      ) : report.isError && !data ? (
        <Alert color="orange" variant="light" icon={<IconAlertTriangle size={18} />}>
          Le bilan n’a pas pu être chargé. Réessayez dans un instant.
        </Alert>
      ) : !data ? (
        <Stack aria-busy="true">
          <Skeleton h={120} radius="lg" />
          <Skeleton h={240} radius="lg" />
        </Stack>
      ) : data.currencies.length === 0 ? (
        <Alert color="gray" variant="light">
          Aucun mouvement d’argent pour le moment.
        </Alert>
      ) : (
        <Stack gap={40} style={{ opacity: report.isFetching ? 0.7 : 1 }}>
          {data.currencies.map((c) => (
            <CurrencyBlock key={c.currencyCode} c={c} showTitle={data.currencies.length > 1} compare={compare} />
          ))}
        </Stack>
      )}
    </>
  );
}

function CurrencyBlock({ c, showTitle, compare }: { c: CurrencyReport; showTitle: boolean; compare: boolean }) {
  const cur: Cur = c;
  const money = (n: number) => formatMoney(n, cur);
  const cu = c.current;
  const pv = compare ? c.previous : null;
  const pb = compare ? c.previousBalances : null;
  const i = cu.inflows;
  const s = cu.split;
  const o = cu.outflows;
  const ecclesify = s.ecclesifyEstimated;
  const parts = [
    { name: 'Église (ministères)', value: Math.max(s.ministries, 0), color: 'teal.6' },
    { name: 'Intercesseurs (offrandes)', value: Math.max(s.intercessors ?? 0, 0), color: 'pink.6' },
    { name: 'FineoPay (estimé)', value: Math.max(s.providerEstimated, 0), color: 'orange.6' },
    { name: 'Eclesify (commission)', value: Math.max(ecclesify, 0), color: 'indigo.6' },
  ];

  const flows = c.monthly.map((m) => ({ mois: monthLabel(m.month), Entrées: m.inflows, Sorties: m.outflows }));
  const tableState = useTableState({ syncUrl: false, defaultLimit: 20 });
  const columns: DataTableColumn<MonthRow>[] = [
    { key: 'month', header: 'Mois', value: (m) => m.month, render: (m) => <Text size="sm" fw={600}>{monthLabel(m.month)}</Text> },
    ...(
      [
        ['inflows', 'Encaissé total'],
        ['seed', 'Dont semences'],
        ['purchase', 'Dont achats'],
        ['ticket', 'Dont billets'],
        ['offering', 'Dont offrandes intercesseurs'],
        ['price', 'Dont prix'],
        ['payerFees', 'Dont frais facturés'],
        ['serviceFee', 'Frais de service'],
        ['ministries', 'Part des ministères'],
        ['intercessors', 'Part des intercesseurs'],
        ['providerEstimated', 'FineoPay estimé'],
        ['providerReported', 'FineoPay rapporté'],
        ['ecclesifyEstimated', 'Commission Eclesify'],
        ['withdrawalFees', 'Frais de retrait'],
        ['withdrawalsPaid', 'Retraits versés (net)'],
        ['refunds', 'Remboursements'],
        ['adjustments', 'Ajustements'],
        ['outflows', 'Sorties'],
        ['ministriesBalance', 'Fonds des ministères'],
        ['ministriesReserved', 'Dont réservé'],
        ['intercessorsBalance', 'Fonds des intercesseurs'],
        ['platformBalance', 'Portefeuille Eclesify'],
        ['gap', 'Écart de contrôle'],
      ] as [keyof MonthRow, string][]
    ).map(
      ([key, header]): DataTableColumn<MonthRow> => ({
        key,
        header,
        numeric: true,
        wrapHeader: true,
        value: (m) => m[key] as number,
        render: (m) => (
          <Text size="sm" ta="right" c={key === 'gap' && m.gap !== 0 ? 'red' : undefined} fw={key === 'inflows' || key === 'outflows' ? 600 : undefined}>
            {formatNumber(m[key] as number)}
          </Text>
        ),
      }),
    ),
  ];

  return (
    <Stack gap="xl">
      {showTitle && <Title order={3}>Devise : {c.currencyCode}</Title>}

      {c.control.ok ? (
        <Group gap="xs">
          <Badge color="green" variant="light" leftSection={<IconCircleCheck size={14} />} size="lg" tt="none">
            Écart de contrôle : 0
          </Badge>
          <Text size="sm" c="dimmed">
            Les soldes correspondent aux encaissements moins les retraits versés.
          </Text>
        </Group>
      ) : (
        <Alert color="red" variant="filled" radius="lg" icon={<IconAlertTriangle size={18} />} title={`Écart de contrôle : ${money(c.control.gap)}`}>
          Les entrées ({money(c.control.inflows)}) moins les sorties ({money(c.control.outflows)}) ne correspondent pas aux soldes ({money(c.control.balances)}). Un paiement encaissé sans
          écriture au registre, ou une écriture sans paiement, est probable : vérifiez les paiements réussis récents et le registre des portefeuilles.
        </Alert>
      )}

      <Section title="Entrées : encaissé auprès des fidèles">
        <SimpleGrid cols={{ base: 1, xs: 2, lg: 4 }}>
          <Kpi label="Encaissé total" value={i.total} prev={pv?.inflows.total} money={money} hint={`${formatNumber(i.count)} paiement(s) réussi(s)`} tone="teal" />
          <Kpi label="Semences" value={i.byType.SEED.total} prev={pv?.inflows.byType.SEED.total} money={money} hint={`${formatNumber(i.byType.SEED.count)} semence(s)`} />
          <Kpi label="Achats boutique" value={i.byType.PURCHASE.total} prev={pv?.inflows.byType.PURCHASE.total} money={money} hint={`${formatNumber(i.byType.PURCHASE.count)} achat(s)`} />
          <Kpi label="Billets" value={i.byType.TICKET.total} prev={pv?.inflows.byType.TICKET.total} money={money} hint={`${formatNumber(i.byType.TICKET.count)} billet(s)`} />
          <Kpi label="Offrandes aux intercesseurs" value={i.byType.INTERCESSOR_OFFERING?.total ?? 0} prev={pv?.inflows.byType.INTERCESSOR_OFFERING?.total} money={money} hint={`${formatNumber(i.byType.INTERCESSOR_OFFERING?.count ?? 0)} offrande(s)`} />
          <Kpi label="Dont prix" value={i.price} prev={pv?.inflows.price} money={money} hint="semences, articles et billets" />
          <Kpi label="Dont frais de service facturés" value={i.payerFees} prev={pv?.inflows.payerFees} money={money} hint="payés en plus du prix par les fidèles" />
        </SimpleGrid>
      </Section>

      <Section title="Répartition de l’encaissé">
        <SimpleGrid cols={{ base: 1, lg: 3 }}>
          <Stack gap="md" style={{ gridColumn: 'span 2' }}>
            <SimpleGrid cols={{ base: 1, xs: 2 }}>
              <Kpi label="Part des ministères (net)" value={s.ministries} prev={pv?.split.ministries} money={money} tone="teal" />
              <Kpi label="Part des intercesseurs (net)" value={s.intercessors ?? 0} prev={pv?.split.intercessors} money={money} hint="offrandes reçues, frais de service exclus" />
              <Kpi
                label="Frais FineoPay (estimés)"
                value={s.providerEstimated}
                prev={pv?.split.providerEstimated}
                money={money}
                good="none"
                hint={`Rapportés par FineoPay : ${money(s.providerReported)} (${formatNumber(s.providerReportedCount)} paiement(s))`}
              />
              <Kpi
                label="Commission Eclesify (estimée)"
                value={ecclesify}
                prev={pv?.split.ecclesifyEstimated}
                money={money}
                tone="indigo"
                hint={`Frais de service ${money(s.serviceFee)} − FineoPay estimé · avec les frais rapportés : ${money(s.ecclesifyReported)}`}
              />
              <Kpi label="Frais de retrait encaissés" value={s.withdrawalFees} prev={pv?.split.withdrawalFees} money={money} hint="retenus au versement aux ministères" />
            </SimpleGrid>
            <Text size="sm" c="dimmed">
              Frais de service : {money(s.serviceFeeByPayers)} payés par les fidèles, {money(s.serviceFeeByMinistries)} pris en charge par les ministères (ou ancienne commission).
            </Text>
          </Stack>
          <Card p="md">
            <Title order={5} mb="xs">
              Sur 100 encaissés
            </Title>
            {i.total > 0 ? (
              <>
                <DonutChart
                  data={parts}
                  size={170}
                  thickness={26}
                  withTooltip
                  tooltipDataSource="segment"
                  mx="auto"
                  valueFormatter={(v) => money(v)}
                />
                <Stack gap={4} mt="sm">
                  {parts.map((p) => (
                    <Group key={p.name} justify="space-between" wrap="nowrap">
                      <Group gap={6} wrap="nowrap">
                        <span style={{ width: 10, height: 10, borderRadius: 3, background: `var(--mantine-color-${p.color.replace('.', '-')})`, flexShrink: 0 }} />
                        <Text size="sm">{p.name}</Text>
                      </Group>
                      <Text size="sm" fw={600}>
                        {Math.round((p.value / i.total) * 1000) / 10} %
                      </Text>
                    </Group>
                  ))}
                </Stack>
                <Text size="xs" c="dimmed" mt="xs">
                  Les frais de retrait ne font pas partie d’un encaissement.
                </Text>
              </>
            ) : (
              <Text size="sm" c="dimmed">
                Aucun encaissement sur cette période.
              </Text>
            )}
          </Card>
        </SimpleGrid>
      </Section>

      <Section title="Sorties">
        <SimpleGrid cols={{ base: 1, xs: 2, lg: 4 }}>
          <Kpi
            label="Retraits versés aux ministères (net)"
            value={o.withdrawalsPaid.net}
            prev={pv?.outflows.withdrawalsPaid.net}
            money={money}
            good="none"
            hint={`${formatNumber(o.withdrawalsPaid.count)} retrait(s) · ${money(o.withdrawalsPaid.gross)} demandés, ${money(o.withdrawalsPaid.fees)} de frais`}
          />
          <Kpi label="Retraits en cours (réservés)" value={o.withdrawalsPending.amount} money={money} good="none" hint={`${formatNumber(o.withdrawalsPending.count)} demande(s) à la fin de la période`} />
          <Kpi label="Remboursements" value={o.refunds} prev={pv?.outflows.refunds} money={money} good="down" />
          <Kpi label="Ajustements (signés)" value={o.adjustments} prev={pv?.outflows.adjustments} money={money} good="none" />
        </SimpleGrid>
      </Section>

      <Section title="Soldes à la fin de la période">
        <SimpleGrid cols={{ base: 1, xs: 2, lg: 4 }}>
          <Kpi label="Fonds détenus pour les ministères" value={c.balances.ministries.total} prev={pb?.ministries.total} money={money} good="none" hint="somme des portefeuilles des branches, réservé compris" />
          <Kpi label="Dont disponible au retrait" value={c.balances.ministries.available} prev={pb?.ministries.available} money={money} good="none" />
          <Kpi label="Dont réservé (retraits en cours)" value={c.balances.ministries.reserved} prev={pb?.ministries.reserved} money={money} good="none" />
          <Kpi label="Fonds détenus pour les intercesseurs" value={c.balances.intercessors?.total ?? 0} prev={pb?.intercessors?.total} money={money} good="none" hint="portefeuilles des intercesseurs, réservé compris" />
          <Kpi label="Dont disponible (intercesseurs)" value={c.balances.intercessors?.available ?? 0} prev={pb?.intercessors?.available} money={money} good="none" />
          <Kpi label="Dont réservé (intercesseurs)" value={c.balances.intercessors?.reserved ?? 0} prev={pb?.intercessors?.reserved} money={money} good="none" />
          <Kpi
            label="Portefeuille Eclesify (cumulé)"
            value={c.balances.platform.balance}
            prev={pb?.platform.balance}
            money={money}
            tone="indigo"
            hint={`dont FineoPay estimé ${money(c.balances.platform.providerShareEstimated)} · revenu Eclesify estimé ${money(c.balances.platform.ecclesifyEstimated)}`}
          />
        </SimpleGrid>
        <Card p="md">
          <Table withRowBorders={false} verticalSpacing={4}>
            <Table.Tbody>
              <Table.Tr>
                <Table.Td>Encaissé depuis le début</Table.Td>
                <Table.Td ta="right">{money(c.control.inflows)}</Table.Td>
              </Table.Tr>
              <Table.Tr>
                <Table.Td>− Sorties depuis le début (retraits versés net, remboursements, ajustements)</Table.Td>
                <Table.Td ta="right">{money(c.control.outflows)}</Table.Td>
              </Table.Tr>
              <Table.Tr>
                <Table.Td>− Soldes (ministères + Eclesify)</Table.Td>
                <Table.Td ta="right">{money(c.control.balances)}</Table.Td>
              </Table.Tr>
              <Table.Tr>
                <Table.Td fw={700}>= Écart de contrôle</Table.Td>
                <Table.Td ta="right" fw={700} c={c.control.ok ? 'green' : 'red'}>
                  {money(c.control.gap)}
                </Table.Td>
              </Table.Tr>
            </Table.Tbody>
          </Table>
        </Card>
      </Section>

      <Section title="Flux mensuels : entrées et sorties sur 12 mois">
        <Card p="md">
          <BarChart
            h={280}
            data={flows}
            dataKey="mois"
            withLegend
            legendProps={{ verticalAlign: 'bottom', height: 40 }}
            series={[
              { name: 'Entrées', color: 'teal.6' },
              { name: 'Sorties', color: 'orange.6' },
            ]}
            gridAxis="y"
            tickLine="none"
            valueFormatter={(v) => money(v)}
            yAxisProps={{ tickFormatter: compact, width: 52 }}
          />
          <Text size="xs" c="dimmed" mt="xs">
            Entrées : encaissé auprès des fidèles. Sorties : retraits versés (net) et remboursements.
          </Text>
        </Card>
      </Section>

      <Section title="Tableau mensuel">
        <DataTable
          columns={columns}
          data={c.monthly}
          mode="client"
          rowKey={(m) => m.month}
          unit={['mois', 'mois']}
          state={tableState}
          empty={{ icon: IconChartBar, title: 'Aucune donnée' }}
          exportName={`bilan-financier-${c.currencyCode}`}
          minWidth={1400}
          scrollX
          toolbar
        />
      </Section>
    </Stack>
  );
}
