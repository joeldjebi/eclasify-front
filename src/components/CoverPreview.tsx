import { Box, Group, Stack, Text } from '@mantine/core';
import type { CoverSource } from '@/api/types';
import { useT } from '@/i18n';
import { coverBackground, coverSourceLabels } from '@/utils/covers';

/**
 * Une vignette telle que l'app la montre : l'image recadrée au centre, ou, sans image
 * adaptée, l'image carrée (logo) posée sur un fond coloré, ou la couverture générée.
 */
function Tile({
  width,
  height,
  url,
  fallbackUrl,
  seed,
  title,
}: {
  width: number;
  height: number;
  url: string | null;
  fallbackUrl: string | null;
  seed: string;
  title: string;
}) {
  const background = coverBackground(seed);
  return (
    <Box
      w={width}
      h={height}
      style={{ borderRadius: 8, overflow: 'hidden', position: 'relative', background, flexShrink: 0 }}
    >
      {url ? (
        <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      ) : fallbackUrl ? (
        <img
          src={fallbackUrl}
          alt=""
          style={{ height: '70%', aspectRatio: '1', objectFit: 'cover', borderRadius: 8, position: 'absolute', top: '15%', left: '50%', transform: 'translateX(-50%)' }}
        />
      ) : (
        <Text
          c="white"
          fw={600}
          size="xs"
          lineClamp={2}
          style={{ position: 'absolute', left: 8, right: 8, bottom: 8, lineHeight: 1.15 }}
        >
          {title}
        </Text>
      )}
    </Box>
  );
}

/**
 * Aperçu de la pochette dans l'app : carte carrée (audio, séries, mini-lecteur, écran
 * verrouillé) et carte 16:9 (vidéo), avec l'origine de l'image utilisée.
 */
export function CoverPreview({
  seed,
  title,
  squareUrl,
  wideUrl,
  source,
  note,
}: {
  seed: string;
  title: string;
  squareUrl: string | null | undefined;
  wideUrl: string | null | undefined;
  source: CoverSource | null | undefined;
  /** Précision affichée sous l'origine (ex : aperçu avant enregistrement) */
  note?: string;
}) {
  const { t } = useT();
  const square = squareUrl ?? null;
  const wide = wideUrl ?? null;
  return (
    <Stack gap="xs">
      <Text size="sm" fw={500}>
        {t('covers.previewTitle')}
      </Text>
      <Group gap="md" align="flex-end" wrap="wrap">
        <Stack gap={4} align="center">
          <Tile width={96} height={96} url={square} fallbackUrl={null} seed={seed} title={title} />
          <Text size="xs" c="dimmed">
            {t('covers.square')}
          </Text>
        </Stack>
        <Stack gap={4} align="center">
          <Tile width={171} height={96} url={wide} fallbackUrl={wide ? null : square} seed={seed} title={title} />
          <Text size="xs" c="dimmed">
            {t('covers.wide')}
          </Text>
        </Stack>
      </Group>
      <Text size="xs" c="dimmed">
        {t('covers.imageUsed', { source: coverSourceLabels[source ?? 'none'] })}
        {note ? ` · ${note}` : ''}
      </Text>
    </Stack>
  );
}
