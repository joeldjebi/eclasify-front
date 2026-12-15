import { Badge, Button, Card, Group, Stack, Text, Title } from '@mantine/core';
import { IconHeartHandshake } from '@tabler/icons-react';
import { Link } from 'react-router';
import { IMPACT_REASONS, impactReasonLabels, useImpactStats } from '@/api/testimonies';
import { formatNumber } from '@/utils/format';

/** Fiche d'une prédication : « ce message a aidé N personnes », raisons et témoignages. */
export function ImpactCard({ teachingId, orgId }: { teachingId: string; orgId: string }) {
  const stats = useImpactStats(teachingId);
  if (!stats.data) return null;
  const s = stats.data;
  const reasons = IMPACT_REASONS.filter((r) => s.reasons[r] > 0).sort((a, b) => s.reasons[b] - s.reasons[a]);
  const pending = s.testimonies.PENDING;
  return (
    <Card radius="xl">
      <Group gap="xs" mb="xs" wrap="nowrap">
        <IconHeartHandshake size={20} stroke={1.6} color="var(--mantine-color-grape-6)" />
        <Title order={4}>Impact</Title>
      </Group>
      <Text size="sm">
        {s.helpedCount > 0 ? (
          <>
            Ce message a aidé{' '}
            <Text span fw={700}>
              {formatNumber(s.helpedCount)} personne{s.helpedCount > 1 ? 's' : ''}
            </Text>
            .
          </>
        ) : (
          'Personne n’a encore indiqué que ce message l’a aidé.'
        )}
      </Text>
      {reasons.length > 0 && (
        <Group gap={6} mt="sm" wrap="wrap">
          {reasons.map((r) => (
            <Badge key={r} variant="light" color="grape" tt="none" radius="sm">
              {impactReasonLabels[r]} · {formatNumber(s.reasons[r])}
            </Badge>
          ))}
        </Group>
      )}
      <Stack gap={4} mt="sm">
        <Text size="sm" c="dimmed">
          {formatNumber(s.testimonies.APPROVED)} témoignage{s.testimonies.APPROVED > 1 ? 's' : ''} publié{s.testimonies.APPROVED > 1 ? 's' : ''}
          {pending > 0 ? ` · ${formatNumber(pending)} à valider` : ''}
        </Text>
        {s.testimonies.PENDING + s.testimonies.APPROVED + s.testimonies.REJECTED > 0 && (
          <Button
            component={Link}
            to={`/o/${orgId}/testimonies?teaching=${teachingId}${pending > 0 ? '' : '&tab=APPROVED'}`}
            variant="subtle"
            size="xs"
            px={0}
            style={{ alignSelf: 'flex-start' }}
          >
            {pending > 0 ? 'Relire les témoignages' : 'Voir les témoignages'}
          </Button>
        )}
      </Stack>
      <Text size="xs" c="dimmed" mt={4}>
        L’équipe de l’église n’est pas comptée.
      </Text>
    </Card>
  );
}
