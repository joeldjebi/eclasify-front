import {
  Badge,
  Button,
  Group,
  Stack,
  Text,
  TextInput,
  Tooltip,
} from "@mantine/core";
import { modals } from "@mantine/modals";
import { IconBell, IconEye, IconX } from "@tabler/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/api/client";
import {
  type PushCampaign,
  type PushCampaignStatus,
  type PushKindFilter,
  pushKey,
  usePushCampaigns,
} from "@/api/push";
import type { Country } from "@/api/types";
import {
  DataTable,
  type DataTableColumn,
  FilterSelect,
  useTableState,
} from "@/components/DataTable";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDateTime, fullName } from "@/utils/format";
import { notifyError, notifySuccess } from "@/utils/notify";
import { describePushAudience, pushStatus } from "./constants";
import { PushCampaignDrawer } from "./PushCampaignDrawer";

const DEFAULT_FILTERS = { kind: "", status: "", from: "", to: "" };

const KIND_OPTIONS = [
  { value: "manual", label: "Manuelles" },
  { value: "auto", label: "Automatiques" },
];

const STATUS_OPTIONS = (Object.keys(pushStatus) as PushCampaignStatus[]).map(
  (s) => ({ value: s, label: pushStatus[s].label }),
);

/** Taux d'ouverture (ouverts / réussis), en pourcentage entier. */
const openRate = (c: PushCampaign) =>
  c.sentCount > 0 ? Math.round((c.openedCount / c.sentCount) * 100) : null;

const authorName = (c: PushCampaign) =>
  c.createdBy ? fullName(c.createdBy) || c.createdBy.email || "—" : "Système";

/** Historique des notifications : tableau trié, filtré et exportable. */
export function PushHistoryTab({ onCompose }: { onCompose: () => void }) {
  const table = useTableState({
    prefix: "push_",
    defaultFilters: DEFAULT_FILTERS,
    defaultSort: { key: "createdAt", direction: "desc" },
  });
  const f = table.filters;
  const [open, setOpen] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const list = usePushCampaigns({
    page: table.page,
    limit: table.limit,
    kind: f.kind as PushKindFilter,
    status: f.status as PushCampaignStatus | "",
    q: table.debouncedSearch,
    from: f.from,
    to: f.to,
    ...(table.sort
      ? { sort: table.sort.key, order: table.sort.direction }
      : {}),
  });

  const countries = useQuery({
    queryKey: ["admin", "countries"],
    queryFn: () => api.get<Country[]>("/admin/countries"),
    staleTime: 5 * 60_000,
  });
  const names = Object.fromEntries(
    (countries.data ?? []).map((c) => [c.iso2, c.name]),
  );

  const cancel = useMutation({
    mutationFn: (id: string) => api.post(`/admin/push/campaigns/${id}/cancel`),
    onSuccess: async () => {
      notifySuccess("Notification annulée.");
      await queryClient.invalidateQueries({ queryKey: pushKey });
    },
    onError: notifyError,
  });
  const confirmCancel = (c: PushCampaign) =>
    modals.openConfirmModal({
      title: "Annuler cet envoi programmé ?",
      children: (
        <Text size="sm">
          « {c.title} » ne sera pas envoyée
          {c.scheduledAt ? ` le ${formatDateTime(c.scheduledAt)}` : ""}.
        </Text>
      ),
      centered: true,
      labels: { confirm: "Annuler l’envoi", cancel: "Garder" },
      confirmProps: { color: "red" },
      onConfirm: () => cancel.mutate(c.id),
    });

  const count = (n: number, color?: string) => (
    <Text size="sm" fw={n ? 600 : 400} c={n ? color : "dimmed"} ta="right">
      {n.toLocaleString("fr-FR")}
    </Text>
  );

  const columns: DataTableColumn<PushCampaign>[] = [
    {
      key: "createdAt",
      header: "Date",
      sortable: true,
      width: 150,
      card: "subtitle",
      value: (c) => c.createdAt,
      render: (c) => (
        <Stack gap={0}>
          <Text size="sm">{formatDateTime(c.createdAt)}</Text>
          {c.status === "SCHEDULED" && c.scheduledAt && (
            <Text size="xs" c="violet">
              Prévue le {formatDateTime(c.scheduledAt)}
            </Text>
          )}
        </Stack>
      ),
    },
    {
      key: "title",
      header: "Notification",
      sortable: true,
      card: "title",
      value: (c) => c.title,
      render: (c) => (
        <Stack gap={2} maw={360} style={{ minWidth: 0 }}>
          <Group gap={6} wrap="nowrap">
            <Text size="sm" fw={600} lineClamp={1}>
              {c.title}
            </Text>
            {c.kind !== "MANUAL" && (
              <Badge
                variant="light"
                color="grape"
                size="xs"
                style={{ flexShrink: 0 }}
              >
                Auto
              </Badge>
            )}
          </Group>
          <Text size="xs" c="dimmed" lineClamp={1}>
            {c.body}
          </Text>
        </Stack>
      ),
    },
    {
      key: "message",
      header: "Message",
      exportOnly: true,
      value: (c) => c.body,
    },
    {
      key: "status",
      header: "Statut",
      width: 140,
      value: (c) => pushStatus[c.status].label,
      render: (c) => <StatusBadge value={pushStatus[c.status]} dot />,
    },
    {
      key: "kind",
      header: "Type",
      exportOnly: true,
      value: (c) =>
        c.kind === "MANUAL"
          ? "Manuelle"
          : c.kind === "COMPANION"
            ? "Accompagnement"
            : "Automatique",
    },
    {
      key: "audience",
      header: "Audience",
      visibleFrom: "lg",
      value: (c) => describePushAudience(c.filters, names),
      render: (c) => {
        const text = describePushAudience(c.filters, names);
        return (
          <Tooltip label={text} multiline maw={320} openDelay={300}>
            <Text size="sm" lineClamp={1} maw={220}>
              {text}
            </Text>
          </Tooltip>
        );
      },
    },
    {
      key: "recipientCount",
      header: "Fidèles",
      sortable: true,
      numeric: true,
      visibleFrom: "xl",
      value: (c) => c.recipientCount,
      render: (c) => count(c.recipientCount),
    },
    {
      key: "deviceCount",
      header: "Appareils",
      sortable: true,
      numeric: true,
      visibleFrom: "xl",
      value: (c) => c.deviceCount,
      render: (c) => count(c.deviceCount),
    },
    {
      key: "sentCount",
      header: "Réussis",
      sortable: true,
      numeric: true,
      visibleFrom: "sm",
      value: (c) => c.sentCount,
      render: (c) => count(c.sentCount, "var(--status-green-fg)"),
    },
    {
      key: "failedCount",
      header: "Échecs",
      sortable: true,
      numeric: true,
      visibleFrom: "md",
      value: (c) => c.failedCount,
      render: (c) => count(c.failedCount, "var(--status-red-fg)"),
    },
    {
      key: "openedCount",
      header: "Ouverts",
      sortable: true,
      numeric: true,
      value: (c) => c.openedCount,
      render: (c) => {
        const rate = openRate(c);
        return (
          <Text size="sm" ta="right">
            <b>{c.openedCount.toLocaleString("fr-FR")}</b>
            {rate !== null && (
              <Text span size="xs" c="dimmed">
                {" "}
                ({rate} %)
              </Text>
            )}
          </Text>
        );
      },
    },
    {
      key: "author",
      header: "Auteur",
      visibleFrom: "lg",
      value: authorName,
      render: (c) => (
        <Text size="sm" c={c.createdBy ? undefined : "dimmed"} lineClamp={1}>
          {authorName(c)}
        </Text>
      ),
    },
  ];

  const dated = Boolean(f.from || f.to);

  return (
    <>
      <DataTable
        columns={columns}
        data={list.data?.items}
        total={list.data?.total}
        rowKey={(c) => c.id}
        rowLabel={(c) => c.title}
        unit={["notification", "notifications"]}
        state={table}
        loading={list.isLoading}
        fetching={list.isFetching}
        error={list.error}
        onRetry={() => void list.refetch()}
        search={{ placeholder: "Rechercher un titre ou un message…" }}
        filters={
          <>
            <FilterSelect
              label="Tous les types"
              value={f.kind}
              onChange={(v) => table.setFilter("kind", v)}
              data={KIND_OPTIONS}
              w={170}
            />
            <FilterSelect
              label="Tous les statuts"
              value={f.status}
              onChange={(v) => table.setFilter("status", v)}
              data={STATUS_OPTIONS}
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
          </>
        }
        onRowClick={(c) => setOpen(c.id)}
        rowActions={(c) => [
          {
            label: "Voir le détail",
            icon: IconEye,
            onClick: () => setOpen(c.id),
          },
          {
            label: "Annuler l’envoi",
            icon: IconX,
            color: "red",
            divider: true,
            hidden: c.status !== "SCHEDULED",
            disabled: cancel.isPending,
            onClick: () => confirmCancel(c),
          },
        ]}
        empty={
          table.isFiltered
            ? {
                icon: IconBell,
                title: "Aucune notification",
                description: "Aucune notification ne correspond à ces filtres.",
              }
            : {
                icon: IconBell,
                title: "Aucune notification pour le moment",
                description:
                  "Les notifications envoyées ou programmées apparaîtront ici, avec les envois, échecs et ouvertures.",
                action: (
                  <Button onClick={onCompose}>Écrire une notification</Button>
                ),
              }
        }
        exportName="notifications-push"
        toolbar
      />
      <PushCampaignDrawer
        id={open}
        onClose={() => setOpen(null)}
        countryNames={names}
      />
    </>
  );
}
