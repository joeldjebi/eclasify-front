import { Alert, Badge, Button, Checkbox, Group, Loader, Radio, Stack, Text } from '@mantine/core';
import { modals } from '@mantine/modals';
import { IconAlertCircle, IconAlertTriangle, IconHeadphones, IconRobot } from '@tabler/icons-react';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { type AiVoice, type DubLanguage, type DubTrack, type DubsState, deleteDub, publishDub, startAutoDub, unpublishDub } from '@/api/dubs';
import { HlsPlayer } from '@/components/HlsPlayer';
import { useT } from '@/i18n';
import { notifyError, notifySuccess } from '@/utils/notify';

/** Écoute demandée avant publication : 30 s, ou la moitié d'un message court. */
const listenNeeded = (mediaSec: number | null) => Math.min(30, Math.max(5, (mediaSec ?? 60) / 2));

/** Au-delà, la voix est souvent pressée : l'église est prévenue (traduction trop longue). */
const FAST_WARNING = 0.2;

function VoicePicker({ value, onChange, voices }: { value: AiVoice; onChange: (v: AiVoice) => void; voices: AiVoice[] }) {
  const { t } = useT();
  return (
    <Radio.Group value={value} onChange={(v) => onChange(v as AiVoice)} label={t('dubs.auto.voice')}>
      <Group mt={6}>
        {voices.map((v) => (
          <Radio key={v} value={v} label={t(`dubs.auto.voices.${v}`)} />
        ))}
      </Group>
    </Radio.Group>
  );
}

/** Aucun doublage : choix de la voix et lancement. */
export function AutoDubStart({
  teachingId,
  language,
  state,
  onDone,
}: {
  teachingId: string;
  language: DubLanguage;
  state: DubsState;
  onDone: (s: DubsState) => void;
}) {
  const { t } = useT();
  const [voice, setVoice] = useState<AiVoice>('male');
  const start = useMutation({
    mutationFn: () => startAutoDub(teachingId, language, voice),
    onSuccess: (next) => {
      notifySuccess(t('dubs.auto.started'));
      onDone(next);
    },
    onError: notifyError,
  });
  const ready = state.auto.subtitlesReady;
  return (
    <Stack gap="xs">
      <Group gap="xs">
        <IconRobot size={18} />
        <Text fw={600} size="sm">
          {t('dubs.auto.title')}
        </Text>
      </Group>
      <Text size="sm" c="dimmed">
        {state.auto.autoPublish === false ? t('dubs.auto.explain') : t('dubs.auto.explainAuto')}
      </Text>
      {ready ? (
        <>
          <VoicePicker value={voice} onChange={setVoice} voices={state.auto.voices} />
          <Group>
            <Button size="xs" leftSection={<IconRobot size={16} />} loading={start.isPending} onClick={() => start.mutate()}>
              {t('dubs.auto.start')}
            </Button>
          </Group>
        </>
      ) : (
        <Alert color="gray" variant="light" icon={<IconAlertCircle size={18} />}>
          {t('dubs.auto.needSubtitles', { language: t(`dubs.auto.languages.${language}`) })}
        </Alert>
      )}
    </Stack>
  );
}

/** Doublage automatique existant : suivi, écoute obligatoire, publication, relance. */
export function AutoTrackPanel({
  teachingId,
  track,
  state,
  onChange,
  onRefresh,
}: {
  teachingId: string;
  track: DubTrack;
  state: DubsState;
  onChange: (s: DubsState) => void;
  onRefresh: () => void;
}) {
  const { t } = useT();
  const language = track.language;
  const [listened, setListened] = useState(0);
  const [confirmed, setConfirmed] = useState(false);
  const [restarting, setRestarting] = useState(false);
  const [voice, setVoice] = useState<AiVoice>(track.voice ?? 'male');
  const needed = listenNeeded(state.mediaDurationSec);
  // Publication automatique (défaut) : aucune écoute exigée, l'église peut écouter et retirer
  const autoPublish = state.auto.autoPublish !== false;
  const heard = autoPublish || listened >= needed;

  const toggle = useMutation({
    mutationFn: (publish: boolean) => (publish ? publishDub(teachingId, language, true) : unpublishDub(teachingId, language)),
    onSuccess: (next, publish) => {
      notifySuccess(publish ? t('dubs.published_done') : t('dubs.unpublished_done'));
      onChange(next);
    },
    onError: notifyError,
  });
  const restart = useMutation({
    mutationFn: () => startAutoDub(teachingId, language, voice),
    onSuccess: (next) => {
      notifySuccess(t('dubs.auto.started'));
      setRestarting(false);
      setListened(0);
      setConfirmed(false);
      onChange(next);
    },
    onError: notifyError,
  });
  const remove = useMutation({
    mutationFn: () => deleteDub(teachingId, language),
    onSuccess: (next) => {
      notifySuccess(t('dubs.deleted'));
      onChange(next);
      onRefresh();
    },
    onError: notifyError,
  });
  const confirmDelete = () =>
    modals.openConfirmModal({
      title: t('dubs.deleteTitle'),
      children: <Text size="sm">{t('dubs.auto.deleteText')}</Text>,
      labels: { confirm: t('dubs.delete'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: () => remove.mutate(),
    });

  const busy = track.status === 'PROCESSING';
  const ready = track.status === 'READY';

  return (
    <Stack gap="xs">
      <Group gap="xs">
        <IconRobot size={18} />
        <Text fw={600} size="sm">
          {t('dubs.auto.title')}
        </Text>
        {track.voice && (
          <Text size="sm" c="dimmed">
            · {t(`dubs.auto.voices.${track.voice}`)}
          </Text>
        )}
      </Group>
      <Group gap="xs">
        {busy && <Loader size="xs" />}
        <Badge variant="light" color={ready ? 'green' : track.status === 'FAILED' ? 'red' : 'blue'}>
          {t(`dubs.status.${track.status}`)}
        </Badge>
        {ready && (
          <Badge variant="light" color={track.published ? 'green' : 'yellow'}>
            {track.published ? t('dubs.published') : autoPublish ? t('dubs.withdrawn') : t('dubs.auto.notPublished')}
          </Badge>
        )}
      </Group>

      {busy && (
        <Text size="sm" c="dimmed">
          {t('dubs.auto.processingHint')} {autoPublish && track.published ? t('dubs.auto.publishedWhenReady') : ''}
        </Text>
      )}
      {track.status === 'FAILED' && (
        <Alert color="orange" variant="light" icon={<IconAlertCircle size={18} />}>
          {track.error ? t('dubs.failedReason', { reason: track.error }) : t('dubs.status.FAILED')}
        </Alert>
      )}
      {ready && track.outdated && (
        <Alert color="yellow" variant="light" icon={<IconAlertTriangle size={18} />}>
          {t('dubs.auto.outdated')}
        </Alert>
      )}
      {ready && track.fastShare !== null && track.fastShare > FAST_WARNING && (
        <Alert color="yellow" variant="light" icon={<IconAlertTriangle size={18} />}>
          {t('dubs.auto.fast', { pct: Math.round(track.fastShare * 100) })}
        </Alert>
      )}

      {ready && track.previewUrl && (
        <Stack gap="xs">
          <HlsPlayer
            key={track.updatedAt}
            src={track.previewUrl}
            video={track.previewUrl.includes('-video/')}
            onListened={(sec) => setListened((v) => Math.max(v, sec))}
          />
          {!track.published && !autoPublish && (
            <>
              <Text size="xs" c={heard ? 'dimmed' : undefined}>
                <IconHeadphones size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                {heard ? t('dubs.auto.listenDone') : t('dubs.auto.listenFirst', { seconds: Math.ceil(needed - listened) })}
              </Text>
              <Checkbox
                disabled={!heard}
                checked={confirmed}
                onChange={(e) => setConfirmed(e.currentTarget.checked)}
                label={t('dubs.auto.confirm')}
              />
            </>
          )}
        </Stack>
      )}

      {restarting && (
        <Stack gap="xs">
          <VoicePicker value={voice} onChange={setVoice} voices={state.auto.voices} />
          <Text size="xs" c="dimmed">
            {autoPublish ? t('dubs.auto.restartHintAuto') : t('dubs.auto.restartHint')}
          </Text>
          <Group gap="xs">
            <Button size="xs" loading={restart.isPending} onClick={() => restart.mutate()}>
              {t('dubs.auto.restartConfirm')}
            </Button>
            <Button size="xs" variant="subtle" color="gray" onClick={() => setRestarting(false)}>
              {t('common.cancel')}
            </Button>
          </Group>
        </Stack>
      )}

      {!busy && !restarting && (
        <Group gap="xs">
          {ready && !track.published && (
            <Button size="xs" disabled={!autoPublish && !confirmed} loading={toggle.isPending} onClick={() => toggle.mutate(true)}>
              {t('dubs.publish')}
            </Button>
          )}
          {ready && track.published && (
            <Button size="xs" variant="subtle" color="gray" loading={toggle.isPending} onClick={() => toggle.mutate(false)}>
              {t('dubs.unpublish')}
            </Button>
          )}
          {state.auto.enabled && state.auto.subtitlesReady && (
            <Button size="xs" variant="default" onClick={() => setRestarting(true)}>
              {t('dubs.auto.restart')}
            </Button>
          )}
          <Button size="xs" variant="subtle" color="red" loading={remove.isPending} onClick={confirmDelete}>
            {t('dubs.delete')}
          </Button>
        </Group>
      )}
    </Stack>
  );
}
