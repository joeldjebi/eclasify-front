import { Group, Progress, Text } from '@mantine/core';
import { useT } from '@/i18n';
import { passwordScore } from '@/utils/password';

const COLORS = ['gray.3', 'red.6', 'orange.5', 'blue.6', 'green.6'] as const;

/** Barre de force du mot de passe, en quatre segments. */
export function PasswordStrength({ password }: { password: string }) {
  const { t } = useT();
  const score = passwordScore(password);
  const labels = ['', t('auth.reset.strength.weak'), t('auth.reset.strength.fair'), t('auth.reset.strength.good'), t('auth.reset.strength.strong')];
  return (
    <div aria-live="polite">
      <Group gap={6} grow>
        {[1, 2, 3, 4].map((i) => (
          <Progress key={i} value={score >= i ? 100 : 0} size={6} color={COLORS[score]} />
        ))}
      </Group>
      <Group justify="space-between" mt={6} wrap="nowrap" align="flex-start">
        <Text size="xs" c="dimmed">
          {score > 0 && score < 3 ? t('auth.reset.strength.tip') : ' '}
        </Text>
        <Text size="xs" fw={600} style={{ whiteSpace: 'nowrap' }}>
          {score > 0 ? `${t('auth.reset.strength.label')} : ${labels[score]}` : ' '}
        </Text>
      </Group>
    </div>
  );
}
