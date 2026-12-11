import { Box, Center, Paper, Stack, Text, Title } from '@mantine/core';
import { Outlet } from 'react-router';

export function AuthLayout() {
  return (
    <Box bg="gray.0" mih="100vh">
      <Center mih="100vh" p="md">
        <Stack w="100%" maw={440} gap="lg">
          <Stack gap={2} align="center">
            <Title order={1} c="violet.7">
              Eclesify
            </Title>
            <Text c="dimmed" size="sm">
              L'espace de travail de votre ministère
            </Text>
          </Stack>
          <Paper withBorder shadow="sm" p="xl" radius="lg">
            <Outlet />
          </Paper>
        </Stack>
      </Center>
    </Box>
  );
}
