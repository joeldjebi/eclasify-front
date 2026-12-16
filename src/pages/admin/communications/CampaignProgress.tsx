import { Group, Progress, Tooltip } from '@mantine/core';
import type { Campaign } from '@/api/communications';

/** Barre envoyés / échecs / en attente, animée tant que la campagne est en cours. */
export function CampaignProgress({ c, size = 'md' }: { c: Campaign; size?: 'md' | 'lg' }) {
  const total = Math.max(1, c.recipientCount);
  const pending = Math.max(0, c.recipientCount - c.sentCount - c.failedCount);
  const running = c.status !== 'DONE';
  return (
    <div>
      <Progress.Root size={size} radius="xl" aria-label={`${c.sentCount} envoyés sur ${c.recipientCount}`}>
        <Tooltip label={`${c.sentCount} envoyés`}>
          <Progress.Section value={(c.sentCount / total) * 100} color="green" animated={running} />
        </Tooltip>
        <Tooltip label={`${c.failedCount} en échec`}>
          <Progress.Section value={(c.failedCount / total) * 100} color="red" />
        </Tooltip>
      </Progress.Root>
      <Group gap="md" mt={8} fz="xs" c="dimmed">
        <span>
          <b style={{ color: 'var(--status-green-fg)' }}>{c.sentCount}</b> envoyé{c.sentCount > 1 ? 's' : ''}
        </span>
        <span>
          <b style={{ color: c.failedCount ? 'var(--status-red-fg)' : undefined }}>{c.failedCount}</b> échec{c.failedCount > 1 ? 's' : ''}
        </span>
        <span>
          <b>{pending}</b> en attente
        </span>
      </Group>
    </div>
  );
}

