import { Button, Center, Loader, Stack, Text, ThemeIcon, Title } from '@mantine/core';
import { IconCircleCheck } from '@tabler/icons-react';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { api } from '@/api/client';
import { useAuth } from '@/auth/AuthContext';
import { useT } from '@/i18n';
import { linkProblemKind, type LinkProblemKind } from '@/utils/linkProblem';
import { LinkProblem } from './LinkProblem';

type State = { status: 'loading' } | { status: 'ok' } | { status: 'problem'; kind: LinkProblemKind };

/** Page ouverte depuis le lien de vérification : confirme l'adresse, puis poursuit l'inscription. */
export function VerifyEmailPage() {
  const { t } = useT();
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const started = useRef(false);
  const [state, setState] = useState<State>(token ? { status: 'loading' } : { status: 'problem', kind: 'invalid' });

  useEffect(() => {
    // Le lien est à usage unique : un seul appel, même en mode strict de React
    if (!token || started.current) return;
    started.current = true;
    api
      .public('POST', '/auth/email/verify', { token })
      .then(async () => {
        await queryClient.invalidateQueries({ queryKey: ['me'] });
        setState({ status: 'ok' });
      })
      .catch((error: unknown) => setState({ status: 'problem', kind: linkProblemKind(error) ?? 'invalid' }));
  }, [token, queryClient]);

  // Connecté dans ce navigateur : on enchaîne avec la suite de l'inscription
  useEffect(() => {
    if (state.status !== 'ok' || !user) return;
    const timer = setTimeout(() => navigate('/', { replace: true }), 1800);
    return () => clearTimeout(timer);
  }, [state.status, user, navigate]);

  if (state.status === 'loading') {
    return (
      <Center py="xl">
        <Stack align="center" gap="sm">
          <Loader />
          <Text size="sm" c="dimmed">
            {t('auth.verify.loading')}
          </Text>
        </Stack>
      </Center>
    );
  }

  if (state.status === 'problem') {
    return (
      <LinkProblem
        scope="verify"
        kind={state.kind}
        action={
          <Button component={Link} to={user ? '/' : '/login'} fullWidth mt="xs">
            {user ? t('auth.verify.continue') : t('auth.verify.toLogin')}
          </Button>
        }
      />
    );
  }

  return (
    <Stack align="center" ta="center" gap="sm">
      <ThemeIcon size={56} radius="xl" variant="light" color="green">
        <IconCircleCheck size={30} />
      </ThemeIcon>
      <Title order={3}>{t('auth.verify.successTitle')}</Title>
      <Text size="sm" c="dimmed">
        {t('auth.verify.successBody')}
      </Text>
      <Button component={Link} to={user ? '/' : '/login'} fullWidth mt="xs">
        {user ? t('auth.verify.continue') : t('auth.verify.toLogin')}
      </Button>
    </Stack>
  );
}
