import { Alert, Button, Group, Stack, Text, TextInput } from "@mantine/core";
import { IconCash, IconEye, IconX } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router";
import { api } from "@/api/client";
import type { Country } from "@/api/types";
import {
  type AdminWithdrawal,
  type WithdrawalStatus,
  useAdminWithdrawals,
  usePendingWithdrawals,
} from "@/api/withdrawals";
import {
  DataTable,
  type DataTableColumn,
  FilterSelect,
  useTableState,
} from "@/components/DataTable";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDateTime, formatMoney } from "@/utils/format";
import { payoutMethodLabels, withdrawalStatus } from "./withdrawals/constants";
import { WithdrawalDrawer } from "./withdrawals/WithdrawalDrawer";

const DEFAULT_FILTERS = {
  status: "",
  organizationId: "",
  owner: "",
  country: "",
  from: "",
  to: "",
};

const STATUS_OPTIONS = (
  Object.keys(withdrawalStatus) as WithdrawalStatus[]
).map((s) => ({ value: s, label: withdrawalStatus[s].label }));

/** Retraits : demandes des ministères, à examiner puis à verser manuellement. */
export function AdminWithdrawalsPage() {
  const table = useTableState({
    defaultFilters: DEFAULT_FILTERS,
    defaultSort: null,
  });
  const f = table.filters;
  const [params, setParams] = useSearchParams();
  const open = params.get("open");
  const setOpen = (id: string | null) =>
    setParams(
      (p) => {
        if (id) p.set("open", id);
        else p.delete("open");
        return p;
      },
      { replace: true },
    );

  const pending = usePendingWithdrawals();
  const list = useAdminWithdrawals({
    page: table.page,
    limit: table.limit,
    status: f.status as WithdrawalStatus | "",
    organizationId: f.organizationId,
    owner: f.owner as "BRANCH" | "INTERCESSOR" | "",
    country: f.country,
    from: f.from,
    to: f.to,
    q: table.debouncedSearch,
    ...(table.sort
      ? { sort: table.sort.key, order: table.sort.direction }
      : {}),
  });

  const countries = useQuery({
    queryKey: ["admin", "countries"],
    queryFn: () => api.get<Country[]>("/admin/countries"),
    staleTime: 5 * 60_000,
  });
  const countryOptions = (countries.data ?? []).map((c) => ({
    value: c.iso2,
    label: c.name,
  }));

  const columns: DataTableColumn<AdminWithdrawal>[] = [
    {
      key: "createdAt",
      header: "Demandé le",
      sortable: true,
      width: 150,
      card: "subtitle",
      value: (w) => w.createdAt,
      render: (w) => <Text size="sm">{formatDateTime(w.createdAt)}</Text>,
    },
    {
      key: "organization",
      header: "Bénéficiaire",
      sortable: true,
      card: "title",
      value: (w) =>
        w.intercessor ? `Intercesseur ${w.intercessor.displayName}` : (w.organization?.name ?? ""),
      render: (w) =>
        w.intercessor ? (
          <Stack gap={0} style={{ minWidth: 0 }}>
            <Text size="sm" fw={600} lineClamp={1}>
              Intercesseur {w.intercessor.displayName}
            </Text>
            <Text size="xs" c="dimmed" lineClamp={1}>
              {w.holderName}
            </Text>
          </Stack>
        ) : (
          <Stack gap={0} style={{ minWidth: 0 }}>
            <Text size="sm" fw={600} lineClamp={1}>
              {w.organization?.name ?? "—"}
            </Text>
            <Text size="xs" c="dimmed" lineClamp={1}>
              {w.branch?.name ?? ""}
              {w.organization ? ` · ${w.organization.country.name}` : ""}
            </Text>
          </Stack>
        ),
    },
    {
      key: "branch",
      header: "Branche",
      exportOnly: true,
      value: (w) => w.branch?.name ?? "",
    },
    {
      key: "country",
      header: "Pays",
      exportOnly: true,
      value: (w) =>
        w.organization?.country.name ??
        (typeof w.intercessor?.country === "string"
          ? w.intercessor.country
          : (w.intercessor?.country.name ?? "")),
    },
    {
      key: "amount",
      header: "Montant",
      sortable: true,
      numeric: true,
      value: (w) => w.amount,
      render: (w) => (
        <Text size="sm" fw={600} ta="right">
          {formatMoney(w.amount, w.currencyCode)}
        </Text>
      ),
    },
    {
      key: "feeAmount",
      header: "Frais de retrait",
      visibleFrom: "lg",
      numeric: true,
      value: (w) => w.feeAmount,
      render: (w) => (
        <Text size="sm" ta="right" c={w.feeAmount > 0 ? undefined : "dimmed"}>
          {w.feeAmount > 0 ? formatMoney(w.feeAmount, w.currencyCode) : "—"}
        </Text>
      ),
    },
    {
      key: "netAmount",
      header: "À verser",
      numeric: true,
      value: (w) => w.netAmount,
      render: (w) => (
        <Text size="sm" fw={600} ta="right">
          {formatMoney(w.netAmount, w.currencyCode)}
        </Text>
      ),
    },
    {
      key: "method",
      header: "Versement",
      visibleFrom: "md",
      value: (w) =>
        `${payoutMethodLabels[w.method]}${w.provider ? ` — ${w.provider}` : ""}`,
      render: (w) => (
        <Stack gap={0}>
          <Text size="sm">{payoutMethodLabels[w.method]}</Text>
          <Text size="xs" c="dimmed">
            {w.provider} · {w.holderName}
          </Text>
        </Stack>
      ),
    },
    {
      key: "destination",
      header: "Destination",
      exportOnly: true,
      value: (w) => w.destination,
    },
    {
      key: "status",
      header: "Statut",
      sortable: true,
      width: 160,
      value: (w) => withdrawalStatus[w.status].label,
      render: (w) => <StatusBadge value={withdrawalStatus[w.status]} dot />,
    },
    {
      key: "reason",
      header: "Motif",
      exportOnly: true,
      value: (w) => w.reason ?? "",
    },
    {
      key: "providerReference",
      header: "Référence",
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

  const dated = Boolean(f.from || f.to);
  const toTreat = pending.data?.count ?? 0;

  return (
    <>
      <PageHeader
        title="Retraits"
        description="Demandes de retrait des ministères. Vous versez la somme vous-même (Mobile Money ou virement), puis vous la marquez comme payée avec la référence du transfert."
      />
      {toTreat > 0 && (
        <Alert color="yellow" variant="light" mb="md" radius="lg">
          {pending.data?.requested ?? 0} demande(s) à examiner et{" "}
          {pending.data?.approved ?? 0} approuvée(s) à payer.
        </Alert>
      )}
      <DataTable
        columns={columns}
        data={list.data?.items}
        total={list.data?.total}
        rowKey={(w) => w.id}
        rowLabel={(w) => w.intercessor?.displayName ?? w.organization?.name ?? "Retrait"}
        unit={["demande", "demandes"]}
        state={table}
        loading={list.isLoading}
        fetching={list.isFetching}
        error={list.error}
        onRetry={() => void list.refetch()}
        search={{ placeholder: "Ministère, intercesseur, titulaire, référence…" }}
        filters={
          <>
            <FilterSelect
              label="Ministères et intercesseurs"
              value={f.owner}
              onChange={(v) => table.setFilter("owner", v)}
              data={[
                { value: "BRANCH", label: "Ministères" },
                { value: "INTERCESSOR", label: "Intercesseurs" },
              ]}
              w={210}
            />
            <FilterSelect
              label="Tous les statuts"
              value={f.status}
              onChange={(v) => table.setFilter("status", v)}
              data={STATUS_OPTIONS}
              w={180}
            />
            <FilterSelect
              label="Tous les pays"
              value={f.country}
              onChange={(v) => table.setFilter("country", v)}
              data={countryOptions}
              w={170}
            />
            <TextInput
              type="date"
              aria-label="Du"
              value={f.from}
              onChange={(e) => table.setFilter("from", e.currentTarget.value)}
              w={{ base: "100%", xs: 150 }}
            />
            <TextInput
              type="date"
              aria-label="Au"
              value={f.to}
              onChange={(e) => table.setFilter("to", e.currentTarget.value)}
              w={{ base: "100%", xs: 150 }}
            />
            {dated && (
              <Button
                variant="subtle"
                size="xs"
                leftSection={<IconX size={14} />}
                onClick={() => table.setFilters({ from: "", to: "" })}
              >
                Toutes les dates
              </Button>
            )}
            {f.organizationId && (
              <Group gap={4}>
                <Button
                  variant="light"
                  size="xs"
                  rightSection={<IconX size={14} />}
                  onClick={() => table.setFilter("organizationId", "")}
                >
                  Un seul ministère
                </Button>
              </Group>
            )}
          </>
        }
        onRowClick={(w) => setOpen(w.id)}
        rowActions={(w) => [
          {
            label: "Voir le détail",
            icon: IconEye,
            onClick: () => setOpen(w.id),
          },
        ]}
        empty={{
          icon: IconCash,
          title: table.isFiltered
            ? "Aucune demande"
            : "Aucune demande de retrait pour le moment",
          description: table.isFiltered
            ? "Aucune demande ne correspond à ces filtres."
            : "Les demandes des ministères apparaîtront ici.",
        }}
        exportName="retraits"
        toolbar
      />
      <WithdrawalDrawer
        id={open}
        onClose={() => setOpen(null)}
        onOpen={setOpen}
      />
    </>
  );
}
