import { BarChart, LineChart } from '@mantine/charts';
import { Anchor, Card, Group, SegmentedControl, SimpleGrid, Stack, Table, Text, Title, Tooltip } from '@mantine/core';
import {
  IconBuildingChurch,
  IconClockHour4,
  IconEyeOff,
  IconFileAlert,
  IconFileCertificate,
  IconHeadphones,
  IconHeart,
  IconMessageCircle,
  IconFlag,
  IconMessageReport,
  IconMicrophone,
  IconShare,
  IconUsers,
} from '@tabler/icons-react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { useState } from 'react';
import { Link } from 'react-router';
import type { AdminStats } from '@/api/admin';
import { api } from '@/api/client';
import { ErrorState, LoadingState } from '@/components/LoadingState';
import { OrgLogo } from '@/components/OrgLogo';
import { OrgName } from '@/components/OrgName';
import { PageHeader } from '@/components/PageHeader';
import { SectionCard } from '@/components/SectionCard';
import { StatCard } from '@/components/StatCard';
import { StatusBadge } from '@/components/StatusBadge';
import { formatNumber, fullName } from '@/utils/format';

const PERIODS = [
  { value: '7', label: '7 jours' },
  { value: '30', label: '30 jours' },
  { value: '90', label: '90 jours' },
];

/** Carte « À traiter » : chiffre, libellé et lien vers la section concernée. */
function PendingCard({ count, label, to, icon: IconCmp }: { count: number; label: string; to: string; icon: typeof IconUsers }) {
  return (
    <Card component={Link} to={to} withBorder radius="lg" p="md" style={{ textDecoration: 'none' }}>
      <Group justify="space-between" wrap="nowrap">
        <div>
          <Text fz={26} fw={700} c={count > 0 ? 'orange.7' : 'dimmed'}>
            {formatNumber(count)}
          </Text>
          <Text size="sm" c="dimmed">
            {label}
          </Text>
        </div>
        <IconCmp size={26} stroke={1.5} color={count > 0 ? 'var(--mantine-color-orange-6)' : 'var(--mantine-color-gray-5)'} />
      </Group>
    </Card>
  );
}

/** Tableau de bord global de la plateforme. */
export function AdminDashboardPage() {
  const [days, setDays] = useState('30');
  const query = useQuery({
    queryKey: ['admin', 'stats', days],
    queryFn: () => api.get<AdminStats>('/admin/stats', { days }),
    placeholderData: keepPreviousData,
  });

  const header = (
    <PageHeader
      title="Tableau de bord"
      description="Vue d’ensemble de toute la plateforme Eclesify."
      actions={<SegmentedControl value={days} onChange={setDays} data={PERIODS} />}
    />
  );
  if (query.isLoading) return (<>{header}<LoadingState /></>);
  if (query.error || !query.data) return (<>{header}<ErrorState error={query.error} /></>);
  const s = query.data;
  const t = s.totals;
  const p = s.period;
  const chartData = s.series.map((d) => ({
    day: dayjs(d.day).format('DD MMM'),
    'Nouveaux comptes': d.newUsers,
    'Écoutes qualifiées': d.qualifiedListens,
    'Nouveaux enseignements': d.newTeachings,
  }));
  const since = `sur ${days} jours`;

  return (
    <>
      {header}

      <Title order={4} mb="sm">
        À traiter
      </Title>
      <SimpleGrid cols={{ base: 2, md: 5 }} mb="xl">
        <PendingCard count={s.pending.organizations} label="Ministères à vérifier" to="/admin/organizations?status=PENDING" icon={IconBuildingChurch} />
        <PendingCard count={s.pending.documents} label="Pièces à examiner" to="/admin/organizations?status=PENDING" icon={IconFileCertificate} />
        <PendingCard count={s.pending.reportedComments} label="Commentaires signalés" to="/admin/comments" icon={IconMessageReport} />
        <PendingCard count={s.pending.reportedTeachings ?? 0} label="Enseignements signalés" to="/admin/teachings?reported=true" icon={IconFlag} />
        <PendingCard count={s.pending.failedMedia} label="Fichiers en échec" to="/admin/teachings" icon={IconFileAlert} />
      </SimpleGrid>

      <SimpleGrid cols={{ base: 1, xs: 2, lg: 4 }} mb="lg">
        <StatCard
          label="Comptes"
          value={formatNumber(t.users)}
          icon={IconUsers}
          caption={`${formatNumber(t.believers)} fidèles · ${formatNumber(t.preachers)} prédicateurs · +${formatNumber(p.newUsers)} ${since}`}
        />
        <StatCard
          label="Ministères"
          value={formatNumber(t.organizations.total)}
          icon={IconBuildingChurch}
          caption={`${formatNumber(t.organizations.VERIFIED)} vérifiés · ${formatNumber(t.organizations.PENDING)} en attente · ${formatNumber(t.branches)} branches`}
        />
        <StatCard
          label="Enseignements publiés"
          value={formatNumber(t.teachings.total)}
          icon={IconMicrophone}
          caption={`${formatNumber(t.teachings.audio)} audio · ${formatNumber(t.teachings.video)} vidéo · ${formatNumber(t.series)} séries`}
        />
        <StatCard
          label="Heures d’écoute"
          value={formatNumber(t.listeningHours)}
          icon={IconClockHour4}
          caption="Temps écouté par les fidèles connectés"
        />
        <StatCard
          label="Écoutes qualifiées"
          value={formatNumber(p.qualifiedListens)}
          icon={IconHeadphones}
          caption={`${since} · ${formatNumber(t.qualifiedListens)} au total`}
        />
        <StatCard label="J’aime" value={formatNumber(p.likes)} icon={IconHeart} caption={`${since} · ${formatNumber(t.likes)} au total`} />
        <StatCard
          label="Partages ouverts"
          value={formatNumber(p.openedShares)}
          icon={IconShare}
          caption={`${since} · ${formatNumber(t.openedShares)} au total`}
        />
        <StatCard
          label="Commentaires"
          value={formatNumber(p.comments)}
          icon={IconMessageCircle}
          caption={`${since} · ${formatNumber(t.comments)} au total`}
        />
      </SimpleGrid>

      <SimpleGrid cols={{ base: 1, lg: 2 }} mb="lg">
        <SectionCard title="Écoutes qualifiées" description="Par jour, sur la période">
          <LineChart
            h={240}
            data={chartData}
            dataKey="day"
            series={[{ name: 'Écoutes qualifiées', color: 'blue.6' }]}
            curveType="monotone"
            withDots={false}
            gridAxis="x"
            strokeWidth={2.5}
            tickLine="none"
            yAxisProps={{ allowDecimals: false, width: 36 }}
          />
        </SectionCard>
        <SectionCard title="Croissance" description="Nouveaux comptes et nouveaux enseignements par jour">
          <BarChart
            h={240}
            data={chartData}
            dataKey="day"
            series={[
              { name: 'Nouveaux comptes', color: 'blue.6' },
              { name: 'Nouveaux enseignements', color: 'teal.5' },
            ]}
            gridAxis="y"
            tickLine="none"
            withLegend
            yAxisProps={{ allowDecimals: false, width: 36 }}
          />
        </SectionCard>
      </SimpleGrid>

      <SimpleGrid cols={{ base: 1, lg: 2 }} mb="lg">
        <SectionCard title="Ministères les plus écoutés" description={since} action={{ label: 'Tous les ministères', to: '/admin/organizations' }}>
          {s.topOrganizations.length === 0 ? (
            <Text size="sm" c="dimmed">
              Pas encore d’écoute sur la période.
            </Text>
          ) : (
            <Stack gap="sm">
              {s.topOrganizations.map((o) => (
                <Group key={o.id} justify="space-between" wrap="nowrap">
                  <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
                    <OrgLogo name={o.name} acronym={o.acronym} logoUrl={o.logoUrl} size={34} radius={9} />
                    <Anchor component={Link} to={`/admin/organizations/${o.id}`} fw={500} truncate>
                      <OrgName name={o.name} acronym={o.acronym} />
                    </Anchor>
                  </Group>
                  <Text size="sm" c="dimmed" style={{ whiteSpace: 'nowrap' }}>
                    {formatNumber(o.listens)} écoutes · {formatNumber(o.likes)} J’aime
                  </Text>
                </Group>
              ))}
            </Stack>
          )}
        </SectionCard>
        <SectionCard title="Enseignements les plus écoutés" description={since} action={{ label: 'Toutes les prédications', to: '/admin/teachings' }}>
          {s.topTeachings.length === 0 ? (
            <Text size="sm" c="dimmed">
              Pas encore d’écoute sur la période.
            </Text>
          ) : (
            <Stack gap="sm">
              {s.topTeachings.map((tt) => (
                <Group key={tt.id} justify="space-between" wrap="nowrap">
                  <div style={{ minWidth: 0 }}>
                    <Group gap={6} wrap="nowrap">
                      <Anchor component={Link} to={`/admin/teachings?open=${tt.id}`} fw={500} truncate>
                        {tt.title}
                      </Anchor>
                      {tt.hiddenByAdmin && (
                        <Tooltip label="Masqué dans l’app">
                          <IconEyeOff size={15} color="var(--mantine-color-orange-6)" />
                        </Tooltip>
                      )}
                    </Group>
                    <Text size="xs" c="dimmed" truncate>
                      {fullName(tt.preacher)} · {tt.organization.acronym ?? tt.organization.name}
                    </Text>
                  </div>
                  <Text size="sm" c="dimmed" style={{ whiteSpace: 'nowrap' }}>
                    {formatNumber(tt.listens)} écoutes
                  </Text>
                </Group>
              ))}
            </Stack>
          )}
        </SectionCard>
      </SimpleGrid>

      <SimpleGrid cols={{ base: 1, lg: 2 }}>
        <SectionCard title="Par pays" description={`Comptes, ministères et écoutes ${since}`} action={{ label: 'Gérer les pays', to: '/admin/countries' }}>
          <Table.ScrollContainer minWidth={360}>
            <Table>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Pays</Table.Th>
                  <Table.Th ta="right">Comptes</Table.Th>
                  <Table.Th ta="right">Ministères</Table.Th>
                  <Table.Th ta="right">Écoutes</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {s.byCountry.map((c) => (
                  <Table.Tr key={c.iso2}>
                    <Table.Td>
                      {c.flag ? `${c.flag} ` : ''}
                      {c.name}
                    </Table.Td>
                    <Table.Td ta="right">{formatNumber(c.users)}</Table.Td>
                    <Table.Td ta="right">{formatNumber(c.organizations)}</Table.Td>
                    <Table.Td ta="right">{formatNumber(c.listens)}</Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        </SectionCard>
        <SectionCard title="Par ville" description={`Villes des branches et écoutes ${since}`}>
          {s.byCity.length === 0 ? (
            <Text size="sm" c="dimmed">
              Aucune ville renseignée.
            </Text>
          ) : (
            <Table>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Ville</Table.Th>
                  <Table.Th ta="right">Branches</Table.Th>
                  <Table.Th ta="right">Écoutes</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {s.byCity.map((c) => (
                  <Table.Tr key={c.city}>
                    <Table.Td>{c.city}</Table.Td>
                    <Table.Td ta="right">{formatNumber(c.branches)}</Table.Td>
                    <Table.Td ta="right">{formatNumber(c.listens)}</Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          )}
        </SectionCard>
      </SimpleGrid>

      {(t.suspendedUsers > 0 || t.teachings.hidden > 0) && (
        <Group mt="lg" gap="md">
          {t.suspendedUsers > 0 && (
            <Anchor component={Link} to="/admin/users?status=SUSPENDED" size="sm">
              <StatusBadge value={{ label: `${formatNumber(t.suspendedUsers)} compte(s) suspendu(s)`, color: 'orange' }} />
            </Anchor>
          )}
          {t.teachings.hidden > 0 && (
            <Anchor component={Link} to="/admin/teachings?hidden=true" size="sm">
              <StatusBadge value={{ label: `${formatNumber(t.teachings.hidden)} enseignement(s) masqué(s)`, color: 'orange' }} />
            </Anchor>
          )}
        </Group>
      )}
    </>
  );
}
