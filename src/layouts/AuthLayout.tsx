import { Box, Center, Paper, Stack, Text, Title } from '@mantine/core';
import type { ReactNode } from 'react';
import { Outlet } from 'react-router';
import { BrandLogo } from '@/components/BrandLogo';
import { useT } from '@/i18n';
import { LanguageSwitcher } from '@/i18n/LanguageSwitcher';

/** Cadre des pages de connexion ; [children] remplace la page de la route (écrans affichés hors routeur). */
export function AuthLayout({ children }: { children?: ReactNode }) {
  const { t } = useT();
  return (
    <Box bg="var(--app-bg)" mih="100vh">
      <Center mih="100vh" p="md">
        <Stack w="100%" maw={420} gap="xl">
          <Stack gap={10} align="center">
            <Title order={1} style={{ lineHeight: 0 }}>
              <BrandLogo width={140} />
            </Title>
            <Text c="dimmed" size="sm">
              {t('authLayout.tagline')}
            </Text>
            <LanguageSwitcher />
          </Stack>
          <Paper p="xl" radius="xl" withBorder shadow="sm" style={{ borderColor: 'var(--app-border)' }}>
            {children ?? <Outlet />}
          </Paper>
        </Stack>
      </Center>
    </Box>
  );
}
