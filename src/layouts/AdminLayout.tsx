import {
  IconBroadcast,
  IconBuildingChurch,
  IconHeartHandshake,
  IconHistory,
  IconLayoutDashboard,
  IconLifebuoy,
  IconBell,
  IconFlame,
  IconBookmarks,
  IconCash,
  IconChartBar,
  IconArrowsExchange,
  IconMail,
  IconMessageReport,
  IconMicrophone,
  IconPray,
  IconShoppingBag,
  IconStar,
  IconTags,
  IconUsers,
  IconWorld,
} from '@tabler/icons-react';
import { useLayoutEffect } from 'react';
import { Outlet } from 'react-router';
import { setConsoleLocked } from '@/i18n';
import { usePendingCounts } from '@/api/admin';
import { usePendingWithdrawals } from '@/api/withdrawals';
import { AppFrame, type NavSection } from './AppFrame';

export function AdminLayout() {
  // La console Super Admin reste en français, composants partagés compris
  useLayoutEffect(() => {
    setConsoleLocked(true);
    return () => setConsoleLocked(false);
  }, []);
  const pending = usePendingCounts();
  const p = pending.data;
  const withdrawals = usePendingWithdrawals();

  const sections: NavSection[] = [
    {
      links: [{ to: '/admin/dashboard', label: 'Tableau de bord', icon: IconLayoutDashboard }],
    },
    {
      label: 'Communauté',
      icon: IconUsers,
      collapsible: true,
      links: [
        { to: '/admin/users', label: 'Utilisateurs', icon: IconUsers },
        { to: '/admin/organizations', label: 'Ministères', icon: IconBuildingChurch, count: p ? p.organizations : undefined },
        { to: '/admin/servants', label: 'Serviteurs', icon: IconFlame },
        { to: '/admin/intercessors', label: 'Intercesseurs', icon: IconHeartHandshake },
      ],
    },
    {
      label: 'Finances',
      icon: IconCash,
      collapsible: true,
      links: [
        { to: '/admin/finance', label: 'Bilan financier', icon: IconChartBar },
        { to: '/admin/transactions', label: 'Transactions', icon: IconArrowsExchange },
        { to: '/admin/withdrawals', label: 'Retraits', icon: IconCash, count: withdrawals.data?.count || undefined },
        { to: '/admin/shop', label: 'Boutique', icon: IconShoppingBag },
      ],
    },
    {
      label: 'Contenus',
      icon: IconMicrophone,
      collapsible: true,
      links: [
        { to: '/admin/teachings', label: 'Prédications', icon: IconMicrophone, count: p ? p.reportedTeachings || undefined : undefined },
        { to: '/admin/featured', label: 'Mise en avant', icon: IconStar },
        { to: '/admin/lives', label: 'Lives à valider', icon: IconBroadcast, count: p ? p.pendingLives : undefined },
        { to: '/admin/comments', label: 'Commentaires', icon: IconMessageReport, count: p ? p.reportedComments : undefined },
        { to: '/admin/testimonies', label: 'Témoignages', icon: IconHeartHandshake },
      ],
    },
    {
      label: 'Prière',
      icon: IconPray,
      collapsible: true,
      links: [
        { to: '/admin/prayer-wall', label: 'Mur de prière', icon: IconPray },
        { to: '/admin/prayer-testimonies', label: 'Témoignages d’exaucement', icon: IconHeartHandshake },
      ],
    },
    {
      label: 'Communication',
      icon: IconMail,
      collapsible: true,
      links: [
        { to: '/admin/communications', label: 'Communications', icon: IconMail },
        { to: '/admin/push', label: 'Notifications push', icon: IconBell },
      ],
    },
    {
      label: 'Plateforme',
      icon: IconWorld,
      collapsible: true,
      links: [
        { to: '/admin/themes', label: 'Thèmes', icon: IconTags },
        { to: '/admin/needs', label: 'Besoins', icon: IconLifebuoy },
        { to: '/admin/servant-types', label: 'Types de serviteurs', icon: IconBookmarks },
        { to: '/admin/countries', label: 'Pays', icon: IconWorld },
        { to: '/admin/audit-logs', label: 'Journal d’activité', icon: IconHistory },
      ],
    },
  ];

  return (
    <AppFrame
      brandBadge="Super Admin"
      sections={sections}
      rootLabel="Console Super Admin"
      roleLabel="Super admin"
      profilePath="/admin/profile"
    >
      <Outlet />
    </AppFrame>
  );
}
