import { IconBuildingChurch, IconMessageReport, IconShieldCheck, IconTags, IconWorld } from '@tabler/icons-react';
import { Outlet } from 'react-router';
import { AppFrame, type NavSection, WorkspaceBlock } from './AppFrame';

const sections: NavSection[] = [
  {
    label: 'Plateforme',
    links: [
      { to: '/admin/organizations', label: 'Ministères', icon: IconBuildingChurch },
      { to: '/admin/countries', label: 'Pays', icon: IconWorld },
      { to: '/admin/themes', label: 'Thèmes', icon: IconTags },
    ],
  },
  {
    label: 'Modération',
    links: [
      { to: '/admin/comments', label: 'Commentaires signalés', icon: IconMessageReport },
    ],
  },
];

export function AdminLayout() {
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
