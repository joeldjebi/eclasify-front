import { ActionIcon, Button, Card, Group, Modal, NumberInput, Stack, Switch, Table, Text, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { modals } from '@mantine/modals';
import { IconPencil, IconPlus, IconTrash } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/api/client';
import type { AdminTheme } from '@/api/types';
import { ErrorState, LoadingState } from '@/components/LoadingState';
import { PageHeader } from '@/components/PageHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { notifyError, notifySuccess } from '@/utils/notify';

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

interface ThemeForm {
  name: string;
  slug: string;
  iconKey: string;
  sortOrder: number | '';
  isActive: boolean;
}

/** « Famille & couple » → « famille-couple » */
const toSlug = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** Thèmes de besoin (Foi, Prière, Famille & couple…) : puces de l'app et filtre du catalogue. */
export function AdminThemesPage() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<AdminTheme | 'new' | null>(null);
  const query = useQuery({
    queryKey: ['admin', 'themes'],
    queryFn: () => api.get<AdminTheme[]>('/admin/themes'),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin', 'themes'] }).then(() => queryClient.invalidateQueries({ queryKey: ['themes'] }));

  const toggle = useMutation({
    mutationFn: (t: AdminTheme) => api.patch<AdminTheme>(`/admin/themes/${t.id}`, { isActive: !t.isActive }),
    onSuccess: async (t) => {
      notifySuccess(t.isActive ? 'Thème activé.' : 'Thème masqué dans l’app.');
      await refresh();
    },
    onError: notifyError,
  });
  const remove = useMutation({
    mutationFn: (t: AdminTheme) => api.delete<void>(`/admin/themes/${t.id}`),
    onSuccess: async () => {
      notifySuccess('Thème supprimé.');
      await refresh();
    },
    onError: notifyError,
  });

  return (
    <>
      <PageHeader
        title="Thèmes"
        description="Thèmes de besoin proposés dans l’app et sur les enseignements (3 au maximum par enseignement)."
        actions={
          <Button leftSection={<IconPlus size={16} />} onClick={() => setEditing('new')}>
            Ajouter un thème
          </Button>
        }
      />
      <Card withBorder radius="lg" p={0}>
        {query.isLoading ? (
          <LoadingState />
        ) : query.error ? (
          <ErrorState error={query.error} />
        ) : (
          <Table highlightOnHover verticalSpacing="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Ordre</Table.Th>
                <Table.Th>Thème</Table.Th>
                <Table.Th>Identifiant</Table.Th>
                <Table.Th>Icône</Table.Th>
                <Table.Th>Enseignements</Table.Th>
                <Table.Th>Statut</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {query.data?.map((t) => (
                <Table.Tr key={t.id}>
                  <Table.Td c="dimmed">{t.sortOrder}</Table.Td>
                  <Table.Td fw={500}>{t.name}</Table.Td>
                  <Table.Td>
                    <Text size="sm" ff="monospace">
                      {t.slug}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm" ff="monospace">
                      {t.iconKey}
                    </Text>
                  </Table.Td>
                  <Table.Td>{t.teachingCount}</Table.Td>
                  <Table.Td>
                    <Switch
                      checked={t.isActive}
                      onChange={() => toggle.mutate(t)}
                      disabled={toggle.isPending}
                      label={<StatusBadge value={t.isActive ? { label: 'Actif', color: 'green' } : { label: 'Masqué', color: 'gray' }} />}
                    />
                  </Table.Td>
                  <Table.Td>
                    <Group gap={4} justify="flex-end" wrap="nowrap">
                      <ActionIcon variant="subtle" color="gray" aria-label="Modifier" onClick={() => setEditing(t)}>
                        <IconPencil size={16} />
                      </ActionIcon>
                      <ActionIcon
                        variant="subtle"
                        color="red"
                        aria-label="Supprimer"
                        onClick={() =>
                          modals.openConfirmModal({
                            title: `Supprimer « ${t.name} » ?`,
                            children: (
                              <Text size="sm">
                                Il sera retiré des {t.teachingCount} enseignement(s) qui l’utilisent. Pour seulement le masquer dans l’app, désactivez-le.
                              </Text>
                            ),
                            labels: { confirm: 'Supprimer', cancel: 'Annuler' },
                            confirmProps: { color: 'red' },
                            onConfirm: () => remove.mutate(t),
                          })
                        }
                      >
                        <IconTrash size={16} />
                      </ActionIcon>
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}
      </Card>
      {editing && (
        <ThemeModal
          theme={editing === 'new' ? null : editing}
          nextOrder={Math.max(0, ...(query.data ?? []).map((t) => t.sortOrder)) + 10}
          onClose={() => setEditing(null)}
          onSaved={refresh}
        />
      )}
    </>
  );
}

function ThemeModal({ theme, nextOrder, onClose, onSaved }: { theme: AdminTheme | null; nextOrder: number; onClose: () => void; onSaved: () => Promise<unknown> }) {
  const [slugTouched, setSlugTouched] = useState(Boolean(theme));
  const form = useForm<ThemeForm>({
    initialValues: {
      name: theme?.name ?? '',
      slug: theme?.slug ?? '',
      iconKey: theme?.iconKey ?? '',
      sortOrder: theme?.sortOrder ?? nextOrder,
      isActive: theme?.isActive ?? true,
    },
    validate: {
      name: (v) => (v.trim().length >= 2 ? null : 'Nom requis'),
      slug: (v) => (SLUG_PATTERN.test(v) ? null : 'Minuscules, chiffres et tirets uniquement'),
      iconKey: (v) => (SLUG_PATTERN.test(v) ? null : 'Minuscules, chiffres et tirets uniquement'),
    },
  });
  const save = useMutation({
    mutationFn: (v: ThemeForm) => {
      const body = { ...v, name: v.name.trim(), sortOrder: v.sortOrder === '' ? undefined : v.sortOrder };
      return theme ? api.patch<AdminTheme>(`/admin/themes/${theme.id}`, body) : api.post<AdminTheme>('/admin/themes', body);
    },
    onSuccess: async () => {
      notifySuccess(theme ? 'Thème modifié.' : 'Thème ajouté.');
      await onSaved();
      onClose();
    },
    onError: notifyError,
  });

  return (
    <Modal opened onClose={onClose} title={theme ? 'Modifier le thème' : 'Nouveau thème'}>
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack>
          <TextInput
            label="Nom"
            placeholder="Famille & couple"
            {...form.getInputProps('name')}
            onChange={(e) => {
              const name = e.currentTarget.value;
              form.setFieldValue('name', name);
              if (!slugTouched) form.setFieldValue('slug', toSlug(name));
            }}
          />
          <TextInput
            label="Identifiant (slug)"
            description="Utilisé dans les filtres de l’app, ex : famille-couple. Évitez de le changer une fois publié."
            {...form.getInputProps('slug')}
            onChange={(e) => {
              setSlugTouched(true);
              form.setFieldValue('slug', e.currentTarget.value);
            }}
          />
          <TextInput label="Clé d’icône" description="Nom d’icône interprété par l’app, ex : family, prayer, healing." {...form.getInputProps('iconKey')} />
          <NumberInput label="Ordre d’affichage" min={0} step={10} {...form.getInputProps('sortOrder')} />
          <Switch label="Actif (visible dans l’app)" {...form.getInputProps('isActive', { type: 'checkbox' })} />
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>
              Annuler
            </Button>
            <Button type="submit" loading={save.isPending}>
              Enregistrer
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
