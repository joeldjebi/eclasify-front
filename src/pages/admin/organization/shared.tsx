import { Badge, Group, Paper, Skeleton, Stack, Text, ThemeIcon, Tooltip } from '@mantine/core';
import type { Icon } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import type { OrgRole } from '@/api/admin';
import { orgRoleLabels } from '@/utils/adminLabels';

/** Onglets de la fiche d'un ministère (paramètre d'URL ?tab=). */
export type OrgTab = 'overview' | 'branches' | 'team' | 'preachers' | 'teachings' | 'series' | 'lives' | 'finances' | 'moderation' | 'testimonies' | 'verification' | 'journal';

/** Ouvre un onglet, éventuellement avec des filtres de tableau (paramètres d'URL). */
export type OpenTab = (tab: OrgTab, params?: Record<string, string>) => void;

/** Pastille de rôle, avec la branche concernée. */
export function RoleBadge({ role, branch }: { role: OrgRole; branch?: { name: string; isMain: boolean } }) {
  const r = orgRoleLabels[role];
  return (
    <Badge variant="light" color={r.color} radius="sm" size="sm" tt="none" fw={500}>
      {r.label}
      {branch && role !== 'ORG_ADMIN' ? ` · ${branch.isMain ? 'Église mère' : branch.name}` : ''}
    </Badge>
  );
}

/** Indicateur clé : icône, grand chiffre, libellé et précision (ex : « +12 sur 30 jours »). */
export function KpiTile({
  label,
  value,
  caption,
  icon: IconCmp,
  color = 'blue',
  hint,
  onClick,
}: {
  label: string;
  value: ReactNode;
  caption?: ReactNode;
  icon: Icon;
  color?: string;
  hint?: string;
  onClick?: () => void;
}) {
  const tile = (
    <Paper
      radius="lg"
      p="md"
      bg="var(--app-surface-muted)"
      h="100%"
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => (e.key === 'Enter' || e.key === ' ') && onClick() : undefined}
      style={onClick ? { cursor: 'pointer' } : undefined}
    >
      <Group gap="xs" wrap="nowrap" mb={8}>
        <ThemeIcon variant="light" color={color} radius="md" size={30}>
          <IconCmp size={17} stroke={1.7} />
        </ThemeIcon>
        <Text size="sm" c="dimmed" lh={1.2}>
          {label}
        </Text>
      </Group>
      <Text fz={24} fw={700} lh={1.15} style={{ letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums' }}>
        {value}
      </Text>
      {caption && (
        <Text size="xs" c="dimmed" mt={4}>
          {caption}
        </Text>
      )}
    </Paper>
  );
  return hint ? (
    <Tooltip label={hint} multiline w={260} openDelay={300}>
      {tile}
    </Tooltip>
  ) : (
    tile
  );
}

export function KpiTileSkeleton() {
  return (
    <Paper radius="lg" p="md" bg="var(--app-surface-muted)">
      <Group gap="xs" mb={10}>
        <Skeleton height={30} width={30} radius="md" />
        <Skeleton height={12} width="55%" />
      </Group>
      <Skeleton height={24} width="45%" mb={8} />
      <Skeleton height={10} width="70%" />
    </Paper>
  );
}

/** Ligne « libellé : valeur » d'une fiche d'identité. */
export function InfoRow({ label, children, icon: IconCmp }: { label: string; children: ReactNode; icon?: Icon }) {
  return (
    <Group gap="sm" wrap="nowrap" align="flex-start">
      {IconCmp && <IconCmp size={17} stroke={1.6} color="var(--app-text-secondary)" style={{ marginTop: 2, flexShrink: 0 }} />}
      <Stack gap={0} style={{ minWidth: 0 }}>
        <Text size="xs" c="dimmed">
          {label}
        </Text>
        <Text size="sm" style={{ wordBreak: 'break-word' }} component="div">
          {children}
        </Text>
      </Stack>
    </Group>
  );
}

/** Lignes grises en attendant le contenu d'une carte. */
export function LinesSkeleton({ lines = 4 }: { lines?: number }) {
  return (
    <Stack gap="sm">
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} height={14} width={`${90 - ((i * 17) % 40)}%`} />
      ))}
    </Stack>
  );
}
