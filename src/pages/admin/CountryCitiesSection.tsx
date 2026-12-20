import { ActionIcon, Badge, Button, Card, Group, Modal, NumberInput, Stack, Switch, Table, Text, TextInput, Title, Tooltip } from '@mantine/core';
import { useForm } from '@mantine/form';
import { modals } from '@mantine/modals';
import { IconPencil, IconPlus, IconSearch, IconTrash } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { api } from '@/api/client';
import { ErrorState, LoadingState } from '@/components/LoadingState';
import { notifyError, notifySuccess } from '@/utils/notify';

export interface AdminCity {
  id: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
}

/** Villes proposées aux fidèles d'un pays (liste de choix de l'app et du site). */
export function CountryCitiesSection({ countryId }: { countryId: string }) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<AdminCity | 'new' | null>(null);
  const key = ['admin', 'countries', countryId, 'cities'];

  const query = useQuery({
    queryKey: key,
    queryFn: () => api.get<AdminCity[]>(`/admin/countries/${countryId}/cities`),
  });

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: key });
    await queryClient.invalidateQueries({ queryKey: ['countries'] });
  };

  const toggle = useMutation({
    mutationFn: (c: AdminCity) => api.patch(`/admin/countries/${countryId}/cities/${c.id}`, { isActive: !c.isActive }),
    onSuccess: invalidate,
    onError: notifyError,
  });

  const remove = useMutation({
    mutationFn: (c: AdminCity) => api.delete(`/admin/countries/${countryId}/cities/${c.id}`),
    onSuccess: async () => {
      notifySuccess('Ville supprimée.');
      await invalidate();
    },
    onError: notifyError,
  });

  const confirmRemove = (c: AdminCity) =>
    modals.openConfirmModal({
      title: `Supprimer « ${c.name} » ?`,
      children: (
        <Text size="sm">
          La ville disparaît des listes. Pour seulement la masquer, utilisez plutôt « Retirer ». Les profils qui l’ont choisie gardent son nom.
        </Text>
      ),
      labels: { confirm: 'Supprimer', cancel: 'Annuler' },
      confirmProps: { color: 'red' },
      onConfirm: () => remove.mutate(c),
    });

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const all = query.data ?? [];
    return q ? all.filter((c) => c.name.toLowerCase().includes(q)) : all;
  }, [query.data, search]);

  return (
    <Card withBorder radius="lg" mt="lg">
      <Group justify="space-between" mb="sm">
        <Title order={4}>Villes {query.data ? `(${query.data.length})` : ''}</Title>
        <Button variant="light" size="xs" leftSection={<IconPlus size={14} />} onClick={() => setEditing('new')}>
          Ajouter
        </Button>
      </Group>
      {query.isLoading && <LoadingState />}
      {query.error && <ErrorState error={query.error} />}
      {query.data && (
        <>
          {query.data.length > 8 && (
            <TextInput
              mb="sm"
              placeholder="Rechercher une ville"
              leftSection={<IconSearch size={14} />}
              value={search}
              onChange={(e) => setSearch(e.currentTarget.value)}
            />
          )}
          <Table>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Nom</Table.Th>
                <Table.Th>Ordre</Table.Th>
                <Table.Th>Statut</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {rows.map((c) => (
                <Table.Tr key={c.id}>
                  <Table.Td>{c.name}</Table.Td>
                  <Table.Td>{c.sortOrder}</Table.Td>
                  <Table.Td>
                    <Group gap="xs">
                      <Switch
                        checked={c.isActive}
                        onChange={() => toggle.mutate(c)}
                        aria-label={c.isActive ? 'Retirer la ville' : 'Remettre la ville'}
                      />
                      <Badge color={c.isActive ? 'green' : 'gray'} variant="light">
                        {c.isActive ? 'Active' : 'Retirée'}
                      </Badge>
                    </Group>
                  </Table.Td>
                  <Table.Td>
                    <Group gap={4} justify="flex-end" wrap="nowrap">
                      <Tooltip label="Modifier">
                        <ActionIcon variant="subtle" aria-label="Modifier" onClick={() => setEditing(c)}>
                          <IconPencil size={16} />
                        </ActionIcon>
                      </Tooltip>
                      <Tooltip label="Supprimer">
                        <ActionIcon variant="subtle" color="red" aria-label="Supprimer" onClick={() => confirmRemove(c)}>
                          <IconTrash size={16} />
                        </ActionIcon>
                      </Tooltip>
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ))}
              {rows.length === 0 && (
                <Table.Tr>
                  <Table.Td colSpan={4}>
                    <Text size="sm" c="dimmed" ta="center">
                      {query.data.length === 0 ? 'Aucune ville pour ce pays.' : 'Aucune ville ne correspond.'}
                    </Text>
                  </Table.Td>
                </Table.Tr>
              )}
            </Table.Tbody>
          </Table>
        </>
      )}
      <CityModal countryId={countryId} city={editing} onClose={() => setEditing(null)} onSaved={invalidate} />
    </Card>
  );
}

function CityModal({
  countryId,
  city,
  onClose,
  onSaved,
}: {
  countryId: string;
  city: AdminCity | 'new' | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const existing = city && city !== 'new' ? city : null;
  const form = useForm({
    initialValues: { name: '', sortOrder: 100 as number | string },
    validate: {
      name: (v) => (v.trim().length >= 2 ? null : 'Ajoutez un nom (2 caractères au moins).'),
      sortOrder: (v) => (Number.isInteger(Number(v)) && Number(v) >= 0 && Number(v) <= 10000 ? null : 'Un entier entre 0 et 10000.'),
    },
  });
  const { setValues, resetDirty } = form;
  useEffect(() => {
    if (city) {
      setValues({ name: existing?.name ?? '', sortOrder: existing?.sortOrder ?? 100 });
      resetDirty();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [city]);

  const save = useMutation({
    mutationFn: (v: typeof form.values) => {
      const body = { name: v.name.trim(), sortOrder: Number(v.sortOrder) };
      return existing
        ? api.patch(`/admin/countries/${countryId}/cities/${existing.id}`, body)
        : api.post(`/admin/countries/${countryId}/cities`, body);
    },
    onSuccess: async () => {
      notifySuccess(existing ? 'Ville modifiée.' : 'Ville ajoutée.');
      onClose();
      await onSaved();
    },
    onError: notifyError,
  });

  return (
    <Modal opened={city !== null} onClose={onClose} title={existing ? 'Modifier la ville' : 'Ajouter une ville'}>
      <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
        <Stack>
          <TextInput label="Nom" placeholder="Abidjan" data-autofocus {...form.getInputProps('name')} />
          <NumberInput
            label="Ordre d’affichage"
            description="Plus petit = plus haut dans la liste (0 à 10000, 100 par défaut)."
            min={0}
            max={10000}
            allowDecimal={false}
            {...form.getInputProps('sortOrder')}
          />
          <Button type="submit" loading={save.isPending}>
            {existing ? 'Enregistrer' : 'Ajouter'}
          </Button>
        </Stack>
      </form>
    </Modal>
  );
}
