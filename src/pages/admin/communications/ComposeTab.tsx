import { Box, Button, Card, Collapse, Group, SegmentedControl, Stack, Text, TextInput, ThemeIcon, UnstyledButton } from '@mantine/core';
import { useDebouncedValue, useMediaQuery } from '@mantine/hooks';
import { modals } from '@mantine/modals';
import { IconCheck, IconChevronDown, IconMail, IconSend } from '@tabler/icons-react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { type Audience, type AudienceSummary, type Campaign, campaignsKey, type MailPreview } from '@/api/communications';
import { api } from '@/api/client';
import type { Country } from '@/api/types';
import { describeAudience, estimateDuration, plural } from '@/utils/communications';
import { notifyError, notifySuccess } from '@/utils/notify';
import { AudiencePicker, RecipientsBadge } from './AudiencePicker';
import { SUBJECT_MAX, TEST_TIMEOUT_MS } from './constants';
import { MessageEditor } from './MessageEditor';
import { PreviewPanel } from './PreviewPanel';
import { clearDraft, type Draft, EMPTY_DRAFT, loadDraft, useDraftSaver } from './useDraft';

function Step({ n, title, hint, children }: { n: number; title: string; hint?: string; children: ReactNode }) {
  return (
    <Card component="section" aria-labelledby={`step-${n}`} padding="lg">
      <Stack gap="md">
        <Group gap="sm" wrap="nowrap" align="center">
          <ThemeIcon size={28} radius="xl" variant="light" aria-hidden>
            <Text fw={700} size="sm">
              {n}
            </Text>
          </ThemeIcon>
          <div>
            <Text id={`step-${n}`} fw={600} fz="lg" lh={1.2}>
              {title}
            </Text>
            {hint && (
              <Text size="xs" c="dimmed">
                {hint}
              </Text>
            )}
          </div>
        </Group>
        {children}
      </Stack>
    </Card>
  );
}

/** Composition en 3 temps : destinataires, message, aperçu et envoi. */
export function ComposeTab({ onSent }: { onSent: () => void }) {
  const queryClient = useQueryClient();
  const wide = useMediaQuery('(min-width: 75em)', true);
  const [draft, setDraft] = useState<Draft>(loadDraft);
  const [view, setView] = useState<'write' | 'preview'>('write');
  const [replyOpen, setReplyOpen] = useState(() => draft.replyTo.length > 0);
  const savedAt = useDraftSaver(draft);
  const { subject, body, replyTo, audience } = draft;
  const patch = (p: Partial<Draft>) => setDraft((d) => ({ ...d, ...p }));

  const [debounced] = useDebouncedValue({ subject, body }, 400);
  const [debouncedAudience] = useDebouncedValue(audience, 300);
  const needsSelection = audience.mode === 'selection' && (audience.organizationIds?.length ?? 0) === 0;

  const countries = useQuery({
    queryKey: ['admin', 'countries'],
    queryFn: () => api.get<Country[]>('/admin/countries'),
    staleTime: 5 * 60_000,
  });
  const summary = useQuery({
    queryKey: ['admin', 'communications', 'audience', debouncedAudience],
    queryFn: () => api.post<AudienceSummary>('/admin/communications/audience', { audience: debouncedAudience }),
    placeholderData: keepPreviousData,
    enabled: debouncedAudience.mode !== 'selection' || (debouncedAudience.organizationIds?.length ?? 0) > 0,
  });
  const preview = useQuery({
    queryKey: ['admin', 'communications', 'preview', debounced.subject, debounced.body],
    queryFn: () => api.post<MailPreview>('/admin/communications/preview', { subject: debounced.subject.trim() || 'Sujet de l’e-mail', body: debounced.body.trim() || '…' }),
    placeholderData: keepPreviousData,
  });

  const hasContent = subject.trim().length > 0 && body.trim().length > 0;
  const count = needsSelection ? 0 : (summary.data?.count ?? 0);
  const countLabel = plural(count, 'administrateur', 'administrateurs');

  const message = { subject: subject.trim(), body, replyTo: replyTo.trim() || undefined };
  // Le chargement s'arrête toujours : succès, erreur ou délai dépassé (le client abandonne à TEST_TIMEOUT_MS)
  const test = useMutation({
    mutationFn: () => api.post<{ sentTo: string }>('/admin/communications/test', message, { timeoutMs: TEST_TIMEOUT_MS }),
    onSuccess: (r) => notifySuccess(`Test envoyé à ${r.sentTo}. Vérifiez votre boîte de réception.`),
    onError: notifyError,
  });
  const send = useMutation({
    mutationFn: () => api.post<Campaign>('/admin/communications', { ...message, audience }),
    onSuccess: async (c) => {
      notifySuccess(`Campagne en file : ${plural(c.recipientCount, 'destinataire', 'destinataires')}. L’envoi se fait en arrière-plan.`);
      clearDraft();
      setDraft(EMPTY_DRAFT);
      setReplyOpen(false);
      await queryClient.invalidateQueries({ queryKey: campaignsKey });
      onSent();
    },
    onError: notifyError,
  });

  const names = Object.fromEntries((countries.data ?? []).map((c) => [c.iso2, c.name]));
  const audienceLabel = describeAudience(audience as Audience, names);
  const confirm = () =>
    modals.openConfirmModal({
      title: 'Envoyer cet e-mail ?',
      centered: true,
      children: (
        <Stack gap="sm">
          <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '8px 16px', fontSize: 14 }}>
            <Text component="dt" c="dimmed" size="sm">
              Sujet
            </Text>
            <Text component="dd" m={0} fw={600} size="sm">
              {subject.trim()}
            </Text>
            <Text component="dt" c="dimmed" size="sm">
              Destinataires
            </Text>
            <Text component="dd" m={0} size="sm">
              {audienceLabel}
            </Text>
            <Text component="dt" c="dimmed" size="sm">
              Nombre
            </Text>
            <Text component="dd" m={0} size="sm" fw={600}>
              {countLabel}
            </Text>
            <Text component="dt" c="dimmed" size="sm">
              Durée estimée
            </Text>
            <Text component="dd" m={0} size="sm">
              {estimateDuration(count, summary.data?.intervalMs ?? 2000)}
            </Text>
          </dl>
          <Text size="xs" c="dimmed">
            Les e-mails partent un par un, à débit limité, en arrière-plan : vous pouvez quitter la page. L’avancement se suit dans l’historique. Un envoi ne peut pas être annulé.
          </Text>
        </Stack>
      ),
      labels: { confirm: `Envoyer à ${countLabel}`, cancel: 'Revenir' },
      onConfirm: () => send.mutate(),
    });

  const recipientsLabel = needsSelection ? 'aucun ministère choisi' : summary.data ? countLabel : '…';

  const recipientsStep = (
    <Step n={1} title="Destinataires" hint="Les administrateurs des ministères reçoivent l’e-mail.">
      <AudiencePicker value={audience} onChange={(a) => patch({ audience: a })} />
      <RecipientsBadge summary={summary.data} loading={summary.isFetching} error={summary.isError} needsSelection={needsSelection} />
    </Step>
  );
  const messageStep = (
    <Step n={2} title="Message" hint="Mise en forme simple en Markdown : l’aperçu se met à jour pendant que vous écrivez.">
      <TextInput
        label="Sujet"
        placeholder="Ex. : Nouveautés d’Eclesify"
        size="md"
        maxLength={SUBJECT_MAX}
        value={subject}
        onChange={(e) => patch({ subject: e.currentTarget.value })}
        styles={{ input: { fontWeight: 600, fontSize: 17 } }}
        rightSectionWidth={64}
        rightSection={
          <Text size="xs" c={subject.length > SUBJECT_MAX * 0.9 ? 'orange' : 'dimmed'} aria-live="polite">
            {subject.length}/{SUBJECT_MAX}
          </Text>
        }
      />
      <MessageEditor value={body} onChange={(v) => patch({ body: v })} />
      <div>
        <UnstyledButton onClick={() => setReplyOpen((o) => !o)} aria-expanded={replyOpen} aria-controls="more-options" fz="sm" fw={500} c="blue.7">
          <Group gap={4}>
            <IconChevronDown size={16} style={{ transform: replyOpen ? 'rotate(180deg)' : undefined, transition: 'transform 150ms' }} />
            Plus d’options
          </Group>
        </UnstyledButton>
        <Collapse expanded={replyOpen} id="more-options">
          <TextInput
            mt="sm"
            label="Adresse de réponse"
            description="Facultatif. Par défaut, les réponses ne sont pas possibles (adresse no-reply)."
            placeholder="contact@eclesify.com"
            type="email"
            value={replyTo}
            onChange={(e) => patch({ replyTo: e.currentTarget.value })}
          />
        </Collapse>
      </div>
    </Step>
  );
  const previewPanel = (
    <PreviewPanel preview={preview} subject={subject} recipients={recipientsLabel} hasContent={hasContent} height={wide ? 'calc(100vh - 300px)' : 560} />
  );

  return (
    <Box>
      {!wide && (
        <SegmentedControl
          fullWidth
          mb="md"
          value={view}
          onChange={(v) => setView(v as 'write' | 'preview')}
          aria-label="Écrire ou prévisualiser"
          data={[
            { value: 'write', label: 'Écrire' },
            { value: 'preview', label: 'Aperçu' },
          ]}
        />
      )}
      {wide ? (
        <Group align="flex-start" gap="lg" wrap="nowrap">
          <Stack gap="lg" style={{ flex: '1 1 0', minWidth: 0 }}>
            {recipientsStep}
            {messageStep}
          </Stack>
          <Box style={{ flex: '0 0 42%', maxWidth: 620, position: 'sticky', top: 16, alignSelf: 'flex-start' }}>
            <Text fw={600} fz="lg" mb={8}>
              <Text span c="blue.7" mr={8}>
                3
              </Text>
              Aperçu et envoi
            </Text>
            {previewPanel}
          </Box>
        </Group>
      ) : view === 'write' ? (
        <Stack gap="lg">
          {recipientsStep}
          {messageStep}
        </Stack>
      ) : (
        previewPanel
      )}

      <Box
        role="region"
        aria-label="Actions d’envoi"
        mt="lg"
        px="md"
        py="sm"
        style={{
          position: 'sticky',
          bottom: 0,
          zIndex: 20,
          background: 'color-mix(in srgb, var(--mantine-color-body) 88%, transparent)',
          backdropFilter: 'saturate(180%) blur(12px)',
          borderTop: '1px solid var(--mantine-color-default-border)',
          borderRadius: 'var(--mantine-radius-md) var(--mantine-radius-md) 0 0',
        }}
      >
        <Group justify="space-between" gap="sm">
          <Group gap={6} c="dimmed" fz="xs" aria-live="polite">
            {savedAt ? (
              <>
                <IconCheck size={14} /> Brouillon gardé sur cet appareil
              </>
            ) : (
              !hasContent && 'Renseignez le sujet et le message pour envoyer.'
            )}
          </Group>
          <Group gap="sm" wrap="wrap" justify="flex-end">
            <Button variant="default" leftSection={<IconMail size={16} />} loading={test.isPending} disabled={!hasContent || send.isPending} onClick={() => test.mutate()}>
              M’envoyer un test
            </Button>
            <Button leftSection={<IconSend size={16} />} loading={send.isPending} disabled={!hasContent || count === 0 || test.isPending} onClick={confirm}>
              Envoyer à {countLabel}
            </Button>
          </Group>
        </Group>
      </Box>
    </Box>
  );
}
