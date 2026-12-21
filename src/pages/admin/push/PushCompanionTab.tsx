import {
  Alert,
  Badge,
  Card,
  Group,
  SegmentedControl,
  Skeleton,
  Table,
  Text,
} from "@mantine/core";
import { useState } from "react";
import { type CompanionTypeStat, useCompanionStats } from "@/api/push";

const LABELS: Record<
  CompanionTypeStat["type"],
  { name: string; hint: string }
> = {
  popular: {
    name: "Populaire chez vous",
    hint: "Le message le plus écouté de la semaine dans une église suivie",
  },
  testimony: {
    name: "Témoignages",
    hint: "Nouveaux témoignages sur un message écouté jusqu’au bout",
  },
  resume: {
    name: "Reprendre l’écoute",
    hint: "Un message commencé il y a 1 à 7 jours et pas fini",
  },
  needs: {
    name: "Pour ce que vous vivez",
    hint: "Un message du thème d’un besoin choisi (le besoin reste sur le téléphone)",
  },
};

const number = (n: number) => n.toLocaleString("fr-FR");
const percent = (r: number | null) =>
  r === null ? "—" : `${Math.round(r * 100)} %`;

/**
 * Suggestions automatiques (notifications d’accompagnement) : sans action du Super Admin. Le
 * tableau sert à savoir quels types plaisent avant d’en ajouter ou d’en retirer.
 */
export function PushCompanionTab() {
  const [days, setDays] = useState("30");
  const { data, isLoading, isError } = useCompanionStats(Number(days));

  return (
    <Card withBorder radius="md" padding="lg">
      <Group justify="space-between" mb="md" wrap="wrap">
        <div>
          <Text fw={600}>Suggestions automatiques</Text>
          <Text size="sm" c="dimmed">
            Au plus une par jour et par fidèle, entre 7 h et 20 h. Les types les
            plus ouverts par chaque fidèle lui reviennent plus souvent.
          </Text>
        </div>
        <SegmentedControl
          size="xs"
          value={days}
          onChange={setDays}
          data={[
            { value: "7", label: "7 jours" },
            { value: "30", label: "30 jours" },
            { value: "90", label: "90 jours" },
          ]}
        />
      </Group>
      {isError && (
        <Alert color="red" variant="light">
          Statistiques indisponibles pour l’instant.
        </Alert>
      )}
      {isLoading && <Skeleton height={180} />}
      {data && (
        <Table verticalSpacing="sm" highlightOnHover>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Type</Table.Th>
              <Table.Th>Envoyé par</Table.Th>
              <Table.Th ta="right">Envoyées</Table.Th>
              <Table.Th ta="right">Ouvertes</Table.Th>
              <Table.Th ta="right">Taux d’ouverture</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {data.types.map((t) => (
              <Table.Tr key={t.type}>
                <Table.Td>
                  <Text size="sm" fw={500}>
                    {LABELS[t.type]?.name ?? t.type}
                  </Text>
                  <Text size="xs" c="dimmed">
                    {LABELS[t.type]?.hint}
                  </Text>
                </Table.Td>
                <Table.Td>
                  <Badge
                    variant="light"
                    color={t.source === "server" ? "grape" : "blue"}
                    size="sm"
                  >
                    {t.source === "server" ? "Serveur" : "App"}
                  </Badge>
                </Table.Td>
                <Table.Td ta="right">{number(t.sent)}</Table.Td>
                <Table.Td ta="right">{number(t.opened)}</Table.Td>
                <Table.Td ta="right" fw={600}>
                  {percent(t.rate)}
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}
      <Text size="xs" c="dimmed" mt="md">
        Serveur : fidèles connectés, chaque ouverture comptée une fois. App :
        compteurs anonymes envoyés par les téléphones (aussi sans compte), sans
        contenu ni besoin ; ils arrivent quand l’app est ouverte, donc avec
        quelques jours de retard pour certains téléphones.
      </Text>
    </Card>
  );
}
