import { Alert, Anchor, Badge, Button, Card, Group, PasswordInput, PinInput, SimpleGrid, Stack, Text, TextInput, Title } from '@mantine/core';
import { useForm } from '@mantine/form';
import { IconCheck } from '@tabler/icons-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, type Tokens } from '@/api/client';
import type { Me } from '@/api/types';
import { useAuth } from '@/auth/AuthContext';
import { PageHeader } from '@/components/PageHeader';
import { PhoneInput } from '@/components/PhoneInput';
import { notifyError, notifySuccess } from '@/utils/notify';

/** Mon profil : identité, e-mail, mot de passe, numéro de téléphone. */
export function ProfilePage() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <>
      <PageHeader title="Mon profil" description="Ces informations sont visibles par les équipes de vos églises." />
      <Stack maw={760}>
        {!user.firstName && (
          <Alert color="violet" title="Complétez votre profil">
            Indiquez votre nom : il s’affiche sur vos enseignements et dans les équipes.
          </Alert>
        )}
        <IdentityCard user={user} />
        <SimpleGrid cols={{ base: 1, md: 2 }}>
          <PhoneCard user={user} />
          <PasswordCard user={user} />
        </SimpleGrid>
      </Stack>
    </>
  );
}

function useRefreshMe() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ['me'] });
}

function IdentityCard({ user }: { user: Me }) {
  const refreshMe = useRefreshMe();
  const form = useForm({
    initialValues: { firstName: user.firstName ?? '', lastName: user.lastName ?? '', email: user.email ?? '' },
    validate: {
      firstName: (v) => (v.trim() ? null : 'Prénom requis'),
      lastName: (v) => (v.trim() ? null : 'Nom requis'),
      email: (v) => (!v || /^\S+@\S+\.\S+$/.test(v) ? null : 'E-mail invalide'),
    },
  });
  const save = useMutation({
    mutationFn: (v: typeof form.values) =>
      api.patch<Me>('/auth/me', {
        firstName: v.firstName.trim(),
        lastName: v.lastName.trim(),
        email: v.email.trim() || undefined,
      }),
    onSuccess: async () => {
      notifySuccess('Profil enregistré.');
      form.resetDirty();
      await refreshMe();
    },
    onError: notifyError,
  });

  return (
    <Card withBorder radius="lg">
      <Title order={4} mb="md">
        Identité
      </Title>
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack>
          <Group grow align="flex-start">
            <TextInput label="Prénom" {...form.getInputProps('firstName')} />
            <TextInput label="Nom" {...form.getInputProps('lastName')} />
          </Group>
          <TextInput
            label="E-mail"
            type="email"
            description="Sert à se connecter au back-office avec un mot de passe."
            {...form.getInputProps('email')}
          />
          <Group justify="flex-end">
            <Button type="submit" loading={save.isPending} disabled={!form.isDirty()}>
              Enregistrer
            </Button>
          </Group>
        </Stack>
      </form>
    </Card>
  );
}

function PhoneCard({ user }: { user: Me }) {
  const refreshMe = useRefreshMe();
  const [editing, setEditing] = useState(!user.phone);
  const [country, setCountry] = useState(user.country?.iso2 ?? 'CI');
  const [phone, setPhone] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');

  const request = useMutation({
    mutationFn: () => api.post<{ phone: string }>('/auth/me/phone/request', { country, phone }),
    onSuccess: (res) => setSentTo(res.phone),
    onError: notifyError,
  });
  const verify = useMutation({
    mutationFn: () => api.post('/auth/me/phone/verify', { country, phone, code }),
    onSuccess: async () => {
      notifySuccess('Numéro confirmé.');
      setEditing(false);
      setSentTo(null);
      setPhone('');
      setCode('');
      await refreshMe();
    },
    onError: notifyError,
  });

  return (
    <Card withBorder radius="lg">
      <Title order={4} mb="xs">
        Téléphone
      </Title>
      <Text size="sm" c="dimmed" mb="md">
        Pour se connecter avec un code reçu par SMS.
      </Text>
      {!editing ? (
        <Group justify="space-between">
          <Group gap="xs">
            <Text fw={500}>{user.phone}</Text>
            <Badge color="green" variant="light" leftSection={<IconCheck size={12} />}>
              Confirmé
            </Badge>
          </Group>
          <Anchor component="button" size="sm" onClick={() => setEditing(true)}>
            Changer
          </Anchor>
        </Group>
      ) : !sentTo ? (
        <Stack>
          <PhoneInput country={country} phone={phone} onCountryChange={setCountry} onPhoneChange={setPhone} label="Nouveau numéro" />
          <Group justify="flex-end">
            {user.phone && (
              <Button variant="default" onClick={() => setEditing(false)}>
                Annuler
              </Button>
            )}
            <Button loading={request.isPending} disabled={!phone} onClick={() => request.mutate()}>
              Recevoir un code
            </Button>
          </Group>
        </Stack>
      ) : (
        <Stack align="flex-start">
          <Text size="sm">
            Code envoyé au <b>{sentTo}</b>
          </Text>
          <PinInput length={4} type="number" value={code} onChange={setCode} oneTimeCode />
          <Group>
            <Button variant="default" onClick={() => setSentTo(null)}>
              Retour
            </Button>
            <Button loading={verify.isPending} disabled={code.length !== 4} onClick={() => verify.mutate()}>
              Confirmer
            </Button>
          </Group>
        </Stack>
      )}
    </Card>
  );
}

function PasswordCard({ user }: { user: Me }) {
  const { replaceSession } = useAuth();
  const form = useForm({
    initialValues: { currentPassword: '', newPassword: '', confirm: '' },
    validate: {
      currentPassword: (v) => (user.hasPassword && !v ? 'Mot de passe actuel requis' : null),
      newPassword: (v) => (v.length >= 8 ? null : '8 caractères minimum'),
      confirm: (v, values) => (v === values.newPassword ? null : 'Les mots de passe ne correspondent pas'),
    },
  });
  const save = useMutation({
    mutationFn: (v: typeof form.values) =>
      api.post<Tokens>('/auth/me/password', {
        currentPassword: user.hasPassword ? v.currentPassword : undefined,
        newPassword: v.newPassword,
      }),
    onSuccess: async (tokens) => {
      await replaceSession(tokens);
      notifySuccess('Mot de passe enregistré. Vos autres appareils ont été déconnectés.');
      form.reset();
    },
    onError: notifyError,
  });

  return (
    <Card withBorder radius="lg">
      <Title order={4} mb="xs">
        Mot de passe
      </Title>
      <Text size="sm" c="dimmed" mb="md">
        {user.hasPassword ? 'Changez votre mot de passe de connexion.' : 'Définissez un mot de passe pour vous connecter avec votre e-mail.'}
      </Text>
      {!user.email ? (
        <Text size="sm" c="orange">
          Ajoutez d’abord une adresse e-mail dans « Identité ».
        </Text>
      ) : (
        <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
          <Stack>
            {user.hasPassword && <PasswordInput label="Mot de passe actuel" autoComplete="current-password" {...form.getInputProps('currentPassword')} />}
            <PasswordInput label="Nouveau mot de passe" autoComplete="new-password" {...form.getInputProps('newPassword')} />
            <PasswordInput label="Confirmation" autoComplete="new-password" {...form.getInputProps('confirm')} />
            <Group justify="flex-end">
              <Button type="submit" loading={save.isPending}>
                Enregistrer
              </Button>
            </Group>
          </Stack>
        </form>
      )}
    </Card>
  );
}
