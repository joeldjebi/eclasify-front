import { useState } from 'react';
import { useAuth } from '@/auth/AuthContext';
import { EmailCodeForm } from '@/components/EmailCodeForm';
import { useT } from '@/i18n';
import { NameStep } from './NameStep';

/**
 * Connexion et inscription par code e-mail : e-mail, code, puis (nouveau compte) prénom et nom.
 * [onDone] est appelé quand la session est ouverte.
 */
export function EmailCodeAuth({ onDone, submitLabel, intro }: { onDone: () => void; submitLabel?: string; intro?: string }) {
  const { requestEmailCode, verifyEmailCode } = useAuth();
  const { t } = useT();
  const [askName, setAskName] = useState(false);

  if (askName) return <NameStep onDone={onDone} />;
  return (
    <EmailCodeForm
      submitLabel={submitLabel}
      intro={intro}
      verifyLabel={t('auth.signIn')}
      onRequest={requestEmailCode}
      onVerify={async (email, code) => {
        const res = await verifyEmailCode(email, code);
        if (res.profileComplete) onDone();
        else setAskName(true);
      }}
    />
  );
}
