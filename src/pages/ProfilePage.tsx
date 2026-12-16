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
import { EmailCodeForm } from '@/components/EmailCodeForm';
import { PageHeader } from '@/components/PageHeader';
import { PhoneInput } from '@/components/PhoneInput';
import { UserAvatar } from '@/components/UserAvatar';
import { useT } from '@/i18n';
import { formatDate, fullName } from '@/utils/format';
import { notifyError, notifySuccess } from '@/utils/notify';

/** Mon profil : photo, identité, e-mail, mot de passe, numéro de téléphone, suppression du compte. */
export function ProfilePage() {
  const { user } = useAuth();
  const { t } = useT();
  if (!user) return null;
  return (
    <>
      <PageHeader title={t('profile.title')} description={t('profile.description')} />
      <Stack maw={760}>
        {!user.firstName && (
          <Alert color="blue" variant="light" title={t('profile.completeTitle')}>
            {t('profile.completeBody')}
          </Alert>
        )}
        <AvatarCard user={user} />
        <IdentityCard user={user} />
        <SimpleGrid cols={{ base: 1, md: 2 }}>
          <EmailCard user={user} />
          <ContactPhoneCard user={user} />
        </SimpleGrid>
        <PreacherCard user={user} />
        <PasswordCard user={user} />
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
  const { t } = useT();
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
        throw new Error(t('profile.avatar.badFormat'));
      }
      if (file.size > AVATAR_MAX_BYTES) {
        throw new Error(t('profile.avatar.tooLarge'));
      }
      setPreview(URL.createObjectURL(file));
      const form = new FormData();
      form.append('file', file);
      return api.upload<Me>('/auth/me/avatar', form);
    },
    onSuccess: (me) => {
      onSaved(me);
      notifySuccess(t('profile.avatar.updated'));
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
      notifySuccess(t('profile.avatar.removed'));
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
              {t('profile.avatar.help')}
            </Text>
          </div>
          <Group gap="sm">
            <FileButton resetRef={resetRef} onChange={(file) => file && change.mutate(file)} accept={AVATAR_TYPES.join(',')}>
              {(props) => (
                <Button {...props} variant="light" leftSection={<IconPhotoUp size={16} />} loading={change.isPending} disabled={busy}>
                  {user.avatarUrl ? t('profile.avatar.change') : t('profile.avatar.add')}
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
                {t('common.remove')}
              </Button>
            )}
          </Group>
        </Stack>
      </Group>
    </Card>
  );
}

function IdentityCard({ user }: { user: Me }) {
  const { t } = useT();
  const refreshMe = useRefreshMe();
  const form = useForm({
    initialValues: { firstName: user.firstName ?? '', lastName: user.lastName ?? '' },
    validate: {
      firstName: (v) => (v.trim() ? null : t('auth.register.firstNameRequired')),
      lastName: (v) => (v.trim() ? null : t('auth.register.lastNameRequired')),
    },
  });
  const save = useMutation({
    mutationFn: (v: typeof form.values) =>
      api.patch<Me>('/auth/me', {
        firstName: v.firstName.trim(),
        lastName: v.lastName.trim(),
      }),
    onSuccess: async () => {
      notifySuccess(t('profile.identity.saved'));
      form.resetDirty();
      await refreshMe();
    },
    onError: notifyError,
  });

  return (
    <Card withBorder radius="lg">
      <Title order={4} mb="md">
        {t('profile.identity.title')}
      </Title>
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack>
          <Group grow align="flex-start">
            <TextInput label={t('auth.register.firstName')} {...form.getInputProps('firstName')} />
            <TextInput label={t('auth.register.lastName')} {...form.getInputProps('lastName')} />
          </Group>
          <Group justify="flex-end">
            <Button type="submit" loading={save.isPending} disabled={!form.isDirty()}>
              {t('common.save')}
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
  const { t } = useT();
  const refreshMe = useRefreshMe();
  const form = useForm({
    initialValues: { preacherTitle: user.preacherTitle ?? '', bio: user.bio ?? '' },
    validate: {
      preacherTitle: (v) => (v.trim().length <= TITLE_MAX ? null : t('profile.maxChars', { count: TITLE_MAX })),
      bio: (v) => (v.trim().length <= BIO_MAX ? null : t('profile.maxChars', { count: BIO_MAX })),
    },
  });
  const save = useMutation({
    // Un champ vide efface la valeur
    mutationFn: (v: typeof form.values) =>
      api.patch<Me>('/auth/me', { preacherTitle: v.preacherTitle.trim(), bio: v.bio.trim() }),
    onSuccess: async () => {
      notifySuccess(t('profile.preacher.saved'));
      form.resetDirty();
      await refreshMe();
    },
    onError: notifyError,
  });

  return (
    <Card withBorder radius="lg">
      <Title order={4} mb={4}>
        {t('profile.preacher.title')}
      </Title>
      <Text size="sm" c="dimmed" mb="md">
        {t('profile.preacher.help')}
      </Text>
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack>
          <TextInput
            label={t('profile.preacher.titleLabel')}
            placeholder={t('profile.preacher.titlePlaceholder')}
            maxLength={TITLE_MAX}
            {...form.getInputProps('preacherTitle')}
          />
          <Textarea
            label={t('profile.preacher.bio')}
            placeholder={t('profile.preacher.bioPlaceholder')}
            minRows={3}
            autosize
            maxLength={BIO_MAX}
            description={t('profile.preacher.bioCount', { length: form.values.bio.length, max: BIO_MAX })}
            {...form.getInputProps('bio')}
          />
          <Group justify="flex-end">
            <Button type="submit" loading={save.isPending} disabled={!form.isDirty()}>
              {t('common.save')}
            </Button>
          </Group>
        </Stack>
      </form>
    </Card>
  );
}

/** Adresse e-mail : ajout ou changement confirmé par un code à 6 chiffres envoyé à la nouvelle adresse. */
function EmailCard({ user }: { user: Me }) {
  const { t } = useT();
  const refreshMe = useRefreshMe();
  const [editing, setEditing] = useState(false);

  return (
    <Card withBorder radius="lg">
      <Title order={4} mb="xs">
        {t('profile.email.title')}
      </Title>
      <Text size="sm" c="dimmed" mb="md">
        {t('profile.email.help')}
      </Text>
      {!editing ? (
        <Group justify="space-between" wrap="nowrap">
          {user.email ? (
            <Group gap="xs" style={{ minWidth: 0 }}>
              <Text fw={500} truncate>
                {user.email}
              </Text>
              {user.emailVerified && (
                <Badge color="green" variant="light" leftSection={<IconCheck size={12} />}>
                  {t('profile.email.verified')}
                </Badge>
              )}
            </Group>
          ) : (
            <Text size="sm" c="dimmed">
              {t('profile.email.none')}
            </Text>
          )}
          <Anchor component="button" size="sm" onClick={() => setEditing(true)}>
            {user.email ? t('common.change') : t('common.add')}
          </Anchor>
        </Group>
      ) : (
        <EmailCodeForm
          emailLabel={t('profile.email.newEmail')}
          autoFocus
          verifyLabel={t('common.confirm')}
          onCancel={() => setEditing(false)}
          onRequest={(email) => api.post<{ retryAfterSec?: number }>('/auth/me/email/request', { email })}
          onVerify={async (_email, code) => {
            await api.post('/auth/me/email/verify', { code });
            notifySuccess(t('profile.email.confirmed'));
            setEditing(false);
            await refreshMe();
          }}
        />
      )}
    </Card>
  );
}

/** Numéro de contact facultatif : jamais vérifié par SMS, ne sert pas à se connecter. */
function ContactPhoneCard({ user }: { user: Me }) {
  const { t } = useT();
  const refreshMe = useRefreshMe();
  const [editing, setEditing] = useState(false);
  const [country, setCountry] = useState(user.country?.iso2 ?? 'CI');
  const [phone, setPhone] = useState('');

  const save = useMutation({
    mutationFn: (value: string | null) =>
      api.patch<Me>('/auth/me', value === null ? { contactPhone: null } : { contactPhone: value, contactCountry: country }),
    onSuccess: async (_me, value) => {
      notifySuccess(value === null ? t('profile.contactPhone.removed') : t('profile.contactPhone.saved'));
      setEditing(false);
      setPhone('');
      await refreshMe();
    },
    onError: notifyError,
  });

  return (
    <Card withBorder radius="lg">
      <Title order={4} mb="xs">
        {t('profile.contactPhone.title')}
      </Title>
      <Text size="sm" c="dimmed" mb="md">
        {t('profile.contactPhone.help')}
      </Text>
      {!editing ? (
        <Stack gap="xs">
          <Group justify="space-between">
            {user.contactPhone ? (
              <Text fw={500}>{user.contactPhone}</Text>
            ) : (
              <Text size="sm" c="dimmed">
                {t('profile.contactPhone.none')}
              </Text>
            )}
            <Group gap="sm">
              <Anchor component="button" size="sm" onClick={() => setEditing(true)}>
                {user.contactPhone ? t('common.change') : t('common.add')}
              </Anchor>
              {user.contactPhone && (
                <Anchor component="button" size="sm" c="red" onClick={() => save.mutate(null)}>
                  {t('common.remove')}
                </Anchor>
              )}
            </Group>
          </Group>
          {user.phone && (
            <Text size="xs" c="dimmed">
              {t('profile.contactPhone.loginPhone', { phone: user.phone })}
            </Text>
          )}
        </Stack>
      ) : (
        <Stack>
          <PhoneInput
            country={country}
            phone={phone}
            onCountryChange={setCountry}
            onPhoneChange={setPhone}
            label={t('profile.contactPhone.label')}
          />
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setEditing(false)}>
              {t('common.cancel')}
            </Button>
            <Button loading={save.isPending} disabled={!phone.trim()} onClick={() => save.mutate(phone.trim())}>
              {t('common.save')}
            </Button>
          </Group>
        </Stack>
      )}
    </Card>
  );
}

function PasswordCard({ user }: { user: Me }) {
  const { replaceSession } = useAuth();
  const { t } = useT();
  const form = useForm({
    initialValues: { currentPassword: '', newPassword: '', confirm: '' },
    validate: {
      currentPassword: (v) => (user.hasPassword && !v ? t('profile.password.currentRequired') : null),
      newPassword: (v) => (v.length >= 8 ? null : t('auth.register.passwordTooShort')),
      confirm: (v, values) => (v === values.newPassword ? null : t('profile.password.mismatch')),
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
      notifySuccess(t('profile.password.saved'));
      form.reset();
    },
    onError: notifyError,
  });

  return (
    <Card withBorder radius="lg">
      <Title order={4} mb="xs">
        {t('auth.password')}
      </Title>
      <Text size="sm" c="dimmed" mb="md">
        {user.hasPassword ? t('profile.password.changeHelp') : t('profile.password.setHelp')}
      </Text>
      {!user.email ? (
        <Text size="sm" c="orange">
          {t('profile.password.emailFirst')}
        </Text>
      ) : (
        <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
          <Stack>
            {user.hasPassword && <PasswordInput label={t('profile.password.current')} autoComplete="current-password" {...form.getInputProps('currentPassword')} />}
            <PasswordInput label={t('profile.password.new')} autoComplete="new-password" {...form.getInputProps('newPassword')} />
            <PasswordInput label={t('profile.password.confirm')} autoComplete="new-password" {...form.getInputProps('confirm')} />
            <Group justify="flex-end">
              <Button type="submit" loading={save.isPending}>
                {t('common.save')}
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

const DELETION_REASONS = ['NOT_USEFUL', 'PRIVACY', 'TOO_MANY_NOTIFICATIONS', 'OTHER_ACCOUNT', 'TECHNICAL_ISSUES', 'OTHER'];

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
  const { t, tr } = useT();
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
          ? t('profile.deletion.deleted')
          : t('profile.deletion.scheduledToast', { date: formatDate(res.deletionScheduledAt) }),
      );
      // Toutes les sessions sont fermées côté serveur
      await logout();
    },
    onError: onRequestError,
  });

  const cancel = useMutation({
    mutationFn: () => api.post<Me>('/auth/me/deletion/cancel'),
    onSuccess: async () => {
      notifySuccess(t('profile.deletion.cancelled'));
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
        {t('profile.deletion.title')}
      </Title>
      {user.deletionScheduledAt ? (
        <Alert color="orange" icon={<IconAlertTriangle size={18} />} title={t('profile.deletion.scheduledTitle')}>
          <Stack gap="xs" align="flex-start">
            <Text size="sm">
              {t('profile.deletion.scheduledBody', { date: formatDate(user.deletionScheduledAt) })}
            </Text>
            <Button size="xs" variant="default" loading={cancel.isPending} onClick={() => cancel.mutate()}>
              {t('profile.deletion.cancel')}
            </Button>
          </Stack>
        </Alert>
      ) : (
        <Stack gap="sm">
          <Text size="sm" c="dimmed">
            {t('profile.deletion.explanation')}
          </Text>
          {blocked && (
            <Alert color="orange" variant="light" icon={<IconAlertTriangle size={18} />} title={t('profile.deletion.blockedTitle')}>
              <Text size="sm">
                {blocked.organizations.length > 0
                  ? t('profile.deletion.blockedBody')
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
              {t('profile.deletion.title')}
            </Button>
          </Group>
        </Stack>
      )}

      <Modal opened={challenge !== null} onClose={close} title={t('profile.deletion.modalTitle')} centered radius="lg">
        <Stack>
          {!usePassword ? (
            <>
              <Text size="sm">
                {tr('profile.deletion.enterCode', { phone: <b>{challenge?.phone}</b> })}
              </Text>
              <PinInput length={codeLength} type="number" value={code} onChange={setCode} oneTimeCode />
              <Group gap="md">
                <Anchor component="button" size="sm" disabled={secondsLeft > 0 || request.isPending} onClick={() => request.mutate()}>
                  {secondsLeft > 0 ? t('profile.deletion.resendIn', { time: `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}` }) : t('profile.deletion.resend')}
                </Anchor>
                {challenge?.passwordAllowed && (
                  <Anchor component="button" size="sm" onClick={() => setUsePassword(true)}>
                    {t('profile.deletion.usePassword')}
                  </Anchor>
                )}
              </Group>
            </>
          ) : (
            <PasswordInput label={t('auth.password')} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.currentTarget.value)} />
          )}
          <Select
            label={t('profile.deletion.reasonLabel')}
            placeholder={t('profile.deletion.reasonPlaceholder')}
            data={DELETION_REASONS.map((value) => ({ value, label: t(`profile.deletion.reasons.${value}`) }))}
            value={reason}
            onChange={setReason}
            clearable
          />
          <Alert color="gray" variant="light">
            <Text size="sm">
              {tr('profile.deletion.laterExplained', { action: <b>{t('profile.deletion.later', { count: graceDays })}</b> })}
              <br />
              {tr('profile.deletion.nowExplained', { action: <b>{t('profile.deletion.now')}</b> })}
            </Text>
          </Alert>
          <Checkbox
            label={t('profile.deletion.understood')}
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
              {confirmImmediate ? t('profile.deletion.confirmNow') : t('profile.deletion.now')}
            </Button>
            <Button
              color="red"
              disabled={!proofReady || !understood}
              loading={confirm.isPending && confirm.variables === false}
              onClick={() => confirm.mutate(false)}
            >
              {t('profile.deletion.later', { count: graceDays })}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Card>
  );
}
