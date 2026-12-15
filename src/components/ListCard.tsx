import { Card, Group, Pagination, Text } from '@mantine/core';
import type { ReactNode } from 'react';
import { useT } from '@/i18n';

/** Carte de liste : compteur « 1–20 sur 42 » en tête, pagination en pied. */
export function ListCard({
  total,
  page = 1,
  limit,
  onPageChange,
  unit,
  children,
}: {
  total: number;
  page?: number;
  limit?: number;
  onPageChange?: (page: number) => void;
  unit: string;
  children: ReactNode;
}) {
  const { t } = useT();
  const from = total === 0 ? 0 : limit ? (page - 1) * limit + 1 : 1;
  const to = limit ? Math.min(page * limit, total) : total;
  return (
    <Card p={0}>
      <Text size="sm" c="dimmed" px="lg" py="sm" style={{ borderBottom: '1px solid var(--app-border)' }}>
        {t('dataTable.range', { from, to, total, unit })}
      </Text>
      {children}
      {limit && onPageChange && total > limit && (
        <Group justify="center" p="md" style={{ borderTop: '1px solid var(--app-border)' }}>
          <Pagination total={Math.ceil(total / limit)} value={page} onChange={onPageChange} radius="xl" />
        </Group>
      )}
    </Card>
  );
}
