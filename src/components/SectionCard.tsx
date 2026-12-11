import { Anchor, Card, Group, Stack, Text, Title } from '@mantine/core';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

/** Carte blanche avec titre, sous-titre et lien d'action optionnel. */
export function SectionCard({
  title,
  description,
  action,
  children,
  h,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: { label: string; to: string };
  children: ReactNode;
  h?: string | number;
}) {
  return (
    <Card h={h}>
      <Group justify="space-between" align="flex-start" mb="md" wrap="nowrap">
        <Stack gap={2}>
          <Title order={4}>{title}</Title>
          {description && (
            <Text size="sm" c="dimmed">
              {description}
            </Text>
          )}
        </Stack>
        {action && (
          <Anchor component={Link} to={action.to} size="sm" fw={500}>
            {action.label}
          </Anchor>
        )}
      </Group>
      {children}
    </Card>
  );
}
