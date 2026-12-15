import { ActionIcon, Group, NativeSelect, Slider, Stack, Text } from '@mantine/core';
import { IconPlayerPauseFilled, IconPlayerPlayFilled } from '@tabler/icons-react';
import { useEffect, useRef, useState } from 'react';
import { useT } from '@/i18n';
import { clock } from './media';

/** Un seul aperçu joue à la fois : chaque lecteur écoute cet événement et se met en pause. */
export const PLAY_EVENT = 'eclesify:preview-play';

const RATES = ['0.75', '1', '1.25', '1.5', '2'];

/**
 * Lecteur d'écoute avant envoi : lecture/pause, barre de progression, vitesse. Lit le fichier
 * local (lien `blob:`) ou, à la reprise d'un brouillon, le fichier déjà envoyé.
 */
export function PreviewPlayer({ id, src, kind, label }: { id: string; src: string; kind: 'AUDIO' | 'VIDEO'; label: string }) {
  const { t, lang } = useT();
  const ref = useRef<HTMLVideoElement & HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [rate, setRate] = useState('1');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const onOther = (e: Event) => {
      if ((e as CustomEvent<string>).detail !== id) ref.current?.pause();
    };
    window.addEventListener(PLAY_EVENT, onOther);
    return () => window.removeEventListener(PLAY_EVENT, onOther);
  }, [id]);

  useEffect(() => {
    if (ref.current) ref.current.playbackRate = Number(rate);
  }, [rate]);

  const toggle = () => {
    const el = ref.current;
    if (!el) return;
    if (el.paused) {
      window.dispatchEvent(new CustomEvent(PLAY_EVENT, { detail: id }));
      el.play().catch(() => setFailed(true));
    } else {
      el.pause();
    }
  };

  const common = {
    ref,
    src,
    preload: 'metadata' as const,
    onPlay: () => setPlaying(true),
    onPause: () => setPlaying(false),
    onEnded: () => setPlaying(false),
    onTimeUpdate: () => setTime(ref.current?.currentTime ?? 0),
    onLoadedMetadata: () => {
      setDuration(ref.current?.duration ?? 0);
      if (ref.current) ref.current.playbackRate = Number(rate);
    },
    onError: () => setFailed(true),
  };

  if (failed) {
    return (
      <Text size="sm" c="dimmed">
        {t('seriesBatch.player.cantPlay')}
      </Text>
    );
  }

  return (
    <Stack gap={6}>
      {kind === 'VIDEO' ? (
        <video {...common} playsInline onClick={toggle} style={{ width: '100%', maxWidth: 360, maxHeight: 200, borderRadius: 12, background: '#000', cursor: 'pointer' }} />
      ) : (
        <audio {...common} />
      )}
      <Group gap="sm" wrap="nowrap">
        <ActionIcon
          size={44}
          radius="xl"
          variant={playing ? 'filled' : 'light'}
          onClick={toggle}
          aria-label={playing ? t('seriesBatch.player.pause', { label }) : t('seriesBatch.player.play', { label })}
        >
          {playing ? <IconPlayerPauseFilled size={20} /> : <IconPlayerPlayFilled size={20} />}
        </ActionIcon>
        <Slider
          style={{ flex: 1 }}
          min={0}
          max={Math.max(1, Math.floor(duration))}
          step={1}
          value={Math.min(Math.floor(time), Math.floor(duration) || 0)}
          onChange={(v) => {
            if (ref.current) ref.current.currentTime = v;
            setTime(v);
          }}
          label={(v) => clock(v)}
          size="sm"
          aria-label={t('seriesBatch.player.position', { label })}
        />
        <Text size="sm" c="dimmed" style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
          {clock(time)} / {clock(duration)}
        </Text>
        <NativeSelect
          size="xs"
          w={78}
          aria-label={t('seriesBatch.player.speed')}
          value={rate}
          onChange={(e) => setRate(e.currentTarget.value)}
          data={RATES.map((r) => ({ value: r, label: `${lang === 'fr' ? r.replace('.', ',') : r}×` }))}
        />
      </Group>
    </Stack>
  );
}
