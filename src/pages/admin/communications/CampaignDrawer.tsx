import { Alert, Card, Center, Drawer, Group, Pagination, ScrollArea, SegmentedControl, Skeleton, Stack, Text } from '@mantine/core';
import { IconAlertCircle, IconUsersGroup } from '@tabler/icons-react';
import { useState } from 'react';
import { type RecipientStatus, useCampaign } from '@/api/communications';
import { EmptyState } from '@/components/EmptyState';
import { StatusBadge } from '@/components/StatusBadge';
import { describeAudience } from '@/utils/communications';
import { formatDateTime, fullName } from '@/utils/format';
import { campaignStatus, recipientStatus } from './constants';
import { CampaignProgress } from './CampaignProgress';

/** Détail d'une campagne : avancement, message, et destinataires filtrables par statut. */
export function CampaignDrawer({ id, onClose, countryNames }: { id: string | null; onClose: () => void; countryNames: Record<string, string> }) {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<RecipientStatus | 'ALL'>('ALL');
  const detail = useCampaign(id, page, status === 'ALL' ? '' : status);
  const c = detail.data?.campaign;
  const rows = detail.data?.recipients;
  return (
    <Drawer
      opened={Boolean(id)}
      onClose={onClose}
      position="right"
      size="xl"
      title={
        <Text fw={600} fz="lg" lineClamp={1}>
          {c?.subject ?? 'Campagne'}
        </Text>
      }
      onExitTransitionEnd={() => {
        setPage(1);
        setStatus('ALL');
      }}
    >
      {detail.isError && !c ? (
        <Alert color="orange" variant="light" icon={<IconAlertCircle size={18} />}>
          Le détail de la campagne n’a pas pu être chargé. Fermez ce panneau et réessayez.
        </Alert>
      ) : !c ? (
        <Stack aria-busy="true">
          <Skeleton h={24} w="60%" />
          <Skeleton h={60} />
          <Skeleton h={200} />
        </Stack>
      ) : (
        <Stack gap="md">
          <Group gap="xs">
            <StatusBadge value={campaignStatus[c.status]} dot />
            <Text size="sm" c="dimmed">
              {formatDateTime(c.createdAt)} · {c.createdBy ? fullName(c.createdBy) || c.createdBy.email : 'Système'}
            </Text>
          </Group>
          <CampaignProgress c={c} size="lg" />
          <Card withBorder>
            <Text size="xs" c="dimmed" mb={4}>
              Message · {describeAudience(c.filters, countryNames)}
              {c.replyTo ? ` · réponse à ${c.replyTo}` : ''}
            </Text>
            <ScrollArea.Autosize mah={180}>
              <Text size="sm" style={{ whiteSpace: 'pre-wrap' }}>
                {c.body}
              </Text>
            </ScrollArea.Autosize>
          </Card>
          <Text fw={600}>Destinataires</Text>
          <ScrollArea type="never">
            <SegmentedControl
              size="xs"
              aria-label="Filtrer par statut"
              value={status}
              onChange={(v) => {
                setStatus(v as RecipientStatus | 'ALL');
                setPage(1);
              }}
              data={[{ value: 'ALL', label: 'Tous' }, ...(Object.keys(recipientStatus) as RecipientStatus[]).map((s) => ({ value: s, label: recipientStatus[s].label }))]}
            />
          </ScrollArea>
          {!rows ? (
            <Skeleton h={160} />
          ) : rows.items.length === 0 ? (
            <EmptyState icon={IconUsersGroup} py={24} title="Aucun destinataire" description="Aucun destinataire n’a ce statut pour le moment." />
          ) : (
            <Stack gap={0} role="list">
              {rows.items.map((r) => (
                <Group key={r.id} role="listitem" justify="space-between" align="flex-start" wrap="nowrap" py="xs" style={{ borderBottom: '1px solid var(--mantine-color-default-border)' }}>
                  <div style={{ minWidth: 0 }}>
                    <Text size="sm" fw={500} truncate>
                      {r.name ?? r.email}
                    </Text>
                    <Text size="xs" c="dimmed" truncate>
                      {r.name ? `${r.email} · ` : ''}
                      {r.organizations.join(', ')}
                    </Text>
                    {r.error && r.status === 'FAILED' && (
                      <Text size="xs" c="red" mt={2}>
                        {r.error}
                      </Text>
                    )}
                  </div>
                  <Stack gap={2} align="flex-end" style={{ flexShrink: 0 }}>
                    <StatusBadge value={recipientStatus[r.status]} />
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
              <Pagination total={Math.ceil(rows.total / rows.limit)} value={page} onChange={setPage} size="sm" />
            </Center>
          )}
        </Stack>
      )}
    </Drawer>
  );
}
