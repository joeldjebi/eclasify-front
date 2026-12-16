import { Anchor, Button, Stack, Text, TextInput, ThemeIcon, Title } from '@mantine/core';
import { IconMailCheck } from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api } from '@/api/client';
import { useT } from '@/i18n';
import { notifyError } from '@/utils/notify';

const COOLDOWN_SEC = 60;

/** Demande d'un lien de réinitialisation : la réponse est la même que l'adresse soit connue ou non. */
export function ForgotPasswordPage() {
  const { t, tr } = useT();
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const send = async (address: string) => {
    setLoading(true);
    try {
      await api.public('POST', '/auth/password/forgot', { email: address.trim() });
      setSentTo(address.trim());
      setWait(COOLDOWN_SEC);
    } catch (error) {
      notifyError(error);
    } finally {
      setLoading(false);
    }
  };

  if (sentTo) {
    return (
      <Stack align="center" ta="center" gap="sm">
        <ThemeIcon size={56} radius="xl" variant="light">
          <IconMailCheck size={30} />
        </ThemeIcon>
        <Title order={3}>{t('auth.forgot.sentTitle')}</Title>
        <Text size="sm">{tr('auth.forgot.sentBody', { email: <b>{sentTo}</b> })}</Text>
        <Text size="sm" c="dimmed">
          {t('auth.forgot.sentHint')}
        </Text>
        <Button variant="light" fullWidth mt="xs" disabled={wait > 0} loading={loading} onClick={() => void send(sentTo)}>
          {wait > 0 ? t('auth.forgot.resendIn', { seconds: wait }) : t('auth.forgot.resend')}
        </Button>
        <Anchor component="button" type="button" size="sm" onClick={() => setSentTo(null)}>
          {t('auth.forgot.otherAddress')}
        </Anchor>
        <Anchor component={Link} to="/login" size="sm">
          {t('auth.forgot.back')}
        </Anchor>
      </Stack>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void send(email);
      }}
    >
      <Stack>
        <Stack gap={2}>
          <Title order={3}>{t('auth.forgot.title')}</Title>
          <Text size="sm" c="dimmed">
            {t('auth.forgot.subtitle')}
          </Text>
        </Stack>
        <TextInput
          label={t('auth.email')}
          type="email"
          required
          autoFocus
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.currentTarget.value)}
        />
        <Button type="submit" loading={loading} disabled={!email.trim()}>
          {t('auth.forgot.submit')}
        </Button>
        <Anchor component={Link} to="/login" size="sm" ta="center">
          {t('auth.forgot.back')}
        </Anchor>
      </Stack>
    </form>
  );
}
