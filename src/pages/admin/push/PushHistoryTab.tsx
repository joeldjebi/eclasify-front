import {
  Alert,
  Button,
  Badge,
  Card,
  Center,
  Group,
  Pagination,
  SegmentedControl,
  SimpleGrid,
  Skeleton,
  Stack,
  Text,
} from "@mantine/core";
import { modals } from "@mantine/modals";
import { IconAlertCircle, IconBell, IconRefresh } from "@tabler/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/api/client";
import {
  type PushCampaign,
  type PushKindFilter,
  pushKey,
  usePushCampaigns,
} from "@/api/push";
import type { Country } from "@/api/types";
import { EmptyState } from "@/components/EmptyState";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDateTime, fullName } from "@/utils/format";
import { notifyError, notifySuccess } from "@/utils/notify";
import { describePushAudience, pushStatus } from "./constants";
import { PushCampaignDrawer } from "./PushCampaignDrawer";
import { PushProgress } from "./PushProgress";

function Card1({
  c,
  onOpen,
  names,
}: {
  c: PushCampaign;
  onOpen: () => void;
  names: Record<string, string>;
}) {
  const queryClient = useQueryClient();
  const cancel = useMutation({
    mutationFn: () => api.post(`/admin/push/campaigns/${c.id}/cancel`),
    onSuccess: async () => {
      notifySuccess("Notification annulée.");
      await queryClient.invalidateQueries({ queryKey: pushKey });
    },
    onError: notifyError,
  });
  return (
    <Card withBorder padding="lg">
      <Stack gap="sm">
        <Group
          justify="space-between"
          align="flex-start"
          wrap="nowrap"
          gap="sm"
        >
          <Text
            fw={600}
            lineClamp={2}
            style={{ minWidth: 0, cursor: "pointer" }}
            role="button"
            tabIndex={0}
            onClick={onOpen}
            onKeyDown={(e) => e.key === "Enter" && onOpen()}
          >
            {c.title}
          </Text>
          <Group gap={6} wrap="nowrap">
            {c.kind !== "MANUAL" && (
              <Badge variant="light" color="grape" size="sm">
                Automatique
              </Badge>
            )}
            <StatusBadge value={pushStatus[c.status]} dot />
          </Group>
        </Group>
        <Text size="xs" c="dimmed" lineClamp={2}>
          {c.body}
        </Text>
        <Text size="xs" c="dimmed">
          {c.status === "SCHEDULED" && c.scheduledAt
            ? `Prévue le ${formatDateTime(c.scheduledAt)}`
            : formatDateTime(c.createdAt)}{" "}
          ·{" "}
          {c.createdBy ? fullName(c.createdBy) || c.createdBy.email : "Système"}
          <br />
          {describePushAudience(c.filters, names)}
        </Text>
        <PushProgress c={c} />
        <Group gap="xs">
          <Button size="xs" variant="default" onClick={onOpen}>
            Détail
          </Button>
          {c.status === "SCHEDULED" && (
            <Button
              size="xs"
              variant="light"
              color="red"
              loading={cancel.isPending}
              onClick={() =>
                modals.openConfirmModal({
                  title: "Annuler cet envoi programmé ?",
                  centered: true,
                  labels: { confirm: "Annuler l’envoi", cancel: "Garder" },
                  confirmProps: { color: "red" },
                  onConfirm: () => cancel.mutate(),
                })
              }
            >
              Annuler
            </Button>
          )}
        </Group>
      </Stack>
    </Card>
  );
}

export function PushHistoryTab({ onCompose }: { onCompose: () => void }) {
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const [kind, setKind] = useState<PushKindFilter>("");
  const list = usePushCampaigns(page, kind);
  const countries = useQuery({
    queryKey: ["admin", "countries"],
    queryFn: () => api.get<Country[]>("/admin/countries"),
    staleTime: 5 * 60_000,
  });
  const names = Object.fromEntries(
    (countries.data ?? []).map((c) => [c.iso2, c.name]),
  );
  if (list.isLoading) {
    return (
      <SimpleGrid cols={{ base: 1, md: 2, xl: 3 }} aria-busy="true">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} h={190} radius="md" />
        ))}
      </SimpleGrid>
    );
  }
  if (list.isError && !list.data) {
    return (
      <Alert
        color="orange"
        variant="light"
        icon={<IconAlertCircle size={18} />}
        title="L’historique n’a pas pu être chargé"
      >
        <Button
          size="xs"
          variant="default"
          leftSection={<IconRefresh size={14} />}
          onClick={() => void list.refetch()}
        >
          Réessayer
        </Button>
      </Alert>
    );
  }
  const filter = (
    <SegmentedControl
      size="xs"
      value={kind}
      onChange={(v) => {
        setKind(v as PushKindFilter);
        setPage(1);
      }}
      data={[
        { value: "", label: "Toutes" },
        { value: "manual", label: "Manuelles" },
        { value: "auto", label: "Automatiques" },
      ]}
    />
  );
  if (!list.data?.items.length && kind) {
    return (
      <Stack>
        {filter}
        <EmptyState
          icon={IconBell}
          title="Aucune notification de ce type"
          description="Les notifications automatiques (nouvel enseignement, direct) apparaîtront ici."
        />
      </Stack>
    );
  }
  if (!list.data?.items.length) {
    return (
      <EmptyState
        icon={IconBell}
        title="Aucune notification pour le moment"
        description="Les notifications envoyées ou programmées apparaîtront ici, avec les envois, échecs et ouvertures."
        action={<Button onClick={onCompose}>Écrire une notification</Button>}
      />
    );
  }
  return (
    <Stack>
      {filter}
      <SimpleGrid cols={{ base: 1, md: 2, xl: 3 }}>
        {list.data.items.map((c) => (
          <Card1 key={c.id} c={c} names={names} onOpen={() => setOpen(c.id)} />
        ))}
      </SimpleGrid>
      {list.data.total > list.data.limit && (
        <Center>
          <Pagination
            total={Math.ceil(list.data.total / list.data.limit)}
            value={page}
            onChange={setPage}
          />
        </Center>
      )}
      <PushCampaignDrawer
        id={open}
        onClose={() => setOpen(null)}
        countryNames={names}
      />
    </Stack>
  );
}
