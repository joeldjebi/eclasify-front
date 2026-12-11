import { Button, Center, Stack, Text, Title } from '@mantine/core';
import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <Center mih="100vh">
      <Stack align="center">
        <Title order={2}>Page introuvable</Title>
        <Text c="dimmed">Cette page n’existe pas ou a été déplacée.</Text>
        <Button component={Link} to="/">
          Retour à l’accueil
        </Button>
      </Stack>
    </Center>
  );
}
