import { Alert, Anchor, Card, Code, Collapse, Group, SimpleGrid, Stack, Table, Text, Title } from '@mantine/core';
import { IconArrowsExchange, IconCoins, IconHistory, IconInfoCircle, IconSeeding, IconWallet } from '@tabler/icons-react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import type { AdminAuditEntry, AdminAuditPage, AdminOrgFinances, AdminOrgOverview, AdminOrgPayment, OrgCurrency, PaymentStatus } from '@/api/admin';
import { useOrganizationDocuments } from '@/api/admin';
import { api } from '@/api/client';
import type { AdminOrganizationDetail } from '@/api/types';
import { CommentModeration } from '@/components/CommentModeration';
import { DataTable, type DataTableColumn, FilterChips, useTableState } from '@/components/DataTable';
import { StatusBadge } from '@/components/StatusBadge';
import { UserAvatar } from '@/components/UserAvatar';
import { auditTargetLink, describeAudit } from '@/utils/adminLabels';
import { formatDateTime, formatMoney, formatNumber, formatShortDate, fullName } from '@/utils/format';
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

const PAYMENT_FILTERS = { status: '' };

/** Semences et finances : synthèse, portefeuilles des branches et liste des semences. */
export function FinancesTab({ orgId, overview }: { orgId: string; overview: AdminOrgOverview | undefined }) {
  const table = useTableState({ prefix: 'f_', defaultFilters: PAYMENT_FILTERS });
  const query = useQuery({
    queryKey: ['admin', 'organizations', orgId, 'finances', table.filters, table.page, table.limit],
    queryFn: () =>
      api.get<AdminOrgFinances>(`/admin/organizations/${orgId}/finances`, {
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
  const balance = s?.wallets.reduce((n, w) => n + w.balance, 0) ?? 0;
  const available = s?.wallets.reduce((n, w) => n + w.available, 0) ?? 0;

  const columns: DataTableColumn<AdminOrgPayment>[] = [
    {
      key: 'amount',
      header: 'Montant',
      card: 'title',
      value: (p) => p.amount,
      render: (p) => (
        <Text fw={600} size="sm" style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
          {money(p.amount, p.currencyCode)}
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
      visibleFrom: 'md',
      value: (p) => p.teaching?.title ?? null,
      render: (p) =>
        p.teaching ? (
          <Anchor component={Link} to={`/admin/teachings?open=${p.teaching.id}`} size="sm" lineClamp={1} maw={260}>
            {p.teaching.title}
          </Anchor>
        ) : (
          '—'
        ),
    },
    { key: 'branch', header: 'Branche', visibleFrom: 'lg', value: (p) => p.branch.name },
    { key: 'method', header: 'Moyen', visibleFrom: 'xl', value: (p) => p.paymentMethod?.name ?? null },
    {
      key: 'status',
      header: 'Statut',
      value: (p) => paymentStatusLabels[p.status].label,
      render: (p) => <StatusBadge value={paymentStatusLabels[p.status]} dot />,
    },
    { key: 'date', header: 'Date', visibleFrom: 'sm', value: (p) => p.paidAt ?? p.createdAt, render: (p) => formatShortDate(p.paidAt ?? p.createdAt) },
    { key: 'reference', header: 'Référence', card: 'hidden', visibleFrom: 'xl', value: (p) => p.reference, render: (p) => <Text size="xs" ff="monospace">{p.reference}</Text> },
  ];

  return (
    <Stack gap="lg">
      <SimpleGrid cols={{ base: 1, xs: 2, lg: 4 }}>
        {!overview || !s ? (
          Array.from({ length: 4 }, (_, i) => <KpiTileSkeleton key={i} />)
        ) : (
          <>
            <KpiTile
              label="Semences reçues"
              icon={IconSeeding}
              color="teal"
              value={money(overview.seeds.amount)}
              caption={`${formatNumber(overview.seeds.count)} semence(s) depuis toujours`}
            />
            <KpiTile
              label="Ces 30 derniers jours"
              icon={IconCoins}
              color="teal"
              value={money(overview.seeds.amountRecent)}
              caption={`${formatNumber(overview.seeds.countRecent)} semence(s)${overview.seeds.lastAt ? ` · dernière ${formatShortDate(overview.seeds.lastAt)}` : ''}`}
            />
            <KpiTile
              label="Solde des portefeuilles"
              icon={IconWallet}
              value={money(balance)}
              caption={s.wallets.length ? `dont ${money(available)} disponible(s) au retrait` : 'Aucun portefeuille ouvert'}
            />
            <KpiTile
              label="Retraits en cours"
              icon={IconArrowsExchange}
              value={formatNumber(s.withdrawals.pendingCount)}
              caption={
                s.withdrawals.pendingCount
                  ? `${money(s.withdrawals.pendingAmount)} à verser · ${money(s.withdrawals.paidAmount)} déjà versé(s)`
                  : `${money(s.withdrawals.paidAmount)} déjà versé(s)`
              }
            />
          </>
        )}
      </SimpleGrid>

      <Group justify="flex-end">
        <Anchor component={Link} to={`/admin/withdrawals?organizationId=${orgId}`} size="sm">
          Voir les demandes de retrait de ce ministère
        </Anchor>
      </Group>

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
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {s.wallets.map((w) => (
                  <Table.Tr key={w.branchId}>
                    <Table.Td>{w.branchName}</Table.Td>
                    <Table.Td ta="right">{money(w.balance, w.currencyCode)}</Table.Td>
                    <Table.Td ta="right">{money(w.available, w.currencyCode)}</Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        </Card>
      )}

      <div>
        <Group mb="md" justify="space-between" wrap="wrap">
          <Title order={4}>Semences</Title>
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
        <DataTable
          columns={columns}
          data={query.data?.items}
          total={query.data?.total}
          rowKey={(p) => p.id}
          unit={['semence', 'semences']}
          state={table}
          loading={query.isLoading}
          fetching={query.isFetching}
          error={query.error}
          onRetry={() => void query.refetch()}
          empty={{
            icon: IconSeeding,
            title: table.isFiltered ? 'Aucune semence avec ce statut' : 'Aucune semence reçue pour l’instant',
            description: table.isFiltered ? 'Choisissez un autre statut.' : 'Les semences des fidèles apparaîtront ici dès les premiers dons.',
          }}
          exportName="semences"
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
