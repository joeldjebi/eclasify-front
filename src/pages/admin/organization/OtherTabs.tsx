import { BarChart } from '@mantine/charts';
import { Alert, Anchor, Card, Code, Collapse, Group, SimpleGrid, Stack, Table, Text, Title } from '@mantine/core';
import { IconArrowsExchange, IconCoins, IconEye, IconHistory, IconInfoCircle, IconShoppingBag, IconWallet } from '@tabler/icons-react';
import { IconHandHeart } from '@/components/IconHandHeart';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import dayjs from 'dayjs';
import { Link, useNavigate } from 'react-router';
import type { AdminAuditEntry, AdminAuditPage, AdminOrgFinances, AdminOrgOverview, AdminOrgPayment, OrgCurrency, PaymentStatus } from '@/api/admin';
import { useOrganizationDocuments } from '@/api/admin';
import type { TxType } from '@/api/finance';
import { api } from '@/api/client';
import type { AdminOrganizationDetail } from '@/api/types';
import { CommentModeration } from '@/components/CommentModeration';
import { DataTable, type DataTableColumn, FilterChips, useTableState } from '@/components/DataTable';
import { StatusBadge } from '@/components/StatusBadge';
import { UserAvatar } from '@/components/UserAvatar';
import { auditTargetLink, describeAudit } from '@/utils/adminLabels';
import { formatDateTime, formatMoney, formatNumber, formatShortDate, fullName } from '@/utils/format';
import { txType } from '../finance/constants';
import { DocumentsChecklist, OrganizationDocumentsReview } from '../OrganizationDocumentsReview';
import { KpiTile, KpiTileSkeleton } from './shared';

const paymentStatusLabels: Record<PaymentStatus, { label: string; color: string }> = {
  INITIATED: { label: 'Commencé', color: 'gray' },
  PENDING: { label: 'En cours', color: 'blue' },
  SUCCEEDED: { label: 'Reçu', color: 'green' },
  FAILED: { label: 'Non abouti', color: 'gray' },
  EXPIRED: { label: 'Expiré', color: 'gray' },
  REFUNDED: { label: 'Remboursé', color: 'yellow' },
};

const PAYMENT_FILTERS = { type: '', status: '' };

/** Finances : cartes (dons, boutique, frais, portefeuilles, retraits), courbe mensuelle et transactions du ministère. */
export function FinancesTab({ orgId, overview }: { orgId: string; overview: AdminOrgOverview | undefined }) {
  const navigate = useNavigate();
  const table = useTableState({ prefix: 'f_', defaultFilters: PAYMENT_FILTERS });
  const query = useQuery({
    queryKey: ['admin', 'organizations', orgId, 'finances', table.filters, table.page, table.limit],
    queryFn: () =>
      api.get<AdminOrgFinances>(`/admin/organizations/${orgId}/finances`, {
        type: table.filters.type || undefined,
        status: table.filters.status || undefined,
        page: table.page,
        limit: table.limit,
      }),
    placeholderData: keepPreviousData,
  });
  const currency: OrgCurrency | undefined = query.data?.currency ?? overview?.currency;
  const money = (amount: number, code?: string) =>
    formatMoney(amount, currency && (!code || code === currency.currencyCode) ? currency : (code ?? 'FCFA'));
  const s = query.data?.summary;
  const byStatus = (st: PaymentStatus) => s?.byStatus.find((x) => x.status === st);
  const inProgress = (byStatus('INITIATED')?.count ?? 0) + (byStatus('PENDING')?.count ?? 0);
  const notCompleted = (byStatus('FAILED')?.count ?? 0) + (byStatus('EXPIRED')?.count ?? 0);

  // 12 derniers mois : dons et ventes boutique (prix des paiements réussis)
  const months = Array.from({ length: 12 }, (_, i) => dayjs().startOf('month').subtract(11 - i, 'month'));
  const chart = months.map((m) => {
    const key = m.format('YYYY-MM');
    const at = (type: 'SEED' | 'PURCHASE') => s?.monthly.find((x) => x.month === key && x.type === type)?.amount ?? 0;
    return { mois: m.locale('fr').format('MMM YY'), Dons: at('SEED'), Ventes: at('PURCHASE') };
  });

  const columns: DataTableColumn<AdminOrgPayment>[] = [
    {
      key: 'date',
      header: 'Date',
      width: 140,
      card: 'subtitle',
      value: (p) => p.paidAt ?? p.createdAt,
      render: (p) => formatShortDate(p.paidAt ?? p.createdAt),
    },
    { key: 'type', header: 'Type', width: 90, value: (p) => txType[p.type as TxType] ?? p.type },
    {
      key: 'amount',
      header: 'Prix',
      card: 'title',
      numeric: true,
      value: (p) => p.amount,
      render: (p) => (
        <Text fw={600} size="sm" ta="right" style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
          {money(p.amount, p.currencyCode)}
        </Text>
      ),
    },
    {
      key: 'serviceFee',
      header: 'Frais',
      numeric: true,
      visibleFrom: 'lg',
      value: (p) => p.serviceFee ?? 0,
      render: (p) => (
        <Text size="sm" ta="right" c={p.serviceFee ? undefined : 'dimmed'}>
          {p.serviceFee ? money(p.serviceFee, p.currencyCode) : '—'}
        </Text>
      ),
    },
    {
      key: 'total',
      header: 'Total payé',
      numeric: true,
      visibleFrom: 'md',
      value: (p) => p.total ?? p.amount,
      render: (p) => (
        <Text size="sm" ta="right">
          {money(p.total ?? p.amount, p.currencyCode)}
        </Text>
      ),
    },
    {
      key: 'payer',
      header: 'Fidèle',
      value: (p) => p.payer?.name ?? p.payerPhone ?? 'Anonyme',
      render: (p) =>
        p.payer ? (
          <Anchor component={Link} to={`/admin/users/${p.payer.id}`} size="sm">
            {p.payer.name}
          </Anchor>
        ) : (
          <Text size="sm" c="dimmed">
            {p.payerPhone ?? 'Anonyme'}
          </Text>
        ),
    },
    {
      key: 'teaching',
      header: 'Prédication',
      visibleFrom: 'lg',
      value: (p) => p.teaching?.title ?? null,
      render: (p) =>
        p.teaching ? (
          <Anchor component={Link} to={`/admin/teachings?open=${p.teaching.id}`} size="sm" lineClamp={1} maw={240}>
            {p.teaching.title}
          </Anchor>
        ) : (
          '—'
        ),
    },
    { key: 'branch', header: 'Branche', visibleFrom: 'xl', value: (p) => p.branch.name },
    { key: 'method', header: 'Moyen', visibleFrom: 'xl', value: (p) => p.paymentMethod?.name ?? null },
    {
      key: 'status',
      header: 'Statut',
      value: (p) => paymentStatusLabels[p.status].label,
      render: (p) => <StatusBadge value={paymentStatusLabels[p.status]} dot />,
    },
    { key: 'reference', header: 'Référence', card: 'hidden', exportOnly: true, value: (p) => p.reference },
  ];

  const w = s?.withdrawals;
  const fees = s?.serviceFeesSplit;

  return (
    <Stack gap="lg">
      <SimpleGrid cols={{ base: 1, xs: 2, lg: 4 }}>
        {!overview || !s || !w || !fees ? (
          Array.from({ length: 8 }, (_, i) => <KpiTileSkeleton key={i} />)
        ) : (
          <>
            <KpiTile
              label="Dons reçus"
              icon={IconHandHeart}
              color="teal"
              value={money(s.seeds.price)}
              caption={`${formatNumber(s.seeds.count)} don(s) · ${money(s.seeds.total)} payés par les fidèles`}
            />
            <KpiTile
              label="Ventes boutique"
              icon={IconShoppingBag}
              color="violet"
              value={money(s.shop.price)}
              caption={`${formatNumber(s.shop.count)} achat(s) · ${money(s.shop.total)} payés par les fidèles`}
            />
            <KpiTile
              label="Frais de service payés par les fidèles"
              icon={IconCoins}
              color="teal"
              value={money(fees.payers)}
              caption="facturés en plus du prix"
            />
            <KpiTile
              label="Frais pris en charge par le ministère"
              icon={IconCoins}
              color="orange"
              value={money(fees.ministry)}
              caption="déduits du prix (ou ancienne commission)"
            />
            <KpiTile
              label="Solde des portefeuilles"
              icon={IconWallet}
              value={money(s.walletTotals.total)}
              caption={s.wallets.length ? 'tous portefeuilles, réservé compris' : 'Aucun portefeuille ouvert'}
            />
            <KpiTile label="Disponible au retrait" icon={IconWallet} color="green" value={money(s.walletTotals.available)} caption={`${money(s.walletTotals.reserved)} réservé(s) par des retraits en cours`} />
            <KpiTile
              label="Retraits en cours"
              icon={IconArrowsExchange}
              value={formatNumber(w.pendingCount)}
              caption={w.pendingCount ? `${money(w.pendingAmount)} à verser` : 'Aucune demande en cours'}
            />
            <KpiTile
              label="Retraits payés"
              icon={IconArrowsExchange}
              color="green"
              value={money(w.paidNet)}
              caption={`${formatNumber(w.paidCount)} retrait(s) · ${money(w.feesPaid)} de frais de retrait`}
            />
          </>
        )}
      </SimpleGrid>

      <Group justify="flex-end" gap="lg">
        <Anchor component={Link} to={`/admin/transactions?organizationId=${orgId}`} size="sm">
          Voir toutes les transactions de ce ministère
        </Anchor>
        <Anchor component={Link} to={`/admin/withdrawals?organizationId=${orgId}`} size="sm">
          Voir les retraits de ce ministère
        </Anchor>
      </Group>

      <Card>
        <Title order={4} mb="xs">
          Dons et ventes sur 12 mois
        </Title>
        <BarChart
          h={240}
          data={chart}
          dataKey="mois"
          withLegend
          legendProps={{ verticalAlign: 'bottom', height: 40 }}
          series={[
            { name: 'Dons', color: 'teal.6' },
            { name: 'Ventes', color: 'violet.6' },
          ]}
          gridAxis="y"
          tickLine="none"
          valueFormatter={(v) => money(v)}
          yAxisProps={{ tickFormatter: (v: number) => new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 }).format(v), width: 48 }}
        />
        <Text size="xs" c="dimmed" mt={4}>
          Prix des paiements réussis, par mois de paiement.
        </Text>
      </Card>

      {s && (inProgress > 0 || notCompleted > 0) && (
        <Text size="sm" c="dimmed">
          {[inProgress > 0 && `${formatNumber(inProgress)} paiement(s) en cours`, notCompleted > 0 && `${formatNumber(notCompleted)} non abouti(s) ou expiré(s)`]
            .filter(Boolean)
            .join(' · ')}
          .
        </Text>
      )}

      {s?.serviceFees && s.serviceFees.collected > 0 && (
        <Text size="sm" c="dimmed">
          Frais de service encaissés : {money(s.serviceFees.collected)} · part FineoPay estimée {money(s.serviceFees.providerEstimate)} · part Eclesify
          estimée {money(s.serviceFees.ecclesifyEstimate)}.
        </Text>
      )}

      {s && s.wallets.length > 0 && (
        <Card>
          <Title order={4} mb="sm">
            Portefeuilles par branche
          </Title>
          <Table.ScrollContainer minWidth={420}>
            <Table>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Branche</Table.Th>
                  <Table.Th ta="right">Solde</Table.Th>
                  <Table.Th ta="right">Disponible</Table.Th>
                  <Table.Th ta="right">Réservé</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {s.wallets.map((x) => (
                  <Table.Tr key={x.branchId}>
                    <Table.Td>{x.branchName}</Table.Td>
                    <Table.Td ta="right">{money(x.balance + x.reserved, x.currencyCode)}</Table.Td>
                    <Table.Td ta="right">{money(x.available, x.currencyCode)}</Table.Td>
                    <Table.Td ta="right">{money(x.reserved, x.currencyCode)}</Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        </Card>
      )}

      <div>
        <Group mb="md" justify="space-between" wrap="wrap">
          <Title order={4}>Transactions (dons et achats)</Title>
          <Group gap="md" wrap="wrap">
            <FilterChips
              label="Type"
              value={table.filters.type}
              onChange={(v) => table.setFilter('type', v)}
              options={[
                { value: '', label: 'Tous' },
                { value: 'SEED', label: 'Dons' },
                { value: 'PURCHASE', label: 'Achats' },
              ]}
            />
            <FilterChips
              label="Statut"
              value={table.filters.status}
              onChange={(v) => table.setFilter('status', v)}
              options={[
                { value: '', label: 'Toutes', count: s?.byStatus.reduce((n, x) => n + x.count, 0) },
                { value: 'SUCCEEDED', label: 'Reçues', count: byStatus('SUCCEEDED')?.count ?? 0 },
                { value: 'PENDING', label: 'En cours', count: byStatus('PENDING')?.count ?? 0 },
                { value: 'FAILED', label: 'Non abouties', count: byStatus('FAILED')?.count ?? 0 },
                { value: 'REFUNDED', label: 'Remboursées', count: byStatus('REFUNDED')?.count ?? 0 },
              ]}
            />
          </Group>
        </Group>
        <DataTable
          columns={columns}
          data={query.data?.items}
          total={query.data?.total}
          rowKey={(p) => p.id}
          rowLabel={(p) => p.reference}
          unit={['transaction', 'transactions']}
          state={table}
          loading={query.isLoading}
          fetching={query.isFetching}
          error={query.error}
          onRetry={() => void query.refetch()}
          onRowClick={(p) => navigate(`/admin/transactions?open=${p.id}`)}
          rowActions={(p) => [{ label: 'Voir le détail du paiement', icon: IconEye, onClick: () => navigate(`/admin/transactions?open=${p.id}`) }]}
          empty={{
            icon: IconHandHeart,
            title: table.isFiltered ? 'Aucune transaction avec ces filtres' : 'Aucune transaction pour l’instant',
            description: table.isFiltered ? 'Choisissez un autre type ou statut.' : 'Les dons et les achats des fidèles apparaîtront ici.',
          }}
          exportName="transactions-ministere"
        />
      </div>
    </Stack>
  );
}

/** Modération : commentaires signalés, visibles et masqués de ce ministère. */
export function ModerationTab({ orgId }: { orgId: string }) {
  return (
    <>
      <Text size="sm" c="dimmed" mb="md">
        Commentaires publiés sous les prédications de ce ministère. Trois signalements masquent automatiquement un commentaire jusqu’à vérification.
      </Text>
      <CommentModeration path="/admin/comments" filters={{ organizationId: orgId }} teachingLink={(c) => `/admin/teachings?open=${c.teaching.id}`} />
    </>
  );
}

/** Vérification : décision, motif et pièces justificatives. */
export function VerificationTab({ org }: { org: AdminOrganizationDetail }) {
  const docs = useOrganizationDocuments(org.id);
  return (
    <Stack gap="lg">
      {org.verificationNote && (
        <Alert color="gray" variant="light" radius="lg" icon={<IconInfoCircle size={18} />} title="Motif communiqué au ministère">
          {org.verificationNote}
        </Alert>
      )}
      {org.verificationStatus !== 'VERIFIED' && docs.data && (
        <Card>
          <Text fw={600} mb="xs">
            {docs.data.complete ? 'Toutes les pièces attendues sont acceptées : le ministère peut être vérifié.' : 'Pièces attendues avant de vérifier'}
          </Text>
          <div style={{ maxWidth: 460 }}>
            <DocumentsChecklist data={docs.data} />
          </div>
        </Card>
      )}
      <OrganizationDocumentsReview orgId={org.id} />
    </Stack>
  );
}

/** Journal : toutes les actions concernant ce ministère. */
export function JournalTab({ orgId }: { orgId: string }) {
  const table = useTableState({ prefix: 'j_' });
  const query = useQuery({
    queryKey: ['admin', 'audit-logs', 'organization', orgId, table.page, table.limit],
    queryFn: () => api.get<AdminAuditPage>('/admin/audit-logs', { organizationId: orgId, page: table.page, limit: table.limit }),
    placeholderData: keepPreviousData,
  });
  const columns: DataTableColumn<AdminAuditEntry>[] = [
    { key: 'createdAt', header: 'Date', width: 170, card: 'subtitle', value: (e) => e.createdAt, render: (e) => <Text size="sm">{formatDateTime(e.createdAt)}</Text> },
    { key: 'action', header: 'Action', card: 'title', value: (e) => describeAudit(e), render: (e) => <AuditCell e={e} /> },
    {
      key: 'actor',
      header: 'Auteur',
      visibleFrom: 'md',
      value: (e) => (e.actor ? fullName(e.actor) : 'Système'),
      render: (e) =>
        e.actor ? (
          <Group gap="xs" wrap="nowrap">
            <UserAvatar user={e.actor} size={26} />
            <Anchor component={Link} to={`/admin/users/${e.actor.id}`} size="sm">
              {fullName(e.actor)}
            </Anchor>
            {e.actor.isSuperAdmin && <StatusBadge value={{ label: 'Eclesify', color: 'blue' }} />}
          </Group>
        ) : (
          <Text size="sm" c="dimmed">
            Système
          </Text>
        ),
    },
  ];
  return (
    <>
      <Group justify="space-between" mb="md" wrap="wrap">
        <Text size="sm" c="dimmed">
          Actions sur le ministère, ses branches, prédications, séries, commentaires et pièces justificatives.
        </Text>
        <Anchor component={Link} to={`/admin/audit-logs?organizationId=${orgId}`} size="sm" fw={500}>
          Ouvrir dans le journal complet
        </Anchor>
      </Group>
      <DataTable
        columns={columns}
        data={query.data?.items}
        total={query.data?.total}
        rowKey={(e) => e.id}
        unit={['action', 'actions']}
        state={table}
        loading={query.isLoading}
        fetching={query.isFetching}
        error={query.error}
        onRetry={() => void query.refetch()}
        empty={{ icon: IconHistory, title: 'Aucune action enregistrée', description: 'Les actions importantes sur ce ministère apparaîtront ici.' }}
        exportName="journal-ministere"
      />
    </>
  );
}

function AuditCell({ e }: { e: AdminAuditEntry }) {
  const [open, setOpen] = useState(false);
  const target = auditTargetLink(e);
  const hasData = e.data && Object.keys(e.data).length > 0;
  return (
    <div style={{ minWidth: 0 }}>
      <Text size="sm">{describeAudit(e)}</Text>
      <Group gap="sm">
        {target && (
          <Anchor component={Link} to={target} size="xs">
            Voir l’élément
          </Anchor>
        )}
        {hasData && (
          <Anchor component="button" type="button" size="xs" c="dimmed" onClick={() => setOpen((o) => !o)}>
            {open ? 'Masquer les détails' : 'Détails'}
          </Anchor>
        )}
      </Group>
      {hasData && (
        <Collapse expanded={open}>
          <Code block mt={4} style={{ whiteSpace: 'pre-wrap', maxWidth: 520 }}>
            {JSON.stringify(e.data, null, 2)}
          </Code>
        </Collapse>
      )}
    </div>
  );
}
