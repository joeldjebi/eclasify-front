import { Group, Stack, Text, Title } from '@mantine/core';
import type { ReactNode } from 'react';

/** Grand titre de page (style Apple) avec actions à droite. */
export function PageHeader({ title, description, actions }: { title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <Group justify="space-between" align="flex-end" mt="md" mb={28} wrap="wrap" gap="md">
      <Stack gap={6}>
        <Title order={1}>{title}</Title>
        {description && (
          <Text c="dimmed" size="md">
            {description}
          </Text>
        )}
      </Stack>
      {actions && <Group gap="sm">{actions}</Group>}
    </Group>
  );
}
