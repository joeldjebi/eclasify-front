import { Alert, Anchor, Badge, Button, Card, Group, Menu, Modal, ScrollArea, SimpleGrid, Skeleton, Stack, Tabs, Text, Textarea, Title } from '@mantine/core';
import {
  IconArrowLeft,
  IconBroadcast,
  IconBuildingChurch,
  IconCalendar,
  IconCheck,
  IconChevronDown,
  IconDownload,
  IconFileCertificate,
  IconFlag,
  IconHeadphones,
  IconHeart,
  IconHeartHandshake,
  IconHistory,
  IconInfoCircle,
  IconMapPin,
  IconMessageCircle,
  IconMicrophone,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlaylist,
  IconReload,
  IconShare,
  IconShieldCheck,
  IconUsers,
  IconUsersGroup,
  IconWorld,
  IconX,
} from '@tabler/icons-react';
import { IconHandHeart } from '@/components/IconHandHeart';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import type { AdminOrgOverview } from '@/api/admin';
import { useOrganizationDocuments } from '@/api/admin';
import { api } from '@/api/client';
import type { AdminOrganizationDetail, VerificationStatus } from '@/api/types';
import { ErrorState } from '@/components/LoadingState';
import { OrgLogo } from '@/components/OrgLogo';
import { StatusBadge } from '@/components/StatusBadge';
import { AdminTestimoniesList } from '@/components/testimonies/AdminTestimoniesList';
import { formatDate, formatDateTime, formatMoney, formatNumber } from '@/utils/format';
import { verificationLabels } from '@/utils/labels';
import { notifyError, notifySuccess } from '@/utils/notify';
import { BranchesTab } from './organization/BranchesTab';
import { SeriesTab, TeachingsTab } from './organization/ContentTabs';
import { LivesTab } from './organization/LivesTab';
import { FinancesTab, JournalTab, ModerationTab, VerificationTab } from './organization/OtherTabs';
import { OverviewTab } from './organization/OverviewTab';
import { PreachersTab, TeamTab } from './organization/PeopleTabs';
import { KpiTile, KpiTileSkeleton, type OpenTab, type OrgTab } from './organization/shared';

const TABS: OrgTab[] = ['overview', 'branches', 'team', 'preachers', 'teachings', 'series', 'lives', 'finances', 'moderation', 'testimonies', 'verification', 'journal'];

/** « +12 sur 30 jours » ou « rien sur 30 jours ». */
const recent = (n: number) => (n > 0 ? `+${formatNumber(n)} sur 30 jours` : 'rien de nouveau sur 30 jours');

/**
 * Fiche d'un ministère (Super Admin) : en-tête et décisions, indicateurs clés, puis onglets
 * (vue d'ensemble, branches, équipe, pasteurs, prédications, séries, lives, dons, modération,
 * vérification, journal). L'onglet et les filtres des tableaux sont gardés dans l'URL.
 */
export function AdminOrganizationDetailPage() {
  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const tabParam = params.get('tab') as OrgTab | null;
  const tab: OrgTab = tabParam && TABS.includes(tabParam) ? tabParam : 'overview';

  const query = useQuery({
    queryKey: ['admin', 'organizations', id],
    queryFn: () => api.get<AdminOrganizationDetail>(`/admin/organizations/${id}`),
  });
  const overview = useQuery({
    queryKey: ['admin', 'organizations', id, 'overview'],
    queryFn: () => api.get<AdminOrgOverview>(`/admin/organizations/${id}/overview`),
    enabled: Boolean(query.data),
  });

  /** Change d'onglet ; les filtres des autres tableaux sont oubliés. */
  const openTab: OpenTab = (next, extra = {}) => {
    setParams(new URLSearchParams({ ...(next === 'overview' ? {} : { tab: next }), ...extra }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (query.isLoading) return <PageSkeleton />;
  if (query.error || !query.data) {
    return (
      <>
        <BackLink />
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      </>
    );
  }
  const org = query.data;
  const o = overview.data;
  const reports = o?.engagement.reportedComments ?? 0;

  const tabLabel = (label: string, _icon: ReactNode, count?: number, alert = false) => (
    <Group gap={6} wrap="nowrap">
      {label}
      {count !== undefined && count > 0 && (
        <Badge size="xs" variant={alert ? 'filled' : 'light'} color={alert ? 'orange' : 'gray'} radius="xl">
          {formatNumber(count)}
        </Badge>
      )}
    </Group>
  );

  return (
    <>
      <BackLink />
      <OrgHeader org={org} openTab={openTab} />

      {overview.error ? (
        <Card mb="lg">
          <Text size="sm" c="dimmed">
            Les indicateurs n’ont pas pu s’afficher pour le moment.{' '}
            <Anchor component="button" type="button" size="sm" onClick={() => void overview.refetch()}>
              Réessayer
            </Anchor>
          </Text>
        </Card>
      ) : (
        <SimpleGrid cols={{ base: 2, sm: 3, lg: 5 }} spacing="md" mb="xl">
          {!o ? (
            Array.from({ length: 10 }, (_, i) => <KpiTileSkeleton key={i} />)
          ) : (
            <>
              <KpiTile
                label="Prédications publiées"
                icon={IconMicrophone}
                value={formatNumber(o.teachings.published)}
                caption={recent(o.teachings.publishedRecent)}
                onClick={() => openTab('teachings', { p_status: 'PUBLISHED' })}
              />
              <KpiTile
                label="Écoutes qualifiées"
                icon={IconHeadphones}
                value={formatNumber(o.engagement.listens)}
                caption={recent(o.engagement.listensRecent)}
                hint="Écoute d’au moins 25 % (ou 10 min), une par auditeur et par jour, hors équipe de l’église."
              />
              <KpiTile
                label="Auditeurs uniques"
                icon={IconUsersGroup}
                value={formatNumber(o.engagement.listeners)}
                caption="depuis toujours, hors équipe"
                color="cyan"
              />
              <KpiTile
                label="Abonnés"
                icon={IconUsers}
                value={formatNumber(o.structure.followers)}
                caption={recent(o.structure.followersRecent)}
                color="teal"
                hint="Fidèles qui suivent le ministère ou au moins une de ses branches (comptés une fois)."
              />
              <KpiTile label="J’aime" icon={IconHeart} value={formatNumber(o.engagement.likes)} caption={recent(o.engagement.likesRecent)} color="pink" />
              <KpiTile label="Partages" icon={IconShare} value={formatNumber(o.engagement.shares)} caption={recent(o.engagement.sharesRecent)} color="indigo" />
              <KpiTile
                label="Téléchargements"
                icon={IconDownload}
                value={formatNumber(o.engagement.downloads)}
                caption={recent(o.engagement.downloadsRecent)}
                color="indigo"
                hint="Personnes ayant téléchargé une prédication hors ligne (une fois chacune), hors équipe."
              />
              <KpiTile
                label="Commentaires"
                icon={IconMessageCircle}
                value={formatNumber(o.engagement.comments)}
                caption={recent(o.engagement.commentsRecent)}
                color="violet"
                onClick={() => openTab('moderation', { status: 'VISIBLE' })}
              />
              <KpiTile
                label="Dons reçus"
                icon={IconHandHeart}
                value={formatMoney(o.seeds.amount, o.currency)}
                caption={`${formatNumber(o.seeds.count)} don(s) · ${formatMoney(o.seeds.amountRecent, o.currency)} sur 30 jours`}
                color="teal"
                onClick={() => openTab('finances')}
              />
              <KpiTile
                label="Signalements"
                icon={IconFlag}
                value={formatNumber(reports)}
                caption={reports > 0 ? 'commentaire(s) à vérifier' : `Rien à vérifier · ${formatNumber(o.engagement.hiddenComments)} masqué(s)`}
                color={reports > 0 ? 'orange' : 'gray'}
                onClick={() => openTab('moderation')}
              />
            </>
          )}
        </SimpleGrid>
      )}

      <Tabs value={tab} onChange={(v) => v && openTab(v as OrgTab)} keepMounted={false}>
        <ScrollArea type="never" mb="lg">
          <Tabs.List style={{ flexWrap: 'nowrap' }}>
            <Tabs.Tab value="overview">{tabLabel('Vue d’ensemble', <IconInfoCircle size={16} />)}</Tabs.Tab>
            <Tabs.Tab value="branches">{tabLabel('Branches', <IconBuildingChurch size={16} />, o?.structure.branches)}</Tabs.Tab>
            <Tabs.Tab value="team">{tabLabel('Équipe', <IconUsers size={16} />, o?.structure.members)}</Tabs.Tab>
            <Tabs.Tab value="preachers">{tabLabel('Pasteurs', <IconMicrophone size={16} />, o?.structure.preachers)}</Tabs.Tab>
            <Tabs.Tab value="teachings">{tabLabel('Prédications', <IconHeadphones size={16} />, o?.teachings.total)}</Tabs.Tab>
            <Tabs.Tab value="series">{tabLabel('Séries', <IconPlaylist size={16} />, o?.structure.series)}</Tabs.Tab>
            <Tabs.Tab value="lives">{tabLabel('Lives', <IconBroadcast size={16} />)}</Tabs.Tab>
            <Tabs.Tab value="finances">{tabLabel('Dons', <IconHandHeart size={16} />, o?.seeds.count)}</Tabs.Tab>
            <Tabs.Tab value="moderation">{tabLabel('Modération', <IconFlag size={16} />, reports, true)}</Tabs.Tab>
            <Tabs.Tab value="testimonies">{tabLabel('Témoignages', <IconHeartHandshake size={16} />)}</Tabs.Tab>
            <Tabs.Tab value="verification">
              {tabLabel('Vérification', <IconFileCertificate size={16} />, org.verificationStatus === 'PENDING' ? 1 : undefined, true)}
            </Tabs.Tab>
            <Tabs.Tab value="journal">{tabLabel('Journal', <IconHistory size={16} />)}</Tabs.Tab>
          </Tabs.List>
        </ScrollArea>

        <Tabs.Panel value="overview">
          <OverviewTab org={org} overview={o} loading={overview.isLoading} openTab={openTab} />
        </Tabs.Panel>
        <Tabs.Panel value="branches">
          <BranchesTab orgId={org.id} currency={o?.currency} openTab={openTab} />
        </Tabs.Panel>
        <Tabs.Panel value="team">
          <TeamTab orgId={org.id} />
        </Tabs.Panel>
        <Tabs.Panel value="preachers">
          <PreachersTab orgId={org.id} openTab={openTab} />
        </Tabs.Panel>
        <Tabs.Panel value="teachings">
          <TeachingsTab orgId={org.id} />
        </Tabs.Panel>
        <Tabs.Panel value="series">
          <SeriesTab orgId={org.id} openTab={openTab} />
        </Tabs.Panel>
        <Tabs.Panel value="lives">
          <LivesTab orgId={org.id} />
        </Tabs.Panel>
        <Tabs.Panel value="finances">
          <FinancesTab orgId={org.id} overview={o} />
        </Tabs.Panel>
        <Tabs.Panel value="moderation">
          <ModerationTab orgId={org.id} />
        </Tabs.Panel>
        <Tabs.Panel value="testimonies">
          <AdminTestimoniesList organizationId={org.id} />
        </Tabs.Panel>
        <Tabs.Panel value="verification">
          <VerificationTab org={org} />
        </Tabs.Panel>
        <Tabs.Panel value="journal">
          <JournalTab orgId={org.id} />
        </Tabs.Panel>
      </Tabs>
    </>
  );
}

function BackLink() {
  return (
    <Anchor component={Link} to="/admin/organizations" size="sm" mb="sm" display="inline-flex" style={{ alignItems: 'center', gap: 4 }}>
      <IconArrowLeft size={14} /> Ministères
    </Anchor>
  );
}

/** En-tête : logo, nom, sigle, statut, localisation, dates et décisions du Super Admin. */
function OrgHeader({ org, openTab }: { org: AdminOrganizationDetail; openTab: OpenTab }) {
  const queryClient = useQueryClient();
  const docs = useOrganizationDocuments(org.id);
  const [decision, setDecision] = useState<'REJECTED' | 'SUSPENDED' | null>(null);
  const [note, setNote] = useState('');
  const main = org.branches.find((b) => b.parentId === null);

  const setVerification = useMutation({
    mutationFn: (body: { status: VerificationStatus; note?: string }) => api.patch(`/admin/organizations/${org.id}/verification`, body),
    onSuccess: async (_data, body) => {
      notifySuccess(`Statut mis à jour : ${verificationLabels[body.status].label}.`);
      setDecision(null);
      setNote('');
      await queryClient.invalidateQueries({ queryKey: ['admin', 'organizations'] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'pending'] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] });
    },
    onError: notifyError,
  });

  const status = org.verificationStatus;
  const meta: { icon: typeof IconWorld; text: string }[] = [
    { icon: IconWorld, text: org.country.name },
    ...(main?.city ? [{ icon: IconMapPin, text: main.city }] : []),
    { icon: IconCalendar, text: `Inscrit le ${formatDate(org.createdAt)}` },
    ...(org.verifiedAt ? [{ icon: IconShieldCheck, text: `Vérifié le ${formatDate(org.verifiedAt)}` }] : []),
  ];

  return (
    <>
      <Card mb="lg" mt="xs" p={{ base: 'md', sm: 'xl' }}>
        <Group justify="space-between" align="flex-start" wrap="wrap" gap="lg">
          <Group gap="lg" wrap="nowrap" align="flex-start" style={{ minWidth: 0, flex: '1 1 380px' }}>
            <OrgLogo name={org.name} acronym={org.acronym} logoUrl={org.logoUrl} size={80} radius={18} />
            <Stack gap={8} style={{ minWidth: 0 }}>
              <Group gap="sm" wrap="wrap" align="center">
                <Title order={1} fz={{ base: 24, sm: 30 }} lh={1.15} style={{ wordBreak: 'break-word' }}>
                  {org.name}
                </Title>
                {org.acronym && (
                  <Badge variant="light" color="gray" radius="sm" size="lg" tt="none">
                    {org.acronym}
                  </Badge>
                )}
              </Group>
              <Group gap="sm">
                <StatusBadge value={verificationLabels[status]} dot />
              </Group>
              <Group gap="lg" wrap="wrap" mt={2}>
                {meta.map(({ icon: I, text }) => (
                  <Group key={text} gap={6} wrap="nowrap">
                    <I size={16} stroke={1.6} color="var(--app-text-secondary)" />
                    <Text size="sm" c="dimmed">
                      {text}
                    </Text>
                  </Group>
                ))}
              </Group>
            </Stack>
          </Group>

          <Group gap="sm" wrap="wrap">
            {status === 'PENDING' && (
              <>
                <Button color="green" leftSection={<IconCheck size={16} />} loading={setVerification.isPending} onClick={() => setVerification.mutate({ status: 'VERIFIED' })}>
                  Vérifier le ministère
                </Button>
                <Button variant="default" leftSection={<IconX size={16} />} onClick={() => setDecision('REJECTED')}>
                  Refuser
                </Button>
              </>
            )}
            {status === 'VERIFIED' && (
              <Button variant="default" leftSection={<IconPlayerPause size={16} />} onClick={() => setDecision('SUSPENDED')}>
                Suspendre
              </Button>
            )}
            {status === 'SUSPENDED' && (
              <Button color="green" leftSection={<IconPlayerPlay size={16} />} loading={setVerification.isPending} onClick={() => setVerification.mutate({ status: 'VERIFIED' })}>
                Réactiver
              </Button>
            )}
            {status === 'REJECTED' && (
              <Button variant="light" leftSection={<IconReload size={16} />} loading={setVerification.isPending} onClick={() => setVerification.mutate({ status: 'PENDING' })}>
                Remettre en attente
              </Button>
            )}
            <Menu position="bottom-end" withinPortal>
              <Menu.Target>
                <Button variant="subtle" rightSection={<IconChevronDown size={14} />}>
                  Plus
                </Button>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Item leftSection={<IconFileCertificate size={16} />} onClick={() => openTab('verification')}>
                  Pièces justificatives
                </Menu.Item>
                <Menu.Item leftSection={<IconHistory size={16} />} onClick={() => openTab('journal')}>
                  Journal d’activité
                </Menu.Item>
                {status === 'REJECTED' && (
                  <Menu.Item leftSection={<IconCheck size={16} />} onClick={() => setVerification.mutate({ status: 'VERIFIED' })}>
                    Vérifier directement
                  </Menu.Item>
                )}
                {status === 'SUSPENDED' && (
                  <Menu.Item leftSection={<IconReload size={16} />} onClick={() => setVerification.mutate({ status: 'PENDING' })}>
                    Remettre en attente
                  </Menu.Item>
                )}
              </Menu.Dropdown>
            </Menu>
          </Group>
        </Group>

        {status === 'PENDING' && docs.data && (
          <Alert mt="lg" radius="md" variant="light" color={docs.data.complete ? 'green' : 'blue'} icon={<IconFileCertificate size={18} />}>
            <Group justify="space-between" wrap="wrap" gap="xs">
              <Text size="sm">
                {docs.data.complete
                  ? 'Toutes les pièces attendues sont acceptées : vous pouvez vérifier ce ministère.'
                  : 'Ce ministère attend sa vérification : examinez ses pièces justificatives.'}
              </Text>
              <Anchor component="button" type="button" size="sm" fw={500} onClick={() => openTab('verification')}>
                Voir les pièces
              </Anchor>
            </Group>
          </Alert>
        )}
        {(status === 'SUSPENDED' || status === 'REJECTED') && org.verificationNote && (
          <Alert mt="lg" radius="md" variant="light" color="gray" icon={<IconInfoCircle size={18} />} title={status === 'SUSPENDED' ? 'Ministère suspendu' : 'Ministère refusé'}>
            <Text size="sm">{org.verificationNote}</Text>
            <Text size="xs" c="dimmed" mt={4}>
              Ses prédications ne sont pas visibles dans l’app tant qu’il n’est pas vérifié. Dernière mise à jour le {formatDateTime(org.updatedAt)}.
            </Text>
          </Alert>
        )}
      </Card>

      <Modal opened={decision !== null} onClose={() => setDecision(null)} title={decision === 'REJECTED' ? 'Refuser le ministère' : 'Suspendre le ministère'}>
        <Stack>
          <Text size="sm">
            {decision === 'SUSPENDED'
              ? 'Ses prédications ne seront plus visibles dans l’app. Vous pourrez le réactiver à tout moment.'
              : 'Le ministère sera informé du motif et pourra corriger son dossier.'}
          </Text>
          <Textarea label="Motif (communiqué au ministère)" required minRows={3} maxLength={500} value={note} onChange={(e) => setNote(e.currentTarget.value)} data-autofocus />
          <Button
            color={decision === 'SUSPENDED' ? 'orange' : 'red'}
            disabled={note.trim().length < 3}
            loading={setVerification.isPending}
            onClick={() => decision && setVerification.mutate({ status: decision, note: note.trim() })}
          >
            {decision === 'SUSPENDED' ? 'Suspendre le ministère' : 'Refuser le ministère'}
          </Button>
        </Stack>
      </Modal>
    </>
  );
}

/** Squelette de la page entière pendant le premier chargement. */
function PageSkeleton() {
  return (
    <>
      <BackLink />
      <Card mb="lg" mt="xs" p="xl">
        <Group gap="lg" wrap="nowrap">
          <Skeleton height={80} width={80} radius={18} />
          <Stack gap={10} style={{ flex: 1 }}>
            <Skeleton height={28} width="45%" />
            <Skeleton height={20} width={140} radius="xl" />
            <Skeleton height={14} width="60%" />
          </Stack>
        </Group>
      </Card>
      <SimpleGrid cols={{ base: 2, sm: 3, lg: 5 }} spacing="md" mb="xl">
        {Array.from({ length: 10 }, (_, i) => (
          <KpiTileSkeleton key={i} />
        ))}
      </SimpleGrid>
      <Skeleton height={36} mb="lg" />
      <SimpleGrid cols={{ base: 1, lg: 3 }} spacing="lg">
        <Skeleton height={260} radius="lg" style={{ gridColumn: 'span 2' }} />
        <Skeleton height={260} radius="lg" />
      </SimpleGrid>
    </>
  );
}
