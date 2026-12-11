import { Button, Card, Group, SimpleGrid, Stack, Text, ThemeIcon, Title } from '@mantine/core';
import { IconMicrophone, IconPlaylist, IconSitemap } from '@tabler/icons-react';
import { Link } from 'react-router';
import { useMyOrganizations } from '@/api/hooks';
import { PageHeader } from '@/components/PageHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { useOrg } from '@/layouts/OrgContext';
import { roleLabels, verificationLabels } from '@/utils/labels';

export function DashboardPage() {
  const { org } = useOrg();
  const mine = useMyOrganizations();
  const myRoles = mine.data?.find((o) => o.id === org.id)?.roles ?? [];
  const base = `/o/${org.id}`;

  const shortcuts = [
    { to: `${base}/teachings/new`, label: 'Publier un enseignement', icon: IconMicrophone, color: 'violet' },
    { to: `${base}/series`, label: 'Créer une série ou un podcast', icon: IconPlaylist, color: 'grape' },
    { to: `${base}/branches`, label: 'Gérer les branches et l’équipe', icon: IconSitemap, color: 'indigo' },
  ];

  return (
    <>
      <PageHeader title={org.name} description={`${org.country.name} · ${org._count.branches} branche(s)`} actions={<StatusBadge value={verificationLabels[org.verificationStatus]} />} />
      <SimpleGrid cols={{ base: 1, md: 3 }} mb="lg">
        {shortcuts.map((s) => (
          <Card key={s.to} withBorder radius="lg" component={Link} to={s.to}>
            <Group>
              <ThemeIcon size={42} radius="md" variant="light" color={s.color}>
                <s.icon size={22} />
              </ThemeIcon>
              <Text fw={600}>{s.label}</Text>
            </Group>
          </Card>
        ))}
      </SimpleGrid>
      <Card withBorder radius="lg">
        <Title order={4} mb="sm">
          Mes rôles
        </Title>
        <Stack gap={6}>
          {myRoles.map((r) => (
            <Text key={`${r.branchId}-${r.role}`} size="sm">
              <b>{roleLabels[r.role]}</b> · {r.branchName}
            </Text>
          ))}
        </Stack>
        {org.isOrgAdmin && (
          <Button component={Link} to={`${base}/settings`} variant="subtle" mt="md" px={0}>
            Paramètres du ministère
          </Button>
        )}
      </Card>
    </>
  );
}
