import { Anchor, Badge, Button, Card, Group, Stack, Text, Tooltip } from '@mantine/core';
import { IconCheck, IconBuildingChurch, IconEye, IconEyeOff, IconFlag, IconHeadphones, IconMicrophone, IconPlayerPlay, IconUserCircle, IconVideo, IconX } from '@tabler/icons-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { impactReasonLabels, testimonyStatusLabels, type ModeratedTestimony, type TestimonyStatus } from '@/api/testimonies';
import { useT } from '@/i18n';
import { formatDateTime, formatDuration } from '@/utils/format';

const statusColors: Record<TestimonyStatus, string> = {
  PENDING: 'blue',
  APPROVED: 'teal',
  REJECTED: 'gray',
};

/**
 * Carte lisible d'un témoignage : texte, raisons, auteur (prénom ou anonyme), prédication liée
 * avec écoute possible, date et décisions. Les boutons affichés dépendent des actions fournies.
 */
export function TestimonyCard({
  testimony: t,
  teachingLink,
  showOrganization = false,
  busy = false,
  onApprove,
  onReject,
  onHide,
  onUnhide,
}: {
  testimony: ModeratedTestimony;
  teachingLink?: string;
  showOrganization?: boolean;
  busy?: boolean;
  onApprove?: () => void;
  onReject?: () => void;
  onHide?: () => void;
  onUnhide?: () => void;
}) {
  const { t: tt } = useT();
  const [listening, setListening] = useState(false);
  const canListen = Boolean(t.teaching.streamUrl || t.teaching.videoUrl);
  const hiddenByReports = t.hidden.isHidden && !t.hidden.byAdmin;

  const actions: ReactNode[] = [];
  if (onApprove && (t.status !== 'APPROVED' || hiddenByReports) && !t.hidden.byAdmin) {
    actions.push(
      <Button key="approve" size="sm" color="teal" leftSection={<IconCheck size={16} />} onClick={onApprove} loading={busy}>
        {t.status === 'APPROVED' ? tt('testimonies.card.republish') : tt('common.publish')}
      </Button>,
    );
  }
  if (onReject && t.status !== 'REJECTED') {
    actions.push(
      <Button key="reject" size="sm" variant="default" leftSection={<IconX size={16} />} onClick={onReject} disabled={busy}>
        {t.status === 'APPROVED' ? tt('testimonies.card.withdraw') : tt('testimonies.card.reject')}
      </Button>,
    );
  }
  if (onHide && !t.hidden.isHidden) {
    actions.push(
      <Button key="hide" size="sm" variant="light" color="orange" leftSection={<IconEyeOff size={16} />} onClick={onHide} disabled={busy}>
        {tt('testimonies.card.hide')}
      </Button>,
    );
  }
  if (onUnhide && t.hidden.isHidden) {
    actions.push(
      <Button key="unhide" size="sm" variant="light" color="teal" leftSection={<IconEye size={16} />} onClick={onUnhide} disabled={busy}>
        {tt('testimonies.card.unhide')}
      </Button>,
    );
  }

  return (
    <Card radius="xl" withBorder padding="lg" style={t.hidden.isHidden ? { opacity: 0.85 } : undefined}>
      <Stack gap="sm">
        <Group justify="space-between" align="flex-start" wrap="nowrap" gap="sm">
          <Group gap={8} wrap="wrap">
            <IconUserCircle size={20} stroke={1.5} color="var(--mantine-color-dimmed)" />
            <Text fw={600} size="sm">
              {t.anonymous ? tt('testimonies.card.anonymous') : t.author.displayName}
            </Text>
            {t.anonymous && (
              <Tooltip label={tt('testimonies.card.anonymousTooltip')}>
                <Text size="xs" c="dimmed">
                  {t.author.name}
                </Text>
              </Tooltip>
            )}
            <Text size="xs" c="dimmed">
              · {formatDateTime(t.submittedAt)}
            </Text>
          </Group>
          <Badge variant="light" color={statusColors[t.status]} style={{ flexShrink: 0 }}>
            {testimonyStatusLabels[t.status]}
          </Badge>
        </Group>

        <Group gap={6} wrap="wrap" data-testid="testimony-marks">
          {t.format !== 'TEXT' && (
            <Badge variant="filled" color="grape" leftSection={t.format === 'VIDEO' ? <IconVideo size={12} /> : <IconMicrophone size={12} />}>
              {tt(`testimonies.card.format.${t.format}`)}
            </Badge>
          )}
          {t.attendedService && (
            <Tooltip label={tt('testimonies.card.attendedHint')} multiline w={260}>
              <Badge variant="light" color="orange" leftSection={<IconBuildingChurch size={12} />}>
                {tt('testimonies.card.attended')}
              </Badge>
            </Tooltip>
          )}
          {t.listenedPercent != null && (
            <Badge variant="light" color="teal" leftSection={<IconHeadphones size={12} />}>
              {tt('testimonies.card.listenedAt', { percent: t.listenedPercent })}
            </Badge>
          )}
          {t.series && (
            <Badge variant="outline" color="gray" tt="none">
              {tt('testimonies.card.series', { title: t.series.title })}
            </Badge>
          )}
        </Group>

        {t.media && (
          <Card radius="lg" padding="sm" withBorder data-testid="testimony-media">
            <Stack gap={6} align={t.media.format === 'VIDEO' ? 'center' : 'stretch'}>
              <Text size="xs" fw={600} c="dimmed" w="100%">
                {tt(`testimonies.card.mediaTitle${t.media.format}`)}
                {t.media.durationSec ? ` · ${formatDuration(t.media.durationSec)}` : ''}
              </Text>
              {!t.media.url ? (
                <Text size="sm" c={t.media.status === 'FAILED' ? 'red' : 'dimmed'}>
                  {t.media.status === 'FAILED' ? tt('testimonies.card.mediaFailed') : tt('testimonies.card.mediaPreparing')}
                </Text>
              ) : t.media.format === 'VIDEO' ? (
                <video src={t.media.url} controls playsInline preload="metadata" style={{ width: '100%', maxWidth: 260, aspectRatio: '9 / 16', background: '#000', borderRadius: 12, objectFit: 'contain' }} />
              ) : (
                <audio src={t.media.url} controls preload="metadata" style={{ width: '100%' }} />
              )}
              {t.mediaConsentAt && (
                <Text size="xs" c="dimmed" w="100%">
                  {tt('testimonies.card.consent', { date: formatDateTime(t.mediaConsentAt) })}
                </Text>
              )}
            </Stack>
          </Card>
        )}

        {t.text && (
          <Text size="md" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', lineHeight: 1.55 }}>
            {tt('testimonies.card.quote', { text: t.text })}
          </Text>
        )}

        <Group gap={6} wrap="wrap">
          {t.reasons.map((r) => (
            <Badge key={r} variant="outline" color="grape" radius="sm" tt="none">
              {impactReasonLabels[r]}
            </Badge>
          ))}
        </Group>

        <Card radius="lg" padding="sm" bg="var(--mantine-color-gray-0)">
          <Group justify="space-between" wrap="wrap" gap="xs">
            <Stack gap={0} style={{ minWidth: 0, flex: 1 }}>
              <Group gap={6} wrap="nowrap">
                <IconHeadphones size={16} stroke={1.6} />
                {teachingLink ? (
                  <Anchor component={Link} to={teachingLink} size="sm" fw={600} lineClamp={1}>
                    {t.teaching.title}
                  </Anchor>
                ) : (
                  <Text size="sm" fw={600} lineClamp={1}>
                    {t.teaching.title}
                  </Text>
                )}
              </Group>
              <Text size="xs" c="dimmed" lineClamp={1}>
                {t.teaching.preacherName}
                {t.teaching.durationSec ? ` · ${formatDuration(t.teaching.durationSec)}` : ''} · {t.branch.name}
                {showOrganization ? ` · ${t.organization.name}` : ''}
              </Text>
            </Stack>
            {canListen && (
              <Button size="xs" variant={listening ? 'light' : 'default'} leftSection={<IconPlayerPlay size={14} />} onClick={() => setListening((v) => !v)}>
                {listening ? tt('testimonies.card.closePlayer') : tt('testimonies.card.listen')}
              </Button>
            )}
          </Group>
          {listening &&
            (t.teaching.mediaKind === 'VIDEO' && t.teaching.videoUrl ? (
              <video src={t.teaching.videoUrl} controls autoPlay style={{ width: '100%', marginTop: 8, borderRadius: 8 }} />
            ) : (
              <audio src={t.teaching.streamUrl ?? undefined} controls autoPlay style={{ width: '100%', marginTop: 8 }} />
            ))}
        </Card>

        {t.status === 'REJECTED' && t.rejectionReason && (
          <Text size="sm" c="dimmed">
            {tt('testimonies.card.rejectionReason', { reason: t.rejectionReason })}
          </Text>
        )}
        {t.hidden.isHidden && (
          <Text size="sm" c="orange.8">
            {t.hidden.byAdmin ? tt('testimonies.card.removedByAdmin') : tt('testimonies.card.hiddenInApp')}
            {t.hidden.reason ? tt('testimonies.card.hiddenReason', { reason: t.hidden.reason }) : ''}
            {hiddenByReports && onApprove ? tt('testimonies.card.reviewHint') : ''}
          </Text>
        )}
        {t.reports.count > 0 && (
          <Group gap={6} wrap="wrap">
            <Badge size="sm" color="orange" variant="light" leftSection={<IconFlag size={12} />}>
              {tt('testimonies.card.reportCount', { count: t.reports.count })}
            </Badge>
            {t.reports.notes.slice(0, 3).map((note, i) => (
              <Text key={i} size="xs" c="dimmed" fs="italic">
                {tt('testimonies.card.quote', { text: note })}
              </Text>
            ))}
          </Group>
        )}
        {t.moderatedBy && t.moderatedAt && (
          <Text size="xs" c="dimmed">
            {tt(t.status === 'REJECTED' ? 'testimonies.card.rejectedBy' : 'testimonies.card.publishedBy', { name: t.moderatedBy.name, date: formatDateTime(t.moderatedAt) })}
          </Text>
        )}

        {actions.length > 0 && (
          <Group gap="sm" mt={4} wrap="wrap">
            {actions}
          </Group>
        )}
      </Stack>
    </Card>
  );
}
