import { Anchor, Stack, Text, Title } from '@mantine/core';
import { Link, useNavigate } from 'react-router';
import { useT } from '@/i18n';
import { EmailCodeAuth } from './EmailCodeAuth';

/** Inscription d'un ministère : e-mail, code reçu, prénom et nom, puis création du ministère (/onboarding). */
export function RegisterPage() {
  const navigate = useNavigate();
  const { t } = useT();
  return (
    <Stack>
      <Stack gap={2}>
        <Title order={3}>{t('auth.register.title')}</Title>
        <Text size="sm" c="dimmed">
          {t('auth.register.subtitle')}
        </Text>
      </Stack>
      {/* HomeRedirect mène à la création du ministère, ou à l'église si le compte en a déjà une */}
      <EmailCodeAuth onDone={() => navigate('/', { replace: true })} submitLabel={t('auth.code.send')} />
      <Text size="sm" ta="center">
        {t('auth.register.alreadyRegistered')}{' '}
        <Anchor component={Link} to="/login">
          {t('auth.signIn')}
        </Anchor>
      </Text>
    </Stack>
  );
}
