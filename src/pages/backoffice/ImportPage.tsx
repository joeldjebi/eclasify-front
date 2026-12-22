import {
  ActionIcon,
  Alert,
  Anchor,
  Badge,
  Button,
  Card,
  Checkbox,
  Code,
  Collapse,
  CopyButton,
  FileButton,
  Group,
  Image,
  Menu,
  Progress,
  Stack,
  Switch,
  Table,
  Tabs,
  Text,
  TextInput,
  Textarea,
  ThemeIcon,
  Title,
  Tooltip,
} from "@mantine/core";
import { modals } from "@mantine/modals";
import {
  IconAlertTriangle,
  IconCheck,
  IconChevronDown,
  IconChevronUp,
  IconCloudDownload,
  IconCopy,
  IconDots,
  IconFileSpreadsheet,
  IconLink,
  IconMicrophone2,
  IconPlayerPause,
  IconPlayerPlay,
  IconRefresh,
  IconShieldCheck,
  IconTrash,
} from "@tabler/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import type { ContentLanguage } from "@/api/types";
import { type FeedPreview, type ImportSource, importsApi } from "@/api/imports";
import { BranchPicker } from "@/components/BranchPicker";
import { ContentLanguageField } from "@/components/ContentLanguageField";
import { PageHeader } from "@/components/PageHeader";
import { useSelectedBranch } from "@/components/useSelectedBranch";
import { useT } from "@/i18n";
import { useOrg } from "@/layouts/OrgContext";
import { formatDate, formatDateTime } from "@/utils/format";
import { notifyError, notifySuccess } from "@/utils/notify";
import { parseLinkRows } from "./imports/linkRows";

/**
 * Importer des enseignements existants sans rien développer : un podcast (lien RSS, propriété
 * prouvée par un code, nouveaux épisodes synchronisés) ou une liste de liens (Excel, CSV, Google
 * Drive, Dropbox). Chaque message devient un brouillon à relire puis publier.
 */
export function ImportPage() {
  const { t } = useT();
  const { branchId, select } = useSelectedBranch();
  const queryClient = useQueryClient();
  const sources = useQuery({
    queryKey: ["imports", branchId],
    queryFn: () => importsApi.list(branchId!),
    enabled: Boolean(branchId),
    // Rafraîchi tant qu'un import est en cours
    refetchInterval: (q) =>
      q.state.data?.some((s) => s.counts.pending > 0) ? 5000 : false,
  });
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ["imports", branchId] });

  return (
    <div style={{ maxWidth: 1000 }}>
      <PageHeader
        title={t("imports.title")}
        description={t("imports.description")}
      />
      <Group mb="lg">
        <BranchPicker value={branchId} onChange={select} />
      </Group>
      {branchId && (
        <Card withBorder radius="lg" padding="lg" mb="xl">
          <Tabs defaultValue="feed" keepMounted={false}>
            <Tabs.List mb="lg">
              <Tabs.Tab
                value="feed"
                leftSection={<IconMicrophone2 size={16} />}
              >
                {t("imports.tabFeed")}
              </Tabs.Tab>
              <Tabs.Tab
                value="links"
                leftSection={<IconFileSpreadsheet size={16} />}
              >
                {t("imports.tabLinks")}
              </Tabs.Tab>
            </Tabs.List>
            <Tabs.Panel value="feed">
              <FeedForm branchId={branchId} onDone={refresh} />
            </Tabs.Panel>
            <Tabs.Panel value="links">
              <LinksForm branchId={branchId} onDone={refresh} />
            </Tabs.Panel>
          </Tabs>
        </Card>
      )}

      {Boolean(sources.data?.length) && (
        <>
          <Title order={3} mb="sm">
            {t("imports.listTitle")}
          </Title>
          <Stack gap="sm">
            {sources.data!.map((s) => (
              <SourceCard key={s.id} source={s} onChange={refresh} />
            ))}
          </Stack>
        </>
      )}
    </div>
  );
}

// ── Podcast ──

function FeedForm({
  branchId,
  onDone,
}: {
  branchId: string;
  onDone: () => void;
}) {
  const { t } = useT();
  const [url, setUrl] = useState("");
  const [language, setLanguage] = useState<ContentLanguage>("fr");
  const [added, setAdded] = useState<
    (ImportSource & { preview: FeedPreview }) | null
  >(null);
  const read = useMutation({
    mutationFn: () => importsApi.addFeed(branchId, url.trim(), language),
    onSuccess: (res) => {
      setAdded(res);
      onDone();
    },
    onError: notifyError,
  });
  const verify = useMutation({
    mutationFn: () => importsApi.verify(added!.id),
    onSuccess: () => {
      notifySuccess(t("imports.verified"));
      setAdded(null);
      setUrl("");
      onDone();
    },
    onError: notifyError,
  });

  if (added?.verified) {
    return (
      <Alert
        color="green"
        icon={<IconCheck size={18} />}
        title={t("imports.alreadyAdded")}
      >
        <Button
          variant="subtle"
          size="xs"
          mt="xs"
          onClick={() => setAdded(null)}
        >
          {t("imports.addAnother")}
        </Button>
      </Alert>
    );
  }

  if (added) {
    const p = added.preview;
    return (
      <Stack gap="lg">
        <Group wrap="nowrap" align="flex-start">
          {p.imageUrl && (
            <Image src={p.imageUrl} w={72} h={72} radius="md" alt="" />
          )}
          <div>
            <Text fw={700} size="lg">
              {p.title}
            </Text>
            <Text c="dimmed" size="sm">
              {t("imports.episodes", { count: p.episodeCount })} ·{" "}
              {t("imports.importable", { count: p.importableCount })}
            </Text>
          </div>
        </Group>
        <Card withBorder radius="md" bg="var(--mantine-color-blue-light)">
          <Group gap="xs" mb={6}>
            <IconShieldCheck size={18} />
            <Text fw={600}>{t("imports.proveTitle")}</Text>
          </Group>
          <Text size="sm" mb="sm">
            {t("imports.proveText")}
          </Text>
          <Group gap="xs">
            <Code fz="lg" fw={700} px="sm" py={6}>
              {added.verificationCode}
            </Code>
            <CopyButton value={added.verificationCode ?? ""}>
              {({ copied, copy }) => (
                <Button
                  size="xs"
                  variant="light"
                  leftSection={
                    copied ? <IconCheck size={14} /> : <IconCopy size={14} />
                  }
                  onClick={copy}
                >
                  {copied ? t("common.copied") : t("common.copy")}
                </Button>
              )}
            </CopyButton>
          </Group>
          <Text size="xs" c="dimmed" mt="sm">
            {t("imports.proveHint")}
          </Text>
        </Card>
        <Group>
          <Button
            leftSection={<IconShieldCheck size={16} />}
            loading={verify.isPending}
            onClick={() => verify.mutate()}
          >
            {t("imports.verifyAndImport", { count: p.importableCount })}
          </Button>
          <Button variant="subtle" color="gray" onClick={() => setAdded(null)}>
            {t("common.cancel")}
          </Button>
        </Group>
      </Stack>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (url.trim()) read.mutate();
      }}
    >
      <Stack gap="md">
        <TextInput
          label={t("imports.feedLabel")}
          description={t("imports.feedHelp")}
          placeholder="https://anchor.fm/s/…/podcast/rss"
          leftSection={<IconLink size={16} />}
          value={url}
          onChange={(e) => setUrl(e.currentTarget.value)}
          required
        />
        <ContentLanguageField value={language} onChange={setLanguage} />
        <Group>
          <Button
            type="submit"
            loading={read.isPending}
            leftSection={<IconCloudDownload size={16} />}
          >
            {t("imports.readFeed")}
          </Button>
        </Group>
      </Stack>
    </form>
  );
}

// ── Liste de liens ──

function LinksForm({
  branchId,
  onDone,
}: {
  branchId: string;
  onDone: () => void;
}) {
  const { t } = useT();
  const [text, setText] = useState("");
  const [attest, setAttest] = useState(false);
  const [language, setLanguage] = useState<ContentLanguage>("fr");
  const parsed = useMemo(() => parseLinkRows(text), [text]);
  const send = useMutation({
    mutationFn: () =>
      importsApi.addLinks(
        branchId,
        parsed.rows,
        language,
        t("imports.linksSourceTitle", {
          date: formatDate(new Date().toISOString()),
        }),
      ),
    onSuccess: () => {
      notifySuccess(t("imports.linksQueued", { count: parsed.rows.length }));
      setText("");
      setAttest(false);
      onDone();
    },
    onError: notifyError,
  });
  const tooMany = parsed.rows.length > 500;

  return (
    <Stack gap="md">
      <Textarea
        label={t("imports.linksLabel")}
        description={t("imports.linksHelp")}
        placeholder={
          "https://…/culte-noel.mp3\tCulte de Noël\t25/12/2026\nhttps://drive.google.com/file/d/…\tLa foi\t18/12/2026"
        }
        autosize
        minRows={5}
        maxRows={14}
        value={text}
        onChange={(e) => setText(e.currentTarget.value)}
        styles={{
          input: {
            fontFamily: "var(--mantine-font-family-monospace)",
            fontSize: 13,
          },
        }}
      />
      <Group gap="xs">
        <FileButton
          accept=".csv,.tsv,.txt,text/csv"
          onChange={(file) => void file?.text().then(setText)}
        >
          {(props) => (
            <Button
              {...props}
              variant="default"
              size="xs"
              leftSection={<IconFileSpreadsheet size={14} />}
            >
              {t("imports.loadCsv")}
            </Button>
          )}
        </FileButton>
        <Text size="xs" c="dimmed">
          {t("imports.columns")}
        </Text>
      </Group>

      {text.trim() !== "" && (
        <Card withBorder radius="md" padding="sm">
          <Text fw={600} size="sm" mb={parsed.rows.length ? "xs" : 0}>
            {t("imports.ready", { count: parsed.rows.length })}
            {parsed.issues.length > 0 && (
              <Text span c="orange.8" size="sm" fw={500}>
                {" "}
                · {t("imports.issues", { count: parsed.issues.length })}
              </Text>
            )}
          </Text>
          {parsed.rows.length > 0 && (
            <Table fz="sm" verticalSpacing={4}>
              <Table.Tbody>
                {parsed.rows.slice(0, 5).map((r) => (
                  <Table.Tr key={r.url}>
                    <Table.Td fw={500}>
                      {r.title ?? t("imports.youtubeTitle")}
                    </Table.Td>
                    <Table.Td c="dimmed" style={{ whiteSpace: "nowrap" }}>
                      {r.preachedOn ? formatDate(r.preachedOn) : "—"}
                    </Table.Td>
                    <Table.Td
                      c="dimmed"
                      style={{
                        maxWidth: 280,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {r.url}
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          )}
          {parsed.rows.length > 5 && (
            <Text size="xs" c="dimmed" mt={4}>
              {t("imports.andMore", { count: parsed.rows.length - 5 })}
            </Text>
          )}
          {parsed.issues.slice(0, 5).map((i) => (
            <Text key={i.line} size="xs" c="orange.8">
              {t("imports.issueLine", {
                line: i.line,
                reason: t(`imports.issue.${i.reason}`),
              })}
            </Text>
          ))}
          {tooMany && (
            <Text size="xs" c="red" mt={4}>
              {t("imports.tooMany")}
            </Text>
          )}
        </Card>
      )}

      <ContentLanguageField value={language} onChange={setLanguage} />
      <Checkbox
        checked={attest}
        onChange={(e) => setAttest(e.currentTarget.checked)}
        label={t("imports.attest")}
      />
      <Group>
        <Button
          leftSection={<IconCloudDownload size={16} />}
          disabled={!attest || parsed.rows.length === 0 || tooMany}
          loading={send.isPending}
          onClick={() => send.mutate()}
        >
          {parsed.rows.length
            ? t("imports.importLinks", { count: parsed.rows.length })
            : t("imports.importLinksEmpty")}
        </Button>
      </Group>
    </Stack>
  );
}

// ── Imports existants ──

function SourceCard({
  source,
  onChange,
}: {
  source: ImportSource;
  onChange: () => void;
}) {
  const { t } = useT();
  const { org } = useOrg();
  const [open, setOpen] = useState(false);
  const c = source.counts;
  const total = c.pending + c.done + c.failed;
  const detail = useQuery({
    queryKey: ["imports", "detail", source.id, c.pending, c.done, c.failed],
    queryFn: () => importsApi.get(source.id),
    enabled: open,
  });
  const act = useMutation({
    mutationFn: (fn: () => Promise<unknown>) => fn(),
    onSuccess: onChange,
    onError: notifyError,
  });
  const confirmDelete = () =>
    modals.openConfirmModal({
      title: t("imports.deleteTitle"),
      children: <Text size="sm">{t("imports.deleteBody")}</Text>,
      labels: { confirm: t("common.delete"), cancel: t("common.cancel") },
      confirmProps: { color: "red" },
      onConfirm: () => act.mutate(() => importsApi.remove(source.id)),
    });

  const status = !source.verified
    ? { color: "orange", label: t("imports.statusToVerify") }
    : !source.isActive
      ? { color: "gray", label: t("imports.statusPaused") }
      : c.pending > 0
        ? { color: "blue", label: t("imports.statusRunning") }
        : c.failed > 0
          ? { color: "orange", label: t("imports.statusErrors") }
          : { color: "green", label: t("imports.statusDone") };

  return (
    <Card withBorder radius="md" padding="md">
      <Group wrap="nowrap" align="flex-start" gap="md">
        {source.imageUrl ? (
          <Image src={source.imageUrl} w={52} h={52} radius="md" alt="" />
        ) : (
          <ThemeIcon size={52} radius="md" variant="light">
            {source.kind === "RSS" ? (
              <IconMicrophone2 size={24} />
            ) : (
              <IconFileSpreadsheet size={24} />
            )}
          </ThemeIcon>
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          <Group gap="xs" wrap="nowrap">
            <Text fw={600} truncate>
              {source.title ?? source.url}
            </Text>
            <Badge
              color={status.color}
              variant="light"
              style={{ flexShrink: 0 }}
            >
              {status.label}
            </Badge>
          </Group>
          <Text size="xs" c="dimmed" mt={2}>
            {t("imports.counts", { done: c.done, total })}
            {c.failed > 0 && (
              <Text
                span
                c="red"
                size="xs"
              >{` · ${t("imports.failedCount", { count: c.failed })}`}</Text>
            )}
            {source.kind === "RSS" &&
              source.lastSyncAt &&
              ` · ${t("imports.lastSync", { date: formatDateTime(source.lastSyncAt) })}`}
          </Text>
          {total > 0 && (
            <Progress
              value={(c.done / total) * 100}
              size="sm"
              mt="xs"
              color={c.failed ? "orange" : "green"}
              animated={c.pending > 0}
            />
          )}
          {source.lastError && (
            <Text size="xs" c="orange.8" mt={4}>
              <IconAlertTriangle size={12} style={{ verticalAlign: -2 }} />{" "}
              {source.lastError}
            </Text>
          )}
          {source.kind === "RSS" && source.verified && (
            <Switch
              mt="sm"
              size="xs"
              checked={source.autoSync}
              onChange={(e) => {
                const autoSync = e.currentTarget.checked;
                act.mutate(() => importsApi.update(source.id, { autoSync }));
              }}
              label={t("imports.autoSync")}
            />
          )}
        </div>
        <Group gap={4} wrap="nowrap">
          <Tooltip label={open ? t("imports.hide") : t("imports.show")}>
            <ActionIcon
              variant="subtle"
              color="gray"
              onClick={() => setOpen((o) => !o)}
              aria-label={open ? t("imports.hide") : t("imports.show")}
            >
              {open ? (
                <IconChevronUp size={18} />
              ) : (
                <IconChevronDown size={18} />
              )}
            </ActionIcon>
          </Tooltip>
          <Menu position="bottom-end" withinPortal>
            <Menu.Target>
              <ActionIcon
                variant="subtle"
                color="gray"
                aria-label={t("imports.actions")}
              >
                <IconDots size={18} />
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              {c.failed > 0 && (
                <Menu.Item
                  leftSection={<IconRefresh size={14} />}
                  onClick={() => act.mutate(() => importsApi.retry(source.id))}
                >
                  {t("imports.retry")}
                </Menu.Item>
              )}
              {source.verified && (
                <Menu.Item
                  leftSection={
                    source.isActive ? (
                      <IconPlayerPause size={14} />
                    ) : (
                      <IconPlayerPlay size={14} />
                    )
                  }
                  onClick={() =>
                    act.mutate(() =>
                      importsApi.update(source.id, {
                        isActive: !source.isActive,
                      }),
                    )
                  }
                >
                  {source.isActive ? t("imports.pause") : t("imports.resume")}
                </Menu.Item>
              )}
              <Menu.Item
                color="red"
                leftSection={<IconTrash size={14} />}
                onClick={confirmDelete}
              >
                {t("common.delete")}
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </Group>
      </Group>

      {!source.verified && source.verificationCode && (
        <Alert
          mt="md"
          color="orange"
          variant="light"
          icon={<IconShieldCheck size={18} />}
        >
          <Text size="sm">
            {t("imports.pendingVerification")}{" "}
            <Code fw={700}>{source.verificationCode}</Code>
          </Text>
          <Button
            size="xs"
            mt="xs"
            loading={act.isPending}
            onClick={() =>
              act.mutate(() =>
                importsApi
                  .verify(source.id)
                  .then(() => notifySuccess(t("imports.verified"))),
              )
            }
          >
            {t("imports.verifyNow")}
          </Button>
        </Alert>
      )}

      <Collapse expanded={open}>
        <Table mt="md" fz="sm" verticalSpacing={6} highlightOnHover>
          <Table.Tbody>
            {(detail.data?.items ?? []).map((i) => (
              <Table.Tr key={i.id}>
                <Table.Td>
                  {i.teachingId ? (
                    <Anchor
                      component={Link}
                      to={`/o/${org.id}/teachings/${i.teachingId}`}
                      size="sm"
                      fw={500}
                    >
                      {i.title}
                    </Anchor>
                  ) : (
                    <Text size="sm" fw={500}>
                      {i.title}
                    </Text>
                  )}
                  {i.error && i.status !== "DONE" && (
                    <Text
                      size="xs"
                      c={i.status === "FAILED" ? "red" : "dimmed"}
                    >
                      {i.error}
                    </Text>
                  )}
                </Table.Td>
                <Table.Td c="dimmed" style={{ whiteSpace: "nowrap" }}>
                  {i.preachedOn ? formatDate(i.preachedOn) : "—"}
                </Table.Td>
                <Table.Td ta="right" style={{ whiteSpace: "nowrap" }}>
                  <Badge
                    size="sm"
                    miw="max-content"
                    variant="light"
                    color={
                      {
                        PENDING: "gray",
                        IMPORTING: "blue",
                        DONE: "green",
                        FAILED: "red",
                        SKIPPED: "gray",
                      }[i.status]
                    }
                  >
                    {t(`imports.item.${i.status}`)}
                  </Badge>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Collapse>
    </Card>
  );
}
