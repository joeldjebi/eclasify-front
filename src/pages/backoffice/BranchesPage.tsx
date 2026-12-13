import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Card,
  Drawer,
  Group,
  Menu,
  Modal,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { modals } from '@mantine/modals';
import {
  IconArrowsMove,
  IconDots,
  IconPencil,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlus,
  IconTrash,
  IconUsers,
} from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/api/client';
import { useBranches } from '@/api/hooks';
import type { Branch, BranchRole, Member } from '@/api/types';
import { ErrorState, LoadingState } from '@/components/LoadingState';
import { PageHeader } from '@/components/PageHeader';
import { PhoneInput } from '@/components/PhoneInput';
import { useOrg } from '@/layouts/OrgContext';
import { UserAvatar } from '@/components/UserAvatar';
import { fullName } from '@/utils/format';
import { roleLabels } from '@/utils/labels';
import { notifyError, notifySuccess } from '@/utils/notify';
import { type BranchNode, buildTree, flattenTree, subtreeIds } from '@/utils/tree';

type BranchModal =
  | { type: 'create'; parentId: string }
  | { type: 'edit'; branch: BranchNode }
  | { type: 'move'; branch: BranchNode }
  | null;

export function BranchesPage() {
  const { org } = useOrg();
  const queryClient = useQueryClient();
  const branches = useBranches(org.id);
  const [modal, setModal] = useState<BranchModal>(null);
  const [membersOf, setMembersOf] = useState<Branch | null>(null);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['organizations', org.id] });

  const setActive = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => api.patch(`/branches/${id}`, { isActive }),
    onSuccess: async (_d, v) => {
      notifySuccess(v.isActive ? 'Branche réactivée.' : 'Branche désactivée.');
      await refresh();
    },
    onError: notifyError,
  });

  if (branches.isLoading) return <LoadingState />;
  if (branches.error) return <ErrorState error={branches.error} />;
  const roots = buildTree(branches.data ?? []);

  const renderNode = (node: BranchNode) => (
    <Box key={node.id}>
      <Group
        justify="space-between"
        py="sm"
        px="md"
        pl={16 + node.depth * 28}
        style={{ borderBottom: '1px solid var(--mantine-color-gray-2)', opacity: node.isActive ? 1 : 0.55 }}
        wrap="nowrap"
      >
        <Group gap="sm" wrap="nowrap">
          <div>
            <Group gap={6}>
              <Text fw={600}>{node.name}</Text>
              {node.parentId === null && <Badge size="xs" variant="light">Église mère</Badge>}
              {!node.isActive && <Badge size="xs" color="gray">Désactivée</Badge>}
            </Group>
            <Text size="xs" c="dimmed">
              {[node.city, `${node._count.roles} membre(s)`].filter(Boolean).join(' · ')}
            </Text>
          </div>
        </Group>
        <Group gap="xs" wrap="nowrap">
          <Button size="xs" variant="light" leftSection={<IconUsers size={14} />} onClick={() => setMembersOf(node)}>
            Équipe
          </Button>
          {org.isOrgAdmin && (
            <Menu position="bottom-end">
              <Menu.Target>
                <ActionIcon variant="subtle" color="gray" aria-label="Actions">
                  <IconDots size={18} />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                {node.isActive && (
                  <Menu.Item leftSection={<IconPlus size={16} />} onClick={() => setModal({ type: 'create', parentId: node.id })}>
                    Ajouter une sous-branche
                  </Menu.Item>
                )}
                <Menu.Item leftSection={<IconPencil size={16} />} onClick={() => setModal({ type: 'edit', branch: node })}>
                  Modifier
                </Menu.Item>
                {node.parentId !== null && (
                  <Menu.Item leftSection={<IconArrowsMove size={16} />} onClick={() => setModal({ type: 'move', branch: node })}>
                    Déplacer
                  </Menu.Item>
                )}
                {node.parentId !== null &&
                  (node.isActive ? (
                    <Menu.Item
                      color="red"
                      leftSection={<IconPlayerPause size={16} />}
                      onClick={() =>
                        modals.openConfirmModal({
                          title: `Désactiver ${node.name} ?`,
                          children: <Text size="sm">La branche n’apparaîtra plus dans l’app. Ses données sont conservées et elle pourra être réactivée.</Text>,
                          labels: { confirm: 'Désactiver', cancel: 'Annuler' },
                          confirmProps: { color: 'red' },
                          onConfirm: () => setActive.mutate({ id: node.id, isActive: false }),
                        })
                      }
                    >
                      Désactiver
                    </Menu.Item>
                  ) : (
                    <Menu.Item leftSection={<IconPlayerPlay size={16} />} onClick={() => setActive.mutate({ id: node.id, isActive: true })}>
                      Réactiver
                    </Menu.Item>
                  ))}
              </Menu.Dropdown>
            </Menu>
          )}
        </Group>
      </Group>
      {node.children.map(renderNode)}
    </Box>
  );

  return (
    <>
      <PageHeader
        title="Branches et équipes"
        description="Un rôle donné sur une branche s’applique aussi à ses sous-branches."
        actions={
          org.isOrgAdmin && (
            <Button leftSection={<IconPlus size={16} />} onClick={() => setModal({ type: 'create', parentId: org.mainBranchId })}>
              Nouvelle branche
            </Button>
          )
        }
      />
      <Card withBorder radius="lg" p={0}>
        {roots.map(renderNode)}
      </Card>

      <BranchFormModal modal={modal} onClose={() => setModal(null)} branches={branches.data ?? []} onSaved={refresh} />
      <MembersDrawer branch={membersOf} onClose={() => setMembersOf(null)} onChanged={refresh} />
    </>
  );
}

function BranchFormModal({
  modal,
  onClose,
  branches,
  onSaved,
}: {
  modal: BranchModal;
  onClose: () => void;
  branches: Branch[];
  onSaved: () => Promise<unknown>;
}) {
  const { org } = useOrg();
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [parentId, setParentId] = useState<string | null>(null);
  const [openedFor, setOpenedFor] = useState<BranchModal>(null);

  // Réinitialise le formulaire à chaque ouverture
  if (modal !== openedFor) {
    setOpenedFor(modal);
    if (modal?.type === 'edit') {
      setName(modal.branch.name);
      setCity(modal.branch.city ?? '');
    } else {
      setName('');
      setCity('');
    }
    setParentId(modal?.type === 'move' ? modal.branch.parentId : null);
  }

  const save = useMutation({
    mutationFn: () => {
      if (modal?.type === 'create')
        return api.post(`/organizations/${org.id}/branches`, { name: name.trim(), city: city.trim() || undefined, parentId: modal.parentId });
      if (modal?.type === 'edit') return api.patch(`/branches/${modal.branch.id}`, { name: name.trim(), city: city.trim() || undefined });
      if (modal?.type === 'move') return api.patch(`/branches/${modal.branch.id}`, { parentId });
      return Promise.resolve();
    },
    onSuccess: async () => {
      notifySuccess('Branche enregistrée.');
      onClose();
      await onSaved();
    },
    onError: notifyError,
  });

  // Destinations possibles d'un déplacement : ni la branche elle-même, ni ses sous-branches
  const tree = flattenTree(buildTree(branches));
  const excluded = modal?.type === 'move' ? subtreeIds(tree.find((b) => b.id === modal.branch.id)!) : [];
  const parentOptions = tree
    .filter((b) => b.isActive && !excluded.includes(b.id))
    .map((b) => ({ value: b.id, label: `${'— '.repeat(b.depth)}${b.name}` }));

  const parentName = modal?.type === 'create' ? branches.find((b) => b.id === modal.parentId)?.name : undefined;
  const title =
    modal?.type === 'create' ? `Nouvelle branche sous ${parentName ?? ''}` : modal?.type === 'edit' ? 'Modifier la branche' : `Déplacer ${modal?.branch.name ?? ''}`;

  return (
    <Modal opened={modal !== null} onClose={onClose} title={title}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <Stack>
          {modal?.type === 'move' ? (
            <Select label="Nouvelle branche parente" data={parentOptions} value={parentId} onChange={setParentId} allowDeselect={false} />
          ) : (
            <>
              <TextInput label="Nom" required value={name} onChange={(e) => setName(e.currentTarget.value)} placeholder="Yopougon" />
              <TextInput label="Ville" value={city} onChange={(e) => setCity(e.currentTarget.value)} />
            </>
          )}
          <Button type="submit" loading={save.isPending} disabled={modal?.type !== 'move' && name.trim().length < 2}>
            Enregistrer
          </Button>
        </Stack>
      </form>
    </Modal>
  );
}

function MembersDrawer({ branch, onClose, onChanged }: { branch: Branch | null; onClose: () => void; onChanged: () => Promise<unknown> }) {
  const { org } = useOrg();
  const queryClient = useQueryClient();
  const isMain = branch?.parentId === null;
  const members = useQuery({
    queryKey: ['branches', branch?.id, 'members'],
    queryFn: () => api.get<Member[]>(`/branches/${branch!.id}/members`),
    enabled: Boolean(branch),
  });

  const roles: BranchRole[] = [
    ...(isMain && org.isOrgAdmin ? (['ORG_ADMIN'] as BranchRole[]) : []),
    'BRANCH_ADMIN',
    'PREACHER',
    'TREASURER',
  ];
  const form = useForm({
    initialValues: { country: org.country.iso2, phone: '', role: 'PREACHER' as BranchRole, firstName: '', lastName: '' },
    validate: { phone: (v) => (v.replace(/\D/g, '').length >= 6 ? null : 'Numéro requis') },
  });

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['branches', branch?.id, 'members'] });
    await onChanged();
  };

  const add = useMutation({
    mutationFn: (v: typeof form.values) =>
      api.post(`/branches/${branch!.id}/members`, {
        ...v,
        firstName: v.firstName.trim() || undefined,
        lastName: v.lastName.trim() || undefined,
      }),
    onSuccess: async () => {
      notifySuccess('Membre ajouté. Il se connecte avec son numéro.');
      form.reset();
      await refresh();
    },
    onError: notifyError,
  });

  const remove = useMutation({
    mutationFn: (m: Member) => api.delete(`/branches/${branch!.id}/members/${m.id}`),
    onSuccess: async () => {
      notifySuccess('Rôle retiré.');
      await refresh();
    },
    onError: notifyError,
  });

  return (
    <Drawer opened={branch !== null} onClose={onClose} position="right" size="lg" title={<Text fw={700}>Équipe · {branch?.name}</Text>}>
      {members.isLoading ? (
        <LoadingState />
      ) : members.error ? (
        <ErrorState error={members.error} />
      ) : (
        <Table mb="xl">
          <Table.Tbody>
            {members.data?.length === 0 && (
              <Table.Tr>
                <Table.Td c="dimmed">Aucun membre directement sur cette branche.</Table.Td>
              </Table.Tr>
            )}
            {members.data?.map((m) => (
              <Table.Tr key={m.id}>
                <Table.Td>
                  <Group gap="sm" wrap="nowrap">
                    <UserAvatar user={m.user} size={32} />
                    <div style={{ minWidth: 0 }}>
                      <Text fw={500} size="sm">
                        {fullName(m.user)}
                      </Text>
                      <Text size="xs" c="dimmed">
                        {m.user.phone ?? m.user.email}
                      </Text>
                    </div>
                  </Group>
                </Table.Td>
                <Table.Td>
                  <Badge variant="light">{roleLabels[m.role]}</Badge>
                </Table.Td>
                <Table.Td w={40}>
                  <ActionIcon
                    color="red"
                    variant="subtle"
                    aria-label="Retirer"
                    onClick={() =>
                      modals.openConfirmModal({
                        title: 'Retirer ce rôle ?',
                        children: <Text size="sm">{fullName(m.user)} perdra le rôle « {roleLabels[m.role]} » sur {branch?.name}.</Text>,
                        labels: { confirm: 'Retirer', cancel: 'Annuler' },
                        confirmProps: { color: 'red' },
                        onConfirm: () => remove.mutate(m),
                      })
                    }
                  >
                    <IconTrash size={16} />
                  </ActionIcon>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}

      <Card withBorder radius="md">
        <Text fw={600} mb="sm">
          Ajouter un membre
        </Text>
        <form onSubmit={form.onSubmit((v) => add.mutate(v))}>
          <Stack>
            <PhoneInput
              country={form.values.country}
              phone={form.values.phone}
              onCountryChange={(v) => form.setFieldValue('country', v)}
              onPhoneChange={(v) => form.setFieldValue('phone', v)}
              error={form.errors.phone as string | undefined}
            />
            <Group grow>
              <TextInput label="Prénom" {...form.getInputProps('firstName')} />
              <TextInput label="Nom" {...form.getInputProps('lastName')} />
            </Group>
            <Select label="Rôle" data={roles.map((r) => ({ value: r, label: roleLabels[r] }))} allowDeselect={false} {...form.getInputProps('role')} />
            <Button type="submit" loading={add.isPending}>
              Ajouter
            </Button>
          </Stack>
        </form>
      </Card>
    </Drawer>
  );
}
