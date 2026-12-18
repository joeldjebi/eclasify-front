import { Avatar, Badge, Group, Stack, Tabs, Text } from "@mantine/core";
import { IconEye, IconHeartHandshake, IconShieldOff } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router";
import { api } from "@/api/client";
import {
  type AdminIntercessor,
  type IntercessorStatus,
  type AdminPrayerPenalty,
  intercessorStatus,
  useAdminIntercessors,
  useAdminPrayerPenalties,
} from "@/api/intercessors";
import { type AdminPrayerStats, PRAYER_KEY } from "@/api/prayer";
import type { Country } from "@/api/types";
import {
  DataTable,
  type DataTableColumn,
  FilterChips,
  FilterSelect,
  useTableState,
} from "@/components/DataTable";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDate, formatDateTime, fullName } from "@/utils/format";
import { IntercessorDrawer } from "./intercessors/IntercessorDrawer";

const DEFAULT_FILTERS = { status: "PENDING", country: "" };
const STATUSES = Object.keys(intercessorStatus) as IntercessorStatus[];

/** Sanctions actives : fidèles bloqués après avoir supprimé un sujet que des intercesseurs portaient. */
function PenaltiesTable() {
  const table = useTableState({ prefix: "pen_" });
  const list = useAdminPrayerPenalties({ page: table.page, limit: table.limit });
  const columns: DataTableColumn<AdminPrayerPenalty>[] = [
    {
      key: "user",
      header: "Fidèle",
      card: "title",
      value: (p) => fullName(p.user),
      render: (p) => <Text size="sm" fw={600}>{fullName(p.user)}</Text>,
    },
    {
      key: "phone",
      header: "Téléphone",
      value: (p) => p.user.phone ?? "",
      render: (p) => <Text size="sm">{p.user.phone ?? "—"}</Text>,
    },
    {
      key: "reason",
      header: "Motif",
      value: (p) => p.reason,
      render: (p) => <Text size="sm" lineClamp={2}>{p.reason}</Text>,
    },
    {
      key: "until",
      header: "Jusqu’au",
      card: "subtitle",
      value: (p) => p.until,
      render: (p) => <Text size="sm">{formatDate(p.until)}</Text>,
    },
    {
      key: "createdAt",
      header: "Date",
      value: (p) => p.createdAt,
      render: (p) => <Text size="sm">{formatDateTime(p.createdAt)}</Text>,
    },
  ];
  return (
    <DataTable
      columns={columns}
      data={list.data?.items}
      total={list.data?.total}
      rowKey={(p) => p.id}
      rowLabel={(p) => fullName(p.user)}
      unit={["sanction", "sanctions"]}
      state={table}
      loading={list.isLoading}
      fetching={list.isFetching}
      error={list.error}
      onRetry={() => void list.refetch()}
      empty={{
        icon: IconShieldOff,
        title: "Aucune sanction active",
        description: "Les fidèles bloqués après suppression d’un sujet porté apparaîtront ici.",
      }}
      exportName="sanctions-priere"
    />
  );
}

/** Intercesseurs : profils à valider, puis à suspendre ou réactiver. Jamais le texte des demandes. */
export function AdminIntercessorsPage() {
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

  const list = useAdminIntercessors({
    page: table.page,
    limit: table.limit,
    status: f.status === "ALL" ? "" : (f.status as IntercessorStatus),
    country: f.country,
    q: table.debouncedSearch,
    ...(table.sort
      ? { sort: table.sort.key, order: table.sort.direction }
      : {}),
  });

  const stats = useQuery({
    queryKey: [PRAYER_KEY, "admin-stats"],
    queryFn: () => api.get<AdminPrayerStats>("/admin/prayer/stats"),
  });
  const counts = stats.data?.intercessors;

  const countries = useQuery({
    queryKey: ["admin", "countries"],
    queryFn: () => api.get<Country[]>("/admin/countries"),
    staleTime: 5 * 60_000,
  });
  const countryOptions = (countries.data ?? []).map((c) => ({
    value: c.iso2,
    label: c.name,
  }));

  const columns: DataTableColumn<AdminIntercessor>[] = [
    {
      key: "displayName",
      header: "Intercesseur",
      sortable: true,
      card: "title",
      value: (i) => i.displayName,
      render: (i) => (
        <Group gap="sm" wrap="nowrap">
          <Avatar src={i.photoUrl} size={34} radius="xl" alt={i.displayName}>
            {i.displayName.slice(0, 1).toUpperCase()}
          </Avatar>
          <Text size="sm" fw={600} lineClamp={1}>
            {i.displayName}
          </Text>
        </Group>
      ),
    },
    {
      key: "user",
      header: "Utilisateur",
      value: (i) => `${fullName(i.user)}${i.user.phone ? ` ${i.user.phone}` : ""}`,
      render: (i) => (
        <Stack gap={0} style={{ minWidth: 0 }}>
          <Text size="sm" lineClamp={1}>
            {fullName(i.user)}
          </Text>
          <Text size="xs" c="dimmed" lineClamp={1}>
            {i.user.phone ?? i.user.email ?? ""}
          </Text>
        </Stack>
      ),
    },
    {
      key: "country",
      header: "Pays",
      visibleFrom: "md",
      value: (i) => i.country.name,
      render: (i) => <Text size="sm">{i.country.name}</Text>,
    },
    {
      key: "organization",
      header: "Église déclarée",
      visibleFrom: "lg",
      value: (i) => i.organization?.name ?? "",
      render: (i) => (
        <Text size="sm" lineClamp={1}>
          {i.organization?.name ?? "—"}
        </Text>
      ),
    },
    {
      key: "status",
      header: "Statut",
      width: 140,
      card: "subtitle",
      value: (i) => intercessorStatus[i.status].label,
      render: (i) => <StatusBadge value={intercessorStatus[i.status]} dot />,
    },
    {
      key: "activeCommitments",
      header: "Engagements actifs",
      numeric: true,
      value: (i) => i.activeCommitments,
      render: (i) => (
        <Text size="sm" ta="right">
          {i.activeCommitments}
        </Text>
      ),
    },
    {
      key: "reportsCount",
      header: "Signalements",
      numeric: true,
      value: (i) => i.reportsCount,
      render: (i) =>
        i.reportsCount > 0 ? (
          <Badge color="red" variant="light">
            {i.reportsCount}
          </Badge>
        ) : (
          <Text size="sm" c="dimmed" ta="right">
            0
          </Text>
        ),
    },
    {
      key: "createdAt",
      header: "Inscrit le",
      sortable: true,
      visibleFrom: "lg",
      value: (i) => i.createdAt,
      render: (i) => <Text size="sm">{formatDateTime(i.createdAt)}</Text>,
    },
    {
      key: "profileUpdatedAt",
      header: "Profil modifié le",
      sortable: true,
      visibleFrom: "xl",
      value: (i) => i.profileUpdatedAt ?? "",
      render: (i) => (
        <Text size="sm" c={i.profileUpdatedAt ? undefined : "dimmed"}>
          {i.profileUpdatedAt ? formatDateTime(i.profileUpdatedAt) : "—"}
        </Text>
      ),
    },
    {
      key: "verificationNote",
      header: "Motif",
      exportOnly: true,
      value: (i) => i.verificationNote ?? "",
    },
  ];

  const tab = params.get("tab") === "penalties" ? "penalties" : "profiles";
  const setTab = (v: string | null) =>
    setParams(
      (p) => {
        if (v === "penalties") p.set("tab", v);
        else p.delete("tab");
        return p;
      },
      { replace: true },
    );

  return (
    <>
      <PageHeader
        title="Intercesseurs"
        description="Chaque fidèle qui souhaite porter les sujets de prière des autres est validé par vos soins. Vous ne voyez jamais le contenu des demandes de prière."
      />
      <Tabs value={tab} onChange={setTab} mb="md">
        <Tabs.List>
          <Tabs.Tab value="profiles">Profils</Tabs.Tab>
          <Tabs.Tab value="penalties">
            Sanctions{stats.data ? ` · ${stats.data.requests.activePenalties}` : ""}
          </Tabs.Tab>
        </Tabs.List>
      </Tabs>
      {tab === "penalties" ? (
        <PenaltiesTable />
      ) : (
      <>
      <Group mb="md">
        <FilterChips
          label="Statut"
          value={f.status}
          onChange={(v) => table.setFilter("status", v)}
          options={[
            ...STATUSES.map((s) => ({
              value: s,
              label: intercessorStatus[s].label,
              count: counts?.byStatus[s],
            })),
            { value: "ALL", label: "Tous", count: counts?.total },
          ]}
        />
      </Group>
      <DataTable
        columns={columns}
        data={list.data?.items}
        total={list.data?.total}
        rowKey={(i) => i.id}
        rowLabel={(i) => i.displayName}
        unit={["intercesseur", "intercesseurs"]}
        state={table}
        loading={list.isLoading}
        fetching={list.isFetching}
        error={list.error}
        onRetry={() => void list.refetch()}
        search={{ placeholder: "Nom, téléphone, église…" }}
        filters={
          <FilterSelect
            label="Tous les pays"
            value={f.country}
            onChange={(v) => table.setFilter("country", v)}
            data={countryOptions}
            w={170}
          />
        }
        onRowClick={(i) => setOpen(i.id)}
        rowActions={(i) => [
          { label: "Voir le profil", icon: IconEye, onClick: () => setOpen(i.id) },
        ]}
        empty={{
          icon: IconHeartHandshake,
          title: table.isFiltered ? "Aucun intercesseur" : "Aucun intercesseur pour le moment",
          description: table.isFiltered
            ? "Aucun profil ne correspond à ces filtres."
            : "Les profils d’intercesseurs apparaîtront ici.",
        }}
        exportName="intercesseurs"
        toolbar
      />
      </>
      )}
      <IntercessorDrawer id={open} onClose={() => setOpen(null)} />
    </>
  );
}
