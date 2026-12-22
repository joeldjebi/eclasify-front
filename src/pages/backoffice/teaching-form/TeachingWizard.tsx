import {
  Alert,
  Anchor,
  Button,
  Card,
  Divider,
  Grid,
  Group,
  Select,
  Stack,
  Stepper,
  Text,
  Title,
} from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { modals } from "@mantine/modals";
import {
  IconArrowLeft,
  IconArrowRight,
  IconCalendarClock,
  IconDeviceFloppy,
  IconInfoCircle,
  IconSend,
} from "@tabler/icons-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import dayjs from "dayjs";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { api, type UploadProgress } from "@/api/client";
import type { LibraryMedia, Media, Series, Teaching } from "@/api/types";
import { useAuth } from "@/auth/AuthContext";
import { useT } from "@/i18n";
import { useOrg } from "@/layouts/OrgContext";
import { dateFormat, formatDuration, fullName } from "@/utils/format";
import { youtubeIdOf, youtubeThumbnailUrl } from "@/utils/youtube";
import { languageLabel } from "@/utils/languages";
import { notifyError, notifySuccess } from "@/utils/notify";
import { titleFromFileName } from "../series-batch/filename";
import { PLAY_EVENT, PreviewPlayer } from "../series-batch/PreviewPlayer";
import { DraftSaveIndicator } from "../series-batch/SummaryCard";
import { AppPreview } from "../teaching-editor/AppPreview";
import editorClasses from "../teaching-editor/editor.module.css";
import { localToIso } from "../teaching-editor/schedule";
import { EditorCard } from "../teaching-editor/sections";
import {
  emptyTeachingForm,
  fileMediaId,
  hasContent,
  useTeachingEditor,
} from "../teaching-editor/useTeachingEditor";
import { teachingDraftsKey } from "./drafts";
import { FileSection, type LocalFile } from "./FileSection";
import { FilmFields } from "./FilmFields";
import classes from "./form.module.css";
import { FormSkeleton } from "./FormSkeleton";
import { InfoFields } from "./InfoFields";
import {
  defaultPlan,
  forget,
  isEpisodeKind,
  isFilmKind,
  kindOf,
  kindToGenre,
  kindToSeriesType,
  kindWords,
  remember,
  remembered,
  splitFileDate,
  todayIn,
  type PublishPlan,
  type TeachingKind,
} from "./kinds";
import { PublishChoice } from "./PublishChoice";
import { type FormBlocker, type RecapRow, ReviewPanel } from "./ReviewPanel";
import {
  emptyNewSeries,
  type NewSeriesDraft,
  useCreateSeries,
} from "./newSeries";
import { SeriesPicker } from "./SeriesPicker";
import { TypeChoice } from "./TypeChoice";
import {
  useMedia,
  usePublishableBranches,
  useTeachingData,
} from "./useTeachingData";

/** Étapes (libellés : teachingForm.wizard.step.<clé> et <clé>Desc). */
const STEPS = ["type", "file", "info", "publish", "review"] as const;
const LAST = STEPS.length - 1;

/** Champs rangés dans « Plus d'options » pour un épisode */
const MORE_FIELDS = [
  "teaching-preacher",
  "teaching-date",
  "teaching-comments",
  "teaching-language",
];

const pauseAll = () =>
  window.dispatchEvent(new CustomEvent(PLAY_EVENT, { detail: "" }));

/**
 * Assistant « Nouvel enseignement » (message seul ou un épisode d'une série / d'un podcast) :
 * Type → Fichier → Informations → Publication → Vérifier et envoyer. Le brouillon est enregistré
 * sur le serveur à chaque « Suivant » dès que le message a un titre (jamais en double), repris
 * via ?brouillon=… ; on peut revenir en arrière sans rien perdre (toutes les étapes restent montées).
 */
export function TeachingWizard({
  resumeId,
  onBatch,
}: {
  resumeId: string | null;
  onBatch: () => void;
}) {
  const { org } = useOrg();
  const { t, lang } = useT();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const isPhone = useMediaQuery("(max-width: 40em)");
  const isWide = useMediaQuery("(min-width: 62em)");
  const tz = org.country.timezone;
  const base = `/o/${org.id}`;
  const today = todayIn(tz);

  // ── Brouillon serveur (créé au premier « Suivant » avec un titre) ──
  const [draftId, setDraftId] = useState<string | null>(resumeId);
  const draftIdRef = useRef(resumeId);
  const teaching = useQuery({
    queryKey: ["teachings", draftId],
    queryFn: () => api.get<Teaching>(`/teachings/${draftId}`),
    enabled: Boolean(draftId),
  });
  const draft = teaching.data;

  // ── Branche ──
  const { publishable, loading: branchesLoading } = usePublishableBranches(
    org.id,
  );
  const fromUrl = params.get("branch");
  const [chosenBranch, setChosenBranch] = useState<string | null>(null);
  const branchId =
    draft?.branchId ??
    chosenBranch ??
    (publishable.some((b) => b.id === fromUrl)
      ? fromUrl
      : (publishable[0]?.id ?? null));
  const data = useTeachingData(branchId, draft);
  const seriesList = data.series.data ?? [];

  // ── État de l'assistant ──
  const [kind, setKind] = useState<TeachingKind | null>(null);
  const [step, setStep] = useState(0);
  const [maxStep, setMaxStep] = useState(0);
  const [plan, setPlan] = useState<PublishPlan>(() => defaultPlan(tz));
  const [newSeries, setNewSeries] = useState<NewSeriesDraft>(emptyNewSeries);
  const [local, setLocal] = useState<LocalFile | null>(null);
  const [upload, setUpload] = useState<{
    percent: number;
    fileName: string;
  } | null>(null);
  const [errors, setErrors] = useState<{
    kind?: string;
    series?: string;
    file?: string;
    plan?: string | null;
    ageRating?: string;
    rights?: string;
  }>({});
  const [focusField, setFocusField] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const createSeries = useCreateSeries(branchId);

  const editor = useTeachingEditor({
    teaching: draft,
    branchId,
    autosave: false,
    uploading: Boolean(upload),
    initialValues: emptyTeachingForm({ preachedOn: today }),
  });
  const { form } = editor;
  const v = form.values;
  const media = useMedia(fileMediaId(v));
  const youtubeId = v.source === "YOUTUBE" ? youtubeIdOf(v.youtubeUrl) : null;
  const selectedSeries = seriesList.find((s) => s.id === v.seriesId) ?? null;

  // ── Reprise d'un brouillon (une seule fois) : type, étape atteinte, choix de publication ──
  const [resumedFor, setResumedFor] = useState<string | null>(null);
  if (draft && resumeId === draft.id && resumedFor !== draft.id) {
    setResumedFor(draft.id);
    setKind(kindOf(draft));
    const mem = remembered(draft.id);
    const raw = params.get("etape");
    setStep(
      raw !== null && Number.isFinite(Number(raw))
        ? Math.min(LAST, Math.max(0, Number(raw)))
        : (mem?.step ?? (draft.mediaId || draft.youtubeVideoId ? 2 : 1)),
    );
    setMaxStep(LAST);
    if (mem?.plan) setPlan(mem.plan);
  }

  // Heure courante (programmation dans le passé), rafraîchie chaque minute
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  // Lien local d'écoute libéré quand on change de fichier ou quitte la page
  useEffect(
    () => () => (local ? URL.revokeObjectURL(local.url) : undefined),
    [local],
  );

  // Lien « Compléter » / « Modifier » : défilement et focus sur le champ
  useEffect(() => {
    if (!focusField) return;
    const id = window.setTimeout(() => {
      const el = document.getElementById(focusField);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      el?.focus({ preventScroll: true });
    }, 250);
    const clear = window.setTimeout(() => setFocusField(null), 1500);
    return () => {
      window.clearTimeout(id);
      window.clearTimeout(clear);
    };
  }, [focusField, step]);

  /**
   * Adresse de reprise (?brouillon=…&etape=…). Les deux valeurs sont toujours écrites ensemble :
   * deux mises à jour rapprochées de l'adresse partent de la même adresse de départ.
   */
  const syncUrl = (n: number) => {
    const id = draftIdRef.current;
    if (!id) return;
    setParams(
      (p) => {
        p.set("brouillon", id);
        p.set("etape", String(n));
        return p;
      },
      { replace: true },
    );
  };

  /** Enregistre le brouillon (création la première fois) ; rien tant qu'il n'y a pas de titre. */
  const saveDraft = async (): Promise<Teaching | null> => {
    if (form.getValues().title.trim().length < 2) return null;
    const saved = await editor.save();
    if (saved) {
      remember(saved.id, { step, plan });
      if (!draftIdRef.current) {
        draftIdRef.current = saved.id;
        setDraftId(saved.id);
        syncUrl(step);
        void queryClient.invalidateQueries({
          queryKey: teachingDraftsKey(org.id),
        });
      }
    }
    return saved;
  };
  // Dernière version (appelée à la fin d'un envoi de fichier commencé plus tôt)
  const saveRef = useRef(saveDraft);
  useEffect(() => {
    saveRef.current = saveDraft;
  });

  if (branchesLoading || (draftId && teaching.isLoading))
    return <FormSkeleton />;
  if (!publishable.length && !draft) {
    return (
      <Alert color="blue" radius="lg" icon={<IconInfoCircle size={20} />}>
        {t("teachingForm.wizard.noRole")}
      </Alert>
    );
  }
  if (draftId && teaching.error) {
    return (
      <Alert
        color="blue"
        radius="lg"
        icon={<IconInfoCircle size={20} />}
        title={t("teachingForm.wizard.draftGoneTitle")}
      >
        {t("teachingForm.wizard.draftGone")}{" "}
        <Anchor component={Link} to={`${base}/teachings/new`} reloadDocument>
          {t("teachingForm.wizard.startNew")}
        </Anchor>
      </Alert>
    );
  }
  if (draft && draft.status !== "DRAFT" && !busy) {
    return (
      <Alert
        color="blue"
        radius="lg"
        icon={<IconInfoCircle size={20} />}
        title={t("teachingForm.wizard.alreadySentTitle")}
      >
        <Text size="sm" mb="sm">
          {t("teachingForm.wizard.alreadySent", { title: draft.title })}
        </Text>
        <Button component={Link} to={`${base}/teachings/${draft.id}`}>
          {t("teachingForm.wizard.openPage")}
        </Button>
      </Alert>
    );
  }
  if (!branchId) return <FormSkeleton />;

  const needsApproval = org.requireContentApproval && !org.isOrgAdmin;
  const verified = org.verificationStatus === "VERIFIED";
  const isEpisode = isEpisodeKind(kind);
  const isFilm = isFilmKind(kind);
  const w = kindWords(kind ?? "series");
  // Film, documentaire, drama : une vidéo (fichier vidéo ou YouTube)
  const isVideo = Boolean(
    youtubeId ||
      (v.source === "FILE" &&
        (local?.kind === "VIDEO" || media.data?.kind === "VIDEO")),
  );
  const branchName =
    publishable.find((b) => b.id === branchId)?.name ?? draft?.branch.name;
  const preacherLabel = (
    data.preacherOptions.find((o) => o.value === (v.preacherId ?? user?.id))
      ?.label ?? fullName(user)
  ).replace(t("teachingForm.me", { name: "" }), "");
  const fileName =
    local?.name ?? media.data?.originalName ?? upload?.fileName ?? null;

  // ── Navigation ──
  const goStep = (n: number) => {
    pauseAll();
    setStep(n);
    setMaxStep((m) => Math.max(m, n));
    if (draftIdRef.current) {
      remember(draftIdRef.current, { step: n, plan });
      syncUrl(n);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const goTo = (n: number, field?: string) => {
    goStep(n);
    if (field) setFocusField(field);
  };

  // ── Actions des étapes ──
  const chooseKind = (k: TeachingKind) => {
    setKind(k);
    setErrors({});
    form.setFieldValue("genre", kindToGenre(k) ?? null);
    if (!isEpisodeKind(k)) {
      form.setFieldValue("seriesId", null);
      form.setFieldValue("episodeNumber", "");
      setNewSeries(emptyNewSeries());
    } else if (selectedSeries && selectedSeries.type !== kindToSeriesType(k)) {
      form.setFieldValue("seriesId", null);
      form.setFieldValue("episodeNumber", "");
    }
  };

  /**
   * Série choisie : sa langue, puis le prédicateur et les thèmes du dernier épisode servent de
   * point de départ.
   */
  const selectSeries = (s: Series | null) => {
    form.setFieldValue("seriesId", s?.id ?? null);
    setErrors((e) => ({ ...e, series: undefined }));
    if (s?.language) form.setFieldValue("language", s.language);
    const last = s?.lastEpisode;
    if (!last) return;
    const cur = form.getValues();
    if (cur.themeIds.length === 0 && last.themeIds.length)
      form.setFieldValue("themeIds", last.themeIds.slice(0, 3));
    if (
      !cur.preacherId &&
      last.preacherId !== user?.id &&
      data.isManager &&
      data.preacherOptions.some((o) => o.value === last.preacherId)
    ) {
      form.setFieldValue("preacherId", last.preacherId);
    }
  };

  /** Titre (et date du message, si le nom du fichier en contient une) proposés d'après le fichier. */
  const guessTitle = (name: string | null | undefined) => {
    if (!name) return;
    const { rest, date } = splitFileDate(name);
    const cur = form.getValues();
    if (date && date <= today && (cur.preachedOn === today || !cur.preachedOn))
      form.setFieldValue("preachedOn", date);
    if (cur.title.trim().length >= 2) return;
    const guess = titleFromFileName(rest).title.slice(0, 150);
    if (guess.length >= 2) form.setFieldValue("title", guess);
  };

  const onLocalFile = (file: File) => {
    setLocal({
      name: file.name,
      url: URL.createObjectURL(file),
      kind: file.type.startsWith("video/") ? "VIDEO" : "AUDIO",
    });
    setErrors((e) => ({ ...e, file: undefined }));
    guessTitle(file.name);
  };
  const onProgress = (p: UploadProgress | null, name: string | null) =>
    setUpload(p && name ? { percent: p.percent, fileName: name } : null);
  const onUploaded = (m: Media) => {
    form.setFieldValue("mediaId", m.id);
    guessTitle(m.originalName);
    // Le brouillon garde le fichier dès la fin de l'envoi, même si l'on est passé à une autre étape
    window.setTimeout(() => void saveRef.current(), 0);
  };
  const onPickLibrary = (m: LibraryMedia) => {
    setLocal(null);
    form.setFieldValue("mediaId", m.id);
    setErrors((e) => ({ ...e, file: undefined }));
    guessTitle(m.originalName);
    void queryClient.invalidateQueries({ queryKey: ["media", m.id] });
  };

  const scheduleError = (): string | null => {
    if (plan.mode !== "SCHEDULE") return null;
    const iso = localToIso(plan.date, plan.time, tz);
    if (!iso) return t("teachingForm.wizard.err.scheduleMissing");
    if (new Date(iso).getTime() <= now + 60_000)
      return t("teachingForm.wizard.err.schedulePast");
    return null;
  };

  const next = async () => {
    setBusy(true);
    try {
      if (step === 0) {
        if (!kind)
          return setErrors({ kind: t("teachingForm.wizard.err.kind") });
        if (isEpisode && !form.getValues().seriesId) {
          if (newSeries.open && newSeries.title.trim().length >= 2) {
            // Nouvelle série remplie mais pas encore créée : on la crée pour l'utilisateur
            const s = await createSeries
              .mutateAsync({ kind, draft: newSeries })
              .catch(() => null);
            if (!s) return;
            selectSeries(s);
            form.setFieldValue("episodeNumber", 1);
            setNewSeries(emptyNewSeries());
          } else {
            setFocusField(
              newSeries.open ? "teaching-new-series" : "teaching-series",
            );
            return setErrors({
              series: newSeries.open
                ? t("teachingForm.wizard.err.seriesName", { of: w.of })
                : t(
                    kind === "podcast"
                      ? "teachingForm.wizard.err.choosePodcast"
                      : kind === "drama"
                        ? "teachingForm.wizard.err.chooseDrama"
                        : "teachingForm.wizard.err.chooseSeries",
                  ),
            });
          }
        }
        setErrors({});
        await new Promise((r) => setTimeout(r, 0));
        if (draftIdRef.current) await saveDraft();
        return goStep(1);
      }
      if (step === 1) {
        const current = form.getValues();
        if (!hasContent(current) && !(upload && current.source === "FILE")) {
          setFocusField("teaching-file");
          return setErrors({
            file: t(
              current.source === "YOUTUBE"
                ? "teachingForm.youtube.blocker"
                : "teachingForm.wizard.err.file",
            ),
          });
        }
        if (isFilm && hasContent(current) && !isVideo) {
          setFocusField("teaching-file");
          return setErrors({ file: t("teachingForm.film.videoOnly") });
        }
        setErrors({});
        guessTitle(fileName);
        await new Promise((r) => setTimeout(r, 0));
        await saveDraft();
        return goStep(2);
      }
      if (step === 2) {
        const check = form.validate();
        if (check.hasErrors) {
          const first = Object.keys(check.errors)[0];
          setFocusField(
            first === "preachedOn" ? "teaching-date" : "teaching-title",
          );
          return;
        }
        if (isFilm) {
          const cur = form.getValues();
          const filmErrors = {
            ageRating: cur.ageRating
              ? undefined
              : t("teachingForm.film.ageRequired"),
            rights: cur.rightsAttested
              ? undefined
              : t("teachingForm.film.rightsRequired"),
          };
          if (filmErrors.ageRating || filmErrors.rights) {
            setErrors(filmErrors);
            setFocusField(
              filmErrors.ageRating ? "teaching-age" : "teaching-rights",
            );
            // Le brouillon garde déjà ce qui est saisi
            await saveDraft();
            return;
          }
          setErrors({});
        }
        if (!(await saveDraft())) return;
        return goStep(3);
      }
      if (step === 3) {
        const err = scheduleError();
        if (err) return setErrors({ plan: err });
        setErrors({});
        if (draftIdRef.current) remember(draftIdRef.current, { step: 4, plan });
        await saveDraft();
        return goStep(4);
      }
    } finally {
      setBusy(false);
    }
  };

  const finish = async () => {
    setBusy(true);
    try {
      const saved = await saveDraft();
      if (!saved) return;
      if (plan.mode === "DRAFT") {
        notifySuccess(t("teachingForm.wizard.draftSaved"));
        remember(saved.id, { step: LAST, plan });
        editor.allowLeave();
        await queryClient.invalidateQueries({
          queryKey: ["organizations", org.id],
        });
        navigate(`${base}/teachings?status=DRAFT`);
        return;
      }
      const scheduledAt =
        plan.mode === "SCHEDULE"
          ? (localToIso(plan.date, plan.time, tz) ?? undefined)
          : undefined;
      const updated = await api.post<Teaching>(
        `/teachings/${saved.id}/publish`,
        scheduledAt ? { scheduledAt } : {},
      );
      forget(saved.id);
      notifySuccess(
        updated.status === "PENDING_APPROVAL"
          ? t("teachingForm.wizard.sentForApproval")
          : scheduledAt
            ? t("teachingForm.wizard.scheduled", {
                date: dayjs(scheduledAt)
                  .tz(tz)
                  .format(
                    lang === "en"
                      ? "dddd, MMMM D [at] h:mm A"
                      : "dddd D MMMM [à] HH:mm",
                  ),
              })
            : t("teachingForm.wizard.published"),
      );
      queryClient.setQueryData(
        ["teachings", updated.id],
        (old: Teaching | undefined) => (old ? { ...old, ...updated } : updated),
      );
      await queryClient.invalidateQueries({ queryKey: ["organizations"] });
      editor.allowLeave();
      navigate(`${base}/teachings/${saved.id}`, { replace: true });
    } catch (e) {
      notifyError(e);
    } finally {
      setBusy(false);
    }
  };

  const leaveToBatch = () => {
    if (!upload) return onBatch();
    modals.openConfirmModal({
      title: t("teachingForm.wizard.uploadingTitle"),
      children: <Text size="sm">{t("teachingForm.wizard.uploadingText")}</Text>,
      labels: {
        confirm: t("teachingForm.wizard.switchAnyway"),
        cancel: t("teachingForm.wizard.stayAndWait"),
      },
      confirmProps: { color: "orange" },
      onConfirm: onBatch,
    });
  };

  // ── Ce qui manque avant l'envoi ──
  const publishing = plan.mode !== "DRAFT";
  const blockers: FormBlocker[] = [];
  if (!kind)
    blockers.push({
      text: t("teachingForm.wizard.block.kind"),
      step: 0,
      field: "teaching-kind",
    });
  else if (isEpisode && !v.seriesId)
    blockers.push({
      text: t("teachingForm.wizard.block.series", { the: w.the }),
      step: 0,
      field: "teaching-series",
    });
  if (upload && v.source === "FILE")
    blockers.push({
      text: t("teachingForm.wizard.block.uploading", {
        percent: upload.percent,
      }),
    });
  else if (!hasContent(v) && publishing)
    blockers.push({
      text: t(
        v.source === "YOUTUBE"
          ? "teachingForm.youtube.blocker"
          : "teachingForm.wizard.block.file",
      ),
      step: 1,
      field: "teaching-file",
    });
  if (isFilm && publishing && hasContent(v) && !isVideo && !upload)
    blockers.push({
      text: t("teachingForm.film.videoOnly"),
      step: 1,
      field: "teaching-file",
    });
  if (media.data?.status === "FAILED")
    blockers.push({
      text: t("teachingForm.wizard.block.failed"),
      step: 1,
      field: "teaching-file",
    });
  if (v.title.trim().length < 2)
    blockers.push({
      text: t("teachingForm.wizard.block.title"),
      step: 2,
      field: "teaching-title",
    });
  if (isFilm && publishing) {
    if (!v.ageRating)
      blockers.push({
        text: t("teachingForm.film.ageRequired"),
        step: 2,
        field: "teaching-age",
      });
    if (!v.rightsAttested)
      blockers.push({
        text: t("teachingForm.film.rightsRequired"),
        step: 2,
        field: "teaching-rights",
      });
  }
  if (publishing) {
    if (!verified)
      blockers.push({
        text: t("teachingForm.wizard.block.verify"),
        step: 3,
        field: "teaching-publish",
      });
    if (
      media.data &&
      (media.data.status === "PROCESSING" || media.data.status === "UPLOADED")
    )
      blockers.push({ text: t("teachingForm.wizard.block.processing") });
    const err = scheduleError();
    if (err)
      blockers.push({ text: err, step: 3, field: "teaching-schedule-date" });
  }

  // ── Textes du résumé et du récapitulatif ──
  const kindText = !kind
    ? t("teachingForm.wizard.kind.toChoose")
    : kind === "single"
      ? t("teachingForm.wizard.kind.single")
      : kind === "film" || kind === "documentary"
        ? t(`teachingForm.wizard.kind.${kind}`)
      : selectedSeries
        ? `${t("teachingForm.wizard.seriesLabel", { of: w.Label, title: selectedSeries.title })}${v.episodeNumber ? t("teachingForm.wizard.kind.episodeNumber", { n: v.episodeNumber }) : ""}`
        : t(
            kind === "podcast"
              ? "teachingForm.wizard.kind.podcastEpisode"
              : kind === "drama"
                ? "teachingForm.wizard.kind.dramaEpisode"
                : "teachingForm.wizard.kind.seriesEpisode",
          );
  const fileText = youtubeId
    ? t("teachingForm.youtube.summary")
    : v.source === "YOUTUBE"
      ? t("teachingForm.youtube.none")
      : upload
        ? t("teachingForm.wizard.file.uploading", { percent: upload.percent })
        : v.mediaId
          ? `${fileName ?? t("teachingForm.wizard.file.sent")}${media.data?.durationSec ? ` · ${formatDuration(media.data.durationSec)}` : ""}${
              media.data?.status === "READY"
                ? t("teachingForm.wizard.file.ready")
                : media.data?.status === "FAILED"
                  ? t("teachingForm.wizard.file.failed")
                  : media.data
                    ? t("teachingForm.wizard.file.preparing")
                    : ""
            }`
          : t("teachingForm.wizard.file.none");
  const planText =
    plan.mode === "DRAFT"
      ? t("teachingForm.wizard.plan.draft")
      : plan.mode === "SCHEDULE"
        ? t(
            needsApproval
              ? "teachingForm.wizard.plan.scheduleAfterApproval"
              : "teachingForm.wizard.plan.schedule",
            {
              date:
                plan.date && plan.time
                  ? dayjs(`${plan.date} ${plan.time}`).format(
                      lang === "en"
                        ? "MMMM D, YYYY [at] h:mm A"
                        : "D MMMM YYYY [à] HH:mm",
                    )
                  : "—",
            },
          )
        : needsApproval
          ? t("teachingForm.wizard.plan.approval")
          : t("teachingForm.wizard.plan.now");
  const themeNames = [...(data.themes.data ?? []), ...data.extraThemes]
    .filter((th) => v.themeIds.includes(th.id))
    .map((th) => th.name);
  const coverText = v.coverId
    ? t("teachingForm.wizard.cover.yours")
    : selectedSeries?.coverId
      ? t("teachingForm.wizard.cover.series", { of: w.of })
      : t("teachingForm.wizard.cover.auto");
  const rows: RecapRow[] = [
    {
      label: t("teachingForm.wizard.row.type"),
      value: kindText,
      step: 0,
      field: isEpisode ? "teaching-episode" : "teaching-kind",
    },
    {
      label: t("teachingForm.wizard.row.file"),
      value: fileText,
      step: 1,
      field: "teaching-file",
    },
    {
      label: t("teachingForm.wizard.row.title"),
      value: v.title.trim() || "—",
      step: 2,
      field: "teaching-title",
    },
    {
      label: isEpisode
        ? t("teachingForm.wizard.row.shortDescription")
        : t("teachingForm.wizard.row.presentation"),
      value:
        v.description.trim() ||
        (isEpisode ? t("teachingForm.wizard.row.noDescription") : "—"),
      step: 2,
      field: "teaching-description",
    },
    {
      label: t("teachingForm.wizard.row.preacher"),
      value: preacherLabel,
      step: 2,
      field: "teaching-preacher",
    },
    {
      label: t("teachingForm.wizard.row.date"),
      value: v.preachedOn
        ? dayjs(v.preachedOn).format(
            lang === "en" ? "dddd, MMMM D, YYYY" : "dddd D MMMM YYYY",
          )
        : "—",
      step: 2,
      field: "teaching-date",
    },
    {
      label: t("teachingForm.wizard.row.verses"),
      value: v.bibleReferences.join(" · ") || "—",
      step: 2,
    },
    {
      label: t("teachingForm.wizard.row.themes"),
      value: themeNames.join(", ") || "—",
      step: 2,
    },
    { label: t("teachingForm.wizard.row.image"), value: coverText, step: 2 },
    ...(isFilm
      ? [
          {
            label: t("teachingForm.film.ageLabel"),
            value: v.ageRating ? t(`labels.ageRating.${v.ageRating}`) : "—",
            step: 2,
            field: "teaching-age",
          },
          {
            label: t("teachingForm.film.posterLabel"),
            value: v.posterId
              ? t("teachingForm.film.posterYours")
              : t("teachingForm.film.posterNone"),
            step: 2,
          },
          {
            label: t("teachingForm.film.accessLabel"),
            value: t(`labels.contentAccess.${v.access}`),
            step: 2,
            field: "teaching-access",
          },
          {
            label: t("teachingForm.film.rightsRow"),
            value: v.rightsAttested
              ? t("teachingForm.film.rightsYes")
              : t("teachingForm.film.rightsNo"),
            step: 2,
            field: "teaching-rights",
          },
        ]
      : []),
    {
      label: t("teachingForm.wizard.row.language"),
      value: languageLabel(v.language),
      step: 2,
      field: "teaching-language",
    },
    {
      label: t("teachingForm.wizard.row.comments"),
      value: v.commentsEnabled
        ? t("teachingForm.wizard.row.commentsOn")
        : t("teachingForm.wizard.row.commentsOff"),
      step: 2,
      field: "teaching-comments",
    },
    ...(publishable.length > 1 && branchName
      ? [
          {
            label: t("teachingForm.wizard.row.branch"),
            value: branchName,
            step: 0,
            field: "teaching-branch",
          },
        ]
      : []),
    {
      label: t("teachingForm.wizard.row.publish"),
      value: planText,
      step: 3,
      field: "teaching-publish",
    },
  ];

  const src = local?.url ?? media.data?.previewUrl ?? null;
  const player =
    src && fileMediaId(v) ? (
      <div className={classes.panel}>
        <Text fw={700} mb="xs">
          {t("teachingForm.wizard.lastListen")}
        </Text>
        <PreviewPlayer
          key={src}
          id="teaching-review-preview"
          src={src}
          kind={
            local?.kind ?? (media.data?.kind === "VIDEO" ? "VIDEO" : "AUDIO")
          }
          label={v.title.trim() || t("teachingForm.file.theMessage")}
        />
      </div>
    ) : null;

  const preview = (
    <AppPreview
      seed={draft?.id ?? "nouveau"}
      title={v.title}
      preacherName={preacherLabel}
      preacherTitle={
        v.preacherId && v.preacherId !== user?.id
          ? undefined
          : user?.preacherTitle
      }
      orgName={org.acronym ?? org.name}
      coverUrl={
        v.coverId === (draft?.coverId ?? null)
          ? !v.coverId && !selectedSeries?.coverUrl && youtubeId
            ? youtubeThumbnailUrl(youtubeId)
            : (draft?.coverUrl ?? selectedSeries?.coverUrl)
          : null
      }
      fallbackUrl={org.logoUrl}
      durationSec={media.data?.durationSec}
      kind={
        youtubeId || media.data?.kind === "VIDEO" || local?.kind === "VIDEO"
          ? "VIDEO"
          : fileMediaId(v)
            ? "AUDIO"
            : null
      }
      seriesTitle={selectedSeries?.title}
      episodeNumber={v.episodeNumber}
      themes={themeNames}
    />
  );

  const saveIndicator = draftId ? (
    <DraftSaveIndicator
      save={{ state: editor.saveState, at: editor.savedAt }}
      onRetry={() => void saveDraft()}
    />
  ) : (
    <Text size="sm" c="dimmed">
      {v.title.trim().length >= 2
        ? t("teachingForm.wizard.saveOnNext")
        : t("teachingForm.wizard.saveWhenTitled")}
    </Text>
  );

  // ── Contenu des étapes (toutes montées : un envoi en cours continue quand on change d'étape) ──
  const stepContent: ReactNode[] = [
    <EditorCard
      key="type"
      title={t("teachingForm.wizard.card.typeTitle")}
      description={t("teachingForm.wizard.card.typeDesc")}
    >
      <Stack gap="xl">
        {publishable.length > 1 && (
          <Select
            id="teaching-branch"
            label={t("teachingForm.wizard.branch")}
            description={
              draftId
                ? t("teachingForm.wizard.branchLocked")
                : t("teachingForm.wizard.branchHelp")
            }
            size="md"
            data={publishable.map((b) => ({
              value: b.id,
              label: `${"— ".repeat(b.depth)}${b.name}`,
            }))}
            value={branchId}
            onChange={(id) => {
              if (!id || id === branchId) return;
              setChosenBranch(id);
              form.setFieldValue("seriesId", null);
              form.setFieldValue("episodeNumber", "");
              setNewSeries(emptyNewSeries());
            }}
            allowDeselect={false}
            disabled={Boolean(draftId)}
            maw={480}
          />
        )}
        <TypeChoice
          value={kind}
          onChange={chooseKind}
          onBatch={leaveToBatch}
          error={errors.kind}
          films={org.kind !== "SERVANT_CHANNEL"}
        />
        {isEpisodeKind(kind) && (
          <div>
            <Title order={4} mb={4}>
              {kind === "podcast"
                ? t("teachingForm.wizard.whichPodcast")
                : kind === "drama"
                  ? t("teachingForm.wizard.whichDrama")
                  : t("teachingForm.wizard.whichSeries")}
            </Title>
            <Text size="sm" c="dimmed" mb="md">
              {kind === "podcast"
                ? t("teachingForm.wizard.whichPodcastHelp")
                : kind === "drama"
                  ? t("teachingForm.wizard.whichDramaHelp")
                  : t("teachingForm.wizard.whichSeriesHelp")}
            </Text>
            <SeriesPicker
              kind={kind}
              branchId={branchId}
              seriesList={seriesList}
              loading={data.series.isLoading}
              isManager={data.isManager}
              seriesId={v.seriesId}
              episodeNumber={v.episodeNumber}
              onSelect={selectSeries}
              onEpisodeChange={(n) => form.setFieldValue("episodeNumber", n)}
              newSeries={newSeries}
              onNewSeriesChange={setNewSeries}
              error={errors.series}
            />
          </div>
        )}
      </Stack>
    </EditorCard>,
    <EditorCard
      key="file"
      title={t("teachingForm.wizard.card.fileTitle")}
      description={t("teachingForm.wizard.card.fileDesc")}
    >
      <Stack gap="md">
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
          onSourceChange={(s) => {
            form.setFieldValue("source", s);
            setErrors((e) => ({ ...e, file: undefined }));
          }}
          youtubeUrl={v.youtubeUrl}
          youtubeError={form.errors.youtubeUrl as string | undefined}
          onYoutubeUrl={(url) => {
            form.setFieldValue("youtubeUrl", url);
            setErrors((e) => ({ ...e, file: undefined }));
          }}
        />
        {errors.file && (
          <Text size="sm" c="orange.8" role="alert">
            {errors.file}
          </Text>
        )}
        {upload && (
          <Text size="sm" c="dimmed">
            {t("teachingForm.wizard.uploadContinues")}
          </Text>
        )}
      </Stack>
    </EditorCard>,
    <Stack key="info" gap="lg">
    <EditorCard
      title={t("teachingForm.wizard.card.infoTitle")}
      description={
        isEpisode
          ? t("teachingForm.wizard.card.infoEpisode")
          : t("teachingForm.wizard.card.infoSingle")
      }
    >
      <InfoFields
        form={form}
        episode={isEpisode}
        seriesLabel={
          selectedSeries
            ? t("teachingForm.wizard.seriesLabel", {
                of: w.of,
                title: selectedSeries.title,
              })
            : undefined
        }
        branchId={branchId}
        teaching={draft}
        themes={data.themes.data ?? []}
        extraThemes={data.extraThemes}
        isManager={data.isManager}
        preacherOptions={data.preacherOptions}
        today={today}
        forceOpen={Boolean(focusField && MORE_FIELDS.includes(focusField))}
      />
    </EditorCard>
    {isFilm && (
      <EditorCard
        title={t("teachingForm.film.cardTitle")}
        description={t("teachingForm.film.cardDesc")}
      >
        <FilmFields
          branchId={branchId}
          ageRating={v.ageRating}
          onAgeRating={(a) => {
            form.setFieldValue("ageRating", a);
            setErrors((e) => ({ ...e, ageRating: undefined }));
          }}
          posterId={v.posterId}
          posterUrl={
            v.posterId && v.posterId === draft?.posterId
              ? draft?.posterUrl
              : null
          }
          onPoster={(id) => form.setFieldValue("posterId", id)}
          access={v.access}
          rightsAttested={v.rightsAttested}
          onRightsAttested={(r) => {
            form.setFieldValue("rightsAttested", r);
            setErrors((e) => ({ ...e, rights: undefined }));
          }}
          firstReview={!org.filmsApprovedAt}
          errors={{ ageRating: errors.ageRating, rights: errors.rights }}
        />
      </EditorCard>
    )}
    </Stack>,
    <EditorCard
      key="publish"
      title={t("teachingForm.wizard.card.publishTitle")}
      description={t("teachingForm.wizard.card.publishDesc")}
    >
      <PublishChoice
        value={plan}
        onChange={(p) => {
          setPlan(p);
          setErrors((e) => ({ ...e, plan: null }));
        }}
        tz={tz}
        needsApproval={needsApproval}
        verified={verified}
        error={errors.plan}
      />
    </EditorCard>,
    <EditorCard
      key="review"
      title={t("teachingForm.wizard.card.reviewTitle")}
      description={t("teachingForm.wizard.card.reviewDesc")}
    >
      <ReviewPanel
        blockers={blockers}
        rows={rows}
        player={player}
        preview={preview}
        onGo={goTo}
      />
    </EditorCard>,
  ];

  const primaryLabel =
    plan.mode === "DRAFT"
      ? t("common.saveDraft")
      : needsApproval
        ? t("teachingForm.publish.nowApproval")
        : plan.mode === "SCHEDULE"
          ? t("teachingForm.wizard.primary.schedule")
          : t("teachingForm.publish.now");
  const primaryIcon =
    plan.mode === "DRAFT" ? (
      <IconDeviceFloppy size={20} />
    ) : plan.mode === "SCHEDULE" ? (
      <IconCalendarClock size={20} />
    ) : (
      <IconSend size={20} />
    );
  const primaryDisabled = blockers.length > 0;

  const summaryRows = [
    { label: t("teachingForm.wizard.row.type"), value: kindText },
    { label: t("teachingForm.wizard.row.file"), value: fileText },
    { label: t("teachingForm.wizard.row.title"), value: v.title.trim() || "—" },
    { label: t("teachingForm.wizard.row.preacher"), value: preacherLabel },
    {
      label: t("teachingForm.wizard.row.date"),
      value: v.preachedOn ? dayjs(v.preachedOn).format(dateFormat()) : "—",
    },
    ...(publishable.length > 1 && branchName
      ? [{ label: t("teachingForm.wizard.row.branch"), value: branchName }]
      : []),
    { label: t("teachingForm.wizard.row.publish"), value: planText },
  ];

  return (
    <div className={`${editorClasses.editor} ${classes.form}`}>
      <Group
        justify="space-between"
        align="flex-end"
        mb="md"
        wrap="wrap"
        gap="xs"
      >
        <div>
          <Title order={2}>
            {v.title.trim() ||
              (isEpisode
                ? t("teachingForm.wizard.newEpisode")
                : kind === "film"
                  ? t("teachingForm.wizard.newFilm")
                  : kind === "documentary"
                    ? t("teachingForm.wizard.newDocumentary")
                    : t("teachingForm.wizard.newMessage"))}
          </Title>
          <Text c="dimmed" size="sm" mt={4}>
            {t("teachingForm.wizard.intro")}
          </Text>
        </div>
        {!isWide && saveIndicator}
      </Group>

      <Stepper
        active={step}
        onStepClick={(i) => (i <= maxStep ? goStep(i) : undefined)}
        allowNextStepsSelect={false}
        size={isPhone ? "xs" : "sm"}
        iconSize={isPhone ? 30 : 38}
        mb="lg"
      >
        {STEPS.map((st, i) => (
          <Stepper.Step
            key={st}
            label={
              isPhone
                ? undefined
                : `${i + 1}. ${t(`teachingForm.wizard.step.${st}`)}`
            }
            description={
              isPhone ? undefined : t(`teachingForm.wizard.step.${st}Desc`)
            }
            aria-label={t("teachingForm.wizard.stepAria", {
              n: i + 1,
              label: t(`teachingForm.wizard.step.${st}`),
            })}
            allowStepSelect={i <= maxStep}
          />
        ))}
      </Stepper>
      {isPhone && (
        <Text fw={700} mb="sm">
          {t("teachingForm.wizard.stepOf", {
            n: step + 1,
            total: STEPS.length,
            label: t(`teachingForm.wizard.step.${STEPS[step]}`),
          })}
        </Text>
      )}

      {!isWide && (
        <Card
          radius="lg"
          p="sm"
          mb="md"
          aria-label={t("teachingForm.wizard.summary")}
        >
          <Text size="sm" lineClamp={2}>
            <b>{kindText}</b> · {fileText}
            {v.title.trim()
              ? ` · ${lang === "en" ? `“${v.title.trim()}”` : `« ${v.title.trim()} »`}`
              : ""}{" "}
            · {planText}
          </Text>
        </Card>
      )}

      <Grid gap="lg">
        <Grid.Col span={{ base: 12, md: isWide ? 8 : 12 }}>
          {stepContent.map((c, i) => (
            <div key={i} hidden={i !== step}>
              {c}
            </div>
          ))}
        </Grid.Col>
        {isWide && (
          <Grid.Col span={4}>
            <Card
              radius="xl"
              p="lg"
              className={classes.summary}
              aria-label={t("teachingForm.wizard.summary")}
            >
              <Title order={4} mb="sm">
                {t("teachingForm.wizard.summary")}
              </Title>
              <Stack gap="xs">
                {summaryRows.map((r) => (
                  <div key={r.label}>
                    <Text size="xs" c="dimmed">
                      {r.label}
                    </Text>
                    <Text size="sm" fw={600} lineClamp={2}>
                      {r.value}
                    </Text>
                  </div>
                ))}
                <Divider my={4} />
                {saveIndicator}
              </Stack>
            </Card>
          </Grid.Col>
        )}
      </Grid>

      <Group
        justify="space-between"
        className={editorClasses.stickyBar}
        wrap="nowrap"
        gap="sm"
      >
        {step > 0 ? (
          <Button
            size="lg"
            variant="default"
            leftSection={<IconArrowLeft size={18} />}
            onClick={() => goStep(step - 1)}
            disabled={busy}
          >
            {t("common.back")}
          </Button>
        ) : (
          <span />
        )}
        {step < LAST ? (
          <Group gap="sm" wrap="nowrap">
            {step === 1 && !hasContent(v) && !upload && (
              <Button
                size="lg"
                variant="subtle"
                color="gray"
                onClick={() => goStep(2)}
                visibleFrom="sm"
              >
                {t("teachingForm.wizard.addLater")}
              </Button>
            )}
            <Button
              size="lg"
              rightSection={<IconArrowRight size={18} />}
              loading={busy || editor.saving}
              onClick={() => void next()}
            >
              {t("common.next")}
            </Button>
          </Group>
        ) : (
          <Stack gap={4} align="flex-end" style={{ minWidth: 0 }}>
            <Button
              size="lg"
              leftSection={primaryIcon}
              loading={busy}
              disabled={primaryDisabled}
              onClick={() => void finish()}
            >
              {primaryLabel}
            </Button>
            {primaryDisabled && (
              <Text size="xs" c="dimmed" ta="right">
                {upload
                  ? t("teachingForm.wizard.waitUpload")
                  : t("teachingForm.wizard.completeAbove")}
              </Text>
            )}
          </Stack>
        )}
      </Group>
    </div>
  );
}
