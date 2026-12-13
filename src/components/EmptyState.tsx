import { Stack, Text, ThemeIcon, Title } from '@mantine/core';
import type { Icon } from '@tabler/icons-react';
import type { ReactNode } from 'react';

/** État vide : icône, phrase claire et action pour démarrer. */
export function EmptyState({
  icon: IconCmp,
  title,
  description,
  action,
  py = 48,
}: {
  icon: Icon;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  py?: number;
}) {
  return (
    <Stack align="center" gap={8} py={py} px="md" ta="center">
      <ThemeIcon size={52} radius="xl" variant="light" color="gray">
        <IconCmp size={28} stroke={1.5} />
      </ThemeIcon>
      <Title order={4} mt={4}>
        {title}
      </Title>
      {description && (
        <Text size="sm" c="dimmed" maw={440}>
          {description}
        </Text>
      )}
      {action && <div style={{ marginTop: 8 }}>{action}</div>}
    </Stack>
  );
}
