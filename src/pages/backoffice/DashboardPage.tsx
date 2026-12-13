import { AreaChart } from "@mantine/charts";
import {
  Alert,
  Anchor,
  Avatar,
  Button,
  Card,
  Divider,
  Grid,
  Group,
  Progress,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Text,
  ThemeIcon,
  Title,
} from "@mantine/core";
import {
  IconClockHour4,
  IconHeadphones,
  IconHeart,
  IconMessageCircle,
  IconMicrophone,
  IconPlus,
  IconProgressCheck,
  IconShare3,
  IconTrophy,
  IconUserCheck,
  IconUsersGroup,
} from "@tabler/icons-react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import { type ReactNode, useState } from "react";
import { Link } from "react-router";
import { api } from "@/api/client";
import type { Dashboard, RankedTeaching } from "@/api/types";
import { useAuth } from "@/auth/AuthContext";
import { ErrorState, LoadingState } from "@/components/LoadingState";
import { PageHeader } from "@/components/PageHeader";
import { SectionCard } from "@/components/SectionCard";
import { StatCard } from "@/components/StatCard";
import { StatusBadge } from "@/components/StatusBadge";
import { useOrg } from "@/layouts/OrgContext";
import { formatDuration, fullName } from "@/utils/format";
import {
  financialModeLabels,
  teachingStatusLabels,
  verificationLabels,
} from "@/utils/labels";

const greeting = () => (new Date().getHours() < 18 ? "Bonjour" : "Bonsoir");

export function DashboardPage() {
  const { org } = useOrg();
  const { user } = useAuth();
  const [days, setDays] = useState("30");
  const [topPeriod, setTopPeriod] = useState<"7" | "30">("7");
  const base = `/o/${org.id}`;

  const query = useQuery({
    queryKey: ["organizations", org.id, "dashboard", days],
    queryFn: () =>
      api.get<Dashboard>(`/organizations/${org.id}/dashboard`, { days }),
    placeholderData: keepPreviousData,
  });
  const d = query.data;
  const t = d?.teachings;
  const totalTeachings = t
    ? t.published + t.draft + t.pendingApproval + t.archived
    : 0;
  const pct = (n: number) =>
    totalTeachings ? Math.round((n * 100) / totalTeachings) : 0;

  const statusRows = t
    ? [
        { label: "Publiés", value: t.published, color: "green" },
        { label: "Brouillons", value: t.draft, color: "blue" },
        {
          label: "En attente de validation",
          value: t.pendingApproval,
          color: "orange",
        },
        { label: "Archivés", value: t.archived, color: "gray" },
      ]
    : [];

  return (
    <>
      <PageHeader
        title={`${greeting()}${user?.firstName ? `, ${user.firstName}` : ""}`}
        description={dayjs()
          .format("dddd D MMMM YYYY")
          .replace(/^./, (c) => c.toUpperCase())}
        actions={
          <Button
            component={Link}
            to={`${base}/teachings/new`}
            leftSection={<IconPlus size={18} />}
          >
            Nouvel enseignement
          </Button>
        }
      />

      {user && !user.firstName && (
        <Alert
          color="blue"
          variant="light"
          radius="lg"
          mb="lg"
          title="Complétez votre profil"
        >
          Votre nom s’affichera sur vos enseignements et dans les équipes.{" "}
          <Anchor component={Link} to={`${base}/profile`} fw={600}>
            Compléter mon profil
          </Anchor>
        </Alert>
      )}

      {query.isLoading ? (
        <LoadingState />
      ) : query.error || !d || !t ? (
        <ErrorState error={query.error} />
      ) : (
        <Stack gap="lg">
          <SimpleGrid cols={{ base: 1, xs: 2, lg: 4 }}>
            <StatCard
              label="Enseignements publiés"
              value={t.published}
              caption={`${t.draft} brouillon(s) · ${t.pendingApproval} en attente`}
              icon={IconMicrophone}
            />
            <StatCard
              label="Écoutes"
              value={d.listens.total}
              caption={`Sur les ${d.days} derniers jours`}
              icon={IconHeadphones}
            />
            <StatCard
              label="Temps d’écoute"
              value={formatDuration(d.listens.secondsListened)}
              caption="Cumulé sur la période"
              icon={IconClockHour4}
            />
            <StatCard
              label="Équipe"
              value={d.teamMembers}
              caption={`${d.activeBranches} branche(s) active(s)`}
              icon={IconUsersGroup}
            />
          </SimpleGrid>

          {d.engagement && (
            <SimpleGrid cols={{ base: 1, xs: 2, lg: 5 }}>
              <StatCard
                label="Auditeurs qualifiés"
                value={d.engagement.uniqueListeners}
                caption={`${d.engagement.qualifiedListens} écoute(s) d’au moins 25 % ou 10 min`}
                icon={IconUserCheck}
              />
              <StatCard
                label="J’aime"
                value={d.engagement.likes}
                caption={`Sur les ${d.days} derniers jours`}
                icon={IconHeart}
              />
              <StatCard
                label="Partages ouverts"
                value={d.engagement.openedShares}
                caption={`Sur ${d.engagement.shares} lien(s) partagé(s)`}
                icon={IconShare3}
              />
              <StatCard
                label="Commentaires"
                value={d.engagement.comments ?? 0}
                caption={`Sur les ${d.days} derniers jours`}
                icon={IconMessageCircle}
              />
              <StatCard
                label="Écoutés jusqu’au bout"
                value={
                  d.engagement.completionRate === null
                    ? "—"
                    : `${Math.round(d.engagement.completionRate * 100)} %`
                }
                caption={`${d.engagement.completedPlays} sur ${d.engagement.startedPlays} écoute(s) suivie(s)`}
                icon={IconProgressCheck}
              />
            </SimpleGrid>
          )}

          {d.topTeachings7d && (
            <Card>
              <Group justify="space-between" align="flex-start" mb="md">
                <div>
                  <Title order={4}>Top des enseignements</Title>
                  <Text size="sm" c="dimmed">
                    Score = auditeurs qualifiés + 3 × J’aime + 5 × partages
                    ouverts. L’équipe de l’église n’est pas comptée.
                  </Text>
                </div>
                <SegmentedControl
                  size="xs"
                  value={topPeriod}
                  onChange={(v) => setTopPeriod(v as "7" | "30")}
                  data={[
                    { value: "7", label: "7 j" },
                    { value: "30", label: "30 j" },
                  ]}
                />
              </Group>
              <TopList
                base={base}
                items={
                  topPeriod === "7" ? d.topTeachings7d : d.topTeachings30d
                }
              />
            </Card>
          )}

          <Grid gap="md">
            <Grid.Col span={{ base: 12, lg: 8 }}>
              <Card h="100%">
                <Group justify="space-between" align="flex-start" mb="md">
                  <div>
                    <Title order={4}>Activité</Title>
                    <Text size="sm" c="dimmed">
                      Écoutes de vos enseignements par jour.
                    </Text>
                  </div>
                  <SegmentedControl
                    size="xs"
                    value={days}
                    onChange={setDays}
                    data={[
                      { value: "7", label: "7 j" },
                      { value: "30", label: "30 j" },
                      { value: "90", label: "90 j" },
                    ]}
                  />
                </Group>
                <AreaChart
                  h={260}
                  data={d.listens.perDay.map((p) => ({
                    day: dayjs(p.day).format("DD MMM"),
                    Écoutes: p.listens,
                  }))}
                  dataKey="day"
                  series={[{ name: "Écoutes", color: "blue.6" }]}
                  curveType="monotone"
                  withDots={false}
                  gridAxis="x"
                strokeDasharray="0"
                gridColor="#ececf0"
                  strokeWidth={2.5}
                  fillOpacity={0.15}
                  tickLine="none"
                  yAxisProps={{ allowDecimals: false, width: 30 }}
                  xAxisProps={{ minTickGap: 24 }}
                />
              </Card>
            </Grid.Col>

            <Grid.Col span={{ base: 12, lg: 4 }}>
              <SectionCard
                h="100%"
                title="Enseignements"
                description="Tous statuts confondus."
              >
                <Group gap={6} align="baseline" mb="md">
                  <Text fz={30} fw={700} style={{ letterSpacing: "-0.02em" }}>
                    {pct(t.published)} %
                  </Text>
                  <Text size="sm" c="dimmed">
                    publiés
                  </Text>
                </Group>
                <Divider mb="sm" color="var(--app-border)" />
                <Stack gap="md">
                  {statusRows.map((r) => (
                    <div key={r.label}>
                      <Group justify="space-between" mb={6}>
                        <Text size="sm">{r.label}</Text>
                        <Text size="sm">
                          <b>{r.value}</b>{" "}
                          <Text span c="dimmed" size="sm">
                            {pct(r.value)} %
                          </Text>
                        </Text>
                      </Group>
                      <Progress
                        value={pct(r.value)}
                        color={r.color}
                        size={6}
                        radius="xl"
                        bg="#ebebf0"
                      />
                    </div>
                  ))}
                </Stack>
              </SectionCard>
            </Grid.Col>
          </Grid>

          <SimpleGrid cols={{ base: 1, md: 2, lg: 3 }}>
            <SectionCard
              title="Les plus écoutés"
              description={`Sur les ${d.days} derniers jours`}
              action={{ label: "Tout voir", to: `${base}/teachings` }}
            >
              {d.topTeachings.length === 0 ? (
                <EmptyHint
                  icon={IconHeadphones}
                  text="Aucune écoute sur la période."
                />
              ) : (
                <Stack gap={0}>
                  {d.topTeachings.map((tt, i) => (
                    <Group
                      key={tt.id}
                      justify="space-between"
                      py={10}
                      wrap="nowrap"
                      style={{
                        borderTop: i
                          ? "1px solid var(--app-border)"
                          : undefined,
                      }}
                    >
                      <Anchor
                        component={Link}
                        to={`${base}/teachings/${tt.id}`}
                        c="dark"
                        fw={500}
                        size="sm"
                        truncate
                      >
                        {tt.title}
                      </Anchor>
                      <Text
                        size="sm"
                        c="dimmed"
                        style={{ whiteSpace: "nowrap" }}
                      >
                        {tt.listens} écoute(s)
                      </Text>
                    </Group>
                  ))}
                </Stack>
              )}
            </SectionCard>

            <SectionCard
              title="Dernières modifications"
              action={{ label: "Tout voir", to: `${base}/teachings` }}
            >
              {d.recentTeachings.length === 0 ? (
                <EmptyHint
                  icon={IconMicrophone}
                  text="Aucun enseignement pour le moment."
                  link={{
                    label: "Créer un enseignement",
                    to: `${base}/teachings/new`,
                  }}
                />
              ) : (
                <Stack gap={0}>
                  {d.recentTeachings.map((rt, i) => (
                    <Group
                      key={rt.id}
                      justify="space-between"
                      py={10}
                      wrap="nowrap"
                      style={{
                        borderTop: i
                          ? "1px solid var(--app-border)"
                          : undefined,
                      }}
                    >
                      <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
                        <Avatar
                          radius="xl"
                          color="gray"
                          variant="filled"
                          size={36}
                        >
                          {fullName(rt.preacher).slice(0, 1).toUpperCase()}
                        </Avatar>
                        <div style={{ minWidth: 0 }}>
                          <Anchor
                            component={Link}
                            to={`${base}/teachings/${rt.id}`}
                            c="dark"
                            fw={600}
                            size="sm"
                            truncate
                            display="block"
                          >
                            {rt.title}
                          </Anchor>
                          <Text size="xs" c="dimmed" truncate>
                            {fullName(rt.preacher)} · {rt.branch.name} ·{" "}
                            {dayjs(rt.updatedAt).format("D MMM")}
                          </Text>
                        </div>
                      </Group>
                      <StatusBadge value={teachingStatusLabels[rt.status]} />
                    </Group>
                  ))}
                </Stack>
              )}
            </SectionCard>

            <SectionCard
              title="Mon ministère"
              description={org.country.name}
              action={
                org.isOrgAdmin
                  ? { label: "Gérer", to: `${base}/settings` }
                  : undefined
              }
            >
              <Stack gap="sm">
                <Row label="Statut">
                  <StatusBadge
                    value={verificationLabels[org.verificationStatus]}
                    dot
                  />
                </Row>
                <Row label="Branches actives">{d.activeBranches}</Row>
                <Row label="Validation des contenus">
                  {org.requireContentApproval ? "Activée" : "Désactivée"}
                </Row>
                <Row label="Semences">
                  {financialModeLabels[org.financialMode].split(" :")[0]}
                </Row>
              </Stack>
            </SectionCard>
          </SimpleGrid>
        </Stack>
      )}
    </>
  );
}

function TopList({ base, items }: { base: string; items: RankedTeaching[] }) {
  if (items.length === 0) {
    return (
      <EmptyHint
        icon={IconTrophy}
        text="Pas encore d’auditeurs qualifiés, de J’aime ni de partages sur la période."
      />
    );
  }
  return (
    <Stack gap={0}>
      {items.map((it, i) => (
        <Group
          key={it.id}
          justify="space-between"
          py={10}
          wrap="nowrap"
          style={{ borderTop: i ? "1px solid var(--app-border)" : undefined }}
        >
          <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
            <Text fw={700} c="dimmed" w={22} ta="right">
              {i + 1}
            </Text>
            <Anchor
              component={Link}
              to={`${base}/teachings/${it.id}`}
              c="dark"
              fw={500}
              size="sm"
              truncate
            >
              {it.title}
            </Anchor>
          </Group>
          <Text size="sm" c="dimmed" style={{ whiteSpace: "nowrap" }}>
            {it.listeners} auditeur(s) · {it.likes} J’aime · {it.openedShares}{" "}
            partage(s) ·{" "}
            <Text span fw={600} c="dark" size="sm">
              {it.score} pts
            </Text>
          </Text>
        </Group>
      ))}
    </Stack>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Group justify="space-between" wrap="nowrap">
      <Text size="sm" c="dimmed">
        {label}
      </Text>
      <Text size="sm" fw={500} component="div">
        {children}
      </Text>
    </Group>
  );
}

function EmptyHint({
  icon: IconCmp,
  text,
  link,
}: {
  icon: typeof IconHeadphones;
  text: string;
  link?: { label: string; to: string };
}) {
  return (
    <Stack align="center" gap={6} py="lg">
      <ThemeIcon size={44} radius="md" variant="light" color="gray">
        <IconCmp size={24} stroke={1.5} />
      </ThemeIcon>
      <Text size="sm" c="dimmed">
        {text}
      </Text>
      {link && (
        <Anchor component={Link} to={link.to} size="sm" fw={500}>
          {link.label}
        </Anchor>
      )}
    </Stack>
  );
}
