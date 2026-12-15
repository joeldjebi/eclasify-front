import { Button, Center, Loader, Stack, Text, ThemeIcon } from '@mantine/core';
import { IconCloudOff, IconRefresh, IconSparkles } from '@tabler/icons-react';
import { friendlyError, offlineMessage, technicalDetails } from '@/api/errors';
import { useT } from '@/i18n';

export function LoadingState() {
  return (
    <Center py="xl">
      <Loader />
    </Center>
  );
}

/**
 * Contenu qui n'a pas pu s'afficher : message rassurant, bouton « Réessayer » (par défaut,
 * recharge la page). Jamais de rouge ni de détail technique (sauf « Détails » en développement).
 */
export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useT();
  const message = friendlyError(error);
  const offline = message === offlineMessage();
  const details = technicalDetails(error);
  return (
    <Center py="xl">
      <Stack align="center" gap="xs" maw={440} ta="center">
        <ThemeIcon size={48} radius="xl" variant="light" color={offline ? 'gray' : 'blue'}>
          {offline ? <IconCloudOff size={24} /> : <IconSparkles size={24} />}
        </ThemeIcon>
        <Text fw={600}>{offline ? t('errors.offlineTitle') : t('errors.softTitle')}</Text>
        <Text c="dimmed" size="sm">
          {message}
        </Text>
        <Button
          variant="light"
          size="xs"
          mt="xs"
          leftSection={<IconRefresh size={14} />}
          onClick={onRetry ?? (() => window.location.reload())}
        >
          {t('common.retry')}
        </Button>
        {details && (
          <Text size="xs" c="dimmed" ff="monospace">
            {t('common.details', { details })}
          </Text>
        )}
      </Stack>
    </Center>
  );
}
