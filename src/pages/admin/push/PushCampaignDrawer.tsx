import {
  Alert,
  Card,
  Center,
  Drawer,
  Group,
  Pagination,
  SegmentedControl,
  Skeleton,
  Stack,
  Text,
} from "@mantine/core";
import { IconAlertCircle } from "@tabler/icons-react";
import { useState } from "react";
import { type PushDeliveryStatus, usePushCampaign } from "@/api/push";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDateTime, fullName } from "@/utils/format";
import { deliveryStatus, describePushAudience, pushStatus } from "./constants";
import { PushProgress } from "./PushProgress";

/** Détail d'une campagne push : avancement, message, appareils par statut (sans jetons). */
export function PushCampaignDrawer({
  id,
  onClose,
  countryNames,
}: {
  id: string | null;
  onClose: () => void;
  countryNames: Record<string, string>;
}) {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<PushDeliveryStatus | "ALL">("ALL");
  const detail = usePushCampaign(id, page, status === "ALL" ? "" : status);
  const c = detail.data?.campaign;
  const rows = detail.data?.deliveries;
  return (
    <Drawer
      opened={Boolean(id)}
      onClose={onClose}
      position="right"
      size="lg"
      title={
        <Text fw={600} fz="lg" lineClamp={1}>
          {c?.title ?? "Notification"}
        </Text>
      }
      onExitTransitionEnd={() => {
        setPage(1);
        setStatus("ALL");
      }}
    >
      {detail.isError && !c ? (
        <Alert
          color="orange"
          variant="light"
          icon={<IconAlertCircle size={18} />}
        >
          Le détail n’a pas pu être chargé. Fermez ce panneau et réessayez.
        </Alert>
      ) : !c ? (
        <Stack aria-busy="true">
          <Skeleton h={24} w="60%" />
          <Skeleton h={120} />
        </Stack>
      ) : (
        <Stack gap="md">
          <Group gap="xs">
            <StatusBadge value={pushStatus[c.status]} dot />
            <Text size="sm" c="dimmed">
              {c.scheduledAt && c.status === "SCHEDULED"
                ? `Prévue le ${formatDateTime(c.scheduledAt)}`
                : formatDateTime(c.createdAt)}{" "}
              ·{" "}
              {c.createdBy
                ? fullName(c.createdBy) || c.createdBy.email
                : "Système"}
            </Text>
          </Group>
          <PushProgress c={c} size="lg" />
          <Card withBorder>
            <Text size="xs" c="dimmed" mb={4}>
              {describePushAudience(c.filters, countryNames)}
              {c.lang ? ` · langue ${c.lang}` : ""}
              {c.route ? ` · ${c.route}` : ""}
            </Text>
            <Text fw={600} size="sm">
              {c.title}
            </Text>
            <Text size="sm" style={{ whiteSpace: "pre-wrap" }}>
              {c.body}
            </Text>
          </Card>
          <Text fw={600}>Appareils</Text>
          <SegmentedControl
            size="xs"
            aria-label="Filtrer par statut"
            value={status}
            onChange={(v) => {
              setStatus(v as PushDeliveryStatus | "ALL");
              setPage(1);
            }}
            data={[
              { value: "ALL", label: "Tous" },
              ...(Object.keys(deliveryStatus) as PushDeliveryStatus[]).map(
                (s) => ({ value: s, label: deliveryStatus[s].label }),
              ),
            ]}
          />
          {!rows ? (
            <Skeleton h={120} />
          ) : rows.items.length === 0 ? (
            <Text size="sm" c="dimmed">
              Aucun appareil à ce statut pour le moment.
            </Text>
          ) : (
            <Stack gap={0} role="list">
              {rows.items.map((r) => (
                <Group
                  key={r.id}
                  role="listitem"
                  justify="space-between"
                  py="xs"
                  wrap="nowrap"
                  style={{
                    borderBottom:
                      "1px solid var(--mantine-color-default-border)",
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <Text size="xs" c="dimmed" truncate>
                      Fidèle {r.userId.slice(0, 8)}
                    </Text>
                    {r.error && (
                      <Text size="xs" c="red">
                        {r.error === "TOKEN_INVALIDE"
                          ? "Appareil désinscrit (jeton retiré)"
                          : r.error}
                      </Text>
                    )}
                  </div>
                  <Stack gap={2} align="flex-end">
                    <StatusBadge value={deliveryStatus[r.status]} />
                    {r.sentAt && (
                      <Text size="xs" c="dimmed">
                        {formatDateTime(r.sentAt)}
                      </Text>
                    )}
                  </Stack>
                </Group>
              ))}
            </Stack>
          )}
          {rows && rows.total > rows.limit && (
            <Center>
              <Pagination
                total={Math.ceil(rows.total / rows.limit)}
                value={page}
                onChange={setPage}
                size="sm"
              />
            </Center>
          )}
        </Stack>
      )}
    </Drawer>
  );
}
