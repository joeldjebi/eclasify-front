import { Group, Progress, Tooltip } from "@mantine/core";
import type { PushCampaign } from "@/api/push";

/** Barre envoyés / échecs, avec ouvertures en légende. */
export function PushProgress({
  c,
  size = "md",
}: {
  c: PushCampaign;
  size?: "md" | "lg";
}) {
  const total = Math.max(1, c.deviceCount);
  const running = c.status === "QUEUED" || c.status === "SENDING";
  const rate =
    c.sentCount > 0 ? Math.round((c.openedCount / c.sentCount) * 100) : 0;
  return (
    <div>
      <Progress.Root
        size={size}
        radius="xl"
        aria-label={`${c.sentCount} envoyées sur ${c.deviceCount} appareils`}
      >
        <Tooltip label={`${c.sentCount} réussis`}>
          <Progress.Section
            value={(c.sentCount / total) * 100}
            color="green"
            animated={running}
          />
        </Tooltip>
        <Tooltip label={`${c.failedCount} en échec`}>
          <Progress.Section value={(c.failedCount / total) * 100} color="red" />
        </Tooltip>
      </Progress.Root>
      <Group gap="md" mt={8} fz="xs" c="dimmed">
        <span>
          <b>{c.recipientCount}</b> fidèles
        </span>
        <span>
          <b>{c.deviceCount}</b> appareils
        </span>
        <span>
          <b style={{ color: "var(--status-green-fg)" }}>{c.sentCount}</b>{" "}
          réussis
        </span>
        <span>
          <b
            style={{
              color: c.failedCount ? "var(--status-red-fg)" : undefined,
            }}
          >
            {c.failedCount}
          </b>{" "}
          échecs
        </span>
        <span>
          <b>{c.openedCount}</b> ouverts{c.sentCount > 0 ? ` (${rate} %)` : ""}
        </span>
      </Group>
    </div>
  );
}
