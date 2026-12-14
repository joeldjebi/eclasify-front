import { AreaChart } from '@mantine/charts';
import { ActionIcon, Anchor, Button, Card, Divider, Grid, Group, Modal, SegmentedControl, SimpleGrid, Skeleton, Stack, Text, TextInput, Title, Tooltip } from '@mantine/core';
import {
  IconAlignLeft,
  IconBuildingChurch,
  IconCalendar,
  IconCoins,
  IconEyeOff,
  IconHistory,
  IconLink,
  IconMail,
  IconMapPin,
  IconPencil,
  IconPhone,
  IconShieldCheck,
  IconUser,
  IconWorld,
} from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { useState } from 'react';
import { Link } from 'react-router';
import type { AdminAuditPage, AdminOrgOverview } from '@/api/admin';
import { api } from '@/api/client';
import type { AdminOrganizationDetail, PersonSummary } from '@/api/types';
import { EmptyState } from '@/components/EmptyState';
import { StatusBadge } from '@/components/StatusBadge';
import { UserAvatar } from '@/components/UserAvatar';
import { ACRONYM_PATTERN, normalizeAcronym, suggestAcronym } from '@/utils/acronym';
import { auditTargetLink, describeAudit } from '@/utils/adminLabels';
import { formatDate, formatDuration, formatNumber, formatShortDate, fullName } from '@/utils/format';
import { financialModeLabels, teachingDisplayStatus } from '@/utils/labels';
import { notifyError, notifySuccess } from '@/utils/notify';
import { InfoRow, LinesSkeleton, type OpenTab } from './shared';

type Metric = 'listens' | 'likes' | 'followers' | 'comments';

const METRICS: { value: Metric; label: string; color: string }[] = [
  { value: 'listens', label: 'Écoutes', color: 'blue.6' },
  { value: 'likes', label: 'J’aime', color: 'pink.5' },
  { value: 'followers', label: 'Abonnés', color: 'teal.5' },
  { value: 'comments', label: 'Commentaires', color: 'violet.5' },
];

/** Vue d'ensemble : évolution, contenus, activité récente, identité, responsables, structure. */
export function OverviewTab({
  org,
  overview,
  loading,
  openTab,
}: {
  org: AdminOrganizationDetail;
  overview: AdminOrgOverview | undefined;
  loading: boolean;
  openTab: OpenTab;
}) {
  const mainBranch = org.branches.find((b) => b.parentId === null);
  return (
    <Grid gap="lg">
      <Grid.Col span={{ base: 12, lg: 8 }}>
        <Stack gap="lg">
          <TrendCard overview={overview} loading={loading} />
          <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
            <ContentCard overview={overview} loading={loading} openTab={openTab} />
            <TopTeachingsCard overview={overview} loading={loading} />
          </SimpleGrid>
          <RecentTeachingsCard overview={overview} loading={loading} openTab={openTab} />
          <RecentActivityCard orgId={org.id} openTab={openTab} />
        </Stack>
      </Grid.Col>
      <Grid.Col span={{ base: 12, lg: 4 }}>
        <Stack gap="lg">
          <Card>
            <Title order={4} mb="md">
              Identité
            </Title>
            <Stack gap="md">
              <InfoRow label="Nom complet" icon={IconBuildingChurch}>
                {org.name}
              </InfoRow>
              <AcronymRow org={org} />
              <InfoRow label="Pays" icon={IconWorld}>
                {org.country.name}
              </InfoRow>
              <InfoRow label="Siège (église mère)" icon={IconMapPin}>
                {mainBranch ? [mainBranch.name, mainBranch.city, mainBranch.address].filter(Boolean).join(' · ') : '—'}
              </InfoRow>
              <InfoRow label="Identifiant public" icon={IconLink}>
                <Text size="sm" ff="monospace" component="span">
                  {org.slug}
                </Text>
              </InfoRow>
              <InfoRow label="Inscrit le" icon={IconCalendar}>
                {formatDate(org.createdAt)}
                {org.verifiedAt ? ` · vérifié le ${formatDate(org.verifiedAt)}` : ''}
              </InfoRow>
              <InfoRow label="Gestion des semences" icon={IconCoins}>
                {financialModeLabels[org.financialMode]}
                {org.financialMode === 'SHARED' && org.parentSharePercent ? ` (${org.parentSharePercent} % pour l’église mère)` : ''}
              </InfoRow>
              <InfoRow label="Validation des contenus" icon={IconShieldCheck}>
                {org.requireContentApproval ? 'Les prédications des branches sont validées par l’église mère' : 'Publication directe par les branches'}
              </InfoRow>
            </Stack>
          </Card>

          <Card>
            <Title order={4} mb="md">
              Responsables et contacts
            </Title>
            {org.admins.length === 0 && !org.createdBy ? (
              <Text size="sm" c="dimmed">
                Aucun responsable enregistré pour le moment.
              </Text>
            ) : (
              <Stack gap="md">
                {org.admins.map((a) => (
                  <PersonContact key={a.id} person={a} caption="Administrateur du ministère" />
                ))}
                {org.createdBy && !org.admins.some((a) => a.id === org.createdBy!.id) && (
                  <PersonContact person={org.createdBy} caption="A inscrit le ministère" />
                )}
              </Stack>
            )}
            {org.createdBy && org.admins.some((a) => a.id === org.createdBy!.id) && (
              <Text size="xs" c="dimmed" mt="md">
                Ministère inscrit par {fullName(org.createdBy)}.
              </Text>
            )}
          </Card>

          <Card>
            <Group gap="xs" mb="sm">
              <IconAlignLeft size={18} stroke={1.6} color="var(--app-text-secondary)" />
              <Title order={4}>Description</Title>
            </Group>
            {org.description ? (
              <Text size="sm" style={{ whiteSpace: 'pre-wrap' }}>
                {org.description}
              </Text>
            ) : (
              <Text size="sm" c="dimmed">
                Le ministère n’a pas encore rédigé de présentation.
              </Text>
            )}
          </Card>

          <Card>
            <Title order={4} mb="md">
              Structure
            </Title>
            {loading || !overview ? (
              <LinesSkeleton lines={5} />
            ) : (
              <Stack gap={10}>
                <StructureRow label="Branches" value={`${formatNumber(overview.structure.activeBranches)} active(s) sur ${formatNumber(overview.structure.branches)}`} onClick={() => openTab('branches')} />
                <StructureRow label="Membres de l’équipe" value={formatNumber(overview.structure.members)} onClick={() => openTab('team')} />
                <StructureRow label="Administrateurs" value={formatNumber(overview.structure.admins)} onClick={() => openTab('team', { e_role: 'ORG_ADMIN' })} />
                <StructureRow label="Pasteurs" value={formatNumber(overview.structure.preachers)} onClick={() => openTab('preachers')} />
                <StructureRow label="Séries et podcasts" value={formatNumber(overview.structure.series)} onClick={() => openTab('series')} />
                <Divider my={2} />
                <StructureRow label="Abonnés au ministère" value={formatNumber(overview.structure.organizationFollowers)} />
                <StructureRow label="Abonnements à une branche" value={formatNumber(overview.structure.branchFollows)} />
              </Stack>
            )}
          </Card>
        </Stack>
      </Grid.Col>
    </Grid>
  );
}

function StructureRow({ label, value, onClick }: { label: string; value: string; onClick?: () => void }) {
  return (
    <Group justify="space-between" wrap="nowrap">
      {onClick ? (
        <Anchor component="button" type="button" size="sm" onClick={onClick}>
          {label}
        </Anchor>
      ) : (
        <Text size="sm">{label}</Text>
      )}
      <Text size="sm" fw={600} style={{ fontVariantNumeric: 'tabular-nums' }}>
        {value}
      </Text>
    </Group>
  );
}

function PersonContact({ person, caption }: { person: PersonSummary; caption: string }) {
  return (
    <Group gap="sm" wrap="nowrap" align="flex-start">
      <UserAvatar user={person} size={38} />
      <Stack gap={2} style={{ minWidth: 0 }}>
        <Anchor component={Link} to={`/admin/users/${person.id}`} fw={600} size="sm">
          {fullName(person)}
        </Anchor>
        <Text size="xs" c="dimmed">
          {caption}
        </Text>
        {person.phone && (
          <Anchor href={`tel:${person.phone}`} size="sm" c="var(--app-text)" display="inline-flex" style={{ alignItems: 'center', gap: 6 }}>
            <IconPhone size={14} stroke={1.6} /> {person.phone}
          </Anchor>
        )}
        {person.email && (
          <Anchor href={`mailto:${person.email}`} size="sm" c="var(--app-text)" display="inline-flex" style={{ alignItems: 'center', gap: 6, wordBreak: 'break-all' }}>
            <IconMail size={14} stroke={1.6} /> {person.email}
          </Anchor>
        )}
        {!person.phone && !person.email && (
          <Text size="xs" c="dimmed">
            Pas de coordonnées renseignées
          </Text>
        )}
      </Stack>
    </Group>
  );
}

/** Sigle, modifiable par le Super Admin. */
function AcronymRow({ org }: { org: AdminOrganizationDetail }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(org.acronym ?? '');
  const suggestion = suggestAcronym(org.name);
  const invalid = value !== '' && !ACRONYM_PATTERN.test(value);
  const save = useMutation({
    mutationFn: () => api.patch(`/admin/organizations/${org.id}`, { acronym: value || null }),
    onSuccess: async () => {
      notifySuccess(value ? 'Sigle enregistré.' : 'Sigle retiré.');
      setOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['admin', 'organizations'] });
    },
    onError: notifyError,
  });
  return (
    <>
      <Group justify="space-between" wrap="nowrap" align="flex-start">
        <InfoRow label="Sigle" icon={IconUser}>
          {org.acronym ?? <Text span size="sm" c="dimmed">Aucun sigle</Text>}
        </InfoRow>
        <Tooltip label="Modifier le sigle">
          <ActionIcon
            variant="subtle"
            color="gray"
            aria-label="Modifier le sigle"
            onClick={() => {
              setValue(org.acronym ?? '');
              setOpen(true);
            }}
          >
            <IconPencil size={16} />
          </ActionIcon>
        </Tooltip>
      </Group>
      <Modal opened={open} onClose={() => setOpen(false)} title="Sigle du ministère">
        <Stack>
          <TextInput
            label="Sigle"
            description={
              suggestion && suggestion !== value ? (
                <>
                  Suggestion :{' '}
                  <Anchor component="button" type="button" size="xs" onClick={() => setValue(suggestion)}>
                    {suggestion}
                  </Anchor>
                </>
              ) : (
                'Affiché à la place du nom quand celui-ci est trop long'
              )
            }
            placeholder={suggestion || 'Ex : MPV'}
            maxLength={12}
            value={value}
            error={invalid ? 'Lettres, chiffres, points ou tirets.' : undefined}
            onChange={(e) => setValue(normalizeAcronym(e.currentTarget.value))}
            data-autofocus
          />
          <Button disabled={invalid || value === (org.acronym ?? '')} loading={save.isPending} onClick={() => save.mutate()}>
            Enregistrer
          </Button>
        </Stack>
      </Modal>
    </>
  );
}

function TrendCard({ overview, loading }: { overview: AdminOrgOverview | undefined; loading: boolean }) {
  const [metric, setMetric] = useState<Metric>('listens');
  const m = METRICS.find((x) => x.value === metric)!;
  const data = (overview?.series ?? []).map((d) => ({ day: dayjs(d.day).format('D MMM'), [m.label]: d[metric] }));
  const total = (overview?.series ?? []).reduce((n, d) => n + d[metric], 0);
  return (
    <Card>
      <Group justify="space-between" align="flex-start" mb="md" wrap="wrap" gap="sm">
        <Stack gap={2}>
          <Title order={4}>Évolution sur 30 jours</Title>
          <Text size="sm" c="dimmed">
            {loading ? 'Chargement…' : `${m.label} sur la période : ${formatNumber(total)} · hors équipe de l’église`}
          </Text>
        </Stack>
        <SegmentedControl size="xs" value={metric} onChange={(v) => setMetric(v as Metric)} data={METRICS.map(({ value, label }) => ({ value, label }))} />
      </Group>
      {loading || !overview ? (
        <Skeleton height={220} radius="md" />
      ) : total === 0 ? (
        <EmptyState
          icon={IconHistory}
          title="Pas encore d’activité sur la période"
          description="La courbe se remplira dès que les fidèles écouteront, aimeront ou suivront ce ministère."
          py={40}
        />
      ) : (
        <AreaChart
          h={220}
          data={data}
          dataKey="day"
          series={[{ name: m.label, color: m.color }]}
          curveType="monotone"
          withDots={false}
          gridAxis="y"
          tickLine="none"
          strokeWidth={2.2}
          fillOpacity={0.18}
          yAxisProps={{ allowDecimals: false, width: 36 }}
          xAxisProps={{ interval: 'preserveStartEnd', minTickGap: 24 }}
          valueFormatter={(v) => formatNumber(v)}
        />
      )}
    </Card>
  );
}

function ContentCard({ overview, loading, openTab }: { overview: AdminOrgOverview | undefined; loading: boolean; openTab: OpenTab }) {
  const t = overview?.teachings;
  const rows: [string, number, Record<string, string>][] = t
    ? [
        ['Publiées', t.published, { p_status: 'PUBLISHED' }],
        ['Programmées', t.scheduled, { p_status: 'PUBLISHED' }],
        ['En attente de validation', t.pendingApproval, { p_status: 'PENDING_APPROVAL' }],
        ['Brouillons', t.drafts, { p_status: 'DRAFT' }],
        ['Archivées', t.archived, { p_status: 'ARCHIVED' }],
      ]
    : [];
  return (
    <Card h="100%">
      <Title order={4} mb={2}>
        Prédications
      </Title>
      <Text size="sm" c="dimmed" mb="md">
        {t ? `${formatNumber(t.total)} au total · ${formatNumber(t.audio)} audio · ${formatNumber(t.video)} vidéo` : 'Répartition par statut'}
      </Text>
      {loading || !t ? (
        <LinesSkeleton lines={6} />
      ) : t.total === 0 ? (
        <Text size="sm" c="dimmed">
          Aucune prédication pour l’instant : le ministère n’a encore rien publié.
        </Text>
      ) : (
        <Stack gap={10}>
          {rows.map(([label, n, params]) => (
            <StructureRow key={label} label={label} value={formatNumber(n)} onClick={() => openTab('teachings', params)} />
          ))}
          {t.hidden > 0 && (
            <Group justify="space-between">
              <Anchor component="button" type="button" size="sm" c="orange.8" onClick={() => openTab('teachings', { p_hidden: 'true' })}>
                <Group gap={6} component="span">
                  <IconEyeOff size={14} /> Masquées par Eclesify
                </Group>
              </Anchor>
              <Text size="sm" fw={600}>
                {formatNumber(t.hidden)}
              </Text>
            </Group>
          )}
          <Divider my={2} />
          <Text size="xs" c="dimmed">
            {formatNumber(t.publishedRecent)} publiée(s) ces 30 derniers jours
            {t.publishedSeconds > 0 ? ` · ${formatDuration(t.publishedSeconds)} de contenu en ligne` : ''}
            {t.lastPublishedAt ? ` · dernière le ${formatDate(t.lastPublishedAt)}` : ''}
          </Text>
        </Stack>
      )}
    </Card>
  );
}

function TopTeachingsCard({ overview, loading }: { overview: AdminOrgOverview | undefined; loading: boolean }) {
  return (
    <Card h="100%">
      <Title order={4} mb={2}>
        Les plus écoutées
      </Title>
      <Text size="sm" c="dimmed" mb="md">
        Écoutes qualifiées depuis toujours
      </Text>
      {loading || !overview ? (
        <LinesSkeleton lines={5} />
      ) : overview.topTeachings.length === 0 ? (
        <Text size="sm" c="dimmed">
          Pas encore d’écoute qualifiée : les premières arriveront avec les premiers auditeurs.
        </Text>
      ) : (
        <Stack gap="sm">
          {overview.topTeachings.map((t, i) => (
            <Group key={t.id} justify="space-between" wrap="nowrap" gap="sm">
              <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
                <Text size="sm" c="dimmed" w={16} ta="right" style={{ flexShrink: 0 }}>
                  {i + 1}
                </Text>
                <Anchor component={Link} to={`/admin/teachings?open=${t.id}`} size="sm" fw={500} truncate>
                  {t.title}
                </Anchor>
                {t.hiddenByAdmin && (
                  <Tooltip label="Masquée par Eclesify">
                    <IconEyeOff size={14} color="var(--mantine-color-orange-6)" style={{ flexShrink: 0 }} />
                  </Tooltip>
                )}
              </Group>
              <Text size="sm" c="dimmed" style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                {formatNumber(t.listens)}
              </Text>
            </Group>
          ))}
        </Stack>
      )}
    </Card>
  );
}

function RecentTeachingsCard({ overview, loading, openTab }: { overview: AdminOrgOverview | undefined; loading: boolean; openTab: OpenTab }) {
  return (
    <Card>
      <Group justify="space-between" mb="md">
        <Title order={4}>Dernières prédications</Title>
        <Anchor component="button" type="button" size="sm" fw={500} onClick={() => openTab('teachings')}>
          Toutes les prédications
        </Anchor>
      </Group>
      {loading || !overview ? (
        <LinesSkeleton lines={4} />
      ) : overview.recentTeachings.length === 0 ? (
        <Text size="sm" c="dimmed">
          Aucune prédication déposée pour l’instant.
        </Text>
      ) : (
        <Stack gap="sm">
          {overview.recentTeachings.map((t) => (
            <Group key={t.id} justify="space-between" wrap="nowrap" gap="sm">
              <div style={{ minWidth: 0 }}>
                <Anchor component={Link} to={`/admin/teachings?open=${t.id}`} size="sm" fw={500} truncate display="block">
                  {t.title}
                </Anchor>
                <Text size="xs" c="dimmed" truncate>
                  {t.preacher.name} · {t.branch.name} · {t.publishedAt ? `publiée ${formatShortDate(t.publishedAt)}` : `déposée ${formatShortDate(t.createdAt)}`}
                </Text>
              </div>
              {t.hiddenByAdmin ? <StatusBadge value={{ label: 'Masquée', color: 'orange' }} dot /> : <StatusBadge value={teachingDisplayStatus(t)} dot />}
            </Group>
          ))}
        </Stack>
      )}
    </Card>
  );
}

function RecentActivityCard({ orgId, openTab }: { orgId: string; openTab: OpenTab }) {
  const query = useQuery({
    queryKey: ['admin', 'audit-logs', 'organization-recent', orgId],
    queryFn: () => api.get<AdminAuditPage>('/admin/audit-logs', { organizationId: orgId, limit: 6, page: 1 }),
  });
  return (
    <Card>
      <Group justify="space-between" mb="md">
        <Title order={4}>Activité récente</Title>
        <Anchor component="button" type="button" size="sm" fw={500} onClick={() => openTab('journal')}>
          Tout le journal
        </Anchor>
      </Group>
      {query.isLoading ? (
        <LinesSkeleton lines={5} />
      ) : query.error ? (
        <Text size="sm" c="dimmed">
          L’activité récente n’a pas pu s’afficher pour le moment.{' '}
          <Anchor component="button" type="button" size="sm" onClick={() => void query.refetch()}>
            Réessayer
          </Anchor>
        </Text>
      ) : !query.data?.items.length ? (
        <Text size="sm" c="dimmed">
          Aucune action enregistrée pour ce ministère.
        </Text>
      ) : (
        <Stack gap="sm">
          {query.data.items.map((e) => {
            const target = auditTargetLink(e);
            return (
              <Group key={e.id} wrap="nowrap" align="flex-start" gap="sm">
                <UserAvatar user={e.actor} size={28} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <Text size="sm" lineClamp={2}>
                    {target ? (
                      <Anchor component={Link} to={target} size="sm" c="var(--app-text)">
                        {describeAudit(e)}
                      </Anchor>
                    ) : (
                      describeAudit(e)
                    )}
                  </Text>
                  <Text size="xs" c="dimmed">
                    {e.actor ? fullName(e.actor) : 'Système'} · {formatShortDate(e.createdAt)}
                  </Text>
                </div>
              </Group>
            );
          })}
        </Stack>
      )}
    </Card>
  );
}
