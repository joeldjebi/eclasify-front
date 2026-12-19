import { Alert, Button, Drawer, Group, Loader, Stack, Text, Textarea, TextInput } from '@mantine/core';
import { modals } from '@mantine/modals';
import { IconSearch } from '@tabler/icons-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  MAX_CUE_LENGTH,
  type SubtitleLanguage,
  saveSubtitleTrack,
  subtitlesKey,
  useSubtitleTrack,
} from '@/api/subtitles';
import { useT } from '@/i18n';
import { notifyError, notifySuccess } from '@/utils/notify';

const ROW_HEIGHT = 112;
const OVERSCAN = 4;

/** 75.3 → « 01:15.3 » */
function formatCueTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
}

function cueError(text: string, t: (k: string) => string): string | null {
  if (!text.trim()) return t('subtitles.editor.empty');
  if (text.length > MAX_CUE_LENGTH) return t('subtitles.editor.tooLong');
  return null;
}

/** Relecture des sous-titres : liste virtualisée, seul le texte est modifiable. */
export function SubtitleEditor({
  teachingId,
  language,
  mediaUrl,
  mediaKind,
  onClose,
}: {
  teachingId: string;
  language: SubtitleLanguage | null;
  mediaUrl: string | null;
  mediaKind: 'VIDEO' | 'AUDIO' | null;
  onClose: () => void;
}) {
  const { t } = useT();
  const queryClient = useQueryClient();
  const track = useSubtitleTrack(teachingId, language);
  const [texts, setTexts] = useState<string[]>([]);
  const [original, setOriginal] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [scrollTop, setScrollTop] = useState(0);
  const player = useRef<HTMLMediaElement | null>(null);
  const viewport = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (track.data) {
      const x = track.data.cues.map((c) => c.text);
      setTexts(x);
      setOriginal(x);
      setQuery('');
      setScrollTop(0);
    }
  }, [track.data]);

  const cues = useMemo(() => track.data?.cues ?? [], [track.data]);
  const dirty = texts.some((x, i) => x !== original[i]);
  const errorCount = texts.filter((x) => cueError(x, t)).length;

  const visible = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return cues.map((_, i) => i).filter((i) => !q || (texts[i] ?? '').toLocaleLowerCase().includes(q));
  }, [cues, texts, query]);

  const save = useMutation({
    mutationFn: () =>
      saveSubtitleTrack(
        teachingId,
        language as SubtitleLanguage,
        cues.map((c, i) => ({ start: c.start, end: c.end, text: (texts[i] ?? c.text).trim() })),
      ),
    onSuccess: async () => {
      notifySuccess(t('subtitles.editor.saved'));
      setOriginal(texts.map((x) => x.trim()));
      setTexts((p) => p.map((x) => x.trim()));
      await queryClient.invalidateQueries({ queryKey: subtitlesKey(teachingId) });
    },
    onError: notifyError,
  });

  const close = () => {
    if (!dirty) return onClose();
    modals.openConfirmModal({
      title: t('subtitles.editor.confirmCloseTitle'),
      children: <Text size="sm">{t('subtitles.editor.confirmCloseText')}</Text>,
      labels: { confirm: t('subtitles.editor.confirmClose'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: onClose,
    });
  };

  // Fenêtrage : seules les lignes visibles sont montées
  const height = 480;
  const first = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  const last = Math.min(visible.length, Math.ceil((scrollTop + height) / ROW_HEIGHT) + OVERSCAN);

  const seek = (sec: number) => {
    if (player.current) {
      player.current.currentTime = sec;
      void player.current.play().catch(() => undefined);
    }
  };

  return (
    <Drawer
      opened={Boolean(language)}
      onClose={close}
      position="right"
      size="xl"
      title={
        <Text fw={600} fz="lg">
          {t('subtitles.editor.title', { lang: language ? t(`subtitles.lang.${language}`) : '' })}
        </Text>
      }
    >
      {track.isError ? (
        <Alert color="orange" variant="light">
          {t('subtitles.editor.loadError')}
        </Alert>
      ) : !track.data ? (
        <Loader />
      ) : (
        <Stack gap="sm">
          {mediaUrl &&
            (mediaKind === 'VIDEO' ? (
              <video ref={player as React.RefObject<HTMLVideoElement>} src={mediaUrl} controls style={{ width: '100%', maxHeight: 220, background: '#000', borderRadius: 8 }} />
            ) : (
              <audio ref={player as React.RefObject<HTMLAudioElement>} src={mediaUrl} controls style={{ width: '100%' }} />
            ))}
          <Text size="xs" c="dimmed">
            {t('subtitles.editor.timesFixed')}
          </Text>
          <TextInput
            placeholder={t('subtitles.editor.search')}
            aria-label={t('subtitles.editor.search')}
            leftSection={<IconSearch size={16} />}
            value={query}
            onChange={(e) => {
              setQuery(e.currentTarget.value);
              setScrollTop(0);
              if (viewport.current) viewport.current.scrollTop = 0;
            }}
          />
          <Text size="xs" c="dimmed">
            {t('subtitles.editor.count', { n: visible.length, total: cues.length })}
          </Text>

          <div
            ref={viewport}
            onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
            style={{ height, overflowY: 'auto', position: 'relative', border: '1px solid var(--mantine-color-default-border)', borderRadius: 8 }}
          >
            {visible.length === 0 ? (
              <Text size="sm" c="dimmed" p="md">
                {t('subtitles.editor.noMatch')}
              </Text>
            ) : (
              <div style={{ height: visible.length * ROW_HEIGHT, position: 'relative' }}>
                {visible.slice(first, last).map((cueIndex, k) => {
                  const cue = cues[cueIndex];
                  const err = cueError(texts[cueIndex] ?? '', t);
                  return (
                    <div key={cueIndex} style={{ position: 'absolute', top: (first + k) * ROW_HEIGHT, left: 0, right: 0, height: ROW_HEIGHT, padding: 8 }}>
                      <Textarea
                        label={
                          <Text span size="xs" ff="monospace" style={{ cursor: mediaUrl ? 'pointer' : undefined }} onClick={() => seek(cue.start)}>
                            {formatCueTime(cue.start)} – {formatCueTime(cue.end)}
                          </Text>
                        }
                        value={texts[cueIndex] ?? ''}
                        onChange={(e) => {
                          const v = e.currentTarget.value;
                          setTexts((p) => p.map((x, i) => (i === cueIndex ? v : x)));
                        }}
                        onFocus={() => mediaUrl && seek(cue.start)}
                        rows={2}
                        error={err}
                        styles={{ input: { resize: 'none' } }}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <Group justify="space-between">
            <Text size="sm" c={errorCount ? 'red' : 'orange'}>
              {errorCount ? t('subtitles.editor.errors', { n: errorCount }) : dirty ? t('subtitles.editor.unsaved') : ''}
            </Text>
            <Group>
              <Button variant="default" onClick={close}>
                {t('subtitles.editor.close')}
              </Button>
              <Button disabled={!dirty || errorCount > 0} loading={save.isPending} onClick={() => save.mutate()}>
                {t('subtitles.editor.save')}
              </Button>
            </Group>
          </Group>
        </Stack>
      )}
    </Drawer>
  );
}
