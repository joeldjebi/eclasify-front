import {
  Alert,
  Box,
  Checkbox,
  Chip,
  CloseButton,
  Group,
  Loader,
  MultiSelect,
  Pill,
  ScrollArea,
  SegmentedControl,
  Skeleton,
  Stack,
  Text,
  TextInput,
  ThemeIcon,
  UnstyledButton,
} from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { IconAlertCircle, IconSearch, IconUsers } from '@tabler/icons-react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import type { Audience, AudienceMode, AudienceSummary } from '@/api/communications';
import { api } from '@/api/client';
import type { AdminOrganization, Country, Paginated, VerificationStatus } from '@/api/types';
import { plural, STATUS_OPTIONS } from '@/utils/communications';

const labelOf = (o: Pick<AdminOrganization, 'name' | 'acronym'>) => (o.acronym ? `${o.acronym} — ${o.name}` : o.name);

/** Choix des ministères : tous, filtrés (pays, statut, activité) ou sélectionnés un par un. */
export function AudiencePicker({ value, onChange }: { value: Audience; onChange: (a: Audience) => void }) {
  const countries = useQuery({
    queryKey: ['admin', 'countries'],
    queryFn: () => api.get<Country[]>('/admin/countries'),
    staleTime: 5 * 60_000,
  });
  return (
    <Stack gap="md">
      <SegmentedControl
        fullWidth
        aria-label="Mode de choix des destinataires"
        value={value.mode}
        onChange={(m) => onChange({ ...value, mode: m as AudienceMode })}
        data={[
          { value: 'all', label: 'Tous' },
          { value: 'filter', label: 'Filtrer' },
          { value: 'selection', label: 'Sélection' },
        ]}
      />
      {value.mode === 'all' && (
        <Text size="sm" c="dimmed">
          Tous les ministères d’Eclesify : chaque administrateur reçoit l’e-mail une seule fois, même s’il gère plusieurs ministères.
        </Text>
      )}
      {value.mode === 'filter' && <FilterFields value={value} onChange={onChange} countries={countries.data ?? []} />}
      {value.mode === 'selection' && <OrganizationSearch value={value} onChange={onChange} />}
    </Stack>
  );
}

function FilterGroup({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <Stack gap={6}>
      <div>
        <Text size="sm" fw={600}>
          {label}
        </Text>
        {hint && (
          <Text size="xs" c="dimmed">
            {hint}
          </Text>
        )}
      </div>
      {children}
    </Stack>
  );
}

function FilterFields({ value, onChange, countries }: { value: Audience; onChange: (a: Audience) => void; countries: Country[] }) {
  return (
    <Stack gap="md">
      <FilterGroup label="Pays">
        <MultiSelect
          aria-label="Pays"
          placeholder={value.countries?.length ? 'Ajouter un pays…' : 'Tous les pays'}
          searchable
          clearable
          hidePickedOptions
          nothingFoundMessage="Aucun pays"
          data={countries.map((c) => ({ value: c.iso2, label: c.name }))}
          value={value.countries ?? []}
          onChange={(c) => onChange({ ...value, countries: c })}
        />
      </FilterGroup>
      <FilterGroup label="Statut de vérification" hint="Aucune puce choisie : tous les statuts.">
        <Chip.Group
          multiple
          value={value.verificationStatuses ?? []}
          onChange={(v) => onChange({ ...value, verificationStatuses: v as VerificationStatus[] })}
        >
          <Group gap={8}>
            {STATUS_OPTIONS.map((s) => (
              <Chip key={s.value} value={s.value} size="sm" variant="light">
                {s.label}
              </Chip>
            ))}
          </Group>
        </Chip.Group>
      </FilterGroup>
      <FilterGroup label="Activité" hint="Actif : au moins un message publié ces 90 derniers jours.">
        <Chip.Group
          value={value.activity ?? 'any'}
          onChange={(v) => onChange({ ...value, activity: v === 'any' ? undefined : (v as 'active' | 'inactive') })}
        >
          <Group gap={8}>
            <Chip value="any" size="sm" variant="light">
              Tous
            </Chip>
            <Chip value="active" size="sm" variant="light">
              Actifs
            </Chip>
            <Chip value="inactive" size="sm" variant="light">
              Inactifs
            </Chip>
          </Group>
        </Chip.Group>
      </FilterGroup>
    </Stack>
  );
}

function OrganizationSearch({ value, onChange }: { value: Audience; onChange: (a: Audience) => void }) {
  const [search, setSearch] = useState('');
  const [debounced] = useDebouncedValue(search, 250);
  // Les noms des ministères cochés restent affichés même quand la recherche change
  const [known, setKnown] = useState<Record<string, string>>({});
  const orgs = useQuery({
    queryKey: ['admin', 'organizations', 'picker', debounced],
    queryFn: () => api.get<Paginated<AdminOrganization>>('/admin/organizations', { limit: 50, sort: 'name', order: 'asc', search: debounced || undefined }),
    placeholderData: keepPreviousData,
  });
  const selected = value.organizationIds ?? [];
  const items = orgs.data?.items ?? [];

  const toggle = (o: AdminOrganization) => {
    const on = selected.includes(o.id);
    setKnown((k) => ({ ...k, [o.id]: labelOf(o) }));
    onChange({ ...value, organizationIds: on ? selected.filter((id) => id !== o.id) : [...selected, o.id] });
  };
  const remove = (id: string) => onChange({ ...value, organizationIds: selected.filter((s) => s !== id) });

  return (
    <Stack gap="sm">
      <TextInput
        aria-label="Rechercher un ministère"
        placeholder="Rechercher un ministère par nom ou sigle…"
        leftSection={<IconSearch size={16} />}
        rightSection={orgs.isFetching ? <Loader size={14} /> : search ? <CloseButton size="sm" aria-label="Effacer la recherche" onClick={() => setSearch('')} /> : null}
        value={search}
        onChange={(e) => setSearch(e.currentTarget.value)}
      />
      {selected.length > 0 && (
        <Group gap={6} role="list" aria-label="Ministères choisis">
          {selected.map((id) => (
            <Pill key={id} withRemoveButton onRemove={() => remove(id)} removeButtonProps={{ 'aria-label': `Retirer ${known[id] ?? 'ce ministère'}` }} role="listitem">
              {known[id] ?? '…'}
            </Pill>
          ))}
          <UnstyledButton onClick={() => onChange({ ...value, organizationIds: [] })} fz="xs" c="dimmed" td="underline">
            Tout retirer
          </UnstyledButton>
        </Group>
      )}
      <Box style={{ border: '1px solid var(--mantine-color-default-border)', borderRadius: 'var(--mantine-radius-md)' }}>
        <ScrollArea.Autosize mah={260} type="auto">
          {orgs.isLoading ? (
            <Stack p="sm" gap={8}>
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} h={26} />
              ))}
            </Stack>
          ) : orgs.isError ? (
            <Alert color="orange" variant="light" icon={<IconAlertCircle size={16} />} m="xs">
              La liste des ministères n’a pas pu être chargée. Réessayez dans un instant.
            </Alert>
          ) : items.length === 0 ? (
            <Text size="sm" c="dimmed" ta="center" p="lg">
              Aucun ministère ne correspond à « {debounced} ».
            </Text>
          ) : (
            <Stack gap={0} role="group" aria-label="Résultats de la recherche">
              {items.map((o) => (
                <Checkbox
                  key={o.id}
                  checked={selected.includes(o.id)}
                  onChange={() => toggle(o)}
                  p="xs"
                  px="sm"
                  styles={{ root: { borderBottom: '1px solid var(--mantine-color-default-border)' }, body: { alignItems: 'center' }, labelWrapper: { flex: 1, minWidth: 0 } }}
                  label={
                    <Group justify="space-between" wrap="nowrap" gap="xs">
                      <Text size="sm" truncate>
                        {labelOf(o)}
                      </Text>
                      <Text size="xs" c="dimmed" style={{ flexShrink: 0 }}>
                        {o.country.name}
                      </Text>
                    </Group>
                  }
                />
              ))}
            </Stack>
          )}
        </ScrollArea.Autosize>
      </Box>
      {orgs.data && orgs.data.total > items.length && (
        <Text size="xs" c="dimmed">
          {items.length} résultats affichés sur {orgs.data.total} : précisez la recherche pour en voir d’autres.
        </Text>
      )}
    </Stack>
  );
}

/** Grosse pastille du nombre réel de destinataires, avec quelques noms. */
export function RecipientsBadge({ summary, loading, error, needsSelection }: { summary?: AudienceSummary; loading: boolean; error: boolean; needsSelection: boolean }) {
  if (needsSelection) {
    return (
      <Alert color="gray" variant="light" icon={<IconUsers size={18} />}>
        Cochez au moins un ministère pour voir les administrateurs concernés.
      </Alert>
    );
  }
  if (error && !summary) {
    return (
      <Alert color="orange" variant="light" icon={<IconAlertCircle size={18} />}>
        Le nombre de destinataires n’a pas pu être calculé. Modifiez un critère ou réessayez dans un instant.
      </Alert>
    );
  }
  if (loading && !summary) return <Skeleton h={92} radius="lg" />;
  if (!summary) return null;
  const empty = summary.count === 0;
  const more = summary.count - summary.sample.length;
  return (
    <Box
      role="status"
      aria-live="polite"
      p="md"
      style={{
        borderRadius: 'var(--mantine-radius-lg)',
        background: empty ? 'var(--status-amber-bg)' : 'var(--mantine-color-blue-light)',
        transition: 'background 150ms ease',
      }}
    >
      <Group gap="md" wrap="nowrap" align="center">
        <ThemeIcon size={48} radius="xl" color={empty ? 'orange' : 'blue'} variant="filled">
          <IconUsers size={26} />
        </ThemeIcon>
        <div style={{ minWidth: 0, flex: 1 }}>
          <Group gap={8} align="baseline" wrap="wrap">
            <Text fw={700} fz={34} lh={1} c={empty ? 'orange.9' : 'blue.7'}>
              {summary.count}
            </Text>
            <Text fw={600} fz="lg" c={empty ? 'orange.9' : 'blue.7'}>
              {summary.count > 1 ? 'administrateurs' : 'administrateur'}
            </Text>
            {loading && <Loader size={14} />}
          </Group>
          <Text size="xs" c="dimmed" mt={4}>
            {empty
              ? 'Aucun administrateur à qui écrire avec ces critères.'
              : `${plural(summary.organizations, 'ministère concerné', 'ministères concernés')} · adresse vérifiée, sans doublon`}
          </Text>
        </div>
      </Group>
      {summary.sample.length > 0 && (
        <Group gap={6} mt="sm">
          {summary.sample.map((s) => (
            <Pill key={s.email} size="sm" title={s.email}>
              {s.name || s.email}
            </Pill>
          ))}
          {more > 0 && (
            <Text size="xs" c="dimmed">
              et {more} autre{more > 1 ? 's' : ''}
            </Text>
          )}
        </Group>
      )}
    </Box>
  );
}
