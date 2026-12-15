import { AspectRatio, Badge, Button, Group, Paper, Stack, Text, ThemeIcon } from '@mantine/core';
import { IconExternalLink } from '@tabler/icons-react';
import type { LivePlatform, LiveStatus } from '@/api/types';
import { useT } from '@/i18n';
import { livePlatforms, liveStatusLabels } from '@/utils/lives';
import { StatusBadge } from './StatusBadge';

/** Pastille ronde aux couleurs de la plateforme. */
export function PlatformIcon({ platform, size = 28 }: { platform: LivePlatform; size?: number }) {
  const p = livePlatforms[platform];
  return (
    <ThemeIcon size={size} radius="xl" color={p.color} variant="filled" aria-label={p.label} style={{ flexShrink: 0 }}>
      <p.icon size={Math.round(size * 0.6)} />
    </ThemeIcon>
  );
}

/** Icône + nom de la plateforme. */
export function PlatformLabel({ platform }: { platform: LivePlatform }) {
  return (
    <Group gap={8} wrap="nowrap">
      <PlatformIcon platform={platform} size={22} />
      <Text size="sm">{livePlatforms[platform].label}</Text>
    </Group>
  );
}

/** Statut d'un live : « EN DIRECT » en rouge (seul rouge autorisé), sinon pastille douce. */
export function LiveStatusBadge({ status }: { status: LiveStatus }) {
  const { t } = useT();
  if (status === 'LIVE') {
    return (
      <Badge color="red" variant="filled" radius="sm" size="md" leftSection={<span className="live-dot" />}>
        {t('lives.status.LIVE')}
      </Badge>
    );
  }
  return <StatusBadge value={liveStatusLabels[status]} dot />;
}

/** Aperçu du lecteur : vidéo intégrée (YouTube, Facebook) ou carte d'ouverture (TikTok). */
export function LivePreview({ platform, url, embedUrl, title }: { platform: LivePlatform; url: string; embedUrl: string | null; title?: string }) {
  const { t } = useT();
  const platformName = livePlatforms[platform].label;
  if (embedUrl) {
    return (
      <AspectRatio ratio={16 / 9} style={{ borderRadius: 12, overflow: 'hidden', background: '#000' }}>
        <iframe
          src={embedUrl}
          title={title || t('lives.previewTitle', { platform: platformName })}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          style={{ border: 0 }}
        />
      </AspectRatio>
    );
  }
  return (
    <Paper radius="lg" p="lg" bg="var(--app-surface-muted)">
      <Group wrap="nowrap" gap="md" align="center">
        <PlatformIcon platform={platform} size={44} />
        <Stack gap={4} style={{ flex: 1, minWidth: 0 }}>
          <Text fw={600}>{t('lives.opensOn', { platform: platformName })}</Text>
          <Text size="sm" c="dimmed">
            {t('lives.noEmbed', { platform: platformName })}
          </Text>
        </Stack>
        <Button component="a" href={url} target="_blank" rel="noopener noreferrer" variant="light" rightSection={<IconExternalLink size={16} />}>
          {t('lives.open')}
        </Button>
      </Group>
    </Paper>
  );
}
