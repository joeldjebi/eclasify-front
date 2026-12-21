import {
  Alert,
  Button,
  Select,
  SimpleGrid,
  Stack,
  Tabs,
  Text,
  TextInput,
  Tooltip,
} from "@mantine/core";
import { modals } from "@mantine/modals";
import {
  IconArrowsExchange,
  IconCash,
  IconCoins,
  IconWallet,
  IconX,
} from "@tabler/icons-react";
import { IconHandHeart } from "@/components/IconHandHeart";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Navigate, useSearchParams } from "react-router";
import { api } from "@/api/client";
import { useMyOrganizations } from "@/api/hooks";
import {
  type OrgSeedRow,
  type OrgWithdrawal,
  type WithdrawalStatus,
  eligibleBranches,
  orgMoneyKey,
  useOrgBalances,
  useOrgSeedHistory,
  useOrgWithdrawals,
  withdrawalColor,
} from "@/api/withdrawals";
import {
  DataTable,
  type DataTableColumn,
  FilterSelect,
  useTableState,
} from "@/components/DataTable";
import { LoadingState } from "@/components/LoadingState";
import { PageHeader } from "@/components/PageHeader";
import { StatCard } from "@/components/StatCard";
import { StatusBadge } from "@/components/StatusBadge";
import { useT } from "@/i18n";
import { useOrg } from "@/layouts/OrgContext";
import { formatDateTime, formatMoney } from "@/utils/format";
import { notifyError, notifySuccess } from "@/utils/notify";
import { WithdrawalModal } from "./seeds/WithdrawalModal";

const FINANCE_ROLES = ["ORG_ADMIN", "BRANCH_ADMIN", "TREASURER"];
const SEED_FILTERS = { from: "", to: "" };
const WITHDRAWAL_FILTERS = { status: "", from: "", to: "" };
const STATUSES: WithdrawalStatus[] = [
  "REQUESTED",
  "APPROVED",
  "PROCESSING",
  "PAID",
  "REJECTED",
  "FAILED",
  "CANCELLED",
];

/** Dons reçus, solde retirable par branche et demandes de retrait (rôles finance). */
export function SeedsPage() {
  const { org } = useOrg();
  const { t } = useT();
  const mine = useMyOrganizations();
  const roles = mine.data?.find((m) => m.id === org.id)?.roles ?? [];
  const allowed = roles.some((r) => FINANCE_ROLES.includes(r.role));
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "withdrawals" ? "withdrawals" : "seeds";
  const [branchId, setBranchId] = useState<string>("");
  const [requesting, setRequesting] = useState(false);
  const queryClient = useQueryClient();

  const balances = useOrgBalances(org.id, allowed);
  const seedTable = useTableState({
    prefix: "s_",
    defaultFilters: SEED_FILTERS,
    defaultSort: { key: "createdAt", direction: "desc" },
  });
  const wdTable = useTableState({
    prefix: "w_",
    defaultFilters: WITHDRAWAL_FILTERS,
    defaultSort: { key: "createdAt", direction: "desc" },
  });

  const seeds = useOrgSeedHistory(
    org.id,
    {
      page: seedTable.page,
      limit: seedTable.limit,
      q: seedTable.debouncedSearch,
      from: seedTable.filters.from,
      to: seedTable.filters.to,
      branchId,
      ...(seedTable.sort
        ? { sort: seedTable.sort.key, order: seedTable.sort.direction }
        : {}),
    },
    allowed && tab === "seeds",
  );
  const withdrawals = useOrgWithdrawals(
    org.id,
    {
      page: wdTable.page,
      limit: wdTable.limit,
      status: wdTable.filters.status as WithdrawalStatus | "",
      from: wdTable.filters.from,
      to: wdTable.filters.to,
      branchId,
      ...(wdTable.sort
        ? { sort: wdTable.sort.key, order: wdTable.sort.direction }
        : {}),
    },
    allowed && tab === "withdrawals",
  );

  const cancel = useMutation({
    mutationFn: (id: string) =>
      api.post(`/organizations/${org.id}/withdrawals/${id}/cancel`),
    onSuccess: async () => {
      notifySuccess(t("seeds.cancelConfirm.done"));
      await queryClient.invalidateQueries({ queryKey: orgMoneyKey(org.id) });
    },
    onError: notifyError,
  });

  if (mine.isLoading) return <LoadingState />;
  if (!allowed) return <Navigate to={`/o/${org.id}`} replace />;

  const b = balances.data;
  const money = (n: number) => (b ? formatMoney(n, b) : "—");
  // Symbole du pays (FCFA) plutôt que le code ISO (XOF) dans les tableaux
  const amountIn = (n: number, code: string) => formatMoney(n, b ?? code);
  const selected = b?.branches.find((x) => x.branchId === branchId);
  const totals = selected
    ? {
        available: selected.available,
        reserved: selected.reserved,
        receivedNet: selected.receivedNet,
      }
    : b?.totals;

  // Raison pour laquelle on ne peut pas demander de retrait (null : possible)
  let blocked: string | null = null;
  if (b) {
    const scope = selected ? [selected] : b.branches;
    const candidates = eligibleBranches(b).filter((x) =>
      scope.some((s) => s.branchId === x.branchId),
    );
    if (!b.verified) blocked = t("seeds.blocked.notVerified");
    else if (candidates.length === 0) {
      if (
        scope.some((x) => x.hasActiveWithdrawal) &&
        scope.every((x) => x.hasActiveWithdrawal || x.available <= 0)
      )
        blocked = t("seeds.blocked.active");
      else if (
        b.minWithdrawalAmount !== null &&
        scope.some((x) => x.available > 0)
      )
        blocked = t("seeds.blocked.belowMin", {
          min: money(b.minWithdrawalAmount),
        });
      else blocked = t("seeds.blocked.noBalance");
    }
  }

  const confirmCancel = (w: OrgWithdrawal) =>
    modals.openConfirmModal({
      title: t("seeds.cancelConfirm.title"),
      children: (
        <Text size="sm">
          {t("seeds.cancelConfirm.text", {
            amount: amountIn(w.amount, w.currencyCode),
          })}
        </Text>
      ),
      centered: true,
      labels: {
        confirm: t("seeds.cancelConfirm.confirm"),
        cancel: t("seeds.cancelConfirm.keep"),
      },
      confirmProps: { color: "red" },
      onConfirm: () => cancel.mutate(w.id),
    });

  const statusBadge = (s: WithdrawalStatus) => ({
    label: t(`seeds.status.${s}`),
    color: withdrawalColor[s],
  });
  const branchOptions = (b?.branches ?? []).map((x) => ({
    value: x.branchId,
    label: x.branchName,
  }));
  const multiBranch = (b?.branches.length ?? 0) > 1;

  const seedColumns: DataTableColumn<OrgSeedRow>[] = [
    {
      key: "createdAt",
      header: t("seeds.seedsTable.date"),
      sortable: true,
      width: 150,
      card: "subtitle",
      value: (s) => s.paidAt,
      render: (s) => <Text size="sm">{formatDateTime(s.paidAt)}</Text>,
    },
    {
      key: "payer",
      header: t("seeds.seedsTable.payer"),
      card: "title",
      value: (s) => s.payer ?? t("seeds.seedsTable.anonymous"),
    },
    {
      key: "amount",
      header: t("seeds.seedsTable.amount"),
      sortable: true,
      numeric: true,
      value: (s) => s.amount,
      render: (s) => (
        <Text size="sm" ta="right">
          {amountIn(s.amount, s.currencyCode)}
        </Text>
      ),
    },
    {
      key: "commission",
      header: t("seeds.seedsTable.commission"),
      numeric: true,
      visibleFrom: "md",
      value: (s) => s.commission,
      render: (s) => (
        <Text size="sm" ta="right" c="dimmed">
          {s.commission === 0 && s.feeBearer === "PAYER"
            ? t("seeds.seedsTable.feePaidByPayer")
            : amountIn(s.commission, s.currencyCode)}
        </Text>
      ),
    },
    {
      key: "net",
      header: t("seeds.seedsTable.net"),
      sortable: true,
      numeric: true,
      value: (s) => s.net,
      render: (s) => (
        <Text size="sm" fw={600} ta="right">
          {amountIn(s.net, s.currencyCode)}
        </Text>
      ),
    },
    {
      key: "branch",
      header: t("seeds.seedsTable.branch"),
      visibleFrom: "lg",
      value: (s) => s.branch,
    },
    {
      key: "target",
      header: t("seeds.seedsTable.target"),
      visibleFrom: "sm",
      value: (s) => s.target ?? t("seeds.seedsTable.direct"),
      render: (s) => (
        <Text
          size="sm"
          lineClamp={1}
          maw={240}
          c={s.target ? undefined : "dimmed"}
        >
          {s.target ?? t("seeds.seedsTable.direct")}
        </Text>
      ),
    },
    {
      key: "reference",
      header: t("seeds.seedsTable.reference"),
      exportOnly: true,
      value: (s) => s.reference,
    },
  ];

  const wdColumns: DataTableColumn<OrgWithdrawal>[] = [
    {
      key: "createdAt",
      header: t("seeds.withdrawalsTable.date"),
      sortable: true,
      width: 150,
      card: "subtitle",
      value: (w) => w.createdAt,
      render: (w) => <Text size="sm">{formatDateTime(w.createdAt)}</Text>,
    },
    {
      key: "branch",
      header: t("seeds.withdrawalsTable.branch"),
      visibleFrom: "md",
      value: (w) => w.branch ?? "",
    },
    {
      key: "amount",
      header: t("seeds.withdrawalsTable.amount"),
      sortable: true,
      numeric: true,
      card: "title",
      value: (w) => w.amount,
      render: (w) => (
        <Text size="sm" fw={600} ta="right">
          {amountIn(w.amount, w.currencyCode)}
        </Text>
      ),
    },
    {
      key: "feeAmount",
      header: t("seeds.withdrawalsTable.fee"),
      visibleFrom: "lg",
      numeric: true,
      value: (w) => w.feeAmount,
      render: (w) => (
        <Text size="sm" ta="right" c={w.feeAmount > 0 ? undefined : "dimmed"}>
          {w.feeAmount > 0 ? amountIn(w.feeAmount, w.currencyCode) : "—"}
        </Text>
      ),
    },
    {
      key: "netAmount",
      header: t("seeds.withdrawalsTable.net"),
      visibleFrom: "md",
      numeric: true,
      value: (w) => w.netAmount,
      render: (w) => (
        <Text size="sm" ta="right">
          {amountIn(w.netAmount, w.currencyCode)}
        </Text>
      ),
    },
    {
      key: "destination",
      header: t("seeds.withdrawalsTable.destination"),
      visibleFrom: "sm",
      value: (w) =>
        `${t(`seeds.method.${w.method}`)} · ${w.provider ?? ""} ${w.destination}`.trim(),
      render: (w) => (
        <Stack gap={0}>
          <Text size="sm">
            {w.provider ?? t(`seeds.method.${w.method}`)}{" "}
            <Text span ff="monospace" size="xs" c="dimmed">
              {w.destination}
            </Text>
          </Text>
          <Text size="xs" c="dimmed">
            {w.holderName}
          </Text>
        </Stack>
      ),
    },
    {
      key: "status",
      header: t("seeds.withdrawalsTable.status"),
      sortable: true,
      width: 170,
      value: (w) => t(`seeds.status.${w.status}`),
      render: (w) => <StatusBadge value={statusBadge(w.status)} dot />,
    },
    {
      key: "reason",
      header: t("seeds.withdrawalsTable.reason"),
      visibleFrom: "lg",
      value: (w) => w.reason ?? "",
      render: (w) => (
        <Text size="sm" lineClamp={2} maw={240} c="dimmed">
          {w.reason ?? "—"}
        </Text>
      ),
    },
    {
      key: "providerReference",
      header: t("seeds.withdrawalsTable.reference"),
      visibleFrom: "xl",
      value: (w) => w.providerReference ?? "",
      render: (w) =>
        w.providerReference ? (
          <Text size="xs" ff="monospace">
            {w.providerReference}
          </Text>
        ) : (
          "—"
        ),
    },
  ];

  const dateFilters = (
    table: Pick<typeof seedTable, "filters" | "setFilter" | "setFilters">,
  ) => (
    <>
      <TextInput
        type="date"
        aria-label={t("seeds.dates.from")}
        value={table.filters.from}
        onChange={(e) => table.setFilter("from", e.currentTarget.value)}
        w={{ base: "100%", xs: 150 }}
      />
      <TextInput
        type="date"
        aria-label={t("seeds.dates.to")}
        value={table.filters.to}
        onChange={(e) => table.setFilter("to", e.currentTarget.value)}
        w={{ base: "100%", xs: 150 }}
      />
      {(table.filters.from || table.filters.to) && (
        <Button
          variant="subtle"
          size="xs"
          leftSection={<IconX size={14} />}
          onClick={() => table.setFilters({ from: "", to: "" })}
        >
          {t("seeds.dates.all")}
        </Button>
      )}
    </>
  );

  const requestButton = (
    <Tooltip label={blocked} disabled={!blocked} multiline maw={320} withArrow>
      <span>
        <Button
          leftSection={<IconCash size={18} />}
          disabled={!b || Boolean(blocked)}
          onClick={() => setRequesting(true)}
        >
          {t("seeds.requestWithdrawal")}
        </Button>
      </span>
    </Tooltip>
  );

  return (
    <>
      <PageHeader
        title={t("seeds.title")}
        description={t("seeds.description")}
        actions={requestButton}
      />
      <Stack gap="lg">
        {multiBranch && (
          <Select
            label={t("seeds.branchLabel")}
            w={{ base: "100%", xs: 300 }}
            data={[
              { value: "", label: t("seeds.allBranches") },
              ...branchOptions,
            ]}
            value={branchId}
            onChange={(v) => setBranchId(v ?? "")}
            allowDeselect={false}
          />
        )}
        {blocked && (
          <Alert
            color={b && !b.verified ? "orange" : "blue"}
            variant="light"
            radius="lg"
          >
            {blocked}
          </Alert>
        )}
        <SimpleGrid cols={{ base: 1, sm: 3 }}>
          <StatCard
            label={t("seeds.cards.available")}
            icon={IconWallet}
            value={totals ? money(totals.available) : "—"}
            caption={t("seeds.cards.availableHint")}
          />
          <StatCard
            label={t("seeds.cards.reserved")}
            icon={IconArrowsExchange}
            value={totals ? money(totals.reserved) : "—"}
            caption={t("seeds.cards.reservedHint")}
          />
          <StatCard
            label={t("seeds.cards.received")}
            icon={IconCoins}
            value={totals ? money(totals.receivedNet) : "—"}
            caption={t("seeds.cards.receivedHint")}
          />
        </SimpleGrid>

        <Tabs
          value={tab}
          onChange={(v) =>
            setParams(
              (p) => {
                if (v === "withdrawals") p.set("tab", "withdrawals");
                else p.delete("tab");
                return p;
              },
              { replace: true },
            )
          }
        >
          <Tabs.List mb="md">
            <Tabs.Tab value="seeds" leftSection={<IconHandHeart size={16} />}>
              {t("seeds.tabs.seeds")}
            </Tabs.Tab>
            <Tabs.Tab value="withdrawals" leftSection={<IconCash size={16} />}>
              {t("seeds.tabs.withdrawals")}
            </Tabs.Tab>
          </Tabs.List>

          <Tabs.Panel value="seeds">
            <DataTable
              columns={seedColumns}
              data={seeds.data?.items}
              total={seeds.data?.total}
              rowKey={(s) => s.id}
              unit={[
                t("seeds.seedsTable.unitOne"),
                t("seeds.seedsTable.unitOther"),
              ]}
              state={seedTable}
              loading={seeds.isLoading}
              fetching={seeds.isFetching}
              error={seeds.error}
              onRetry={() => void seeds.refetch()}
              search={{ placeholder: t("seeds.seedsTable.search") }}
              filters={dateFilters(seedTable)}
              empty={{
                icon: IconHandHeart,
                title: t("seeds.seedsTable.emptyTitle"),
                description:
                  seedTable.isFiltered || branchId
                    ? t("seeds.seedsTable.emptyFiltered")
                    : t("seeds.seedsTable.emptyDescription"),
              }}
              exportName={t("seeds.seedsTable.exportName")}
              toolbar
            />
          </Tabs.Panel>

          <Tabs.Panel value="withdrawals">
            <DataTable
              columns={wdColumns}
              data={withdrawals.data?.items}
              total={withdrawals.data?.total}
              rowKey={(w) => w.id}
              unit={[
                t("seeds.withdrawalsTable.unitOne"),
                t("seeds.withdrawalsTable.unitOther"),
              ]}
              state={wdTable}
              loading={withdrawals.isLoading}
              fetching={withdrawals.isFetching}
              error={withdrawals.error}
              onRetry={() => void withdrawals.refetch()}
              filters={
                <>
                  <FilterSelect
                    label={t("seeds.withdrawalsTable.allStatuses")}
                    value={wdTable.filters.status}
                    onChange={(v) => wdTable.setFilter("status", v)}
                    data={STATUSES.map((s) => ({
                      value: s,
                      label: t(`seeds.status.${s}`),
                    }))}
                    w={190}
                  />
                  {dateFilters(wdTable)}
                </>
              }
              rowActions={(w) => [
                {
                  label: t("seeds.withdrawalsTable.cancel"),
                  icon: IconX,
                  color: "red",
                  hidden: w.status !== "REQUESTED",
                  disabled: cancel.isPending,
                  onClick: () => confirmCancel(w),
                },
              ]}
              empty={{
                icon: IconCash,
                title: t("seeds.withdrawalsTable.emptyTitle"),
                description:
                  wdTable.isFiltered || branchId
                    ? t("seeds.withdrawalsTable.emptyFiltered")
                    : t("seeds.withdrawalsTable.emptyDescription"),
              }}
              exportName={t("seeds.withdrawalsTable.exportName")}
              toolbar
            />
          </Tabs.Panel>
        </Tabs>
      </Stack>
      {b && requesting && (
        <WithdrawalModal
          orgId={org.id}
          balances={b}
          initialBranchId={branchId || null}
          onClose={() => setRequesting(false)}
        />
      )}
    </>
  );
}
