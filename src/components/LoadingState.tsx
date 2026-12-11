import { Alert, Center, Loader } from '@mantine/core';
import { IconAlertCircle } from '@tabler/icons-react';

export function LoadingState() {
  return (
    <Center py="xl">
      <Loader />
    </Center>
  );
}

export function ErrorState({ error }: { error: unknown }) {
  return (
    <Alert color="red" icon={<IconAlertCircle size={18} />} title="Impossible de charger">
      {error instanceof Error ? error.message : 'Une erreur est survenue.'}
    </Alert>
  );
}
