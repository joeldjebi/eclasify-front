import { Anchor, Button, Group, PasswordInput, Stack, Text, TextInput, Title } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '@/auth/AuthContext';
import { notifyError } from '@/utils/notify';

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const form = useForm({
    initialValues: { firstName: '', lastName: '', email: '', password: '' },
    validate: {
      firstName: (v) => (v.trim() ? null : 'Ajoutez votre prénom pour continuer.'),
      lastName: (v) => (v.trim() ? null : 'Ajoutez votre nom pour continuer.'),
      email: (v) => (/^\S+@\S+\.\S+$/.test(v) ? null : 'Cette adresse e-mail semble incomplète. Vérifiez-la.'),
      password: (v) => (v.length >= 8 ? null : 'Encore un effort : 8 caractères au moins.'),
    },
  });

  return (
    <form
      onSubmit={form.onSubmit(async (values) => {
        setLoading(true);
        try {
          await register(values);
          navigate('/onboarding', { replace: true });
        } catch (error) {
          notifyError(error);
        } finally {
          setLoading(false);
        }
      })}
    >
      <Stack>
        <Stack gap={2}>
          <Title order={3}>Créer votre compte</Title>
          <Text size="sm" c="dimmed">
            Vous inscrirez ensuite votre ministère.
          </Text>
        </Stack>
        <Group grow>
          <TextInput label="Prénom" {...form.getInputProps('firstName')} />
          <TextInput label="Nom" {...form.getInputProps('lastName')} />
        </Group>
        <TextInput label="E-mail" type="email" autoComplete="email" {...form.getInputProps('email')} />
        <PasswordInput label="Mot de passe" autoComplete="new-password" {...form.getInputProps('password')} />
        <Button type="submit" loading={loading}>
          Créer mon compte
        </Button>
        <Text size="sm" ta="center">
          Déjà inscrit ?{' '}
          <Anchor component={Link} to="/login">
            Se connecter
          </Anchor>
        </Text>
      </Stack>
    </form>
  );
}
