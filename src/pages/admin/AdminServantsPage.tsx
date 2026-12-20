import { Avatar, Badge, Group, Stack, Text } from "@mantine/core";
import { IconEye, IconFlame } from "@tabler/icons-react";
import { useSearchParams } from "react-router";
import {
  type AdminServant,
  type ServantStatus,
  servantKycStatus,
  servantStatus,
  useAdminServants,
  useAdminServantTypes,
} from "@/api/servants";
import { DataTable, type DataTableColumn, FilterChips, FilterSelect, useTableState } from "@/components/DataTable";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDateTime, fullName } from "@/utils/format";
import { ServantDrawer } from "./servants/ServantDrawer";

const STATUSES: ServantStatus[] = ["PENDING", "VERIFIED", "REJECTED", "SUSPENDED"];
const DEFAULT_FILTERS = { status: "PENDING", typeId: "", reported: "" };

/** Serviteurs de Dieu (profils sans église) : demandes à valider, puis à suspendre ou réactiver. */
export function AdminServantsPage() {
  const table = useTableState({ defaultFilters: DEFAULT_FILTERS, defaultSort: null });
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

  const list = useAdminServants({
    page: table.page,
    limit: table.limit,
    status: f.status === "ALL" ? "" : (f.status as ServantStatus),
    typeId: f.typeId,
    reported: f.reported === "1",
    q: table.debouncedSearch,
  });
  const counts = list.data?.counts;
  const total = counts ? STATUSES.reduce((sum, s) => sum + counts[s], 0) : undefined;
  const types = useAdminServantTypes();
  const typeOptions = (types.data ?? []).map((t) => ({ value: t.id, label: t.name }));

  const columns: DataTableColumn<AdminServant>[] = [
    {
      key: "displayName",
      header: "Serviteur",
      card: "title",
      value: (s) => s.displayName,
      render: (s) => (
        <Group gap="sm" wrap="nowrap">
          <Avatar src={s.photoUrl} size={34} radius="xl" alt={s.displayName}>
            {s.displayName.slice(0, 1).toUpperCase()}
          </Avatar>
          <Text size="sm" fw={600} lineClamp={1}>
            {s.displayName}
          </Text>
        </Group>
      ),
    },
    {
      key: "type",
      header: "Type",
      value: (s) => s.type.name,
      render: (s) => <Text size="sm">{s.type.name}</Text>,
    },
    {
      key: "user",
      header: "Compte",
      visibleFrom: "sm",
      value: (s) => `${fullName(s.user)}${s.user.phone ? ` ${s.user.phone}` : ""}`,
      render: (s) => (
        <Stack gap={0} style={{ minWidth: 0 }}>
          <Text size="sm" lineClamp={1}>
            {fullName(s.user)}
          </Text>
          <Text size="xs" c="dimmed" lineClamp={1}>
            {s.user.phone ?? s.user.email ?? ""}
          </Text>
        </Stack>
      ),
    },
    {
      key: "country",
      header: "Pays",
      visibleFrom: "md",
      value: (s) => s.country.name,
      render: (s) => <Text size="sm">{s.city ? `${s.city}, ${s.country.name}` : s.country.name}</Text>,
    },
    {
      key: "status",
      header: "Statut",
      width: 150,
      card: "subtitle",
      value: (s) => servantStatus[s.status].label,
      render: (s) => (
        <Stack gap={4} align="flex-start">
          <StatusBadge value={servantStatus[s.status]} dot />
          {s.reactivationRequestedAt && <StatusBadge value={{ label: "Réactivation demandée", color: "blue" }} />}
          {s.status === "SUSPENDED" && s.suspensionReason === "CHURCH_ROLE" && (
            <StatusBadge value={{ label: "Prédicateur d’église", color: "orange" }} />
          )}
        </Stack>
      ),
    },
    {
      key: "identity",
      header: "Identité",
      visibleFrom: "lg",
      value: (s) => (s.identity.status ? servantKycStatus[s.identity.status].label : "Non envoyée"),
      render: (s) =>
        s.identity.status ? (
          <StatusBadge value={servantKycStatus[s.identity.status]} />
        ) : (
          <Text size="sm" c="dimmed">
            Non envoyée
          </Text>
        ),
    },
    {
      key: "followers",
      header: "Abonnés",
      numeric: true,
      visibleFrom: "md",
      value: (s) => s.followers,
      render: (s) => (
        <Text size="sm" ta="right">
          {s.followers}
        </Text>
      ),
    },
    {
      key: "reportsCount",
      header: "Signalements",
      numeric: true,
      value: (s) => s.reportsCount,
      render: (s) =>
        s.reportsCount > 0 ? (
          <Badge color="red" variant="light">
            {s.reportsCount}
          </Badge>
        ) : (
          <Text size="sm" c="dimmed" ta="right">
            0
          </Text>
        ),
    },
    {
      key: "createdAt",
      header: "Demande du",
      visibleFrom: "lg",
      value: (s) => s.createdAt,
      render: (s) => <Text size="sm">{formatDateTime(s.createdAt)}</Text>,
    },
  ];

  return (
    <>
      <PageHeader
        title="Serviteurs"
        description="Pasteurs, prophètes et autres serviteurs de Dieu sans église inscrite. Vous vérifiez leur identité avant de publier leur page."
      />
      <Group mb="md">
        <FilterChips
          label="Statut"
          value={f.status}
          onChange={(v) => table.setFilter("status", v)}
          options={[
            ...STATUSES.map((s) => ({ value: s, label: servantStatus[s].label, count: counts?.[s] })),
            { value: "ALL", label: "Tous", count: total },
          ]}
        />
      </Group>
      <DataTable
        columns={columns}
        data={list.data?.items}
        total={list.data?.total}
        rowKey={(s) => s.id}
        rowLabel={(s) => s.displayName}
        unit={["serviteur", "serviteurs"]}
        state={table}
        loading={list.isLoading}
        fetching={list.isFetching}
        error={list.error}
        onRetry={() => void list.refetch()}
        search={{ placeholder: "Nom, téléphone, pièce d’identité…" }}
        filters={
          <>
            <FilterSelect label="Tous les types" value={f.typeId} onChange={(v) => table.setFilter("typeId", v)} data={typeOptions} w={170} />
            <FilterSelect
              label="Tous les profils"
              value={f.reported}
              onChange={(v) => table.setFilter("reported", v)}
              data={[{ value: "1", label: "Signalés seulement" }]}
              w={190}
            />
          </>
        }
        onRowClick={(s) => setOpen(s.id)}
        rowActions={(s) => [{ label: "Voir la fiche", icon: IconEye, onClick: () => setOpen(s.id) }]}
        empty={{
          icon: IconFlame,
          title: table.isFiltered ? "Aucun serviteur" : "Aucun serviteur pour le moment",
          description: table.isFiltered ? "Aucun profil ne correspond à ces filtres." : "Les demandes des serviteurs apparaîtront ici.",
        }}
        exportName="serviteurs"
        toolbar
      />
      <ServantDrawer id={open} onClose={() => setOpen(null)} />
    </>
  );
}
