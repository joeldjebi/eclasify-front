import { Alert, Anchor, Button, Card, Group, Modal, SimpleGrid, Stack, Table, Text, Textarea, Title } from '@mantine/core';
import { modals } from '@mantine/modals';
import { IconArrowLeft, IconHistory, IconLogout, IconPlayerPause, IconPlayerPlay, IconShieldCheck, IconShieldOff } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import type { AdminUserDetail } from '@/api/admin';
import { api } from '@/api/client';
import { useAuth } from '@/auth/AuthContext';
import { ErrorState, LoadingState } from '@/components/LoadingState';
import { OrgName } from '@/components/OrgName';
import { PageHeader } from '@/components/PageHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { UserAvatar } from '@/components/UserAvatar';
import { accountStatusLabels, userRoleLabels } from '@/utils/adminLabels';
import { formatDate, formatDateTime, formatNumber, fullName } from '@/utils/format';
import { roleLabels, verificationLabels } from '@/utils/labels';
import { notifyError, notifySuccess } from '@/utils/notify';

/** Fiche d'un compte : profil, rôles, activité ; suspension, déconnexion, accès Super Admin. */
export function AdminUserDetailPage() {
  const { id = '' } = useParams();
  const { user: me } = useAuth();
  const queryClient = useQueryClient();
  const [suspendOpen, setSuspendOpen] = useState(false);
  const [reason, setReason] = useState('');

  const query = useQuery({
    queryKey: ['admin', 'users', id],
    queryFn: () => api.get<AdminUserDetail>(`/admin/users/${id}`),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });

  const setStatus = useMutation({
    mutationFn: (body: { status: 'ACTIVE' | 'SUSPENDED'; reason?: string }) => api.patch(`/admin/users/${id}/status`, body),
    onSuccess: async (_d, body) => {
      notifySuccess(body.status === 'SUSPENDED' ? 'Compte suspendu : la personne est déconnectée.' : 'Compte réactivé.');
      setSuspendOpen(false);
      setReason('');
      await refresh();
    },
    onError: notifyError,
  });
  const logoutAll = useMutation({
    mutationFn: () => api.post<{ closedSessions: number }>(`/admin/users/${id}/logout-all`),
    onSuccess: async (r) => {
      notifySuccess(r.closedSessions > 0 ? `${r.closedSessions} session(s) fermée(s).` : 'Aucune session ouverte.');
      await refresh();
    },
    onError: notifyError,
  });
  const setSuperAdmin = useMutation({
    mutationFn: (value: boolean) => api.patch(`/admin/users/${id}/super-admin`, { value }),
    onSuccess: async (_d, value) => {
      notifySuccess(value ? 'Accès Super Admin donné.' : 'Accès Super Admin retiré.');
      await refresh();
    },
    onError: notifyError,
  });

  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState error={query.error} />;
  const u = query.data;
  const isMe = me?.id === u.id;
  const deleted = u.accountStatus === 'DELETED';

  const confirmSuperAdmin = (value: boolean) =>
    modals.openConfirmModal({
      title: value ? 'Donner l’accès Super Admin ?' : 'Retirer l’accès Super Admin ?',
      children: (
        <Text size="sm">
          {value
            ? `${fullName(u)} pourra gérer toute la plateforme : ministères, comptes, contenus et pays.`
            : `${fullName(u)} ne pourra plus ouvrir la console Super Admin.`}
        </Text>
      ),
      labels: { confirm: value ? 'Donner l’accès' : 'Retirer l’accès', cancel: 'Annuler' },
      confirmProps: { color: value ? 'blue' : 'orange' },
      onConfirm: () => setSuperAdmin.mutate(value),
    });

  const counts: [string, number][] = [
    ['Enseignements prêchés', u.counts.teachings],
    ['Écoutes qualifiées', u.counts.qualifiedListens],
    ['Enseignements écoutés', u.counts.listenedTeachings],
    ['J’aime', u.counts.likes],
    ['Commentaires', u.counts.comments],
    ['Abonnements', u.counts.follows],
    ['Abonnés', u.counts.followers],
    ['Partages', u.counts.shares],
    ['Sessions ouvertes', u.counts.activeSessions],
  ];

  return (
    <>
      <Anchor component={Link} to="/admin/users" size="sm" mb="sm" display="inline-flex" style={{ alignItems: 'center', gap: 4 }}>
        <IconArrowLeft size={14} /> Utilisateurs
      </Anchor>
      <PageHeader
        title={
          <Group component="span" gap="md" wrap="nowrap">
            <UserAvatar user={u} size={56} />
            {fullName(u)}
          </Group>
        }
        description={[u.roles.map((r) => userRoleLabels[r]).join(' · '), u.country?.name, `inscrit le ${formatDate(u.createdAt)}`].filter(Boolean).join(' · ')}
        actions={<StatusBadge value={accountStatusLabels[u.accountStatus]} />}
      />

      {u.suspension && (
        <Alert color="orange" variant="light" radius="lg" mb="lg" title="Compte suspendu">
          {u.suspension.reason ?? 'Sans motif.'} — le {formatDateTime(u.suspension.at)}
          {u.suspension.by ? ` par ${fullName(u.suspension.by)}` : ''}
        </Alert>
      )}
      {u.accountStatus === 'DELETION_SCHEDULED' && (
        <Alert color="yellow" variant="light" radius="lg" mb="lg" title="Suppression programmée">
          La personne a demandé la suppression de son compte : elle aura lieu le {formatDate(u.deletionScheduledAt)}, sauf si elle se reconnecte d’ici là.
        </Alert>
      )}

      {!deleted && (
        <Card withBorder radius="lg" mb="lg">
          <Group justify="space-between" wrap="wrap">
            <Text fw={600}>Actions</Text>
            <Group gap="sm">
              {u.status === 'SUSPENDED' ? (
                <Button leftSection={<IconPlayerPlay size={16} />} color="green" loading={setStatus.isPending} onClick={() => setStatus.mutate({ status: 'ACTIVE' })}>
                  Réactiver le compte
                </Button>
              ) : (
                <Button leftSection={<IconPlayerPause size={16} />} color="orange" variant="light" disabled={isMe} onClick={() => setSuspendOpen(true)}>
                  Suspendre
                </Button>
              )}
              <Button
                leftSection={<IconLogout size={16} />}
                variant="default"
                loading={logoutAll.isPending}
                onClick={() =>
                  modals.openConfirmModal({
                    title: 'Déconnecter de tous les appareils ?',
                    children: <Text size="sm">La personne devra se reconnecter sur son téléphone et ses ordinateurs.</Text>,
                    labels: { confirm: 'Déconnecter', cancel: 'Annuler' },
                    onConfirm: () => logoutAll.mutate(),
                  })
                }
              >
                Déconnecter partout
              </Button>
              {u.isSuperAdmin ? (
                <Button leftSection={<IconShieldOff size={16} />} variant="light" color="orange" disabled={isMe} loading={setSuperAdmin.isPending} onClick={() => confirmSuperAdmin(false)}>
                  Retirer l’accès Super Admin
                </Button>
              ) : (
                <Button
                  leftSection={<IconShieldCheck size={16} />}
                  variant="light"
                  disabled={!u.hasPassword || !u.email || u.status !== 'ACTIVE'}
                  title={!u.hasPassword || !u.email ? 'Ce compte n’a pas d’e-mail et de mot de passe' : undefined}
                  loading={setSuperAdmin.isPending}
                  onClick={() => confirmSuperAdmin(true)}
                >
                  Donner l’accès Super Admin
                </Button>
              )}
              <Button component={Link} to={`/admin/audit-logs?entityType=user&entityId=${u.id}`} variant="subtle" leftSection={<IconHistory size={16} />}>
                Historique
              </Button>
            </Group>
          </Group>
          {isMe && (
            <Text size="xs" c="dimmed" mt="xs">
              C’est votre compte : vous ne pouvez pas vous suspendre ni retirer votre propre accès.
            </Text>
          )}
        </Card>
      )}

      <SimpleGrid cols={{ base: 1, md: 2 }} mb="lg">
        <Card withBorder radius="lg">
          <Title order={4} mb="sm">
            Coordonnées
          </Title>
          <Stack gap={6}>
            <Text size="sm">Téléphone : {u.phone ?? '—'}</Text>
            <Text size="sm">E-mail : {u.email ?? '—'}</Text>
            <Text size="sm">Mot de passe (back-office) : {u.hasPassword ? 'oui' : 'non'}</Text>
            <Text size="sm">Dernière activité : {u.lastActivityAt ? formatDateTime(u.lastActivityAt) : '—'}</Text>
            {u.preacherTitle && <Text size="sm">Titre : {u.preacherTitle}</Text>}
            {u.bio && (
              <Text size="sm" c="dimmed">
                {u.bio}
              </Text>
            )}
          </Stack>
        </Card>
        <Card withBorder radius="lg">
          <Title order={4} mb="sm">
            Activité
          </Title>
          <SimpleGrid cols={3} spacing="sm">
            {counts.map(([label, n]) => (
              <div key={label}>
                <Text fw={700} fz="lg">
                  {formatNumber(n)}
                </Text>
                <Text size="xs" c="dimmed">
                  {label}
                </Text>
              </div>
            ))}
          </SimpleGrid>
        </Card>
      </SimpleGrid>

      <Card withBorder radius="lg">
        <Title order={4} mb="sm">
          Rôles dans les églises
        </Title>
        {u.branchRoles.length === 0 ? (
          <Text size="sm" c="dimmed">
            Aucun rôle : ce compte est un fidèle.
          </Text>
        ) : (
          <Table.ScrollContainer minWidth={520}>
            <Table>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Ministère</Table.Th>
                  <Table.Th>Branche</Table.Th>
                  <Table.Th>Rôle</Table.Th>
                  <Table.Th>Depuis</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {u.branchRoles.map((r) => (
                  <Table.Tr key={r.id}>
                    <Table.Td>
                      <Group gap="xs" wrap="nowrap">
                        <Anchor component={Link} to={`/admin/organizations/${r.organization.id}`} size="sm">
                          <OrgName name={r.organization.name} acronym={r.organization.acronym} />
                        </Anchor>
                        <StatusBadge value={verificationLabels[r.organization.verificationStatus]} />
                      </Group>
                    </Table.Td>
                    <Table.Td>{r.branch.isMain ? 'Église mère' : r.branch.name}</Table.Td>
                    <Table.Td>{roleLabels[r.role]}</Table.Td>
                    <Table.Td>{formatDate(r.createdAt)}</Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        )}
      </Card>

      <Modal opened={suspendOpen} onClose={() => setSuspendOpen(false)} title="Suspendre ce compte">
        <Stack>
          <Text size="sm">
            {fullName(u)} sera déconnecté(e) de tous ses appareils et ne pourra plus se connecter jusqu’à la réactivation.
          </Text>
          <Textarea label="Motif (gardé dans le journal d’activité)" required minRows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.currentTarget.value)} />
          <Button color="orange" disabled={reason.trim().length < 3} loading={setStatus.isPending} onClick={() => setStatus.mutate({ status: 'SUSPENDED', reason: reason.trim() })}>
            Suspendre le compte
          </Button>
        </Stack>
      </Modal>
    </>
  );
}
