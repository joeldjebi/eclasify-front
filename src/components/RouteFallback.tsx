import { Center, Loader } from '@mantine/core';

/** Repli discret pendant le chargement d'une page paresseuse (plein écran, centré). */
export function RouteFallback() {
  return (
    <Center mih="60vh">
      <Loader />
    </Center>
  );
}
