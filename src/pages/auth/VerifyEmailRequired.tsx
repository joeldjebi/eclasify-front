import { Anchor, Button, Group, Stack, Text, TextInput, ThemeIcon, Title } from '@mantine/core';
import { IconMail } from '@tabler/icons-react';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { ApiError, api } from '@/api/client';
import type { Me } from '@/api/types';
import { useAuth } from '@/auth/AuthContext';
import { AuthLayout } from '@/layouts/AuthLayout';
import { useT } from '@/i18n';
import { notifyError, notifyInfo, notifySuccess } from '@/utils/notify';

const COOLDOWN_SEC = 60;

/**
 * Écran affiché à la place du back-office tant que l'adresse e-mail n'est pas vérifiée :
 * l'inscription n'est pas terminée. L'adresse peut être corrigée ; le lien peut être renvoyé
 * (1 fois par minute, 5 par heure côté serveur).
 */
export function VerifyEmailRequired({ user }: { user: Me }) {
  const { t, tr } = useT();
  const { logout } = useAuth();
  const queryClient = useQueryClient();
  const [wait, setWait] = useState(COOLDOWN_SEC);
  const [sending, setSending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [editing, setEditing] = useState(false);
  const [email, setEmail] = useState(user.email ?? '');

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  // Lien ouvert dans un autre onglet ou sur le téléphone : on continue automatiquement
  useEffect(() => {
    const timer = setInterval(() => void queryClient.invalidateQueries({ queryKey: ['me'] }), 6000);
    return () => clearInterval(timer);
  }, [queryClient]);

  const resend = async () => {
    setSending(true);
    try {
      await api.post('/auth/email/resend');
      notifySuccess(t('auth.verifyRequired.sent'));
      setWait(COOLDOWN_SEC);
    } catch (error) {
      if (error instanceof ApiError && error.status === 429) {
        setWait(Number(error.body?.retryAfterSec ?? COOLDOWN_SEC));
        notifyInfo(error.message);
      } else notifyError(error);
    } finally {
      setSending(false);
    }
  };

  const confirmed = async () => {
    setChecking(true);
    try {
      const me = await queryClient.fetchQuery({ queryKey: ['me'], queryFn: () => api.get<Me>('/auth/me'), staleTime: 0 });
      if (me.emailVerificationRequired) notifyInfo(t('auth.verifyRequired.notYet'));
    } catch (error) {
      notifyError(error);
    } finally {
      setChecking(false);
    }
  };

  const saveEmail = async () => {
    setSending(true);
    try {
      const me = await api.patch<Me>('/auth/me', { email: email.trim() });
      queryClient.setQueryData(['me'], me);
      setEditing(false);
      setWait(COOLDOWN_SEC);
      notifySuccess(t('auth.verifyRequired.updated'));
    } catch (error) {
      notifyError(error);
    } finally {
      setSending(false);
    }
  };

  return (
    <AuthLayout>
      <Stack align="center" ta="center" gap="sm">
        <ThemeIcon size={56} radius="xl" variant="light">
          <IconMail size={30} />
        </ThemeIcon>
        <Title order={3}>{t('auth.verifyRequired.title')}</Title>
        <Text size="sm">{tr('auth.verifyRequired.body', { email: <b>{user.email}</b> })}</Text>
        <Text size="sm" c="dimmed">
          {t('auth.verifyRequired.hint')}
        </Text>

        {editing ? (
          <Stack w="100%" gap="xs" ta="left" mt="xs">
            <TextInput
              label={t('auth.verifyRequired.newEmail')}
              type="email"
              autoFocus
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.currentTarget.value)}
            />
            <Group grow>
              <Button variant="default" onClick={() => setEditing(false)}>
                {t('auth.verifyRequired.cancel')}
              </Button>
              <Button loading={sending} disabled={!/^\S+@\S+\.\S+$/.test(email.trim()) || email.trim() === user.email} onClick={() => void saveEmail()}>
                {t('auth.verifyRequired.save')}
              </Button>
            </Group>
          </Stack>
        ) : (
          <Stack w="100%" gap="xs" mt="xs">
            <Button loading={checking} onClick={() => void confirmed()}>
              {t('auth.verifyRequired.confirmed')}
            </Button>
            <Button variant="light" disabled={wait > 0} loading={sending} onClick={() => void resend()}>
              {wait > 0 ? t('auth.verifyRequired.resendIn', { seconds: wait }) : t('auth.verifyRequired.resend')}
            </Button>
            <Anchor component="button" type="button" size="sm" onClick={() => setEditing(true)}>
              {t('auth.verifyRequired.changeAddress')}
            </Anchor>
          </Stack>
        )}
        <Anchor component="button" type="button" size="xs" c="dimmed" onClick={() => void logout()}>
          {t('auth.verifyRequired.logout')}
        </Anchor>
      </Stack>
    </AuthLayout>
  );
}
