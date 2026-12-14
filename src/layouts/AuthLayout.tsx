import { Box, Center, Paper, Stack, Text, Title } from '@mantine/core';
import { Outlet } from 'react-router';
import { BrandLogo } from '@/components/BrandLogo';

export function AuthLayout() {
  return (
    <Box bg="var(--app-bg)" mih="100vh">
      <Center mih="100vh" p="md">
        <Stack w="100%" maw={420} gap="xl">
          <Stack gap={10} align="center">
            <Title order={1} style={{ lineHeight: 0 }}>
              <BrandLogo width={176} />
            </Title>
            <Text c="dimmed" size="sm">
              L'espace de travail de votre ministère
            </Text>
          </Stack>
          <Paper p="xl" radius="xl" withBorder shadow="sm" style={{ borderColor: 'var(--app-border)' }}>
            <Outlet />
          </Paper>
        </Stack>
      </Center>
    </Box>
  );
}
