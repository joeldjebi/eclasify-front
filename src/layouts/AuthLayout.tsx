import { Box, Center, Group, Paper, Stack, Text, ThemeIcon, Title } from '@mantine/core';
import { IconBuildingChurch } from '@tabler/icons-react';
import { Outlet } from 'react-router';

export function AuthLayout() {
  return (
    <Box bg="var(--app-sidebar-bg)" mih="100vh">
      <Center mih="100vh" p="md">
        <Stack w="100%" maw={420} gap="xl">
          <Stack gap={10} align="center">
            <Group gap="sm">
              <ThemeIcon size={44} radius={12} color="dark" variant="filled">
                <IconBuildingChurch size={24} stroke={1.6} />
              </ThemeIcon>
              <Title order={2}>Eclesify</Title>
            </Group>
            <Text c="dimmed" size="sm">
              L'espace de travail de votre ministère
            </Text>
          </Stack>
          <Paper p="xl" radius="xl" withBorder style={{ borderColor: 'var(--app-border)' }}>
            <Outlet />
          </Paper>
        </Stack>
      </Center>
    </Box>
  );
}
