import { Alert, Badge, Button, Card, Group, Loader, Stack, Text } from '@mantine/core';
import { modals } from '@mantine/modals';
import { IconAlertCircle, IconLanguage } from '@tabler/icons-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  type SubtitleLanguage,
  generateSubtitles,
  isSubtitleBusy,
  publishSubtitleTrack,
  subtitlesKey,
  unpublishSubtitleTrack,
  useSubtitles,
} from '@/api/subtitles';
import { useT } from '@/i18n';
import { notifyError, notifySuccess } from '@/utils/notify';
import { SubtitleEditor } from './SubtitleEditor';

const LANGUAGES: SubtitleLanguage[] = ['fr', 'en'];

/** Bloc « Sous-titres » de la fiche d'un enseignement : état de la génération, une ligne par langue. */
export function SubtitlesBlock({ teachingId, mediaUrl, mediaKind }: { teachingId: string; mediaUrl: string | null; mediaKind: 'VIDEO' | 'AUDIO' | null }) {
  const { t } = useT();
  const queryClient = useQueryClient();
  const state = useSubtitles(teachingId);
  const [editing, setEditing] = useState<SubtitleLanguage | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: subtitlesKey(teachingId) });

  const toggle = useMutation({
    mutationFn: ({ language, publish }: { language: SubtitleLanguage; publish: boolean }) =>
      publish ? publishSubtitleTrack(teachingId, language) : unpublishSubtitleTrack(teachingId, language),
    onSuccess: async (_r, v) => {
      notifySuccess(v.publish ? t('subtitles.published_done') : t('subtitles.unpublished_done'));
      await refresh();
    },
    onError: notifyError,
  });
  const generate = useMutation({
    mutationFn: (force: boolean) => generateSubtitles(teachingId, force),
    onSuccess: async () => {
      notifySuccess(t('subtitles.generateStarted'));
      await refresh();
    },
    onError: notifyError,
  });

  const s = state.data;
  if (state.isLoading) return <Loader size="sm" />;
  if (!s) return null;
  if (!s.enabled) {
    return (
      <Text size="sm" c="dimmed">
        {t('subtitles.soon')}
      </Text>
    );
  }

  const busy = isSubtitleBusy(s.status);
  const regenerate = () =>
    modals.open({
      title: t('subtitles.regenTitle'),
      children: (
        <Stack>
          <Text size="sm">{t('subtitles.regenText')}</Text>
          <Group justify="flex-end">
            <Button
              variant="default"
              color="red"
              onClick={() => {
                modals.closeAll();
                generate.mutate(true);
              }}
            >
              {t('subtitles.regenForce')}
            </Button>
            <Button
              onClick={() => {
                modals.closeAll();
                generate.mutate(false);
              }}
            >
              {t('subtitles.regenKeep')}
            </Button>
          </Group>
        </Stack>
      ),
    });

  return (
    <Stack gap="sm">
      <Group gap="xs" wrap="nowrap">
        {busy && <Loader size="xs" />}
        <Text size="sm" fw={500}>
          {t(`subtitles.status.${s.status}`)}
        </Text>
      </Group>
      {s.status === 'FAILED' && (
        <Alert color="orange" variant="light" icon={<IconAlertCircle size={18} />}>
          {s.error ? t('subtitles.failedReason', { reason: s.error }) : t('subtitles.status.FAILED')}
        </Alert>
      )}

      {LANGUAGES.map((lang) => {
        const track = s.tracks.find((x) => x.language === lang);
        return (
          <Card key={lang} withBorder radius="md" p="sm">
            <Group justify="space-between" wrap="wrap" gap="xs">
              <Group gap="xs">
                <IconLanguage size={18} />
                <Text fw={600} size="sm">
                  {t(`subtitles.lang.${lang}`)}
                </Text>
                {track ? (
                  <>
                    <Badge variant="light" color="gray">
                      {t(`subtitles.source.${track.source}`)}
                    </Badge>
                    <Badge variant="light" color={track.published ? 'green' : 'yellow'}>
                      {track.published ? t('subtitles.published') : t('subtitles.draft')}
                    </Badge>
                    <Text size="xs" c="dimmed">
                      {t('subtitles.cues', { n: track.cuesCount })}
                    </Text>
                  </>
                ) : (
                  <Text size="sm" c="dimmed">
                    {t('subtitles.noTrack')}
                  </Text>
                )}
              </Group>
              {track && (
                <Group gap="xs">
                  <Button size="xs" variant="default" onClick={() => setEditing(lang)}>
                    {t('subtitles.review')}
                  </Button>
                  <Button
                    size="xs"
                    variant={track.published ? 'subtle' : 'filled'}
                    color={track.published ? 'gray' : undefined}
                    loading={toggle.isPending && toggle.variables?.language === lang}
                    onClick={() => toggle.mutate({ language: lang, publish: !track.published })}
                  >
                    {track.published ? t('subtitles.unpublish') : t('subtitles.publish')}
                  </Button>
                </Group>
              )}
            </Group>
          </Card>
        );
      })}

      <Group>
        <Button size="xs" variant="light" disabled={busy} loading={generate.isPending} onClick={s.tracks.length ? regenerate : () => generate.mutate(false)}>
          {s.tracks.length ? t('subtitles.regenerate') : t('subtitles.generate')}
        </Button>
      </Group>

      <SubtitleEditor teachingId={teachingId} language={editing} mediaUrl={mediaUrl} mediaKind={mediaKind} onClose={() => setEditing(null)} />
    </Stack>
  );
}
