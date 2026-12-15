import { Button, Group, Modal, Radio, Stack, Text, Textarea } from '@mantine/core';
import { useState } from 'react';
import { useT } from '@/i18n';

const OTHER = '__other__';

/**
 * Motif guidé (refus d'un témoignage par l'église, masquage par le Super Admin) : quelques
 * motifs courants, ou « Autre » avec un texte libre. Le motif est obligatoire.
 */
export function ReasonModal({
  opened,
  title,
  description,
  reasons,
  confirmLabel,
  loading,
  onClose,
  onConfirm,
}: {
  opened: boolean;
  title: string;
  description: string;
  reasons: readonly string[];
  confirmLabel: string;
  loading?: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const { t } = useT();
  const [choice, setChoice] = useState<string>('');
  const [other, setOther] = useState('');
  const reason = choice === OTHER ? other.trim() : choice;

  const close = () => {
    setChoice('');
    setOther('');
    onClose();
  };

  return (
    <Modal opened={opened} onClose={close} title={<Text fw={700}>{title}</Text>} radius="lg">
      <Stack>
        <Text size="sm" c="dimmed">
          {description}
        </Text>
        <Radio.Group value={choice} onChange={setChoice} label={t('testimonies.reasonModal.reason')}>
          <Stack gap="xs" mt="xs">
            {reasons.map((r) => (
              <Radio key={r} value={r} label={r} />
            ))}
            <Radio value={OTHER} label={t('testimonies.reasonModal.other')} />
          </Stack>
        </Radio.Group>
        {choice === OTHER && (
          <Textarea
            label={t('testimonies.reasonModal.specify')}
            description={t('testimonies.reasonModal.specifyDescription')}
            maxLength={500}
            autosize
            minRows={2}
            value={other}
            onChange={(e) => setOther(e.currentTarget.value)}
            data-autofocus
          />
        )}
        <Group justify="flex-end" gap="sm">
          <Button variant="default" onClick={close}>
            {t('common.cancel')}
          </Button>
          <Button
            color="orange"
            loading={loading}
            disabled={!reason}
            onClick={() => {
              onConfirm(reason);
              setChoice('');
              setOther('');
            }}
          >
            {confirmLabel}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
