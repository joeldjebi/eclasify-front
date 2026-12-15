import { Badge, Button, Card, Group, Stack, Text, Title } from '@mantine/core';
import { IconHeartHandshake } from '@tabler/icons-react';
import { Link } from 'react-router';
import { IMPACT_REASONS, impactReasonLabels, useImpactStats } from '@/api/testimonies';
import { useT } from '@/i18n';
import { formatNumber } from '@/utils/format';

/** Fiche d'une prédication : « ce message a aidé N personnes », raisons et témoignages. */
export function ImpactCard({ teachingId, orgId }: { teachingId: string; orgId: string }) {
  const { t, tr } = useT();
  const stats = useImpactStats(teachingId);
  if (!stats.data) return null;
  const s = stats.data;
  const reasons = IMPACT_REASONS.filter((r) => s.reasons[r] > 0).sort((a, b) => s.reasons[b] - s.reasons[a]);
  const pending = s.testimonies.PENDING;
  return (
    <Card radius="xl">
      <Group gap="xs" mb="xs" wrap="nowrap">
        <IconHeartHandshake size={20} stroke={1.6} color="var(--mantine-color-grape-6)" />
        <Title order={4}>{t('testimonies.impact.title')}</Title>
      </Group>
      <Text size="sm">
        {s.helpedCount > 0 ? (
          tr('testimonies.impact.helped', {
            people: (
              <Text span fw={700}>
                {t('testimonies.impact.people', { count: s.helpedCount })}
              </Text>
            ),
          })
        ) : (
          t('testimonies.impact.nobody')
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
          {t('testimonies.impact.published', { count: s.testimonies.APPROVED })}
          {pending > 0 ? ` · ${t('testimonies.impact.pending', { n: formatNumber(pending) })}` : ''}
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
            {pending > 0 ? t('testimonies.impact.review') : t('testimonies.impact.view')}
          </Button>
        )}
      </Stack>
      <Text size="xs" c="dimmed" mt={4}>
        {t('testimonies.impact.teamExcluded')}
      </Text>
    </Card>
  );
}
