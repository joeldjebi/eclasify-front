import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Card,
  Center,
  Collapse,
  Divider,
  Drawer,
  Grid,
  Group,
  MultiSelect,
  Pagination,
  Progress,
  SegmentedControl,
  Select,
  Skeleton,
  Stack,
  Table,
  Tabs,
  Text,
  Textarea,
  TextInput,
  Tooltip,
} from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { modals } from '@mantine/modals';
import {
  IconBold,
  IconH2,
  IconInfoCircle,
  IconItalic,
  IconLink,
  IconList,
  IconMail,
  IconSend,
} from '@tabler/icons-react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import {
  type Audience,
  type AudienceMode,
  type AudienceSummary,
  type Campaign,
  type CampaignStatus,
  type MailPreview,
  campaignsKey,
  type RecipientStatus,
  useCampaign,
  useCampaigns,
} from '@/api/communications';
import { api } from '@/api/client';
import type { AdminOrganization, Country, Paginated, VerificationStatus } from '@/api/types';
import { EmptyState } from '@/components/EmptyState';
import { PageHeader } from '@/components/PageHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { describeAudience, plural, STATUS_OPTIONS } from '@/utils/communications';
import { formatDateTime, fullName } from '@/utils/format';
import { notifyError, notifySuccess } from '@/utils/notify';


const campaignStatus: Record<CampaignStatus, { label: string; color: string }> = {
  QUEUED: { label: 'En file', color: 'yellow' },
  SENDING: { label: 'Envoi en cours', color: 'blue' },
  DONE: { label: 'Terminée', color: 'green' },
};
const recipientStatus: Record<RecipientStatus, { label: string; color: string }> = {
  PENDING: { label: 'En attente', color: 'yellow' },
  SENDING: { label: 'En cours', color: 'blue' },
  SENT: { label: 'Envoyé', color: 'green' },
  FAILED: { label: 'Échec', color: 'red' },
};


// ── Éditeur ───────────────────────────────────

function ToolButton({ label, icon: Icon, onClick }: { label: string; icon: typeof IconBold; onClick: () => void }) {
  return (
    <Tooltip label={label}>
      <ActionIcon variant="default" aria-label={label} onClick={onClick}>
        <Icon size={16} />
      </ActionIcon>
    </Tooltip>
  );
}

/** Zone de texte Markdown avec une barre d'outils minimale (gras, italique, titre, liste, lien). */
function BodyEditor({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);

  const apply = (before: string, after = before, placeholder = 'texte') => {
    const el = ref.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e } = el;
    const selected = value.slice(s, e) || placeholder;
    const next = value.slice(0, s) + before + selected + after + value.slice(e);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(s + before.length, s + before.length + selected.length);
    });
  };
  const linePrefix = (prefix: string) => {
    const el = ref.current;
    if (!el) return;
    const s = value.lastIndexOf('\n', el.selectionStart - 1) + 1;
    onChange(value.slice(0, s) + prefix + value.slice(s));
    requestAnimationFrame(() => el.focus());
  };

  return (
    <Stack gap={6}>
      <Group gap={4}>
        <ToolButton label="Gras" icon={IconBold} onClick={() => apply('**')} />
        <ToolButton label="Italique" icon={IconItalic} onClick={() => apply('*')} />
        <ToolButton label="Titre" icon={IconH2} onClick={() => linePrefix('## ')} />
        <ToolButton label="Liste à puces" icon={IconList} onClick={() => linePrefix('- ')} />
        <ToolButton label="Lien" icon={IconLink} onClick={() => apply('[', '](https://)', 'texte du lien')} />
      </Group>
      <Textarea
        ref={ref}
        aria-label="Message"
        placeholder="Écrivez votre message…"
        autosize
        minRows={10}
        maxRows={24}
        maxLength={20000}
        value={value}
        onChange={(e) => onChange(e.currentTarget.value)}
      />
      <Text size="xs" c="dimmed">
        Mise en forme simple : **gras**, *italique*, ## titre, - liste, [texte](https://…). Le HTML n’est pas accepté.
      </Text>
    </Stack>
  );
}

// ── Destinataires ─────────────────────────────

function AudiencePicker({ value, onChange }: { value: Audience; onChange: (a: Audience) => void }) {
  const countries = useQuery({
    queryKey: ['admin', 'countries'],
    queryFn: () => api.get<Country[]>('/admin/countries'),
    staleTime: 5 * 60_000,
  });
  const [search, setSearch] = useState('');
  const [debounced] = useDebouncedValue(search, 250);
  const orgs = useQuery({
    queryKey: ['admin', 'organizations', 'picker', debounced],
    queryFn: () =>
      api.get<Paginated<AdminOrganization>>('/admin/organizations', { limit: 50, sort: 'name', order: 'asc', search: debounced || undefined }),
    enabled: value.mode === 'selection',
    placeholderData: keepPreviousData,
  });
  // Les noms des ministères déjà choisis restent affichés même hors de la recherche en cours
  const [known, setKnown] = useState<Record<string, string>>({});
  const found = orgs.data?.items;
  const selected = value.organizationIds ?? [];
  const shown = new Set((found ?? []).map((o) => o.id));
  const labelOf = (o: AdminOrganization) => (o.acronym ? `${o.acronym} — ${o.name}` : o.name);
  const orgData = [...(found ?? []).map((o) => o.id), ...selected.filter((id) => !shown.has(id))].map((id) => ({
    value: id,
    label: known[id] ?? labelOf((found ?? []).find((o) => o.id === id) ?? ({ name: id, acronym: null } as AdminOrganization)),
  }));

  return (
    <Stack gap="sm">
      <SegmentedControl
        fullWidth
        value={value.mode}
        onChange={(m) => onChange({ ...value, mode: m as AudienceMode })}
        data={[
          { value: 'all', label: 'Tous les ministères' },
          { value: 'filter', label: 'Filtrer' },
          { value: 'selection', label: 'Sélection' },
        ]}
      />
      {value.mode === 'filter' && (
        <Stack gap="xs">
          <MultiSelect
            label="Pays"
            placeholder="Tous les pays"
            searchable
            clearable
            data={(countries.data ?? []).map((c) => ({ value: c.iso2, label: c.name }))}
            value={value.countries ?? []}
            onChange={(countries) => onChange({ ...value, countries })}
          />
          <MultiSelect
            label="Statut de vérification"
            placeholder="Tous les statuts"
            clearable
            data={STATUS_OPTIONS}
            value={value.verificationStatuses ?? []}
            onChange={(v) => onChange({ ...value, verificationStatuses: v as VerificationStatus[] })}
          />
          <Select
            label="Activité"
            description="Actif : au moins un message publié ces 90 derniers jours."
            placeholder="Actifs et inactifs"
            clearable
            data={[
              { value: 'active', label: 'Ministères actifs' },
              { value: 'inactive', label: 'Ministères inactifs' },
            ]}
            value={value.activity ?? null}
            onChange={(v) => onChange({ ...value, activity: (v as 'active' | 'inactive' | null) ?? undefined })}
          />
        </Stack>
      )}
      {value.mode === 'selection' && (
        <MultiSelect
          label="Ministères"
          placeholder="Rechercher un ministère…"
          searchable
          clearable
          data={orgData}
          filter={({ options }) => options}
          searchValue={search}
          onSearchChange={setSearch}
          value={selected}
          onChange={(organizationIds) => {
            // Les noms des ministères choisis restent affichés quand la recherche change
            setKnown((k) => ({ ...k, ...Object.fromEntries((found ?? []).map((o) => [o.id, labelOf(o)])) }));
            onChange({ ...value, organizationIds });
          }}
          nothingFoundMessage="Aucun ministère"
        />
      )}
    </Stack>
  );
}

function AudienceCount({ summary, loading }: { summary?: AudienceSummary; loading: boolean }) {
  if (loading && !summary) return <Skeleton h={54} />;
  if (!summary) return null;
  return (
    <Alert color={summary.count ? 'blue' : 'orange'} icon={<IconInfoCircle size={18} />} variant="light">
      <Text fw={600} size="sm">
        {summary.count
          ? `${plural(summary.count, 'administrateur recevra', 'administrateurs recevront')} cet e-mail`
          : 'Aucun administrateur à qui écrire avec ces critères'}
      </Text>
      <Text size="xs" c="dimmed">
        {plural(summary.organizations, 'ministère concerné', 'ministères concernés')} · administrateurs (ORG_ADMIN) avec une adresse e-mail vérifiée, sans doublon.
      </Text>
      {summary.sample.length > 0 && (
        <Text size="xs" mt={4}>
          {summary.sample.map((s) => s.name || s.email).join(', ')}
          {summary.count > summary.sample.length ? '…' : ''}
        </Text>
      )}
    </Alert>
  );
}

// ── Composition ───────────────────────────────

const EMPTY_AUDIENCE: Audience = { mode: 'all' };

function ComposeTab({ onSent }: { onSent: () => void }) {
  const queryClient = useQueryClient();
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [replyTo, setReplyTo] = useState('');
  const [audience, setAudience] = useState<Audience>(EMPTY_AUDIENCE);
  const [debounced] = useDebouncedValue({ subject, body }, 400);
  const [debouncedAudience] = useDebouncedValue(audience, 300);
  const [replyOpen, setReplyOpen] = useState(false);

  const summary = useQuery({
    queryKey: ['admin', 'communications', 'audience', debouncedAudience],
    queryFn: () => api.post<AudienceSummary>('/admin/communications/audience', { audience: debouncedAudience }),
    placeholderData: keepPreviousData,
    enabled: debouncedAudience.mode !== 'selection' || (debouncedAudience.organizationIds?.length ?? 0) > 0,
  });
  const hasContent = subject.trim().length > 0 && body.trim().length > 0;
  const preview = useQuery({
    queryKey: ['admin', 'communications', 'preview', debounced.subject, debounced.body],
    queryFn: () => api.post<MailPreview>('/admin/communications/preview', { subject: debounced.subject.trim() || 'Sujet de l’e-mail', body: debounced.body.trim() || '…' }),
    placeholderData: keepPreviousData,
  });

  const message = { subject: subject.trim(), body, replyTo: replyTo.trim() || undefined };
  const test = useMutation({
    mutationFn: () => api.post<{ sentTo: string }>('/admin/communications/test', message),
    onSuccess: (r) => notifySuccess(`Test envoyé à ${r.sentTo}.`),
    onError: notifyError,
  });
  const send = useMutation({
    mutationFn: () => api.post<Campaign>('/admin/communications', { ...message, audience }),
    onSuccess: async (c) => {
      notifySuccess(`Campagne en file : ${plural(c.recipientCount, 'destinataire', 'destinataires')}. L’envoi se fait en arrière-plan.`);
      setSubject('');
      setBody('');
      await queryClient.invalidateQueries({ queryKey: campaignsKey });
      onSent();
    },
    onError: notifyError,
  });

  const count = summary.data?.count ?? 0;
  const confirm = () =>
    modals.openConfirmModal({
      title: 'Envoyer cet e-mail ?',
      centered: true,
      children: (
        <Stack gap="xs">
          <Text size="sm">
            Envoyer à <b>{plural(count, 'administrateur', 'administrateurs')}</b> ?
          </Text>
          <Text size="sm" c="dimmed">
            Sujet : {subject.trim()}
          </Text>
          <Text size="xs" c="dimmed">
            Les e-mails partent un par un, à débit limité, en arrière-plan. Vous suivez l’avancement dans l’historique.
          </Text>
        </Stack>
      ),
      labels: { confirm: `Envoyer à ${plural(count, 'administrateur', 'administrateurs')}`, cancel: 'Annuler' },
      onConfirm: () => send.mutate(),
    });

  return (
    <Grid gap="lg">
      <Grid.Col span={{ base: 12, lg: 6 }}>
        <Stack gap="md">
          <Card>
            <Stack gap="sm">
              <Text fw={600}>Destinataires</Text>
              <AudiencePicker value={audience} onChange={setAudience} />
              <AudienceCount summary={summary.data} loading={summary.isLoading} />
            </Stack>
          </Card>
          <Card>
            <Stack gap="sm">
              <Text fw={600}>Message</Text>
              <TextInput label="Sujet" placeholder="Ex. : Nouveautés d’Eclesify" maxLength={200} value={subject} onChange={(e) => setSubject(e.currentTarget.value)} />
              <BodyEditor value={body} onChange={setBody} />
              <Collapse expanded={replyOpen}>
                <TextInput
                  label="Répondre à (facultatif)"
                  description="Par défaut, les réponses ne sont pas possibles (adresse no-reply)."
                  placeholder="contact@eclesify.com"
                  type="email"
                  value={replyTo}
                  onChange={(e) => setReplyTo(e.currentTarget.value)}
                />
              </Collapse>
              {!replyOpen && (
                <Button variant="subtle" size="xs" w="fit-content" onClick={() => setReplyOpen(true)}>
                  Ajouter une adresse de réponse
                </Button>
              )}
            </Stack>
          </Card>
          <Group justify="flex-end">
            <Button variant="default" leftSection={<IconMail size={16} />} loading={test.isPending} disabled={!hasContent} onClick={() => test.mutate()}>
              M’envoyer un test
            </Button>
            <Button leftSection={<IconSend size={16} />} loading={send.isPending} disabled={!hasContent || count === 0} onClick={confirm}>
              Envoyer…
            </Button>
          </Group>
        </Stack>
      </Grid.Col>
      <Grid.Col span={{ base: 12, lg: 6 }}>
        <Card p={0} style={{ position: 'sticky', top: 16, overflow: 'hidden' }}>
          <Group justify="space-between" p="md" pb="xs">
            <Text fw={600}>Aperçu</Text>
            <Text size="xs" c="dimmed">
              Tel que le recevront les administrateurs
            </Text>
          </Group>
          <Divider />
          {preview.data ? (
            <iframe
              title="Aperçu de l’e-mail"
              sandbox=""
              srcDoc={preview.data.html}
              style={{ width: '100%', height: 640, border: 0, display: 'block', background: '#fff' }}
            />
          ) : (
            <Skeleton h={640} />
          )}
        </Card>
      </Grid.Col>
    </Grid>
  );
}

// ── Historique ────────────────────────────────

function CampaignDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<RecipientStatus | ''>('');
  const detail = useCampaign(id, page, status);
  const c = detail.data?.campaign;
  const rows = detail.data?.recipients;
  const done = c ? c.sentCount + c.failedCount : 0;
  return (
    <Drawer opened={Boolean(id)} onClose={onClose} position="right" size="xl" title={c?.subject ?? 'Campagne'}>
      {!c ? (
        <Skeleton h={200} />
      ) : (
        <Stack gap="md">
          <Group gap="xs">
            <StatusBadge value={campaignStatus[c.status]} dot />
            <Text size="sm" c="dimmed">
              {formatDateTime(c.createdAt)} · {c.createdBy ? fullName(c.createdBy) || c.createdBy.email : 'Système'}
            </Text>
          </Group>
          <div>
            <Progress.Root size="lg">
              <Progress.Section value={(c.sentCount / Math.max(1, c.recipientCount)) * 100} color="green" />
              <Progress.Section value={(c.failedCount / Math.max(1, c.recipientCount)) * 100} color="red" />
            </Progress.Root>
            <Text size="sm" mt={6}>
              {done} / {c.recipientCount} traités · <b>{c.sentCount}</b> envoyé{c.sentCount > 1 ? 's' : ''} · <b>{c.failedCount}</b> en échec
            </Text>
          </div>
          <Card withBorder>
            <Text size="xs" c="dimmed" mb={4}>
              Message · {describeAudience(c.filters)}
              {c.replyTo ? ` · réponse à ${c.replyTo}` : ''}
            </Text>
            <Text size="sm" style={{ whiteSpace: 'pre-wrap' }}>
              {c.body}
            </Text>
          </Card>
          <Group justify="space-between">
            <Text fw={600}>Destinataires</Text>
            <Select
              size="xs"
              w={160}
              placeholder="Tous les statuts"
              clearable
              data={(Object.keys(recipientStatus) as RecipientStatus[]).map((s) => ({ value: s, label: recipientStatus[s].label }))}
              value={status || null}
              onChange={(v) => {
                setStatus((v as RecipientStatus | null) ?? '');
                setPage(1);
              }}
            />
          </Group>
          <Table.ScrollContainer minWidth={420}>
            <Table verticalSpacing="xs">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Administrateur</Table.Th>
                  <Table.Th>Ministère</Table.Th>
                  <Table.Th>Statut</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {rows?.items.map((r) => (
                  <Table.Tr key={r.id}>
                    <Table.Td>
                      <Text size="sm">{r.name ?? r.email}</Text>
                      {r.name && (
                        <Text size="xs" c="dimmed">
                          {r.email}
                        </Text>
                      )}
                    </Table.Td>
                    <Table.Td>
                      <Text size="sm">{r.organizations.join(', ')}</Text>
                    </Table.Td>
                    <Table.Td>
                      <StatusBadge value={recipientStatus[r.status]} />
                      {r.error && r.status === 'FAILED' && (
                        <Text size="xs" c="red" mt={2}>
                          {r.error}
                        </Text>
                      )}
                      {r.sentAt && (
                        <Text size="xs" c="dimmed" mt={2}>
                          {formatDateTime(r.sentAt)}
                        </Text>
                      )}
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
          {rows && rows.total > rows.limit && (
            <Center>
              <Pagination total={Math.ceil(rows.total / rows.limit)} value={page} onChange={setPage} size="sm" />
            </Center>
          )}
        </Stack>
      )}
    </Drawer>
  );
}

function HistoryTab() {
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const list = useCampaigns(page);
  const countries = useQuery({
    queryKey: ['admin', 'countries'],
    queryFn: () => api.get<Country[]>('/admin/countries'),
    staleTime: 5 * 60_000,
  });
  const names = Object.fromEntries((countries.data ?? []).map((c) => [c.iso2, c.name]));
  if (list.isLoading) return <Skeleton h={240} />;
  if (!list.data?.items.length) {
    return <EmptyState icon={IconMail} title="Aucune campagne" description="Les e-mails d’information envoyés apparaîtront ici, avec le détail par destinataire." />;
  }
  return (
    <Stack>
      <Card p={0}>
        <Table.ScrollContainer minWidth={760}>
          <Table highlightOnHover verticalSpacing="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Date</Table.Th>
                <Table.Th>Sujet</Table.Th>
                <Table.Th>Destinataires</Table.Th>
                <Table.Th>Envoyés</Table.Th>
                <Table.Th>Échecs</Table.Th>
                <Table.Th>Statut</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {list.data.items.map((c) => (
                <Table.Tr key={c.id} style={{ cursor: 'pointer' }} onClick={() => setOpen(c.id)}>
                  <Table.Td>
                    <Text size="sm">{formatDateTime(c.createdAt)}</Text>
                    <Text size="xs" c="dimmed">
                      {c.createdBy ? fullName(c.createdBy) || c.createdBy.email : 'Système'}
                    </Text>
                  </Table.Td>
                  <Table.Td maw={320}>
                    <Text size="sm" fw={500} truncate>
                      {c.subject}
                    </Text>
                    <Text size="xs" c="dimmed" truncate>
                      {describeAudience(c.filters, names)}
                    </Text>
                  </Table.Td>
                  <Table.Td>{c.recipientCount}</Table.Td>
                  <Table.Td>{c.sentCount}</Table.Td>
                  <Table.Td>{c.failedCount > 0 ? <Badge color="red" variant="light">{c.failedCount}</Badge> : 0}</Table.Td>
                  <Table.Td>
                    <StatusBadge value={campaignStatus[c.status]} dot />
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </Card>
      {list.data.total > list.data.limit && (
        <Center>
          <Pagination total={Math.ceil(list.data.total / list.data.limit)} value={page} onChange={setPage} />
        </Center>
      )}
      <CampaignDrawer id={open} onClose={() => setOpen(null)} />
    </Stack>
  );
}

/** Communications : e-mails d'information aux administrateurs des ministères. */
export function AdminCommunicationsPage() {
  const [tab, setTab] = useState<string | null>('compose');
  return (
    <>
      <PageHeader
        title="Communications"
        description="Écrivez aux administrateurs des ministères : nouveautés, maintenance, rappels. Les e-mails partent depuis l’adresse no-reply d’Eclesify."
      />
      <Tabs value={tab} onChange={setTab} keepMounted={false}>
        <Tabs.List mb="lg">
          <Tabs.Tab value="compose">Nouveau message</Tabs.Tab>
          <Tabs.Tab value="history">Historique</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="compose">
          <ComposeTab onSent={() => setTab('history')} />
        </Tabs.Panel>
        <Tabs.Panel value="history">
          <HistoryTab />
        </Tabs.Panel>
      </Tabs>
    </>
  );
}
