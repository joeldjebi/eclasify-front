import { Badge, Box, Group, Stack, Text, ThemeIcon } from '@mantine/core';
import { IconHeart, IconPlayerPlayFilled, IconShare3 } from '@tabler/icons-react';
import { coverBackground } from '@/utils/covers';
import { useT } from '@/i18n';
import { formatDuration } from '@/utils/format';
import classes from './editor.module.css';

/** Aperçu de la fiche du message telle que les fidèles la verront dans l'application. */
export function AppPreview({
  seed,
  title,
  preacherName,
  preacherTitle,
  orgName,
  coverUrl,
  fallbackUrl,
  durationSec,
  kind,
  seriesTitle,
  episodeNumber,
  themes,
}: {
  seed: string;
  title: string;
  preacherName: string;
  preacherTitle?: string | null;
  orgName: string;
  coverUrl: string | null | undefined;
  /** Image carrée de secours (logo) */
  fallbackUrl?: string | null;
  durationSec: number | null | undefined;
  kind: 'AUDIO' | 'VIDEO' | null;
  seriesTitle?: string | null;
  episodeNumber?: number | '' | null;
  themes: string[];
}) {
  const { t } = useT();
  return (
    <div className={classes.phone} aria-label={t('teachingEdit.preview.aria')}>
      <Box
        style={{
          aspectRatio: kind === 'VIDEO' ? '16 / 9' : '1',
          borderRadius: 16,
          overflow: 'hidden',
          background: coverBackground(seed),
          position: 'relative',
        }}
      >
        {coverUrl ? (
          <img src={coverUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
        ) : fallbackUrl ? (
          <img
            src={fallbackUrl}
            alt=""
            style={{ position: 'absolute', inset: '20%', width: '60%', height: '60%', objectFit: 'cover', borderRadius: 12 }}
          />
        ) : (
          <Text c="white" fw={700} size="lg" lineClamp={3} style={{ position: 'absolute', left: 16, right: 16, bottom: 16, lineHeight: 1.2 }}>
            {title || t('teachingEdit.preview.placeholderTitle')}
          </Text>
        )}
      </Box>
      <Stack gap={4} mt="md">
        {seriesTitle && (
          <Text size="xs" c="gray.5" tt="uppercase" fw={600} style={{ letterSpacing: '0.04em' }}>
            {seriesTitle}
            {episodeNumber ? ` · ${t('teachings.episode', { n: episodeNumber })}` : ''}
          </Text>
        )}
        <Text fw={700} size="lg" lh={1.25}>
          {title || t('teachingEdit.preview.placeholderTitle')}
        </Text>
        <Text size="sm" c="gray.4">
          {preacherName}
          {preacherTitle ? ` · ${preacherTitle}` : ''}
        </Text>
        <Text size="xs" c="gray.5">
          {orgName}
          {durationSec ? ` · ${formatDuration(durationSec)}` : ''}
        </Text>
      </Stack>
      {themes.length > 0 && (
        <Group gap={6} mt="sm">
          {themes.map((theme) => (
            <Badge key={theme} variant="outline" color="gray.4" radius="xl" tt="none" fw={500}>
              {theme}
            </Badge>
          ))}
        </Group>
      )}
      <Group justify="space-between" mt="md">
        <Group gap="md">
          <IconHeart size={22} />
          <IconShare3 size={22} />
        </Group>
        <ThemeIcon size={48} radius="xl" color="white" c="dark" variant="filled" aria-hidden>
          <IconPlayerPlayFilled size={22} />
        </ThemeIcon>
      </Group>
    </div>
  );
}
