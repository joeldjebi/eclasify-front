import { Button, Stack, Text, ThemeIcon, Title } from '@mantine/core';
import { IconLinkOff } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { LinkProblemKind } from '@/utils/linkProblem';
import { useT } from '@/i18n';

/** Lien expiré, déjà utilisé, remplacé ou invalide : explication et action de repli. */
export function LinkProblem({
  scope,
  kind,
  action,
}: {
  scope: 'reset' | 'verify';
  kind: LinkProblemKind;
  action: ReactNode;
}) {
  const { t } = useT();
  return (
    <Stack align="center" ta="center" gap="sm">
      <ThemeIcon size={56} radius="xl" variant="light" color="orange">
        <IconLinkOff size={30} />
      </ThemeIcon>
      <Title order={3}>{t(`auth.${scope}.problem.${kind}Title`)}</Title>
      <Text size="sm" c="dimmed">
        {t(`auth.${scope}.problem.${kind}Body`)}
      </Text>
      {action}
    </Stack>
  );
}

export function LinkButton({ children, to }: { children: ReactNode; to: string }) {
  return (
    <Button component={Link} to={to} fullWidth mt="xs">
      {children}
    </Button>
  );
}
