import { ActionIcon, AppShell, Box, Breadcrumbs, Burger, Collapse, Group, ScrollArea, Text, Tooltip, UnstyledButton } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconChevronDown, IconChevronRight, IconLogout, type Icon } from '@tabler/icons-react';
import { type ReactNode, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useAuth } from '@/auth/AuthContext';
import { BrandLogo } from '@/components/BrandLogo';
import { UserAvatar } from '@/components/UserAvatar';
import { useT } from '@/i18n';
import { LanguageSwitcher } from '@/i18n/LanguageSwitcher';
import { fullName } from '@/utils/format';
import classes from './AppFrame.module.css';

export interface NavLinkItem {
  to: string;
  label: string;
  icon: Icon;
  exact?: boolean;
  count?: number;
}

export interface NavSection {
  /** Sans libellé : liens de premier niveau, sans titre */
  label?: string;
  /** Section repliable (icône + libellé cliquables) ; elle s'ouvre seule quand une de ses entrées est active */
  collapsible?: boolean;
  icon?: Icon;
  links: NavLinkItem[];
}

/**
 * Cadre commun du back-office et de la console :
 * barre latérale grise (logo Eclesify, espace de travail, sections, utilisateur) et barre du haut (fil d'Ariane).
 */
export function AppFrame({
  brandBadge,
  workspace,
  sections,
  rootLabel,
  roleLabel,
  profilePath,
  showLanguageSwitcher = false,
  children,
}: {
  /** Libellé affiché à côté du logo Eclesify (ex. « Super Admin ») */
  brandBadge?: string;
  workspace?: ReactNode;
  sections: NavSection[];
  rootLabel: ReactNode;
  roleLabel: string;
  profilePath: string;
  /** Choix FR / EN dans la barre du haut (back-office seulement : la console reste en français) */
  showLanguageSwitcher?: boolean;
  children: ReactNode;
}) {
  const [opened, { toggle, close }] = useDisclosure();
  const { pathname } = useLocation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { t } = useT();

  const isActive = (l: NavLinkItem) => (l.exact ? pathname === l.to : pathname === l.to || pathname.startsWith(`${l.to}/`));
  const current = sections.flatMap((s) => s.links).find(isActive);
  const visibleSections = sections.filter((s) => s.links.length > 0);
  const [manual, setManual] = useState<Record<string, boolean>>({});
  const activeGroup = visibleSections.find((s) => s.collapsible && s.links.some(isActive))?.label;
  // Ouvre la section de la page courante (navigation, rechargement), sans empêcher de la replier ensuite
  const [seenGroup, setSeenGroup] = useState<string>();
  if (activeGroup !== seenGroup) {
    setSeenGroup(activeGroup);
    if (activeGroup) setManual((m) => ({ ...m, [activeGroup]: true }));
  }
  const pageLabel = pathname === profilePath ? t('frame.myProfile') : current?.label;

  return (
    <AppShell layout="alt" header={{ height: 56 }} navbar={{ width: 260, breakpoint: 'sm', collapsed: { mobile: !opened } }} padding={0}>
      <AppShell.Header className={classes.header}>
        <Group h="100%" px={{ base: 'md', sm: 36 }} justify="space-between" wrap="nowrap">
          <Group gap="sm" wrap="nowrap">
            <Burger opened={opened} onClick={toggle} hiddenFrom="sm" size="sm" />
            <Breadcrumbs separator={<IconChevronRight size={14} color="var(--app-text-secondary)" />} separatorMargin={6}>
              <Text size="sm" c="dimmed" truncate maw={220}>
                {rootLabel}
              </Text>
              {pageLabel && (
                <Text size="sm" fw={500}>
                  {pageLabel}
                </Text>
              )}
            </Breadcrumbs>
          </Group>
          <Group gap="sm" wrap="nowrap">
            {showLanguageSwitcher && <LanguageSwitcher />}
            <Tooltip label={t('frame.myProfile')}>
              <UnstyledButton component={Link} to={profilePath} aria-label={t('frame.myProfile')} style={{ borderRadius: '50%' }}>
                <UserAvatar user={user} size={32} />
              </UnstyledButton>
            </Tooltip>
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar className={classes.navbar}>
        <Box p="sm" pb={0}>
          <Group justify="space-between" wrap="nowrap" h={44} px={8}>
            <BrandLogo width={88} badge={brandBadge} />
            <Burger opened={opened} onClick={toggle} hiddenFrom="sm" size="sm" />
          </Group>
          {workspace && <Box mt={6}>{workspace}</Box>}
        </Box>
        <AppShell.Section grow component={ScrollArea} px="sm" pb="md">
          {visibleSections.map((section, i) => {
            const renderLink = (l: NavLinkItem, nested = false) => (
              <Link
                key={l.to}
                to={l.to}
                className={`${classes.navItem}${nested ? ` ${classes.navNested}` : ''}`}
                data-active={isActive(l) || undefined}
                onClick={close}
              >
                <l.icon size={nested ? 20 : 22} stroke={1.7} className={classes.navIcon} />
                {l.label}
                {l.count ? <span className={classes.navCount}>{l.count}</span> : null}
              </Link>
            );
            if (!section.label) return <div key={i}>{section.links.map((l) => renderLink(l))}</div>;
            if (!section.collapsible) {
              return (
                <div key={section.label}>
                  <div className={classes.sectionLabel}>{section.label}</div>
                  {section.links.map((l) => renderLink(l))}
                </div>
              );
            }
            const open = manual[section.label] ?? false;
            const total = section.links.reduce((n, l) => n + (l.count ?? 0), 0);
            const GroupIcon = section.icon;
            return (
              <div key={section.label}>
                <button
                  type="button"
                  className={classes.navGroup}
                  data-active={(!open && section.links.some(isActive)) || undefined}
                  aria-expanded={open}
                  onClick={() => setManual((m) => ({ ...m, [section.label!]: !open }))}
                >
                  {GroupIcon && <GroupIcon size={22} stroke={1.7} className={classes.navIcon} />}
                  {section.label}
                  {!open && total > 0 ? <span className={classes.navCount}>{total}</span> : null}
                  <IconChevronDown size={16} className={classes.navChevron} data-open={open || undefined} />
                </button>
                <Collapse expanded={open}>{section.links.map((l) => renderLink(l, true))}</Collapse>
              </div>
            );
          })}
        </AppShell.Section>
        <AppShell.Section className={classes.footer}>
          <Group justify="space-between" wrap="nowrap">
            <UnstyledButton onClick={() => navigate(profilePath)} style={{ minWidth: 0 }}>
              <Group gap="sm" wrap="nowrap">
                <UserAvatar user={user} size={34} />
                <div style={{ minWidth: 0 }}>
                  <Text size="sm" fw={600} truncate>
                    {fullName(user)}
                  </Text>
                  <Text size="xs" c="dimmed" truncate>
                    {roleLabel}
                  </Text>
                </div>
              </Group>
            </UnstyledButton>
            <Tooltip label={t('frame.logout')}>
              <ActionIcon
                variant="subtle"
                color="gray"
                aria-label={t('frame.logout')}
                onClick={async () => {
                  await logout();
                  navigate('/login', { replace: true });
                }}
              >
                <IconLogout size={18} />
              </ActionIcon>
            </Tooltip>
          </Group>
        </AppShell.Section>
      </AppShell.Navbar>

      <AppShell.Main className={classes.main}>
        <Box px={{ base: 'md', sm: 36 }} py="lg" maw={1440}>
          {children}
        </Box>
      </AppShell.Main>
    </AppShell>
  );
}

/** Bloc « espace de travail » en haut de la barre latérale (logo ou icône, titre, sous-titre). */
export function WorkspaceBlock({
  icon,
  bareIcon,
  title,
  subtitle,
  onClick,
}: {
  icon: ReactNode;
  /** L'icône est déjà une vignette (logo du ministère) : pas de cadre noir */
  bareIcon?: boolean;
  title: ReactNode;
  subtitle: string;
  onClick?: () => void;
}) {
  const content = (
    <>
      {bareIcon ? icon : <div className={classes.logo}>{icon}</div>}
      <div style={{ minWidth: 0, flex: 1 }}>
        <Text fw={700} size="md" truncate lh={1.2}>
          {title}
        </Text>
        <Text size="xs" c="dimmed" truncate>
          {subtitle}
        </Text>
      </div>
    </>
  );
  return onClick ? (
    <UnstyledButton className={classes.workspace} data-clickable onClick={onClick}>
      {content}
    </UnstyledButton>
  ) : (
    <div className={classes.workspace}>{content}</div>
  );
}
