import { Alert, Menu } from '@mantine/core';
import {
  IconBroadcast,
  IconChartBar,
  IconCheck,
  IconChecklist,
  IconFolder,
  IconHeartHandshake,
  IconHistory,
  IconLayoutDashboard,
  IconMessageCircle,
  IconMicrophone,
  IconPlaylist,
  IconPlus,
  IconSettings,
  IconShieldCheck,
  IconSitemap,
  IconUsers,
} from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { Link, Navigate, Outlet, useNavigate, useParams } from 'react-router';
import { api } from '@/api/client';
import { useMyOrganizations, useOrganization } from '@/api/hooks';
import { usePendingTestimonies } from '@/api/testimonies';
import type { CommentModerationPage, Teaching } from '@/api/types';
import { ErrorState, LoadingState } from '@/components/LoadingState';
import { OrgLogo } from '@/components/OrgLogo';
import { OrgName } from '@/components/OrgName';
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
  // Modération des commentaires : rôles qui peuvent publier (ORG_ADMIN, BRANCH_ADMIN, PREACHER)
  // Lives : administrateur du ministère ou responsable de branche
  const canManageLives = Boolean(
    mine.data?.find((m) => m.id === orgId)?.roles.some((r) => r.role === 'ORG_ADMIN' || r.role === 'BRANCH_ADMIN'),
  );
  const canModerate = Boolean(
    mine.data?.find((m) => m.id === orgId)?.roles.some((r) => r.role !== 'TREASURER'),
  );
  const reported = useQuery({
    queryKey: ['comments-moderation', 'reported-count', orgId],
    queryFn: () =>
      api.get<CommentModerationPage>(`/organizations/${orgId}/comments`, { status: 'REPORTED', limit: 1 }),
    enabled: canModerate,
    refetchInterval: 5 * 60_000,
  });
  // Témoignages à relire avant publication (mêmes rôles que la modération des commentaires)
  const pendingTestimonies = usePendingTestimonies(orgId, canModerate);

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
        ...(o.isOrgAdmin || canManageLives ? [{ to: `${base}/lives`, label: 'Lives', icon: IconBroadcast }] : []),
        { to: `${base}/audience`, label: 'Audience', icon: IconChartBar },
        ...(canModerate
          ? [{ to: `${base}/comments`, label: 'Commentaires', icon: IconMessageCircle, count: reported.data?.counts.REPORTED }]
          : []),
        ...(canModerate
          ? [{ to: `${base}/testimonies`, label: 'Témoignages', icon: IconHeartHandshake, count: pendingTestimonies.data?.pending }]
          : []),
        ...(o.isOrgAdmin ? [{ to: `${base}/pending`, label: 'À valider', icon: IconChecklist, count: pending.data?.length }] : []),
      ],
    },
    {
      label: 'Organisation',
      links: [
        ...(canModerate ? [{ to: `${base}/media`, label: 'Médiathèque', icon: IconFolder }] : []),
        { to: `${base}/branches`, label: 'Branches et équipes', icon: IconSitemap },
        ...(o.isOrgAdmin
          ? [
              { to: `${base}/team`, label: 'Prédicateurs', icon: IconUsers },
              { to: `${base}/activity`, label: 'Journal d’activité', icon: IconHistory },
              { to: `${base}/settings`, label: 'Paramètres', icon: IconSettings },
              { to: `${base}/verification`, label: 'Vérification', icon: IconShieldCheck },
            ]
          : []),
      ],
    },
  ];

  const workspace = (
    <Menu position="bottom-start" width={260} shadow="md" radius="md">
      <Menu.Target>
        <div style={{ flex: 1, minWidth: 0 }}>
          <WorkspaceBlock
            icon={<OrgLogo name={o.name} acronym={o.acronym} logoUrl={o.logoUrl} size={36} radius={10} />}
            bareIcon
            title={<OrgName name={o.name} acronym={o.acronym} />}
            subtitle={o.verificationStatus === 'VERIFIED' ? 'Vérifié · Back-office' : 'En vérification · Back-office'}
            onClick={() => undefined}
          />
        </div>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Label>Mes ministères</Menu.Label>
        {(mine.data ?? []).map((m) => (
          <Menu.Item
            key={m.id}
            onClick={() => navigate(`/o/${m.id}`)}
            leftSection={<OrgLogo name={m.name} acronym={m.acronym} logoUrl={m.logoUrl} size={24} radius={6} />}
            rightSection={m.id === orgId ? <IconCheck size={16} /> : null}
          >
            <OrgName name={m.name} acronym={m.acronym} />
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
    <AppFrame workspace={workspace} sections={sections} rootLabel={<OrgName name={o.name} acronym={o.acronym} />} roleLabel={roleLabel} profilePath={`${base}/profile`}>
      {o.verificationStatus !== 'VERIFIED' && (
        <Alert mt="md" radius="lg" color={o.verificationStatus === 'PENDING' ? 'blue' : 'orange'} variant="light" title={verificationLabels[o.verificationStatus].label}>
          {o.verificationStatus === 'PENDING'
            ? "L'équipe Eclesify vérifie votre ministère. Vous pouvez déjà préparer vos branches, votre équipe et vos enseignements ; la publication sera possible après la vérification."
            : `Encore une étape avant de publier : complétez les éléments demandés et l’équipe Eclesify reprendra la vérification.${o.verificationNote ? ` Note de l’équipe : ${o.verificationNote}` : ''}`}
          {o.isOrgAdmin && (
            <>
              {' '}
              <Link to={`${base}/verification`}>Envoyer ou suivre mes documents</Link>
            </>
          )}
        </Alert>
      )}
      <Outlet key={orgId} context={context} />
    </AppFrame>
  );
}
