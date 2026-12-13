import {
  IconBuildingChurch,
  IconHistory,
  IconLayoutDashboard,
  IconMessageReport,
  IconMicrophone,
  IconShieldCheck,
  IconStar,
  IconTags,
  IconUsers,
  IconWorld,
} from '@tabler/icons-react';
import { Outlet } from 'react-router';
import { usePendingCounts } from '@/api/admin';
import { AppFrame, type NavSection, WorkspaceBlock } from './AppFrame';

export function AdminLayout() {
  const pending = usePendingCounts();
  const p = pending.data;

  const sections: NavSection[] = [
    {
      label: 'Pilotage',
      links: [
        { to: '/admin/dashboard', label: 'Tableau de bord', icon: IconLayoutDashboard },
        { to: '/admin/users', label: 'Utilisateurs', icon: IconUsers },
        { to: '/admin/organizations', label: 'Ministères', icon: IconBuildingChurch, count: p ? p.organizations : undefined },
      ],
    },
    {
      label: 'Contenus',
      links: [
        { to: '/admin/teachings', label: 'Prédications', icon: IconMicrophone },
        { to: '/admin/featured', label: 'Mise en avant', icon: IconStar },
        { to: '/admin/comments', label: 'Commentaires', icon: IconMessageReport, count: p ? p.reportedComments : undefined },
      ],
    },
    {
      label: 'Plateforme',
      links: [
        { to: '/admin/themes', label: 'Thèmes', icon: IconTags },
        { to: '/admin/countries', label: 'Pays', icon: IconWorld },
        { to: '/admin/audit-logs', label: 'Journal d’activité', icon: IconHistory },
      ],
    },
  ];

  return (
    <AppFrame
      workspace={<WorkspaceBlock icon={<IconShieldCheck size={20} stroke={1.6} />} title="Eclesify" subtitle="Super Admin · Console" />}
      sections={sections}
      rootLabel="Eclesify"
      roleLabel="Super admin"
      profilePath="/admin/profile"
    >
      <Outlet />
    </AppFrame>
  );
}
