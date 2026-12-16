import { Alert, Button, Card, Center, Group, Pagination, SimpleGrid, Skeleton, Stack, Text } from '@mantine/core';
import { IconAlertCircle, IconMail, IconRefresh } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { type Campaign, useCampaigns } from '@/api/communications';
import { api } from '@/api/client';
import type { Country } from '@/api/types';
import { EmptyState } from '@/components/EmptyState';
import { StatusBadge } from '@/components/StatusBadge';
import { describeAudience } from '@/utils/communications';
import { formatDateTime, fullName } from '@/utils/format';
import { CampaignDrawer } from './CampaignDrawer';
import { CampaignProgress } from './CampaignProgress';
import { campaignStatus } from './constants';

function CampaignCard({ c, onOpen, countryNames }: { c: Campaign; onOpen: () => void; countryNames: Record<string, string> }) {
  return (
    <Card
      withBorder
      padding="lg"
      role="button"
      tabIndex={0}
      aria-label={`Campagne « ${c.subject} », ${campaignStatus[c.status].label}. Ouvrir le détail`}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen();
        }
      }}
      style={{ cursor: 'pointer' }}
    >
      <Stack gap="sm">
        <Group justify="space-between" align="flex-start" wrap="nowrap" gap="sm">
          <Text fw={600} fz="md" lineClamp={2} style={{ minWidth: 0 }}>
            {c.subject}
          </Text>
          <StatusBadge value={campaignStatus[c.status]} dot />
        </Group>
        <Text size="xs" c="dimmed">
          {formatDateTime(c.createdAt)} · {c.createdBy ? fullName(c.createdBy) || c.createdBy.email : 'Système'}
          <br />
          {describeAudience(c.filters, countryNames)} · {c.recipientCount} destinataire{c.recipientCount > 1 ? 's' : ''}
        </Text>
        <CampaignProgress c={c} />
      </Stack>
    </Card>
  );
}

export function HistoryTab({ onCompose }: { onCompose: () => void }) {
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const list = useCampaigns(page);
  const countries = useQuery({
    queryKey: ['admin', 'countries'],
    queryFn: () => api.get<Country[]>('/admin/countries'),
    staleTime: 5 * 60_000,
  });
  const names = Object.fromEntries((countries.data ?? []).map((c) => [c.iso2, c.name]));

  if (list.isLoading) {
    return (
      <SimpleGrid cols={{ base: 1, md: 2, xl: 3 }} aria-busy="true" aria-label="Chargement de l’historique">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} h={170} radius="md" />
        ))}
      </SimpleGrid>
    );
  }
  if (list.isError && !list.data) {
    return (
      <Alert color="orange" variant="light" icon={<IconAlertCircle size={18} />} title="L’historique n’a pas pu être chargé">
        <Group justify="space-between">
          <Text size="sm">Vérifiez votre connexion puis réessayez.</Text>
          <Button size="xs" variant="default" leftSection={<IconRefresh size={14} />} onClick={() => void list.refetch()}>
            Réessayer
          </Button>
        </Group>
      </Alert>
    );
  }
  if (!list.data?.items.length) {
    return (
      <EmptyState
        icon={IconMail}
        title="Aucune campagne pour le moment"
        description="Les e-mails d’information envoyés apparaîtront ici, avec l’avancement et le détail par destinataire."
        action={<Button onClick={onCompose}>Écrire un message</Button>}
      />
    );
  }
  const running = list.data.items.some((c) => c.status !== 'DONE');
  return (
    <Stack>
      {running && (
        <Text size="sm" c="dimmed" role="status">
          Une campagne est en cours : l’avancement se met à jour tout seul.
        </Text>
      )}
      <SimpleGrid cols={{ base: 1, md: 2, xl: 3 }}>
        {list.data.items.map((c) => (
          <CampaignCard key={c.id} c={c} onOpen={() => setOpen(c.id)} countryNames={names} />
        ))}
      </SimpleGrid>
      {list.data.total > list.data.limit && (
        <Center>
          <Pagination total={Math.ceil(list.data.total / list.data.limit)} value={page} onChange={setPage} />
        </Center>
      )}
      <CampaignDrawer id={open} onClose={() => setOpen(null)} countryNames={names} />
    </Stack>
  );
}
