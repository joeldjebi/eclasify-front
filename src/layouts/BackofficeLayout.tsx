import { Alert, Menu } from '@mantine/core';
import {
  IconBroadcast,
  IconChartBar,
  IconCheck,
  IconChecklist,
  IconFolder,
  IconHeartHandshake,
  IconPray,
  IconHistory,
  IconLayoutDashboard,
  IconMessageCircle,
  IconMicrophone,
  IconPlaylist,
  IconCloudDownload,
  IconPlus,
  IconSettings,
  IconShoppingBag,
  IconShieldCheck,
  IconSitemap,
  IconUsers,
} from '@tabler/icons-react';
import { IconHandHeart } from '@/components/IconHandHeart';
import { useQuery } from '@tanstack/react-query';
import { Link, Navigate, Outlet, useLocation, useNavigate, useParams } from 'react-router';
import { api } from '@/api/client';
import { useMyOrganizations, useOrganization } from '@/api/hooks';
import { usePendingWall, usePrayerSummary } from '@/api/prayer';
import { usePendingTestimonies } from '@/api/testimonies';
import type { CommentModerationPage, Teaching } from '@/api/types';
import { ErrorState, LoadingState } from '@/components/LoadingState';
import { OrgLogo } from '@/components/OrgLogo';
import { OrgName } from '@/components/OrgName';
import { useT } from '@/i18n';
import { roleLabels, verificationLabels } from '@/utils/labels';
import { AppFrame, type NavSection, WorkspaceBlock } from './AppFrame';
import type { OrgContext } from './OrgContext';

export function BackofficeLayout() {
  const { orgId = '' } = useParams();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { t } = useT();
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
    mine.data?.find((m) => m.id === orgId)?.roles.some((r) => r.role !== 'TREASURER' && r.role !== 'PRAYER_TEAM'),
  );
  // Prières : pasteur et administrateurs (tout), équipe de prière (ses demandes seulement)
  const myRolesEarly = mine.data?.find((m) => m.id === orgId)?.roles ?? [];
  const canPray = myRolesEarly.some((r) => r.role === 'ORG_ADMIN' || r.role === 'BRANCH_ADMIN' || r.role === 'PRAYER_TEAM');
  const prayerOnly = canPray && !myRolesEarly.some((r) => r.role !== 'PRAYER_TEAM');
  const prayerAdmin = myRolesEarly.some((r) => r.role === 'ORG_ADMIN' || r.role === 'BRANCH_ADMIN');
  // Dons et retraits : administrateurs, responsables de branche et trésoriers
  const canFinance = myRolesEarly.some((r) => r.role === 'ORG_ADMIN' || r.role === 'BRANCH_ADMIN' || r.role === 'TREASURER');
  const prayerSummary = usePrayerSummary(orgId, canPray);
  const pendingWall = usePendingWall(orgId, prayerAdmin);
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
  // L'équipe de prière n'a que la boîte « Prières »
  if (prayerOnly && pathname === base) return <Navigate to={`${base}/prayers`} replace />;
  const myRoles = mine.data?.find((m) => m.id === orgId)?.roles ?? [];
  const roleLabel = o.isOrgAdmin ? t('nav.roleAdmin') : myRoles[0] ? roleLabels[myRoles[0].role] : t('nav.roleMember');

  const prayerLink = {
    to: `${base}/prayers`,
    label: t('nav.prayers'),
    icon: IconPray,
    count: (prayerSummary.data?.new ?? 0) + (pendingWall.data?.pending ?? 0) || undefined,
  };
  const sections: NavSection[] = prayerOnly
    ? [{ links: [prayerLink] }]
    : [
        {
          links: [
            { to: base, label: t('nav.dashboard'), icon: IconLayoutDashboard, exact: true },
            { to: `${base}/audience`, label: t('nav.audience'), icon: IconChartBar },
          ],
        },
        {
          label: t('nav.groupContent'),
          icon: IconMicrophone,
          collapsible: true,
          links: [
            { to: `${base}/teachings`, label: t('nav.teachings'), icon: IconMicrophone },
            { to: `${base}/series`, label: t('nav.series'), icon: IconPlaylist },
            ...(o.isOrgAdmin || canManageLives ? [{ to: `${base}/lives`, label: t('nav.lives'), icon: IconBroadcast }] : []),
            ...(canModerate ? [{ to: `${base}/import`, label: t('nav.imports'), icon: IconCloudDownload }] : []),
            ...(canModerate ? [{ to: `${base}/media`, label: t('nav.media'), icon: IconFolder }] : []),
            ...(o.isOrgAdmin ? [{ to: `${base}/pending`, label: t('nav.pending'), icon: IconChecklist, count: pending.data?.length }] : []),
          ],
        },
        {
          label: t('nav.groupCommunity'),
          icon: IconMessageCircle,
          collapsible: true,
          links: [
            ...(canModerate
              ? [{ to: `${base}/comments`, label: t('nav.comments'), icon: IconMessageCircle, count: reported.data?.counts.REPORTED }]
              : []),
            ...(canModerate
              ? [{ to: `${base}/testimonies`, label: t('nav.testimonies'), icon: IconHeartHandshake, count: pendingTestimonies.data?.pending }]
              : []),
            ...(canPray ? [prayerLink] : []),
          ],
        },
        {
          label: t('nav.groupFinance'),
          icon: IconHandHeart,
          collapsible: true,
          links: [
            ...(canFinance ? [{ to: `${base}/seeds`, label: t('nav.seeds'), icon: IconHandHeart }] : []),
            ...(canFinance ? [{ to: `${base}/shop`, label: t('nav.shop'), icon: IconShoppingBag }] : []),
          ],
        },
        {
          label: t('nav.sectionOrganization'),
          icon: IconSettings,
          collapsible: true,
          links: [
            { to: `${base}/branches`, label: t('nav.branches'), icon: IconSitemap },
            ...(o.isOrgAdmin
              ? [
                  { to: `${base}/team`, label: t('nav.team'), icon: IconUsers },
                  { to: `${base}/activity`, label: t('nav.activity'), icon: IconHistory },
                  { to: `${base}/settings`, label: t('nav.settings'), icon: IconSettings },
                  { to: `${base}/verification`, label: t('nav.verification'), icon: IconShieldCheck },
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
            subtitle={o.verificationStatus === 'VERIFIED' ? t('nav.workspaceVerified') : t('nav.workspacePending')}
            onClick={() => undefined}
          />
        </div>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Label>{t('nav.myMinistries')}</Menu.Label>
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
          {t('nav.addMinistry')}
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );

  const context: OrgContext = { org: o };

  return (
    <AppFrame workspace={workspace} sections={sections} rootLabel={<OrgName name={o.name} acronym={o.acronym} />} roleLabel={roleLabel} profilePath={`${base}/profile`} showLanguageSwitcher>
      {o.verificationStatus !== 'VERIFIED' && (
        <Alert mt="md" radius="lg" color={o.verificationStatus === 'PENDING' ? 'blue' : 'orange'} variant="light" title={verificationLabels[o.verificationStatus].label}>
          {o.verificationStatus === 'PENDING'
            ? t('nav.verificationPending')
            : `${t('nav.verificationAction')}${o.verificationNote ? ` ${t('nav.verificationNote', { note: o.verificationNote })}` : ''}`}
          {o.isOrgAdmin && (
            <>
              {' '}
              <Link to={`${base}/verification`}>{t('nav.verificationLink')}</Link>
            </>
          )}
        </Alert>
      )}
      <Outlet key={orgId} context={context} />
    </AppFrame>
  );
}
