import { Button, PasswordInput, Stack, Text, ThemeIcon, Title } from '@mantine/core';
import { IconCircleCheck } from '@tabler/icons-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api } from '@/api/client';
import { PasswordStrength } from '@/components/PasswordStrength';
import { useT } from '@/i18n';
import { notifyError } from '@/utils/notify';
import { linkProblemKind, type LinkProblemKind } from '@/utils/linkProblem';
import { LinkButton, LinkProblem } from './LinkProblem';

/** Page ouverte depuis le lien de l'e-mail : choix du nouveau mot de passe. */
export function ResetPasswordPage() {
  const { t } = useT();
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [problem, setProblem] = useState<LinkProblemKind | null>(token ? null : 'invalid');

  const tooShort = password.length > 0 && password.length < 8;
  const mismatch = confirm.length > 0 && confirm !== password;

  if (problem) {
    return <LinkProblem scope="reset" kind={problem} action={<LinkButton to="/mot-de-passe-oublie">{t('auth.reset.requestNew')}</LinkButton>} />;
  }

  if (done) {
    return (
      <Stack align="center" ta="center" gap="sm">
        <ThemeIcon size={56} radius="xl" variant="light" color="green">
          <IconCircleCheck size={30} />
        </ThemeIcon>
        <Title order={3}>{t('auth.reset.successTitle')}</Title>
        <Text size="sm" c="dimmed">
          {t('auth.reset.successBody')}
        </Text>
        <Button component={Link} to="/login" fullWidth mt="xs">
          {t('auth.reset.toLogin')}
        </Button>
      </Stack>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (password.length < 8 || password !== confirm) return;
        setLoading(true);
        api
          .public('POST', '/auth/password/reset', { token, password })
          .then(() => setDone(true))
          .catch((error: unknown) => {
            const kind = linkProblemKind(error);
            if (kind) setProblem(kind);
            else notifyError(error);
          })
          .finally(() => setLoading(false));
      }}
    >
      <Stack>
        <Stack gap={2}>
          <Title order={3}>{t('auth.reset.title')}</Title>
          <Text size="sm" c="dimmed">
            {t('auth.reset.subtitle')}
          </Text>
        </Stack>
        <PasswordInput
          label={t('auth.reset.newPassword')}
          required
          autoFocus
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.currentTarget.value)}
          error={tooShort ? t('auth.reset.tooShort') : undefined}
        />
        <PasswordStrength password={password} />
        <PasswordInput
          label={t('auth.reset.confirm')}
          required
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.currentTarget.value)}
          error={mismatch ? t('auth.reset.mismatch') : undefined}
        />
        <Button type="submit" loading={loading} disabled={password.length < 8 || password !== confirm}>
          {t('auth.reset.submit')}
        </Button>
      </Stack>
    </form>
  );
}
