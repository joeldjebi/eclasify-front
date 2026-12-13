import { ActionIcon, Alert, Button, Card, FileButton, Group, Image, Modal, Select, Stack, Switch, Text, Textarea, TextInput, Title, Tooltip } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { modals } from '@mantine/modals';
import { IconArrowDown, IconArrowUp, IconEdit, IconPhoto, IconPlus, IconStar, IconTrash, IconX } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { useState } from 'react';
import type { AdminTeaching, FeaturedAdmin, FeaturedCollection } from '@/api/admin';
import { api } from '@/api/client';
import type { Paginated } from '@/api/types';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState, LoadingState } from '@/components/LoadingState';
import { PageHeader } from '@/components/PageHeader';
import { StatusBadge } from '@/components/StatusBadge';
import { formatDate } from '@/utils/format';
import { notifyError, notifySuccess } from '@/utils/notify';

const KEY = ['admin', 'featured'];

/** Déplace l'élément d'indice i de `delta` positions. */
function move<T>(list: T[], i: number, delta: number): T[] {
  const j = i + delta;
  if (j < 0 || j >= list.length) return list;
  const next = [...list];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

/** Recherche d'un enseignement publié (titre). */
function TeachingPicker({ onPick, exclude, label }: { onPick: (id: string) => void; exclude: string[]; label: string }) {
  const [search, setSearch] = useState('');
  const [debounced] = useDebouncedValue(search, 300);
  const query = useQuery({
    queryKey: ['admin', 'teachings', 'picker', debounced],
    queryFn: () => api.get<Paginated<AdminTeaching>>('/admin/teachings', { search: debounced || undefined, status: 'PUBLISHED', hidden: 'false', limit: 20, sort: 'publishedAt' }),
  });
  const data = (query.data?.items ?? [])
    .filter((t) => !exclude.includes(t.id))
    .map((t) => ({ value: t.id, label: `${t.title} — ${t.preacher.name} (${t.organization.acronym ?? t.organization.name})` }));
  return (
    <Select
      placeholder={label}
      searchable
      searchValue={search}
      onSearchChange={setSearch}
      data={data}
      value={null}
      onChange={(v) => {
        if (v) {
          onPick(v);
          setSearch('');
        }
      }}
      nothingFoundMessage={query.isFetching ? 'Recherche…' : 'Aucun enseignement publié trouvé'}
      filter={({ options }) => options}
      leftSection={<IconPlus size={16} />}
      comboboxProps={{ withinPortal: true }}
    />
  );
}

/** Ligne d'enseignement ordonnable. */
function TeachingRow({ t, index, count, onMove, onRemove }: { t: AdminTeaching; index: number; count: number; onMove: (d: number) => void; onRemove: () => void }) {
  return (
    <Group justify="space-between" wrap="nowrap" py={4}>
      <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
        <Text c="dimmed" w={22} ta="right">
          {index + 1}.
        </Text>
        {t.coverUrl ? <Image src={t.coverUrl} w={36} h={36} radius="sm" alt="" /> : null}
        <div style={{ minWidth: 0 }}>
          <Text fw={500} truncate maw={420}>
            {t.title}
          </Text>
          <Text size="xs" c="dimmed" truncate>
            {t.preacher.name} · {t.organization.acronym ?? t.organization.name}
            {!t.isPubliclyVisible && ' · pas visible dans l’app (ignoré)'}
          </Text>
        </div>
      </Group>
      <Group gap={4} wrap="nowrap">
        <ActionIcon variant="subtle" color="gray" aria-label="Monter" disabled={index === 0} onClick={() => onMove(-1)}>
          <IconArrowUp size={16} />
        </ActionIcon>
        <ActionIcon variant="subtle" color="gray" aria-label="Descendre" disabled={index === count - 1} onClick={() => onMove(1)}>
          <IconArrowDown size={16} />
        </ActionIcon>
        <ActionIcon variant="subtle" color="gray" aria-label="Retirer" onClick={onRemove}>
          <IconX size={16} />
        </ActionIcon>
      </Group>
    </Group>
  );
}

const toInput = (iso: string | null) => (iso ? dayjs(iso).format('YYYY-MM-DDTHH:mm') : '');
const fromInput = (v: string) => (v ? new Date(v).toISOString() : null);

/** Création ou modification des informations d'une sélection. */
function CollectionModal({ collection, opened, onClose }: { collection: FeaturedCollection | null; opened: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState(collection?.title ?? '');
  const [description, setDescription] = useState(collection?.description ?? '');
  const [from, setFrom] = useState(toInput(collection?.activeFrom ?? null));
  const [to, setTo] = useState(toInput(collection?.activeTo ?? null));
  const save = useMutation({
    mutationFn: () => {
      const body = { title: title.trim(), description: description.trim() || null, activeFrom: fromInput(from), activeTo: fromInput(to) };
      return collection ? api.patch(`/admin/collections/${collection.id}`, body) : api.post('/admin/collections', body);
    },
    onSuccess: async () => {
      notifySuccess(collection ? 'Sélection enregistrée.' : 'Sélection créée : ajoutez-y des enseignements.');
      await queryClient.invalidateQueries({ queryKey: KEY });
      onClose();
    },
    onError: notifyError,
  });
  return (
    <Modal opened={opened} onClose={onClose} title={collection ? 'Modifier la sélection' : 'Nouvelle sélection'}>
      <Stack>
        <TextInput label="Titre" placeholder="Ex : Spécial Noël" required maxLength={120} value={title} onChange={(e) => setTitle(e.currentTarget.value)} />
        <Textarea label="Description" maxLength={500} minRows={2} value={description} onChange={(e) => setDescription(e.currentTarget.value)} />
        <Group grow>
          <TextInput type="datetime-local" label="Affichée à partir du" description="Vide : dès maintenant" value={from} onChange={(e) => setFrom(e.currentTarget.value)} />
          <TextInput type="datetime-local" label="Jusqu’au" description="Vide : sans fin" value={to} onChange={(e) => setTo(e.currentTarget.value)} />
        </Group>
        <Button disabled={title.trim().length < 2} loading={save.isPending} onClick={() => save.mutate()}>
          Enregistrer
        </Button>
      </Stack>
    </Modal>
  );
}

function CollectionCard({ c, index, count, onMove }: { c: FeaturedCollection; index: number; count: number; onMove: (d: number) => void }) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const refresh = () => queryClient.invalidateQueries({ queryKey: KEY });
  const setItems = useMutation({
    mutationFn: (ids: string[]) => api.put(`/admin/collections/${c.id}/items`, { teachingIds: ids }),
    onSuccess: refresh,
    onError: notifyError,
  });
  const toggle = useMutation({
    mutationFn: (isActive: boolean) => api.patch(`/admin/collections/${c.id}`, { isActive }),
    onSuccess: refresh,
    onError: notifyError,
  });
  const cover = useMutation({
    mutationFn: (file: File | null) => {
      if (!file) return api.delete(`/admin/collections/${c.id}/cover`);
      const form = new FormData();
      form.append('file', file);
      return api.upload(`/admin/collections/${c.id}/cover`, form);
    },
    onSuccess: async () => {
      notifySuccess('Image enregistrée.');
      await refresh();
    },
    onError: notifyError,
  });
  const ids = c.items.map((t) => t.id);
  const period =
    c.activeFrom || c.activeTo
      ? `${c.activeFrom ? `du ${formatDate(c.activeFrom)}` : 'dès maintenant'} ${c.activeTo ? `au ${formatDate(c.activeTo)}` : 'sans fin'}`
      : 'Sans limite de dates';

  return (
    <Card withBorder radius="lg">
      <Group justify="space-between" align="flex-start" wrap="nowrap" mb="sm">
        <Group gap="md" wrap="nowrap" style={{ minWidth: 0 }}>
          {c.coverUrl ? <Image src={c.coverUrl} w={56} h={56} radius="md" alt="" /> : null}
          <div style={{ minWidth: 0 }}>
            <Group gap="xs">
              <Title order={4}>{c.title}</Title>
              <StatusBadge value={c.isLive ? { label: 'Affichée', color: 'green' } : { label: 'Non affichée', color: 'gray' }} dot />
            </Group>
            <Text size="sm" c="dimmed">
              {period}
              {c.description ? ` · ${c.description}` : ''}
            </Text>
          </div>
        </Group>
        <Group gap={4} wrap="nowrap">
          <Switch checked={c.isActive} onChange={(e) => toggle.mutate(e.currentTarget.checked)} label="Active" mr="xs" />
          <ActionIcon variant="subtle" color="gray" aria-label="Monter la sélection" disabled={index === 0} onClick={() => onMove(-1)}>
            <IconArrowUp size={16} />
          </ActionIcon>
          <ActionIcon variant="subtle" color="gray" aria-label="Descendre la sélection" disabled={index === count - 1} onClick={() => onMove(1)}>
            <IconArrowDown size={16} />
          </ActionIcon>
          <FileButton accept="image/png,image/jpeg,image/webp" onChange={(f) => f && cover.mutate(f)}>
            {(props) => (
              <Tooltip label="Changer l’image">
                <ActionIcon {...props} variant="subtle" color="gray" aria-label="Changer l’image" loading={cover.isPending}>
                  <IconPhoto size={16} />
                </ActionIcon>
              </Tooltip>
            )}
          </FileButton>
          <ActionIcon variant="subtle" color="gray" aria-label="Modifier" onClick={() => setEditing(true)}>
            <IconEdit size={16} />
          </ActionIcon>
          <ActionIcon
            variant="subtle"
            color="gray"
            aria-label="Supprimer"
            onClick={() =>
              modals.openConfirmModal({
                title: 'Supprimer cette sélection ?',
                children: <Text size="sm">« {c.title} » disparaîtra de l’app. Les enseignements ne sont pas supprimés.</Text>,
                labels: { confirm: 'Supprimer', cancel: 'Annuler' },
                onConfirm: () =>
                  void api.delete(`/admin/collections/${c.id}`).then(async () => {
                    notifySuccess('Sélection supprimée.');
                    await refresh();
                  }, notifyError),
              })
            }
          >
            <IconTrash size={16} />
          </ActionIcon>
        </Group>
      </Group>
      <Stack gap={0} mb="sm">
        {c.items.length === 0 ? (
          <Text size="sm" c="dimmed">
            Aucun enseignement : la sélection n’apparaît pas dans l’app tant qu’elle est vide.
          </Text>
        ) : (
          c.items.map((t, i) => (
            <TeachingRow
              key={t.id}
              t={t}
              index={i}
              count={c.items.length}
              onMove={(d) => setItems.mutate(move(ids, i, d))}
              onRemove={() => setItems.mutate(ids.filter((x) => x !== t.id))}
            />
          ))
        )}
      </Stack>
      <TeachingPicker label="Ajouter un enseignement à la sélection…" exclude={ids} onPick={(id) => setItems.mutate([...ids, id])} />
      {c.coverUrl && (
        <Button variant="subtle" color="gray" size="xs" mt="xs" onClick={() => cover.mutate(null)}>
          Retirer l’image
        </Button>
      )}
      {editing && <CollectionModal collection={c} opened onClose={() => setEditing(false)} />}
    </Card>
  );
}

/** Mise en avant éditoriale : « À la une » de l'accueil de l'app et sélections thématiques. */
export function AdminFeaturedPage() {
  const queryClient = useQueryClient();
  const [creating, setCreating] = useState(false);
  const query = useQuery({ queryKey: KEY, queryFn: () => api.get<FeaturedAdmin>('/admin/featured') });
  const refresh = () => queryClient.invalidateQueries({ queryKey: KEY });
  const setHero = useMutation({
    mutationFn: (ids: string[]) => api.put('/admin/featured', { teachingIds: ids }),
    onSuccess: refresh,
    onError: notifyError,
  });
  const reorder = useMutation({
    mutationFn: (ids: string[]) => api.put('/admin/collections/order', { ids }),
    onSuccess: refresh,
    onError: notifyError,
  });

  if (query.isLoading) return <LoadingState />;
  if (query.error || !query.data) return <ErrorState error={query.error} />;
  const { heroes, collections } = query.data;
  const heroIds = heroes.map((h) => h.id);
  const collectionIds = collections.map((c) => c.id);

  return (
    <>
      <PageHeader title="Mise en avant" description="Choisissez ce que les fidèles voient en premier sur l’accueil de l’app." />

      <Card withBorder radius="lg" mb="xl">
        <Group gap="xs" mb={4}>
          <IconStar size={20} color="var(--mantine-color-yellow-6)" />
          <Title order={4}>À la une</Title>
        </Group>
        <Text size="sm" c="dimmed" mb="sm">
          Le premier enseignement encore visible de cette liste est affiché en grand sur l’accueil. Liste vide : l’app choisit automatiquement.
        </Text>
        <Stack gap={0} mb="sm">
          {heroes.length === 0 ? (
            <Alert variant="light" color="gray" radius="md">
              Choix automatique de l’app.
            </Alert>
          ) : (
            heroes.map((t, i) => (
              <TeachingRow
                key={t.id}
                t={t}
                index={i}
                count={heroes.length}
                onMove={(d) => setHero.mutate(move(heroIds, i, d))}
                onRemove={() => setHero.mutate(heroIds.filter((x) => x !== t.id))}
              />
            ))
          )}
        </Stack>
        {heroes.length < 10 && <TeachingPicker label="Mettre un enseignement à la une…" exclude={heroIds} onPick={(id) => setHero.mutate([...heroIds, id])} />}
      </Card>

      <Group justify="space-between" mb="sm">
        <div>
          <Title order={3}>Sélections</Title>
          <Text size="sm" c="dimmed">
            Des listes thématiques (ex : « Spécial Noël ») affichées sur l’accueil pendant leur période, dans cet ordre.
          </Text>
        </div>
        <Button leftSection={<IconPlus size={16} />} onClick={() => setCreating(true)}>
          Nouvelle sélection
        </Button>
      </Group>
      {collections.length === 0 ? (
        <Card withBorder radius="lg">
          <EmptyState icon={IconStar} title="Aucune sélection" description="Créez une sélection pour regrouper des enseignements autour d’un thème ou d’un temps fort." />
        </Card>
      ) : (
        <Stack>
          {collections.map((c, i) => (
            <CollectionCard key={c.id} c={c} index={i} count={collections.length} onMove={(d) => reorder.mutate(move(collectionIds, i, d))} />
          ))}
        </Stack>
      )}
      {creating && <CollectionModal collection={null} opened onClose={() => setCreating(false)} />}
    </>
  );
}
