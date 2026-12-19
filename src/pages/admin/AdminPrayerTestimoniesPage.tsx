import { Badge, Group, Text } from "@mantine/core";
import { IconEye, IconHeartHandshake, IconMicrophone, IconVideo } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/api/client";
import {
  type AdminPrayerTestimony,
  type PrayerTestimonyStatus,
  prayerTestimonyStatus,
  useAdminPrayerTestimonies,
} from "@/api/intercessors";
import { type AdminPrayerStats, PRAYER_KEY } from "@/api/prayer";
import {
  DataTable,
  type DataTableColumn,
  FilterChips,
  FilterSelect,
  useTableState,
} from "@/components/DataTable";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDateTime, formatDuration } from "@/utils/format";
import { PrayerTestimonyDrawer } from "./intercessors/PrayerTestimonyDrawer";

const DEFAULT_FILTERS = { status: "PENDING", hidden: "" };
const STATUSES = Object.keys(prayerTestimonyStatus) as PrayerTestimonyStatus[];

/** Témoignages d'exaucement : à valider avant d'être publiés sur la page des intercesseurs. */
export function AdminPrayerTestimoniesPage() {
  const table = useTableState({ defaultFilters: DEFAULT_FILTERS, defaultSort: null });
  const f = table.filters;
  const [selected, setSelected] = useState<AdminPrayerTestimony | null>(null);

  const list = useAdminPrayerTestimonies({
    page: table.page,
    limit: table.limit,
    status: f.status === "ALL" ? "" : (f.status as PrayerTestimonyStatus),
    hidden: f.hidden,
    ...(table.sort ? { sort: table.sort.key, order: table.sort.direction } : {}),
  });
  const stats = useQuery({
    queryKey: [PRAYER_KEY, "admin-stats"],
    queryFn: () => api.get<AdminPrayerStats>("/admin/prayer/stats"),
  });
  const counts = stats.data?.prayerTestimonies;

  const columns: DataTableColumn<AdminPrayerTestimony>[] = [
    {
      key: "text",
      header: "Témoignage",
      card: "title",
      value: (t) => t.text || (t.format === "VIDEO" ? "Vidéo" : t.format === "VOICE" ? "Note vocale" : ""),
      render: (t) => (
        <Group gap={6} wrap="nowrap" maw={420}>
          {t.format !== "TEXT" && (
            <Badge
              variant="light"
              color="grape"
              leftSection={t.format === "VIDEO" ? <IconVideo size={12} /> : <IconMicrophone size={12} />}
            >
              {t.format === "VIDEO" ? "Vidéo" : "Note vocale"}
              {t.media?.durationSec ? ` · ${formatDuration(t.media.durationSec)}` : ""}
            </Badge>
          )}
          {t.text && (
            <Text size="sm" lineClamp={2}>
              {t.text}
            </Text>
          )}
        </Group>
      ),
    },
    {
      key: "author",
      header: "Auteur",
      value: (t) => (t.anonymous ? "Anonyme" : t.displayName),
      render: (t) => <Text size="sm">{t.anonymous ? "Anonyme" : t.displayName}</Text>,
    },
    {
      key: "status",
      header: "Statut",
      width: 130,
      card: "subtitle",
      value: (t) => (t.status ? prayerTestimonyStatus[t.status].label : "Privé"),
      render: (t) =>
        t.status ? (
          <StatusBadge value={prayerTestimonyStatus[t.status]} dot />
        ) : (
          <StatusBadge value={{ label: "Privé", color: "gray" }} dot />
        ),
    },
    {
      key: "hidden",
      header: "Masqué",
      value: (t) => (t.hidden ? "Oui" : "Non"),
      render: (t) =>
        t.hidden ? (
          <Badge color="orange" variant="light">
            {t.hiddenByAdmin ? "Par vous" : "Automatique"}
          </Badge>
        ) : (
          <Text size="sm" c="dimmed">—</Text>
        ),
    },
    {
      key: "pendingReports",
      header: "Signalements",
      numeric: true,
      value: (t) => t.pendingReports,
      render: (t) =>
        t.pendingReports > 0 ? (
          <Badge color="red" variant="light">{t.pendingReports}</Badge>
        ) : (
          <Text size="sm" c="dimmed" ta="right">0</Text>
        ),
    },
    {
      key: "intercessorsCount",
      header: "Intercesseurs",
      numeric: true,
      visibleFrom: "md",
      value: (t) => t.intercessorsCount,
      render: (t) => <Text size="sm" ta="right">{t.intercessorsCount}</Text>,
    },
    {
      key: "createdAt",
      header: "Écrit le",
      sortable: true,
      visibleFrom: "lg",
      value: (t) => t.createdAt,
      render: (t) => <Text size="sm">{formatDateTime(t.createdAt)}</Text>,
    },
    {
      key: "submittedAt",
      header: "Soumis le",
      sortable: true,
      visibleFrom: "xl",
      value: (t) => t.submittedAt ?? "",
      render: (t) => <Text size="sm">{t.submittedAt ? formatDateTime(t.submittedAt) : "—"}</Text>,
    },
    {
      key: "moderatedAt",
      header: "Modéré le",
      sortable: true,
      visibleFrom: "xl",
      value: (t) => t.moderatedAt ?? "",
      render: (t) => <Text size="sm">{t.moderatedAt ? formatDateTime(t.moderatedAt) : "—"}</Text>,
    },
  ];

  return (
    <>
      <PageHeader
        title="Témoignages d’exaucement"
        description="Les fidèles dont la prière a été exaucée peuvent témoigner. Avec leur accord, le témoignage est publié sur la page des intercesseurs après votre validation. Vous ne voyez jamais le texte des demandes de prière."
      />
      <Group mb="md">
        <FilterChips
          label="Statut"
          value={f.status}
          onChange={(v) => table.setFilter("status", v)}
          options={[
            ...STATUSES.map((s) => ({
              value: s,
              label: prayerTestimonyStatus[s].label,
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
        rowKey={(t) => t.id}
        rowLabel={(t) => t.displayName}
        unit={["témoignage", "témoignages"]}
        state={table}
        loading={list.isLoading}
        fetching={list.isFetching}
        error={list.error}
        onRetry={() => void list.refetch()}
        filters={
          <FilterSelect
            label="Masqués ou non"
            value={f.hidden}
            onChange={(v) => table.setFilter("hidden", v)}
            data={[
              { value: "true", label: "Masqués" },
              { value: "false", label: "Non masqués" },
            ]}
            w={170}
          />
        }
        onRowClick={(t) => setSelected(t)}
        rowActions={(t) => [
          { label: "Voir le détail", icon: IconEye, onClick: () => setSelected(t) },
        ]}
        empty={{
          icon: IconHeartHandshake,
          title: table.isFiltered ? "Aucun témoignage" : "Aucun témoignage pour le moment",
          description: "Les témoignages d’exaucement apparaîtront ici.",
        }}
        exportName="temoignages-exaucement"
        toolbar
      />
      <PrayerTestimonyDrawer
        item={selected}
        onChange={setSelected}
        onClose={() => setSelected(null)}
      />
    </>
  );
}
