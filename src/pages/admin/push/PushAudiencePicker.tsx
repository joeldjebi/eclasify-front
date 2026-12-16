import {
  Box,
  Chip,
  CloseButton,
  Group,
  Loader,
  MultiSelect,
  NumberInput,
  Pill,
  SegmentedControl,
  Select,
  Stack,
  Text,
  TextInput,
  UnstyledButton,
} from "@mantine/core";
import { useDebouncedValue } from "@mantine/hooks";
import { IconSearch } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { AdminUser } from "@/api/admin";
import { api } from "@/api/client";
import type { PushAudience, PushAudienceMode, PushPlatform } from "@/api/push";
import type { AdminOrganization, Country, Paginated } from "@/api/types";
import { fullName } from "@/utils/format";

const userLabel = (
  u: Pick<AdminUser, "firstName" | "lastName" | "email" | "phone">,
) => fullName(u) || u.email || u.phone || "Sans nom";

/** Sélection multiple de fidèles : recherche par nom, téléphone ou e-mail. */
function UserSearch({
  value,
  onChange,
}: {
  value: string[];
  onChange: (ids: string[]) => void;
}) {
  const [search, setSearch] = useState("");
  const [q] = useDebouncedValue(search.trim(), 300);
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const results = useQuery({
    queryKey: ["admin", "push", "user-search", q],
    queryFn: () =>
      api.get<Paginated<AdminUser>>("/admin/users", { search: q, limit: 8 }),
    enabled: q.length >= 2,
  });
  const toggle = (u: AdminUser) => {
    if (value.includes(u.id)) onChange(value.filter((id) => id !== u.id));
    else {
      setChosen((c) => ({ ...c, [u.id]: userLabel(u) }));
      onChange([...value, u.id]);
    }
  };
  return (
    <Stack gap="xs">
      <TextInput
        label="Rechercher un fidèle"
        placeholder="Nom, téléphone ou e-mail"
        leftSection={<IconSearch size={16} />}
        rightSection={results.isFetching ? <Loader size="xs" /> : undefined}
        value={search}
        onChange={(e) => setSearch(e.currentTarget.value)}
      />
      {q.length >= 2 && results.data && (
        <Stack
          gap={0}
          role="listbox"
          aria-label="Résultats"
          style={{
            border: "1px solid var(--mantine-color-default-border)",
            borderRadius: 8,
          }}
        >
          {results.data.items.length === 0 && (
            <Text size="sm" c="dimmed" p="sm">
              Aucun fidèle trouvé.
            </Text>
          )}
          {results.data.items.map((u) => (
            <UnstyledButton
              key={u.id}
              role="option"
              aria-selected={value.includes(u.id)}
              onClick={() => toggle(u)}
              px="sm"
              py={6}
              style={{
                background: value.includes(u.id)
                  ? "var(--mantine-primary-color-light)"
                  : undefined,
              }}
            >
              <Text size="sm" fw={500}>
                {userLabel(u)}
              </Text>
              <Text size="xs" c="dimmed">
                {[u.email, u.phone].filter(Boolean).join(" · ")}
              </Text>
            </UnstyledButton>
          ))}
        </Stack>
      )}
      {value.length > 0 && (
        <Group gap={6}>
          {value.map((id) => (
            <Pill
              key={id}
              withRemoveButton
              onRemove={() => onChange(value.filter((x) => x !== id))}
            >
              {chosen[id] ?? "Fidèle"}
            </Pill>
          ))}
          <CloseButton
            size="sm"
            aria-label="Tout retirer"
            onClick={() => onChange([])}
          />
        </Group>
      )}
    </Stack>
  );
}

/** Choix des fidèles : tous, un groupe (critères combinés) ou quelques personnes. */
export function PushAudiencePicker({
  value,
  onChange,
}: {
  value: PushAudience;
  onChange: (a: PushAudience) => void;
}) {
  const countries = useQuery({
    queryKey: ["admin", "countries"],
    queryFn: () => api.get<Country[]>("/admin/countries"),
    staleTime: 5 * 60_000,
  });
  const cities = useQuery({
    queryKey: ["admin", "push", "cities"],
    queryFn: () => api.get<string[]>("/admin/push/cities"),
    staleTime: 5 * 60_000,
  });
  const orgs = useQuery({
    queryKey: ["admin", "push", "orgs"],
    queryFn: () =>
      api.get<Paginated<AdminOrganization>>("/admin/organizations", {
        limit: 100,
        sort: "name",
        order: "asc",
      }),
    staleTime: 5 * 60_000,
  });
  const set = (p: Partial<PushAudience>) => onChange({ ...value, ...p });
  const activityOn = Boolean(value.activity);
  return (
    <Stack gap="md">
      <SegmentedControl
        fullWidth
        aria-label="Mode de choix des destinataires"
        value={value.mode}
        onChange={(m) => onChange({ mode: m as PushAudienceMode })}
        data={[
          { value: "all", label: "Tous les fidèles" },
          { value: "group", label: "Un groupe" },
          { value: "users", label: "Fidèles choisis" },
        ]}
      />
      {value.mode === "group" && (
        <Stack gap="sm">
          <Text size="xs" c="dimmed">
            Les critères se combinent : un fidèle doit tous les remplir.
          </Text>
          <MultiSelect
            label="Pays"
            placeholder="Tous les pays"
            searchable
            clearable
            value={value.countries ?? []}
            onChange={(v) => set({ countries: v })}
            data={(countries.data ?? []).map((c) => ({
              value: c.iso2,
              label: c.name,
            }))}
          />
          <MultiSelect
            label="Ville de l’église suivie"
            placeholder="Toutes les villes"
            searchable
            clearable
            value={value.cities ?? []}
            onChange={(v) => set({ cities: v })}
            data={cities.data ?? []}
          />
          <MultiSelect
            label="Abonnés de ces ministères (et de leurs églises)"
            placeholder="Aucun filtre"
            searchable
            clearable
            value={value.organizationIds ?? []}
            onChange={(v) => set({ organizationIds: v })}
            data={(orgs.data?.items ?? []).map((o) => ({
              value: o.id,
              label: o.acronym ? `${o.acronym} — ${o.name}` : o.name,
            }))}
          />
          <Box>
            <Text size="sm" fw={500} mb={4}>
              Plateforme
            </Text>
            <Chip.Group
              multiple
              value={value.platforms ?? []}
              onChange={(v) => set({ platforms: v as PushPlatform[] })}
            >
              <Group gap="xs">
                <Chip value="IOS">iOS</Chip>
                <Chip value="ANDROID">Android</Chip>
              </Group>
            </Chip.Group>
          </Box>
          <Group align="flex-end" gap="sm" wrap="wrap">
            <Select
              label="Activité"
              w={200}
              value={value.activity?.state ?? "any"}
              allowDeselect={false}
              onChange={(v) =>
                set({
                  activity:
                    v === "any" || !v
                      ? undefined
                      : {
                          state: v as "active" | "inactive",
                          days: value.activity?.days ?? 30,
                        },
                })
              }
              data={[
                { value: "any", label: "Peu importe" },
                { value: "active", label: "Actifs depuis" },
                { value: "inactive", label: "Inactifs depuis" },
              ]}
            />
            {activityOn && (
              <NumberInput
                aria-label="Nombre de jours"
                w={110}
                min={1}
                max={730}
                suffix=" jours"
                value={value.activity!.days}
                onChange={(n) =>
                  set({
                    activity: {
                      state: value.activity!.state,
                      days: Math.max(1, Number(n) || 30),
                    },
                  })
                }
              />
            )}
          </Group>
        </Stack>
      )}
      {value.mode === "users" && (
        <UserSearch
          value={value.userIds ?? []}
          onChange={(ids) => set({ userIds: ids })}
        />
      )}
    </Stack>
  );
}
