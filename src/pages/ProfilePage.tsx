import {
  Alert,
  Anchor,
  Badge,
  Button,
  Card,
  Checkbox,
  FileButton,
  Group,
  List,
  Loader,
  Modal,
  Overlay,
  PasswordInput,
  PinInput,
  Select,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  TextInput,
  Title,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { IconAlertTriangle, IconCheck, IconPhotoUp, IconTrash } from '@tabler/icons-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { api, ApiError, type Tokens } from '@/api/client';
import type { Me } from '@/api/types';
import { useAuth } from '@/auth/AuthContext';
import { PageHeader } from '@/components/PageHeader';
import { PhoneInput } from '@/components/PhoneInput';
import { UserAvatar } from '@/components/UserAvatar';
import { formatDate, fullName } from '@/utils/format';
import { notifyError, notifySuccess } from '@/utils/notify';

/** Mon profil : photo, identité, e-mail, mot de passe, numéro de téléphone, suppression du compte. */
export function ProfilePage() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <>
      <PageHeader title="Mon profil" description="Ces informations sont visibles par les équipes de vos églises." />
      <Stack maw={760}>
        {!user.firstName && (
          <Alert color="blue" variant="light" title="Complétez votre profil">
            Indiquez votre nom : il s’affiche sur vos enseignements et dans les équipes.
          </Alert>
        )}
        <AvatarCard user={user} />
        <IdentityCard user={user} />
        <PreacherCard user={user} />
        <SimpleGrid cols={{ base: 1, md: 2 }}>
          <PhoneCard user={user} />
          <PasswordCard user={user} />
        </SimpleGrid>
        <DeleteAccountCard user={user} />
      </Stack>
    </>
  );
}

function useRefreshMe() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ['me'] });
}

const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const AVATAR_MAX_BYTES = 5 * 1024 * 1024;

/** Photo de profil : aperçu immédiat, envoi (recadrée en carré par le serveur) et retrait. */
function AvatarCard({ user }: { user: Me }) {
  const queryClient = useQueryClient();
  // Permet de choisir à nouveau le même fichier après une erreur
  const resetRef = useRef<() => void>(null);
  // Aperçu local de l'image choisie, affiché pendant l'envoi
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  const onSaved = (me: Me) => queryClient.setQueryData(['me'], me);

  const change = useMutation({
    mutationFn: (file: File) => {
      if (!AVATAR_TYPES.includes(file.type)) {
        throw new Error('Format non accepté : choisissez une image JPEG, PNG ou WebP.');
      }
      if (file.size > AVATAR_MAX_BYTES) {
        throw new Error('Image trop lourde : 5 Mo maximum.');
      }
      setPreview(URL.createObjectURL(file));
      const form = new FormData();
      form.append('file', file);
      return api.upload<Me>('/auth/me/avatar', form);
    },
    onSuccess: (me) => {
      onSaved(me);
      notifySuccess('Photo de profil mise à jour.');
    },
    onError: notifyError,
    onSettled: () => {
      setPreview(null);
      resetRef.current?.();
    },
  });

  const remove = useMutation({
    mutationFn: () => api.delete<Me>('/auth/me/avatar'),
    onSuccess: (me) => {
      onSaved(me);
      notifySuccess('Photo de profil retirée.');
    },
    onError: notifyError,
  });

  const busy = change.isPending || remove.isPending;

  return (
    <Card withBorder radius="lg">
      <Group gap="lg" wrap="nowrap" align="center">
        <div style={{ position: 'relative', flexShrink: 0 }}>
          <UserAvatar user={user} src={preview} size={88} style={{ fontSize: 30 }} />
          {change.isPending && (
            <Overlay radius={44} color="#fff" backgroundOpacity={0.55} center>
              <Loader size="sm" />
            </Overlay>
          )}
        </div>
        <Stack gap={8} style={{ minWidth: 0 }}>
          <div>
            <Text fw={600}>{fullName(user)}</Text>
            <Text size="sm" c="dimmed">
              Photo de profil : JPEG, PNG ou WebP, 5 Mo maximum. Elle est recadrée au centre en carré.
            </Text>
          </div>
          <Group gap="sm">
            <FileButton resetRef={resetRef} onChange={(file) => file && change.mutate(file)} accept={AVATAR_TYPES.join(',')}>
              {(props) => (
                <Button {...props} variant="light" leftSection={<IconPhotoUp size={16} />} loading={change.isPending} disabled={busy}>
                  {user.avatarUrl ? 'Changer la photo' : 'Ajouter une photo'}
                </Button>
              )}
            </FileButton>
            {user.avatarUrl && (
              <Button
                variant="subtle"
                color="red"
                leftSection={<IconTrash size={16} />}
                loading={remove.isPending}
                disabled={busy}
                onClick={() => remove.mutate()}
              >
                Retirer
              </Button>
            )}
          </Group>
        </Stack>
      </Group>
    </Card>
  );
}

function IdentityCard({ user }: { user: Me }) {
  const refreshMe = useRefreshMe();
  const form = useForm({
    initialValues: { firstName: user.firstName ?? '', lastName: user.lastName ?? '', email: user.email ?? '' },
    validate: {
      firstName: (v) => (v.trim() ? null : 'Ajoutez votre prénom pour continuer.'),
      lastName: (v) => (v.trim() ? null : 'Ajoutez votre nom pour continuer.'),
      email: (v) => (!v || /^\S+@\S+\.\S+$/.test(v) ? null : 'Cette adresse e-mail semble incomplète. Vérifiez-la.'),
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

const TITLE_MAX = 80;
const BIO_MAX = 1000;

/** Présentation publique du prédicateur : titre et bio, affichés sur sa page dans l'app. */
function PreacherCard({ user }: { user: Me }) {
  const refreshMe = useRefreshMe();
  const form = useForm({
    initialValues: { preacherTitle: user.preacherTitle ?? '', bio: user.bio ?? '' },
    validate: {
      preacherTitle: (v) => (v.trim().length <= TITLE_MAX ? null : `${TITLE_MAX} caractères maximum`),
      bio: (v) => (v.trim().length <= BIO_MAX ? null : `${BIO_MAX} caractères maximum`),
    },
  });
  const save = useMutation({
    // Un champ vide efface la valeur
    mutationFn: (v: typeof form.values) =>
      api.patch<Me>('/auth/me', { preacherTitle: v.preacherTitle.trim(), bio: v.bio.trim() }),
    onSuccess: async () => {
      notifySuccess('Présentation enregistrée.');
      form.resetDirty();
      await refreshMe();
    },
    onError: notifyError,
  });

  return (
    <Card withBorder radius="lg">
      <Title order={4} mb={4}>
        Présentation de prédicateur
      </Title>
      <Text size="sm" c="dimmed" mb="md">
        Visible par les fidèles sur votre page dans l’app Eclesify, avec votre photo et vos enseignements.
      </Text>
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack>
          <TextInput
            label="Titre"
            placeholder="Pasteur principal, Évangéliste, Apôtre…"
            maxLength={TITLE_MAX}
            {...form.getInputProps('preacherTitle')}
          />
          <Textarea
            label="Bio"
            placeholder="Quelques mots sur votre ministère et votre appel."
            minRows={3}
            autosize
            maxLength={BIO_MAX}
            description={`${form.values.bio.length} / ${BIO_MAX} caractères`}
            {...form.getInputProps('bio')}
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
  const [codeLength, setCodeLength] = useState(4);

  const request = useMutation({
    mutationFn: () => api.post<{ phone: string; codeLength?: number }>('/auth/me/phone/request', { country, phone }),
    onSuccess: (res) => {
      setSentTo(res.phone);
      setCodeLength(res.codeLength ?? 4);
    },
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
          <PinInput length={codeLength} type="number" value={code} onChange={setCode} oneTimeCode />
          <Group>
            <Button variant="default" onClick={() => setSentTo(null)}>
              Retour
            </Button>
            <Button loading={verify.isPending} disabled={code.length !== codeLength} onClick={() => verify.mutate()}>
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
      currentPassword: (v) => (user.hasPassword && !v ? 'Saisissez votre mot de passe actuel pour continuer.' : null),
      newPassword: (v) => (v.length >= 8 ? null : 'Encore un effort : 8 caractères au moins.'),
      confirm: (v, values) => (v === values.newPassword ? null : 'Les deux mots de passe sont différents. Saisissez-les à l’identique.'),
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

// ── Suppression du compte ─────────────────────

/** Réponse de POST /auth/me/deletion/request */
interface DeletionChallenge {
  method: 'code' | 'password';
  phone?: string;
  retryAfterSec?: number;
  codeLength?: number;
  passwordAllowed?: boolean;
  graceDays: number;
}

const DELETION_REASONS = [
  { value: 'NOT_USEFUL', label: 'Je n’utilise plus Eclesify' },
  { value: 'PRIVACY', label: 'Je m’inquiète pour mes données' },
  { value: 'TOO_MANY_NOTIFICATIONS', label: 'Trop de notifications' },
  { value: 'OTHER_ACCOUNT', label: 'J’ai un autre compte' },
  { value: 'TECHNICAL_ISSUES', label: 'Le service ne fonctionne pas bien' },
  { value: 'OTHER', label: 'Autre raison' },
];

/** Secondes restantes avant [until] (mis à jour chaque seconde). */
function useSecondsLeft(until: number | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!until) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [until]);
  return until ? Math.max(0, Math.ceil((until - now) / 1000)) : 0;
}

/**
 * Zone sensible : suppression du compte (même API que l'app mobile). Confirmation par code SMS
 * ou mot de passe ; suppression dans 30 jours (annulée en se reconnectant) ou immédiate.
 * Refusée tant que l'utilisateur est le seul administrateur d'un ministère.
 */
function DeleteAccountCard({ user }: { user: Me }) {
  const { logout } = useAuth();
  const refreshMe = useRefreshMe();
  const [blocked, setBlocked] = useState<{ message: string; organizations: { id: string; name: string }[] } | null>(null);
  const [challenge, setChallenge] = useState<DeletionChallenge | null>(null);
  const [resendAt, setResendAt] = useState<number | null>(null);
  const [usePassword, setUsePassword] = useState(false);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [reason, setReason] = useState<string | null>(null);
  const [understood, setUnderstood] = useState(false);
  const [confirmImmediate, setConfirmImmediate] = useState(false);
  const secondsLeft = useSecondsLeft(resendAt);

  const onRequestError = (error: unknown) => {
    if (error instanceof ApiError && error.status === 409) {
      const organizations = (error.body?.organizations as { id: string; name: string }[] | undefined) ?? [];
      setBlocked({ message: error.message, organizations });
      setChallenge(null);
      return;
    }
    notifyError(error);
  };

  const request = useMutation({
    mutationFn: () => api.post<DeletionChallenge>('/auth/me/deletion/request'),
    onSuccess: (res) => {
      setBlocked(null);
      setChallenge(res);
      setUsePassword(res.method === 'password');
      setResendAt(res.retryAfterSec ? Date.now() + res.retryAfterSec * 1000 : null);
      setCode('');
    },
    onError: onRequestError,
  });

  const close = () => {
    setChallenge(null);
    setCode('');
    setPassword('');
    setUnderstood(false);
    setConfirmImmediate(false);
  };

  const confirm = useMutation({
    mutationFn: (immediate: boolean) =>
      api.delete<{ status: 'scheduled' | 'deleted'; deletionScheduledAt: string | null }>('/auth/me', {
        ...(usePassword ? { password } : { code }),
        reason: reason ?? undefined,
        immediate,
      }),
    onSuccess: async (res) => {
      close();
      notifySuccess(
        res.status === 'deleted'
          ? 'Votre compte a été supprimé.'
          : `Suppression programmée le ${formatDate(res.deletionScheduledAt)}. Reconnectez-vous d’ici là pour l’annuler.`,
      );
      // Toutes les sessions sont fermées côté serveur
      await logout();
    },
    onError: onRequestError,
  });

  const cancel = useMutation({
    mutationFn: () => api.post<Me>('/auth/me/deletion/cancel'),
    onSuccess: async () => {
      notifySuccess('La suppression de votre compte est annulée.');
      await refreshMe();
    },
    onError: notifyError,
  });

  const codeLength = challenge?.codeLength ?? 4;
  const proofReady = usePassword ? password.length > 0 : code.length === codeLength;
  const graceDays = challenge?.graceDays ?? 30;

  return (
    <Card withBorder radius="lg" style={{ borderColor: 'var(--mantine-color-red-4)' }}>
      <Title order={4} mb="xs" c="red">
        Supprimer mon compte
      </Title>
      {user.deletionScheduledAt ? (
        <Alert color="orange" icon={<IconAlertTriangle size={18} />} title="Suppression programmée">
          <Stack gap="xs" align="flex-start">
            <Text size="sm">
              Votre compte sera supprimé le {formatDate(user.deletionScheduledAt)}. Vous avez été déconnecté de vos autres appareils.
            </Text>
            <Button size="xs" variant="default" loading={cancel.isPending} onClick={() => cancel.mutate()}>
              Annuler la suppression
            </Button>
          </Stack>
        </Alert>
      ) : (
        <Stack gap="sm">
          <Text size="sm" c="dimmed">
            Votre profil, votre photo, vos rôles dans les équipes, vos abonnements et vos commentaires seront effacés. Les enseignements
            restent publiés par votre ministère ; les reçus de semences sont conservés sans votre nom ni votre numéro, pour la comptabilité
            des églises.
          </Text>
          {blocked && (
            <Alert color="orange" variant="light" icon={<IconAlertTriangle size={18} />} title="Une étape avant de supprimer votre compte">
              <Text size="sm">
                {blocked.organizations.length > 0
                  ? 'Vous êtes le seul administrateur de ces ministères. Nommez d’abord un autre administrateur (page Équipe), puis réessayez :'
                  : blocked.message}
              </Text>
              {blocked.organizations.length > 0 && (
                <List size="sm" mt="xs">
                  {blocked.organizations.map((o) => (
                    <List.Item key={o.id}>{o.name}</List.Item>
                  ))}
                </List>
              )}
            </Alert>
          )}
          <Group justify="flex-end">
            <Button color="red" variant="outline" leftSection={<IconTrash size={16} />} loading={request.isPending} onClick={() => request.mutate()}>
              Supprimer mon compte
            </Button>
          </Group>
        </Stack>
      )}

      <Modal opened={challenge !== null} onClose={close} title="Confirmer la suppression du compte" centered radius="lg">
        <Stack>
          {!usePassword ? (
            <>
              <Text size="sm">
                Saisissez le code envoyé par SMS au <b>{challenge?.phone}</b>.
              </Text>
              <PinInput length={codeLength} type="number" value={code} onChange={setCode} oneTimeCode />
              <Group gap="md">
                <Anchor component="button" size="sm" disabled={secondsLeft > 0 || request.isPending} onClick={() => request.mutate()}>
                  {secondsLeft > 0 ? `Renvoyer le code dans ${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}` : 'Renvoyer le code'}
                </Anchor>
                {challenge?.passwordAllowed && (
                  <Anchor component="button" size="sm" onClick={() => setUsePassword(true)}>
                    Utiliser mon mot de passe
                  </Anchor>
                )}
              </Group>
            </>
          ) : (
            <PasswordInput label="Mot de passe" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.currentTarget.value)} />
          )}
          <Select
            label="Pourquoi partez-vous ? (facultatif)"
            placeholder="Choisir un motif"
            data={DELETION_REASONS}
            value={reason}
            onChange={setReason}
            clearable
          />
          <Alert color="gray" variant="light">
            <Text size="sm">
              <b>Supprimer dans {graceDays} jours</b> : vous êtes déconnecté partout ; reconnectez-vous avant l’échéance pour annuler.
              <br />
              <b>Supprimer immédiatement</b> : vos données sont effacées tout de suite, sans retour possible.
            </Text>
          </Alert>
          <Checkbox
            label="Je comprends que la suppression est définitive."
            checked={understood}
            onChange={(e) => setUnderstood(e.currentTarget.checked)}
          />
          <Group justify="space-between">
            <Button
              color="red"
              variant={confirmImmediate ? 'filled' : 'subtle'}
              disabled={!proofReady || !understood}
              loading={confirm.isPending && confirm.variables === true}
              onClick={() => (confirmImmediate ? confirm.mutate(true) : setConfirmImmediate(true))}
            >
              {confirmImmediate ? 'Confirmer : supprimer maintenant' : 'Supprimer immédiatement'}
            </Button>
            <Button
              color="red"
              disabled={!proofReady || !understood}
              loading={confirm.isPending && confirm.variables === false}
              onClick={() => confirm.mutate(false)}
            >
              Supprimer dans {graceDays} jours
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Card>
  );
}
