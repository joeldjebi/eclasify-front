import { Card, Grid, Group, Skeleton, Stack } from '@mantine/core';
import { useT } from '@/i18n';

/** Squelette de la page pendant le chargement (étapes, carte principale, résumé). */
export function FormSkeleton({ steps = 5, aside = true }: { steps?: number; aside?: boolean }) {
  const { t } = useT();
  return (
    <Stack gap="lg" aria-busy="true" aria-label={t('teachingForm.loadingForm')}>
      <Group gap="md" wrap="nowrap">
        {Array.from({ length: steps }, (_, i) => (
          <Group key={i} gap="xs" wrap="nowrap" style={{ flex: 1 }}>
            <Skeleton circle height={36} />
            <Skeleton height={12} radius="xl" visibleFrom="sm" style={{ flex: 1 }} />
          </Group>
        ))}
      </Group>
      <Grid gap="lg">
        <Grid.Col span={{ base: 12, md: aside ? 8 : 12 }}>
          <Card radius="xl" p="xl">
            <Skeleton height={22} width="40%" radius="xl" mb="sm" />
            <Skeleton height={12} width="70%" radius="xl" mb="xl" />
            <Stack gap="md">
              <Skeleton height={110} radius="lg" />
              <Skeleton height={110} radius="lg" />
              <Skeleton height={46} radius="md" />
            </Stack>
          </Card>
        </Grid.Col>
        {aside && (
          <Grid.Col span={{ base: 12, md: 4 }} visibleFrom="md">
            <Card radius="xl">
              <Skeleton height={18} width="50%" radius="xl" mb="md" />
              <Stack gap="sm">
                {[0, 1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} height={12} radius="xl" />
                ))}
              </Stack>
            </Card>
          </Grid.Col>
        )}
      </Grid>
    </Stack>
  );
}
