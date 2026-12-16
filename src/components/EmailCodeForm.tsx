import { Anchor, Button, Stack, Text, TextInput } from '@mantine/core';
import { useState } from 'react';
import { ApiError } from '@/api/client';
import { useT } from '@/i18n';
import { notifyError, notifyInfo, notifySuccess } from '@/utils/notify';
import { CodeInput } from './CodeInput';
import { useCountdown } from './useCountdown';

export const EMAIL_CODE_LENGTH = 6;
const EMAIL_RE = /^\S+@\S+\.\S+$/;

/**
 * Saisie d'une adresse e-mail puis du code à 6 chiffres reçu. Le parcours est le même pour la
 * connexion, l'inscription et l'ajout de l'e-mail au profil : [onRequest] envoie le code,
 * [onVerify] le valide (une erreur l'affiche et laisse ressaisir).
 */
export function EmailCodeForm({
  initialEmail = '',
  emailLabel,
  submitLabel,
  verifyLabel,
  intro,
  onRequest,
  onVerify,
  onCancel,
  autoFocus = true,
}: {
  initialEmail?: string;
  emailLabel?: string;
  /** Bouton de la première étape (défaut : « Recevoir mon code ») */
  submitLabel?: string;
  verifyLabel?: string;
  /** Texte d'accueil, affiché seulement à la première étape */
  intro?: string;
  /** Envoie le code ; renvoie le délai avant renvoi (s) */
  onRequest: (email: string) => Promise<{ retryAfterSec?: number } | void>;
  onVerify: (email: string, code: string) => Promise<void>;
  onCancel?: () => void;
  autoFocus?: boolean;
}) {
  const { t, tr } = useT();
  const [email, setEmail] = useState(initialEmail);
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [wait, restart] = useCountdown(0);

  const send = async (resend = false) => {
    const address = email.trim();
    if (!EMAIL_RE.test(address)) {
      setError(t('auth.register.emailInvalid'));
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await onRequest(address);
      restart(res?.retryAfterSec ?? 60);
      setSent(true);
      setCode('');
      if (resend) notifySuccess(t('auth.code.resent'));
    } catch (e) {
      if (e instanceof ApiError && e.status === 429) {
        restart(Number(e.body?.retryAfterSec ?? 60));
        if (sent) notifyInfo(e.message);
        else setError(e.message);
      } else notifyError(e);
    } finally {
      setLoading(false);
    }
  };

  const verify = async (value = code) => {
    if (value.length !== EMAIL_CODE_LENGTH) return;
    setLoading(true);
    try {
      await onVerify(email.trim(), value);
    } catch (e) {
      setCode('');
      notifyError(e);
    } finally {
      setLoading(false);
    }
  };

  if (!sent) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <Stack>
          {intro && (
            <Text size="sm" c="dimmed">
              {intro}
            </Text>
          )}
          <TextInput
            label={emailLabel ?? t('auth.email')}
            type="email"
            autoComplete="email"
            data-autofocus
            autoFocus={autoFocus}
            required
            value={email}
            onChange={(e) => {
              setEmail(e.currentTarget.value);
              setError(null);
            }}
            error={error}
          />
          <Button type="submit" loading={loading} disabled={!email.trim()}>
            {submitLabel ?? t('auth.code.send')}
          </Button>
          {onCancel && (
            <Button variant="default" onClick={onCancel}>
              {t('common.cancel')}
            </Button>
          )}
        </Stack>
      </form>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void verify();
      }}
    >
      <Stack align="center">
        <Text size="sm" ta="center">
          {tr('auth.code.sentTo', { email: <b>{email.trim()}</b> })}
        </Text>
        <CodeInput value={code} onChange={setCode} onComplete={(v) => void verify(v)} disabled={loading} />
        <Button type="submit" fullWidth loading={loading} disabled={code.length !== EMAIL_CODE_LENGTH}>
          {verifyLabel ?? t('auth.code.verify')}
        </Button>
        <Text size="xs" c="dimmed" ta="center">
          {t('auth.code.spamHint')}
        </Text>
        {wait > 0 ? (
          <Text size="sm" c="dimmed">
            {t('auth.code.resendIn', { seconds: wait })}
          </Text>
        ) : (
          <Anchor component="button" type="button" size="sm" onClick={() => void send(true)}>
            {t('auth.code.resend')}
          </Anchor>
        )}
        <Anchor
          component="button"
          type="button"
          size="sm"
          onClick={() => {
            setSent(false);
            setCode('');
          }}
        >
          {t('auth.code.changeEmail')}
        </Anchor>
      </Stack>
    </form>
  );
}
