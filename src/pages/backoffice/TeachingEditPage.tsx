import {
  Accordion,
  Alert,
  Anchor,
  Box,
  Button,
  Card,
  Grid,
  Group,
  Modal,
  Stack,
  Text,
  Textarea,
  ThemeIcon,
  Title,
} from "@mantine/core";
import { modals } from "@mantine/modals";
import {
  IconArchive,
  IconArrowLeft,
  IconCalendarClock,
  IconCheck,
  IconDeviceFloppy,
  IconFileMusic,
  IconForms,
  IconLanguage,
  IconListDetails,
  IconMovie,
  IconSend,
  IconX,
  type Icon,
} from "@tabler/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useEffect, useRef, useState } from "react";
import {
  Link,
  Navigate,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router";
import { api, type UploadProgress } from "@/api/client";
import type { LibraryMedia, Media, Series, Teaching } from "@/api/types";
import { useAuth } from "@/auth/AuthContext";
import { ErrorState } from "@/components/LoadingState";
import { StatusBadge } from "@/components/StatusBadge";
import { ImpactCard } from "@/components/testimonies/ImpactCard";
import { useOrg } from "@/layouts/OrgContext";
import { useT } from "@/i18n";
import {
  formatDate,
  formatDateTime,
  formatDuration,
  fullName,
} from "@/utils/format";
import { teachingDisplayStatus } from "@/utils/labels";
import { languageLabel } from "@/utils/languages";
import { notifyError, notifySuccess } from "@/utils/notify";
import { youtubeIdOf, youtubeThumbnailUrl } from "@/utils/youtube";
import { AppPreview } from "./teaching-editor/AppPreview";
import editorClasses from "./teaching-editor/editor.module.css";
import { PublishPanel } from "./teaching-editor/PublishPanel";
import {
  CommentsCard,
  SaveIndicator,
  StatsCard,
} from "./teaching-editor/sections";
import { statusSentence } from "./teaching-editor/status";
import {
  fileMediaId,
  hasContent,
  useTeachingEditor,
} from "./teaching-editor/useTeachingEditor";
import { FileSection, type LocalFile } from "./teaching-form/FileSection";
import formClasses from "./teaching-form/form.module.css";
import { FormSkeleton } from "./teaching-form/FormSkeleton";
import { InfoFields } from "./teaching-form/InfoFields";
import { FilmFields } from "./teaching-form/FilmFields";
import {
  isEpisodeKind,
  isFilmKind,
  kindOf,
  kindToGenre,
  kindToSeriesType,
  kindWords,
  todayIn,
  type TeachingKind,
} from "./teaching-form/kinds";
import {
  EMPTY_NEW_SERIES,
  type NewSeriesDraft,
} from "./teaching-form/newSeries";
import { SeriesPicker } from "./teaching-form/SeriesPicker";
import { TypeChoice } from "./teaching-form/TypeChoice";
import { DubsBlock } from "./dubs/DubsBlock";
import { SubtitlesBlock } from "./subtitles/SubtitlesBlock";
import { useMedia, useTeachingData } from "./teaching-form/useTeachingData";

const ALL_SECTIONS = [
  "type",
  "file",
  "info",
  "film",
  "subtitles",
  "dubs",
  "publication",
];

/**
 * Fiche d'un enseignement existant : mêmes composants que l'assistant de création, rangés en
 * sections repliables (Type et série, Fichier, Informations, Publication), aperçu et statistiques
 * à droite, barre d'actions toujours visible. Les brouillons s'enregistrent automatiquement.
 */
export function TeachingEditPage() {
  const { org } = useOrg();
  const { user } = useAuth();
  const { teachingId } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { t } = useT();
  const base = `/o/${org.id}`;
  const tz = org.country.timezone;

  const teaching = useQuery({
    queryKey: ["teachings", teachingId],
    queryFn: () => api.get<Teaching>(`/teachings/${teachingId}`),
  });
  const item = teaching.data;
  const branchId = item?.branchId ?? null;
  const data = useTeachingData(branchId, item);
  const seriesList = data.series.data ?? [];

  const [local, setLocal] = useState<LocalFile | null>(null);
  const [upload, setUpload] = useState<{
    percent: number;
    fileName: string;
  } | null>(null);
  const [kind, setKind] = useState<TeachingKind | null>(null);
  const [newSeries, setNewSeries] = useState<NewSeriesDraft>(EMPTY_NEW_SERIES);
  const [sections, setSections] = useState<string[]>(ALL_SECTIONS);
  const [publishOpen, setPublishOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);

  const editor = useTeachingEditor({
    teaching: item,
    branchId,
    uploading: Boolean(upload),
  });
  const { form } = editor;
  const v = form.values;
  const media = useMedia(fileMediaId(v));
  const youtubeId = v.source === "YOUTUBE" ? youtubeIdOf(v.youtubeUrl) : null;

  // Type affiché d'après la série de l'enseignement (une fois chargé)
  const kindFor = useRef<string | null>(null);
  useEffect(() => {
    if (item && kindFor.current !== item.id) {
      kindFor.current = item.id;
      setKind(kindOf(item));
    }
  }, [item]);
  useEffect(
    () => () => (local ? URL.revokeObjectURL(local.url) : undefined),
    [local],
  );

  const action = useMutation({
    mutationFn: ({
      path,
      body,
    }: {
      path: string;
      body?: unknown;
      success: string;
    }) => api.post<Teaching>(`/teachings/${item?.id}/${path}`, body ?? {}),
    onSuccess: async (updated, vars) => {
      notifySuccess(
        updated.status === "PENDING_APPROVAL" && vars.path === "publish"
          ? t("teachingEdit.sentToLeader")
          : vars.success,
      );
      setPublishOpen(false);
      setRejectOpen(false);
      queryClient.setQueryData(
        ["teachings", updated.id],
        (old: Teaching | undefined) => (old ? { ...old, ...updated } : updated),
      );
      await queryClient.invalidateQueries({ queryKey: ["organizations"] });
      await queryClient.invalidateQueries({
        queryKey: ["teachings", updated.id],
      });
    },
    onError: notifyError,
  });

  // Ancien lien de reprise d'un brouillon (?etape=…) : l'assistant « Nouvel enseignement »
  const legacyStep = params.get("etape");
  if (item && item.status === "DRAFT" && legacyStep !== null) {
    // Anciennes étapes : message, informations, image, vérifier → fichier, informations, informations, vérifier
    const mapped = [1, 2, 2, 4][Number(legacyStep)] ?? 2;
    return (
      <Navigate
        to={`${base}/teachings/new?brouillon=${item.id}&etape=${mapped}`}
        replace
      />
    );
  }
  if (teaching.error) return <ErrorState error={teaching.error} />;
  if (!item || !branchId) return <FormSkeleton steps={0} />;

  const canPublish = item.status === "DRAFT" || item.status === "ARCHIVED";
  const canReview = item.status === "PENDING_APPROVAL" && org.isOrgAdmin;
  const archived = item.status === "ARCHIVED";
  const sentence = statusSentence(item);
  const needsApproval = org.requireContentApproval && !org.isOrgAdmin;
  const isEpisode = isEpisodeKind(kind);
  const isFilm = isFilmKind(kind);
  const w = kindWords(kind ?? "series");
  const isVideo = Boolean(
    youtubeId || (v.source === "FILE" && media.data?.kind === "VIDEO"),
  );
  const selectedSeries = seriesList.find((s) => s.id === v.seriesId) ?? null;
  const preacherLabel = (
    data.preacherOptions.find((o) => o.value === (v.preacherId ?? user?.id))
      ?.label ?? fullName(item.preacher)
  ).replace(/ \((moi|me)\)$/, "");
  const themeNames = [...(data.themes.data ?? []), ...data.extraThemes]
    .filter((th) => v.themeIds.includes(th.id))
    .map((th) => th.name);

  const blockers = [
    ...(org.verificationStatus !== "VERIFIED"
      ? [t("teachingEdit.blockers.unverified")]
      : []),
    ...(upload
      ? [t("teachingEdit.blockers.uploading", { percent: upload.percent })]
      : []),
    ...(!hasContent(v) && !(upload && v.source === "FILE")
      ? [
          t(
            v.source === "YOUTUBE"
              ? "teachingForm.youtube.blocker"
              : "teachingEdit.blockers.noFile",
          ),
        ]
      : []),
    ...(media.data &&
    (media.data.status === "PROCESSING" || media.data.status === "UPLOADED")
      ? [t("teachingEdit.blockers.processing")]
      : []),
    ...(media.data?.status === "FAILED"
      ? [t("teachingEdit.blockers.failed")]
      : []),
    ...(v.title.trim().length < 2 ? [t("teachingEdit.blockers.noTitle")] : []),
    ...(isEpisode && !v.seriesId
      ? [t("teachingEdit.blockers.noSeries", { the: w.the })]
      : []),
    ...(isFilm && hasContent(v) && media.data !== undefined && !isVideo
      ? [t("teachingForm.film.videoOnly")]
      : []),
    ...(isFilm && !v.ageRating ? [t("teachingForm.film.ageRequired")] : []),
    ...(isFilm && !v.rightsAttested
      ? [t("teachingForm.film.rightsRequired")]
      : []),
  ];

  /** Enregistre puis publie (ou programme). */
  const publish = async (scheduledAt?: string) => {
    const saved = await editor.save();
    if (!saved) return;
    action.mutate({
      path: "publish",
      body: scheduledAt ? { scheduledAt } : {},
      success: scheduledAt
        ? t("teachingEdit.scheduledDone")
        : t("teachingEdit.publishedDone"),
    });
  };

  const chooseKind = (k: TeachingKind) => {
    setKind(k);
    form.setFieldValue("genre", kindToGenre(k) ?? null);
    if (!isEpisodeKind(k)) {
      form.setFieldValue("seriesId", null);
      form.setFieldValue("episodeNumber", "");
      setNewSeries(EMPTY_NEW_SERIES);
    } else if (selectedSeries && selectedSeries.type !== kindToSeriesType(k)) {
      form.setFieldValue("seriesId", null);
      form.setFieldValue("episodeNumber", "");
    }
  };
  const selectSeries = (s: Series | null) =>
    form.setFieldValue("seriesId", s?.id ?? null);
  const onProgress = (p: UploadProgress | null, name: string | null) =>
    setUpload(p && name ? { percent: p.percent, fileName: name } : null);
  const onLocalFile = (file: File) =>
    setLocal({
      name: file.name,
      url: URL.createObjectURL(file),
      kind: file.type.startsWith("video/") ? "VIDEO" : "AUDIO",
    });
  const onUploaded = (m: Media) => form.setFieldValue("mediaId", m.id);
  const onPickLibrary = (m: LibraryMedia) => {
    setLocal(null);
    form.setFieldValue("mediaId", m.id);
    void queryClient.invalidateQueries({ queryKey: ["media", m.id] });
  };

  // ── Résumés des sections repliées ──
  const kindText =
    kind === "single" || !kind
      ? t("teachingEdit.single")
      : kind === "film" || kind === "documentary"
        ? t(`teachingForm.wizard.kind.${kind}`)
      : selectedSeries
        ? `${t("teachingEdit.kindWithSeries", { label: w.Label, title: selectedSeries.title })}${v.episodeNumber ? ` · ${t("teachings.episode", { n: v.episodeNumber })}` : ""}`
        : t("teachingEdit.kindToChoose", { label: w.Label });
  const fileText = youtubeId
    ? t("teachingForm.youtube.summary")
    : v.source === "YOUTUBE"
      ? t("teachingForm.youtube.none")
      : upload
        ? t("teachingEdit.uploadingSummary", { percent: upload.percent })
        : media.data
          ? `${media.data.originalName ?? t("teachingEdit.sections.file")}${media.data.durationSec ? ` · ${formatDuration(media.data.durationSec)}` : ""}`
          : t("teachingEdit.noFile");
  const infoText = [
    v.title.trim() || t("common.untitled"),
    preacherLabel,
    v.preachedOn ? formatDate(v.preachedOn) : null,
    languageLabel(v.language),
  ]
    .filter(Boolean)
    .join(" · ");

  const section = (
    value: string,
    SectionIcon: Icon,
    title: string,
    summary: string,
    content: ReactNode,
  ) => (
    <Accordion.Item value={value} className={formClasses.section}>
      <Accordion.Control
        icon={
          <ThemeIcon variant="light" radius="xl" size={36}>
            <SectionIcon size={20} />
          </ThemeIcon>
        }
      >
        <Text fw={700} size="lg">
          {title}
        </Text>
        <Text size="sm" c="dimmed" lineClamp={1}>
          {summary}
        </Text>
      </Accordion.Control>
      <Accordion.Panel>
        <Box px={{ base: 0, sm: "xs" }} pb="xs">
          {content}
        </Box>
      </Accordion.Panel>
    </Accordion.Item>
  );

  const publicationPanel = (
    <Stack gap="md">
      <Group gap="sm">
        <StatusBadge value={teachingDisplayStatus(item)} dot />
        <Text c={`${sentence.color}.8`} fw={500} size="sm" style={{ flex: 1 }}>
          {sentence.text}
        </Text>
      </Group>
      {item.reviewNote && (
        <Alert
          color="orange"
          radius="lg"
          title={t("teachingEdit.reviewNoteTitle")}
        >
          {item.reviewNote}
        </Alert>
      )}
      {item.status === "PENDING_APPROVAL" && !org.isOrgAdmin && (
        <Text size="sm" c="dimmed">
          {item.scheduledAt
            ? `${t("teachingEdit.plannedAfterApproval", { date: formatDateTime(item.scheduledAt) })} `
            : ""}
          {t("teachingEdit.canStillEdit")}
        </Text>
      )}
      <Group gap="sm" wrap="wrap">
        {canPublish && (
          <Button
            size="md"
            leftSection={<IconSend size={18} />}
            onClick={() => setPublishOpen(true)}
          >
            {archived
              ? t("teachingEdit.republish")
              : needsApproval
                ? t("teachingEdit.publish.sendForApproval")
                : t("teachingEdit.publishOrSchedule")}
          </Button>
        )}
        {canReview && (
          <>
            <Button
              size="md"
              color="green"
              leftSection={<IconCheck size={18} />}
              loading={action.isPending}
              onClick={() =>
                action.mutate({
                  path: "approve",
                  success: t("teachingEdit.approvedDone"),
                })
              }
            >
              {t("teachingEdit.approve")}
            </Button>
            <Button
              size="md"
              color="orange"
              variant="light"
              leftSection={<IconX size={18} />}
              onClick={() => setRejectOpen(true)}
            >
              {t("teachingEdit.sendBack")}
            </Button>
          </>
        )}
        {!archived && (
          <Button
            size="md"
            variant="subtle"
            color="gray"
            leftSection={<IconArchive size={18} />}
            onClick={() =>
              modals.openConfirmModal({
                title: t("teachingEdit.archiveTitle"),
                children: (
                  <Text size="sm">{t("teachingEdit.archiveText")}</Text>
                ),
                labels: {
                  confirm: t("teachings.archive"),
                  cancel: t("common.cancel"),
                },
                confirmProps: { color: "orange" },
                onConfirm: () =>
                  action.mutate({
                    path: "archive",
                    success: t("teachingEdit.archivedDone"),
                  }),
              })
            }
          >
            {t("teachings.archive")}
          </Button>
        )}
      </Group>
    </Stack>
  );

  return (
    <div className={`${editorClasses.editor} ${formClasses.form}`}>
      <Anchor
        component={Link}
        to={`${base}/teachings`}
        size="md"
        mb="sm"
        display="inline-flex"
        style={{ alignItems: "center", gap: 6 }}
      >
        <IconArrowLeft size={16} /> {t("teachingEdit.allTeachings")}
      </Anchor>
      <Stack gap={6} mb="lg">
        <Group gap="sm" wrap="wrap">
          <Title order={1}>{item.title}</Title>
          <StatusBadge value={teachingDisplayStatus(item)} dot />
        </Group>
        <Text size="sm" c="dimmed">
          {kindText} · {t("teachingEdit.branch", { name: item.branch.name })}
        </Text>
      </Stack>

      {archived && (
        <Alert color="gray" mb="lg" radius="lg">
          {t("teachingEdit.archivedReadonly")}
        </Alert>
      )}

      <Grid gap="lg">
        <Grid.Col span={{ base: 12, lg: 8 }}>
          <fieldset
            disabled={archived}
            style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}
          >
            <Group justify="flex-end" mb="xs">
              <Button
                variant="subtle"
                size="xs"
                onClick={() => setSections(sections.length ? [] : ALL_SECTIONS)}
              >
                {sections.length
                  ? t("teachingEdit.collapseAll")
                  : t("teachingEdit.expandAll")}
              </Button>
            </Group>
            <Accordion
              multiple
              value={sections}
              onChange={setSections}
              variant="unstyled"
              chevronPosition="right"
            >
              {section(
                "type",
                IconListDetails,
                t("teachingEdit.sections.type"),
                kindText,
                <Stack gap="lg">
                  <TypeChoice
                    value={kind}
                    onChange={chooseKind}
                    compact
                    films={org.kind !== "SERVANT_CHANNEL"}
                  />
                  {isEpisodeKind(kind) && (
                    <SeriesPicker
                      kind={kind}
                      branchId={branchId}
                      seriesList={seriesList}
                      loading={data.series.isLoading}
                      isManager={data.isManager}
                      seriesId={v.seriesId}
                      episodeNumber={v.episodeNumber}
                      onSelect={selectSeries}
                      onEpisodeChange={(n) =>
                        form.setFieldValue("episodeNumber", n)
                      }
                      newSeries={newSeries}
                      onNewSeriesChange={setNewSeries}
                      currentTeachingId={
                        item.seriesId === v.seriesId ? item.id : undefined
                      }
                    />
                  )}
                  {item.series && !isEpisodeKind(kind) && (
                    <Text size="sm" c="dimmed">
                      {t("teachingEdit.detachHint", {
                        title: item.series.title,
                      })}
                    </Text>
                  )}
                </Stack>,
              )}
              {section(
                "file",
                IconFileMusic,
                t("teachingEdit.sections.file"),
                fileText,
                <FileSection
                  orgId={org.id}
                  branchId={branchId}
                  mediaId={v.mediaId}
                  media={media.data}
                  local={local}
                  title={v.title}
                  onLocalFile={onLocalFile}
                  onProgress={onProgress}
                  onUploaded={onUploaded}
                  onPickLibrary={onPickLibrary}
                  source={v.source}
                  onSourceChange={(s) => form.setFieldValue("source", s)}
                  youtubeUrl={v.youtubeUrl}
                  youtubeError={form.errors.youtubeUrl as string | undefined}
                  onYoutubeUrl={(url) => form.setFieldValue("youtubeUrl", url)}
                />,
              )}
              {section(
                "info",
                IconForms,
                t("teachingEdit.sections.info"),
                infoText,
                <InfoFields
                  form={form}
                  episode={false}
                  branchId={branchId}
                  teaching={item}
                  themes={data.themes.data ?? []}
                  extraThemes={data.extraThemes}
                  isManager={data.isManager}
                  preacherOptions={data.preacherOptions}
                  today={todayIn(tz)}
                />,
              )}
              {isFilm &&
                section(
                  "film",
                  IconMovie,
                  t("teachingForm.film.cardTitle"),
                  [
                    v.ageRating ? t(`labels.ageRating.${v.ageRating}`) : null,
                    t(`labels.contentAccess.${v.access}`),
                    v.rightsAttested
                      ? t("teachingForm.film.rightsYes")
                      : t("teachingForm.film.rightsNo"),
                  ]
                    .filter(Boolean)
                    .join(" · "),
                  <FilmFields
                    branchId={branchId}
                    ageRating={v.ageRating}
                    onAgeRating={(a) => form.setFieldValue("ageRating", a)}
                    posterId={v.posterId}
                    posterUrl={
                      v.posterId === item.posterId ? item.posterUrl : null
                    }
                    onPoster={(id) => form.setFieldValue("posterId", id)}
                    access={v.access}
                    rightsAttested={v.rightsAttested}
                    onRightsAttested={(r) =>
                      form.setFieldValue("rightsAttested", r)
                    }
                    firstReview={!org.filmsApprovedAt}
                  />,
                )}
              {fileMediaId(v) &&
                section(
                  "subtitles",
                  IconLanguage,
                  t("subtitles.title"),
                  t("subtitles.title"),
                  <SubtitlesBlock
                    teachingId={item.id}
                    mediaUrl={media.data?.previewUrl ?? null}
                    mediaKind={
                      media.data?.kind === "VIDEO"
                        ? "VIDEO"
                        : media.data?.kind === "AUDIO"
                          ? "AUDIO"
                          : null
                    }
                  />,
                )}
              {fileMediaId(v) &&
                section(
                  "dubs",
                  IconLanguage,
                  t("dubs.title"),
                  t("dubs.title"),
                  <DubsBlock teachingId={item.id} branchId={branchId} />,
                )}
              {section(
                "publication",
                IconCalendarClock,
                t("teachingEdit.sections.publication"),
                sentence.text,
                publicationPanel,
              )}
            </Accordion>
          </fieldset>
        </Grid.Col>
        <Grid.Col span={{ base: 12, lg: 4 }}>
          <Stack gap="lg">
            <Card radius="xl">
              <Title order={4} mb="sm">
                {t("teachingEdit.preview.aria")}
              </Title>
              <AppPreview
                seed={item.id}
                title={v.title}
                preacherName={preacherLabel}
                preacherTitle={item.preacher.preacherTitle}
                orgName={org.acronym ?? org.name}
                coverUrl={
                  v.coverId
                    ? v.coverId === item.coverId
                      ? item.coverUrl
                      : null
                    : youtubeId
                      ? youtubeThumbnailUrl(youtubeId)
                      : item.coverUrl
                }
                fallbackUrl={org.logoUrl}
                durationSec={media.data?.durationSec}
                kind={
                  youtubeId || media.data?.kind === "VIDEO"
                    ? "VIDEO"
                    : media.data
                      ? "AUDIO"
                      : null
                }
                seriesTitle={selectedSeries?.title}
                episodeNumber={v.episodeNumber}
                themes={themeNames}
              />
            </Card>
            <StatsCard teaching={item} orgId={org.id} />
            {item.status === "PUBLISHED" && (
              <ImpactCard teachingId={item.id} orgId={org.id} />
            )}
            <CommentsCard teaching={item} orgId={org.id} />
          </Stack>
        </Grid.Col>
      </Grid>

      {/* Barre d'actions toujours visible */}
      <Group
        justify="space-between"
        className={editorClasses.stickyBar}
        wrap="wrap"
        gap="sm"
      >
        <SaveIndicator
          state={editor.saveState}
          savedAt={editor.savedAt}
          dirty={editor.dirty}
          autosave={editor.canAutosave}
        />
        <Group gap="sm" wrap="wrap" justify="flex-end" style={{ flex: 1 }}>
          {!archived && !editor.canAutosave && (
            <Button
              size="md"
              variant={editor.dirty ? "filled" : "default"}
              leftSection={<IconDeviceFloppy size={18} />}
              loading={editor.saving}
              disabled={!editor.dirty}
              onClick={() => void editor.save()}
            >
              {t("common.save")}
            </Button>
          )}
          {canPublish && (
            <Button
              size="md"
              variant={editor.canAutosave || !editor.dirty ? "filled" : "light"}
              leftSection={<IconSend size={18} />}
              onClick={() => setPublishOpen(true)}
            >
              {archived
                ? t("teachingEdit.republish")
                : needsApproval
                  ? t("teachingEdit.publish.sendForApproval")
                  : t("common.publish")}
            </Button>
          )}
          {item.status === "DRAFT" && (
            <Button
              size="md"
              variant="subtle"
              onClick={() =>
                navigate(`${base}/teachings/new?brouillon=${item.id}&etape=4`)
              }
            >
              {t("teachingEdit.openWizard")}
            </Button>
          )}
        </Group>
      </Group>

      <Modal
        opened={publishOpen}
        onClose={() => setPublishOpen(false)}
        title={
          <Text fw={700}>
            {t("teachingEdit.publishTitle", {
              title: v.title.trim() || item.title,
            })}
          </Text>
        }
        size="lg"
      >
        <PublishPanel
          blockers={blockers}
          needsApproval={needsApproval}
          tz={tz}
          loading={editor.saving || action.isPending}
          onPublish={(at) => void publish(at)}
        />
      </Modal>
      <RejectModal
        opened={rejectOpen}
        onClose={() => setRejectOpen(false)}
        loading={action.isPending}
        onReject={(note) =>
          action.mutate({
            path: "reject",
            body: { note },
            success: t("teachingEdit.rejectedDone"),
          })
        }
      />
    </div>
  );
}

function RejectModal({
  opened,
  onClose,
  onReject,
  loading,
}: {
  opened: boolean;
  onClose: () => void;
  onReject: (note: string) => void;
  loading: boolean;
}) {
  const [note, setNote] = useState("");
  const { t } = useT();
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={<Text fw={700}>{t("teachingEdit.reject.title")}</Text>}
    >
      <Stack>
        <Textarea
          label={t("teachingEdit.reject.label")}
          placeholder={t("teachingEdit.reject.placeholder")}
          minRows={3}
          size="md"
          value={note}
          onChange={(e) => setNote(e.currentTarget.value)}
          error={
            note && note.trim().length < 3
              ? t("teachingEdit.reject.tooShort")
              : null
          }
        />
        <Button
          size="md"
          color="orange"
          loading={loading}
          disabled={note.trim().length < 3}
          onClick={() => onReject(note.trim())}
        >
          {t("teachingEdit.reject.submit")}
        </Button>
      </Stack>
    </Modal>
  );
}
