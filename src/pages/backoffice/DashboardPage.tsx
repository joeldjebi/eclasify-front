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
  IconPray,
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
import { useMyOrganizations } from "@/api/hooks";
import { usePrayerSummary } from "@/api/prayer";
import { useAuth } from "@/auth/AuthContext";
import { ErrorState, LoadingState } from "@/components/LoadingState";
import { PageHeader } from "@/components/PageHeader";
import { SectionCard } from "@/components/SectionCard";
import { StatCard } from "@/components/StatCard";
import { StatusBadge } from "@/components/StatusBadge";
import { useOrg } from "@/layouts/OrgContext";
import { useT } from "@/i18n";
import { formatDuration, formatNumber, formatPercent, fullName } from "@/utils/format";
import {
  financialModeLabels,
  teachingStatusLabels,
  verificationLabels,
} from "@/utils/labels";

const greetingKey = () =>
  new Date().getHours() < 18 ? "dashboard.goodMorning" : "dashboard.goodEvening";

export function DashboardPage() {
  const { org } = useOrg();
  const { user } = useAuth();
  const { t, lang } = useT();
  const [days, setDays] = useState("30");
  const [topPeriod, setTopPeriod] = useState<"7" | "30">("7");
  const base = `/o/${org.id}`;

  const query = useQuery({
    queryKey: ["organizations", org.id, "dashboard", days],
    queryFn: () =>
      api.get<Dashboard>(`/organizations/${org.id}/dashboard`, { days }),
    placeholderData: keepPreviousData,
  });
  const mine = useMyOrganizations();
  const canPray = Boolean(
    mine.data?.find((m) => m.id === org.id)?.roles.some((r) => r.role === "ORG_ADMIN" || r.role === "BRANCH_ADMIN"),
  );
  const prayers = usePrayerSummary(org.id, canPray);
  const d = query.data;
  const tc = d?.teachings;
  const totalTeachings = tc
    ? tc.published + tc.draft + tc.pendingApproval + tc.archived
    : 0;
  const pct = (n: number) =>
    totalTeachings ? Math.round((n * 100) / totalTeachings) : 0;

  const statusRows = tc
    ? [
        { label: t("dashboard.statusPublished"), value: tc.published, color: "green" },
        { label: t("dashboard.statusDrafts"), value: tc.draft, color: "blue" },
        {
          label: t("dashboard.statusPending"),
          value: tc.pendingApproval,
          color: "orange",
        },
        { label: t("dashboard.statusArchived"), value: tc.archived, color: "gray" },
      ]
    : [];
  const lastDays = d ? t("dashboard.lastDays", { count: d.days }) : "";

  return (
    <>
      <PageHeader
        title={`${t(greetingKey())}${user?.firstName ? `, ${user.firstName}` : ""}`}
        description={dayjs()
          .format(lang === "en" ? "dddd, MMMM D, YYYY" : "dddd D MMMM YYYY")
          .replace(/^./, (c) => c.toUpperCase())}
        actions={
          <Button
            component={Link}
            to={`${base}/teachings/new`}
            leftSection={<IconPlus size={18} />}
          >
            {t("dashboard.newTeaching")}
          </Button>
        }
      />

      {user && !user.firstName && (
        <Alert
          color="blue"
          variant="light"
          radius="lg"
          mb="lg"
          title={t("dashboard.profileTitle")}
        >
          {t("dashboard.profileText")}{" "}
          <Anchor component={Link} to={`${base}/profile`} fw={600}>
            {t("dashboard.profileLink")}
          </Anchor>
        </Alert>
      )}

      {canPray && prayers.data && (
        <Group gap="xs" mb="lg" wrap="nowrap">
          <IconPray size={18} color="var(--app-text-secondary)" />
          <Text size="sm" c="dimmed">
            {t("prayers.dashboard.week", { count: prayers.data.weekReceived, received: prayers.data.weekReceived, prayed: prayers.data.weekPrayed })}{" "}
            <Anchor component={Link} to={`${base}/prayers`} size="sm">
              {t("prayers.dashboard.open")}
            </Anchor>
          </Text>
        </Group>
      )}

      {query.isLoading ? (
        <LoadingState />
      ) : query.error || !d || !tc ? (
        <ErrorState error={query.error} />
      ) : (
        <Stack gap="lg">
          <SimpleGrid cols={{ base: 1, xs: 2, lg: 4 }}>
            <StatCard
              label={t("dashboard.publishedTeachings")}
              value={tc.published}
              caption={`${t("dashboard.drafts", { count: tc.draft })} · ${t("dashboard.pending", { count: tc.pendingApproval })}`}
              icon={IconMicrophone}
            />
            <StatCard
              label={t("dashboard.listens")}
              value={d.listens.total}
              caption={lastDays}
              icon={IconHeadphones}
            />
            <StatCard
              label={t("dashboard.listeningTime")}
              value={formatDuration(d.listens.secondsListened)}
              caption={t("dashboard.cumulative")}
              icon={IconClockHour4}
            />
            <StatCard
              label={t("dashboard.team")}
              value={d.teamMembers}
              caption={t("dashboard.activeBranchesCount", { count: d.activeBranches })}
              icon={IconUsersGroup}
            />
          </SimpleGrid>

          {d.engagement && (
            <SimpleGrid cols={{ base: 1, xs: 2, lg: 5 }}>
              <StatCard
                label={t("dashboard.qualifiedListeners")}
                value={d.engagement.uniqueListeners}
                caption={t("dashboard.qualifiedListens", { count: d.engagement.qualifiedListens })}
                icon={IconUserCheck}
              />
              <StatCard
                label={t("dashboard.likes")}
                value={d.engagement.likes}
                caption={lastDays}
                icon={IconHeart}
              />
              <StatCard
                label={t("dashboard.openedShares")}
                value={d.engagement.openedShares}
                caption={t("dashboard.sharedLinks", { count: d.engagement.shares })}
                icon={IconShare3}
              />
              <StatCard
                label={t("dashboard.comments")}
                value={d.engagement.comments ?? 0}
                caption={lastDays}
                icon={IconMessageCircle}
              />
              <StatCard
                label={t("dashboard.completed")}
                value={formatPercent(d.engagement.completionRate)}
                caption={t("dashboard.completedCaption", {
                  completed: formatNumber(d.engagement.completedPlays),
                  count: d.engagement.startedPlays,
                })}
                icon={IconProgressCheck}
              />
            </SimpleGrid>
          )}

          {d.topTeachings7d && (
            <Card>
              <Group justify="space-between" align="flex-start" mb="md">
                <div>
                  <Title order={4}>{t("dashboard.topTitle")}</Title>
                  <Text size="sm" c="dimmed">
                    {t("dashboard.topScore")}
                  </Text>
                </div>
                <SegmentedControl
                  size="xs"
                  value={topPeriod}
                  onChange={(v) => setTopPeriod(v as "7" | "30")}
                  data={[
                    { value: "7", label: t("dashboard.daysShort", { n: 7 }) },
                    { value: "30", label: t("dashboard.daysShort", { n: 30 }) },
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
                    <Title order={4}>{t("dashboard.activityTitle")}</Title>
                    <Text size="sm" c="dimmed">
                      {t("dashboard.activityText")}
                    </Text>
                  </div>
                  <SegmentedControl
                    size="xs"
                    value={days}
                    onChange={setDays}
                    data={[
                      { value: "7", label: t("dashboard.daysShort", { n: 7 }) },
                      { value: "30", label: t("dashboard.daysShort", { n: 30 }) },
                      { value: "90", label: t("dashboard.daysShort", { n: 90 }) },
                    ]}
                  />
                </Group>
                <AreaChart
                  h={260}
                  data={d.listens.perDay.map((p) => ({
                    day: dayjs(p.day).format(lang === "en" ? "MMM D" : "DD MMM"),
                    listens: p.listens,
                  }))}
                  dataKey="day"
                  series={[{ name: "listens", label: t("dashboard.listens"), color: "blue.6" }]}
                  valueFormatter={(v) => formatNumber(v)}
                  curveType="monotone"
                  withDots={false}
                  gridAxis="x"
                  strokeDasharray="0"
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
                title={t("dashboard.teachingsTitle")}
                description={t("dashboard.allStatuses")}
              >
                <Group gap={6} align="baseline" mb="md">
                  <Text fz={30} fw={700} style={{ letterSpacing: "-0.02em" }}>
                    {formatPercent(pct(tc.published) / 100)}
                  </Text>
                  <Text size="sm" c="dimmed">
                    {t("dashboard.publishedLower")}
                  </Text>
                </Group>
                <Divider mb="sm" color="var(--app-border)" />
                <Stack gap="md">
                  {statusRows.map((r) => (
                    <div key={r.label}>
                      <Group justify="space-between" mb={6}>
                        <Text size="sm">{r.label}</Text>
                        <Text size="sm">
                          <b>{formatNumber(r.value)}</b>{" "}
                          <Text span c="dimmed" size="sm">
                            {formatPercent(pct(r.value) / 100)}
                          </Text>
                        </Text>
                      </Group>
                      <Progress
                        value={pct(r.value)}
                        color={r.color}
                        size={6}
                        radius="xl"
                        bg="var(--app-surface-2)"
                      />
                    </div>
                  ))}
                </Stack>
              </SectionCard>
            </Grid.Col>
          </Grid>

          <SimpleGrid cols={{ base: 1, md: 2, lg: 3 }}>
            <SectionCard
              title={t("dashboard.mostListened")}
              description={lastDays}
              action={{ label: t("common.seeAll"), to: `${base}/teachings` }}
            >
              {d.topTeachings.length === 0 ? (
                <EmptyHint
                  icon={IconHeadphones}
                  text={t("dashboard.noListens")}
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
                        {t("dashboard.listensCount", { count: tt.listens })}
                      </Text>
                    </Group>
                  ))}
                </Stack>
              )}
            </SectionCard>

            <SectionCard
              title={t("dashboard.recentChanges")}
              action={{ label: t("common.seeAll"), to: `${base}/teachings` }}
            >
              {d.recentTeachings.length === 0 ? (
                <EmptyHint
                  icon={IconMicrophone}
                  text={t("dashboard.noTeachings")}
                  link={{
                    label: t("dashboard.createTeaching"),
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
                            {dayjs(rt.updatedAt).format(lang === "en" ? "MMM D" : "D MMM")}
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
              title={t("dashboard.myMinistry")}
              description={org.country.name}
              action={
                org.isOrgAdmin
                  ? { label: t("dashboard.manage"), to: `${base}/settings` }
                  : undefined
              }
            >
              <Stack gap="sm">
                <Row label={t("dashboard.status")}>
                  <StatusBadge
                    value={verificationLabels[org.verificationStatus]}
                    dot
                  />
                </Row>
                <Row label={t("dashboard.activeBranches")}>{formatNumber(d.activeBranches)}</Row>
                <Row label={t("dashboard.contentApproval")}>
                  {org.requireContentApproval ? t("dashboard.enabled") : t("dashboard.disabled")}
                </Row>
                <Row label={t("dashboard.seeds")}>
                  {financialModeLabels[org.financialMode].split(":")[0].trim()}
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
  const { t } = useT();
  if (items.length === 0) {
    return (
      <EmptyHint
        icon={IconTrophy}
        text={t("dashboard.topEmpty")}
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
            {t("dashboard.listenersCount", { count: it.listeners })} ·{" "}
            {t("dashboard.likesCount", { count: it.likes })} ·{" "}
            {t("dashboard.sharesCount", { count: it.openedShares })} ·{" "}
            <Text span fw={600} c="dark" size="sm">
              {t("dashboard.points", { count: it.score })}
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
