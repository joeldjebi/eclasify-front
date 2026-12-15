import { Group, Paper, Text } from '@mantine/core';
import type { Icon } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { useLanguage } from '@/i18n';
import { formatNumber } from '@/utils/format';

/** Carte d'indicateur sur surface grise : libellé, icône, grand chiffre (formaté selon la langue), précision. */
export function StatCard({ label, value, caption, icon: IconCmp }: { label: string; value: ReactNode; caption?: ReactNode; icon: Icon }) {
  useLanguage();
  return (
    <Paper radius="lg" p="lg" bg="var(--app-surface-muted)">
      <Group justify="space-between" mb="sm" wrap="nowrap">
        <Text size="sm" c="dimmed">
          {label}
        </Text>
        <IconCmp size={20} stroke={1.6} color="var(--app-text-secondary)" />
      </Group>
      <Text fz={30} fw={700} lh={1.1} style={{ letterSpacing: '-0.02em' }}>
        {typeof value === 'number' ? formatNumber(value) : value}
      </Text>
      {caption && (
        <Text size="sm" c="dimmed" mt={6}>
          {caption}
        </Text>
      )}
    </Paper>
  );
}
