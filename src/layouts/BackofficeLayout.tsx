import { Alert, AppShell, Burger, Group, NavLink, Select, Title } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import {
  IconChecklist,
  IconHome,
  IconMicrophone,
  IconPlaylist,
  IconSettings,
  IconSitemap,
} from '@tabler/icons-react';
import { Link, Navigate, Outlet, useLocation, useNavigate, useParams } from 'react-router';
import { useMyOrganizations, useOrganization } from '@/api/hooks';
import { ErrorState, LoadingState } from '@/components/LoadingState';
import { StatusBadge } from '@/components/StatusBadge';
import { verificationLabels } from '@/utils/labels';
import type { OrgContext } from './OrgContext';
import { UserMenu } from './UserMenu';

export function BackofficeLayout() {
  const { orgId = '' } = useParams();
  const [opened, { toggle, close }] = useDisclosure();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const mine = useMyOrganizations();
  const org = useOrganization(orgId);

  if (org.isLoading || mine.isLoading) return <LoadingState />;
  if (org.error) {
    return mine.data?.length ? <Navigate to="/" replace /> : <ErrorState error={org.error} />;
  }
  if (!org.data) return null;

  const base = `/o/${orgId}`;
  const links = [
    { to: base, label: 'Tableau de bord', icon: IconHome, exact: true },
    { to: `${base}/teachings`, label: 'Enseignements', icon: IconMicrophone },
    { to: `${base}/series`, label: 'Séries et podcasts', icon: IconPlaylist },
    ...(org.data.isOrgAdmin ? [{ to: `${base}/pending`, label: 'À valider', icon: IconChecklist }] : []),
    { to: `${base}/branches`, label: 'Branches et équipes', icon: IconSitemap },
    ...(org.data.isOrgAdmin ? [{ to: `${base}/settings`, label: 'Paramètres', icon: IconSettings }] : []),
  ];
  const context: OrgContext = { org: org.data };

  return (
    <AppShell header={{ height: 60 }} navbar={{ width: 250, breakpoint: 'sm', collapsed: { mobile: !opened } }} padding="lg">
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between" wrap="nowrap">
          <Group gap="sm" wrap="nowrap">
            <Burger opened={opened} onClick={toggle} hiddenFrom="sm" size="sm" />
            <Title order={4} c="violet.7" visibleFrom="xs">
              Eclesify
            </Title>
            <Select
              w={260}
              data={(mine.data ?? []).map((o) => ({ value: o.id, label: o.name }))}
              value={orgId}
              onChange={(v) => v && navigate(`/o/${v}`)}
              allowDeselect={false}
              aria-label="Organisation"
            />
          </Group>
          <UserMenu />
        </Group>
      </AppShell.Header>
      <AppShell.Navbar p="sm">
        {links.map((l) => (
          <NavLink
            key={l.to}
            component={Link}
            to={l.to}
            label={l.label}
            leftSection={<l.icon size={18} />}
            active={l.exact ? pathname === l.to : pathname.startsWith(l.to)}
            onClick={close}
          />
        ))}
      </AppShell.Navbar>
      <AppShell.Main bg="gray.0">
        {org.data.verificationStatus !== 'VERIFIED' && (
          <Alert
            mb="lg"
            color={org.data.verificationStatus === 'PENDING' ? 'yellow' : 'red'}
            title={<StatusBadge value={verificationLabels[org.data.verificationStatus]} />}
          >
            {org.data.verificationStatus === 'PENDING'
              ? "L'équipe Eclesify vérifie votre ministère. Vous pouvez déjà préparer vos branches, votre équipe et vos enseignements ; la publication sera possible après la vérification."
              : `La publication est bloquée.${org.data.verificationNote ? ` Motif : ${org.data.verificationNote}` : ''}`}
          </Alert>
        )}
        <Outlet key={orgId} context={context} />
      </AppShell.Main>
    </AppShell>
  );
}
