import { Alert, Menu } from '@mantine/core';
import {
  IconBuildingChurch,
  IconCheck,
  IconChecklist,
  IconLayoutDashboard,
  IconMicrophone,
  IconPlaylist,
  IconPlus,
  IconSettings,
  IconSitemap,
} from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { Navigate, Outlet, useNavigate, useParams } from 'react-router';
import { api } from '@/api/client';
import { useMyOrganizations, useOrganization } from '@/api/hooks';
import type { Teaching } from '@/api/types';
import { ErrorState, LoadingState } from '@/components/LoadingState';
import { roleLabels, verificationLabels } from '@/utils/labels';
import { AppFrame, type NavSection, WorkspaceBlock } from './AppFrame';
import type { OrgContext } from './OrgContext';

export function BackofficeLayout() {
  const { orgId = '' } = useParams();
  const navigate = useNavigate();
  const mine = useMyOrganizations();
  const org = useOrganization(orgId);
  const pending = useQuery({
    queryKey: ['organizations', orgId, 'teachings', 'pending'],
    queryFn: () => api.get<Teaching[]>(`/organizations/${orgId}/teachings/pending`),
    enabled: Boolean(org.data?.isOrgAdmin),
  });

  if (org.isLoading || mine.isLoading) return <LoadingState />;
  if (org.error) {
    return mine.data?.length ? <Navigate to="/" replace /> : <ErrorState error={org.error} />;
  }
  if (!org.data) return null;

  const o = org.data;
  const base = `/o/${orgId}`;
  const myRoles = mine.data?.find((m) => m.id === orgId)?.roles ?? [];
  const roleLabel = o.isOrgAdmin ? 'Administrateur' : myRoles[0] ? roleLabels[myRoles[0].role] : 'Membre';

  const sections: NavSection[] = [
    {
      label: 'Pilotage',
      links: [
        { to: base, label: 'Tableau de bord', icon: IconLayoutDashboard, exact: true },
        { to: `${base}/teachings`, label: 'Enseignements', icon: IconMicrophone },
        { to: `${base}/series`, label: 'Séries et podcasts', icon: IconPlaylist },
        ...(o.isOrgAdmin ? [{ to: `${base}/pending`, label: 'À valider', icon: IconChecklist, count: pending.data?.length }] : []),
      ],
    },
    {
      label: 'Organisation',
      links: [
        { to: `${base}/branches`, label: 'Branches et équipes', icon: IconSitemap },
        ...(o.isOrgAdmin ? [{ to: `${base}/settings`, label: 'Paramètres', icon: IconSettings }] : []),
      ],
    },
  ];

  const workspace = (
    <Menu position="bottom-start" width={260} shadow="md" radius="md">
      <Menu.Target>
        <div style={{ flex: 1, minWidth: 0 }}>
          <WorkspaceBlock
            icon={<IconBuildingChurch size={20} stroke={1.6} />}
            title={o.name}
            subtitle={o.verificationStatus === 'VERIFIED' ? 'Vérifié · Back-office' : 'En vérification · Back-office'}
            onClick={() => undefined}
          />
        </div>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Label>Mes ministères</Menu.Label>
        {(mine.data ?? []).map((m) => (
          <Menu.Item key={m.id} onClick={() => navigate(`/o/${m.id}`)} rightSection={m.id === orgId ? <IconCheck size={16} /> : null}>
            {m.name}
          </Menu.Item>
        ))}
        <Menu.Divider />
        <Menu.Item leftSection={<IconPlus size={16} />} onClick={() => navigate('/onboarding')}>
          Inscrire un autre ministère
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );

  const context: OrgContext = { org: o };

  return (
    <AppFrame workspace={workspace} sections={sections} rootLabel={o.name} roleLabel={roleLabel} profilePath={`${base}/profile`}>
      {o.verificationStatus !== 'VERIFIED' && (
        <Alert mt="md" radius="lg" color={o.verificationStatus === 'PENDING' ? 'orange' : 'red'} variant="light" title={verificationLabels[o.verificationStatus].label}>
          {o.verificationStatus === 'PENDING'
            ? "L'équipe Eclesify vérifie votre ministère. Vous pouvez déjà préparer vos branches, votre équipe et vos enseignements ; la publication sera possible après la vérification."
            : `La publication est bloquée.${o.verificationNote ? ` Motif : ${o.verificationNote}` : ''}`}
        </Alert>
      )}
      <Outlet key={orgId} context={context} />
    </AppFrame>
  );
}
