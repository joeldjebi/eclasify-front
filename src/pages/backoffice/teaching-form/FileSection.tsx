import {
  Alert,
  Button,
  Group,
  SegmentedControl,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";
import {
  IconBooks,
  IconBrandYoutube,
  IconHeadphones,
  IconInfoCircle,
  IconUpload,
} from "@tabler/icons-react";
import { useState } from "react";
import type { UploadProgress } from "@/api/client";
import type { LibraryMedia, Media } from "@/api/types";
import { MediaUploader } from "@/components/MediaUploader";
import { useT } from "@/i18n";
import { youtubeEmbedUrl, youtubeIdOf } from "@/utils/youtube";
import type { ContentSource } from "../teaching-editor/useTeachingEditor";
import { PreviewPlayer } from "../series-batch/PreviewPlayer";
import classes from "./form.module.css";
import { MediaLibraryPicker } from "./MediaLibraryPicker";

/** Fichier choisi sur l'ordinateur pendant cette visite : écouté sans attendre la fin de l'envoi. */
export interface LocalFile {
  name: string;
  url: string;
  kind: "AUDIO" | "VIDEO";
}

/**
 * Le fichier du message : dépôt audio ou vidéo avec progression, ou choix dans la médiathèque,
 * puis écoute (ou visionnage) avant l'envoi pour vérifier que c'est le bon. Ou bien un lien
 * YouTube : la vidéo reste sur YouTube et se lit dans l'application avec le lecteur intégré.
 */
export function FileSection({
  orgId,
  branchId,
  mediaId,
  media,
  local,
  title,
  onLocalFile,
  onProgress,
  onUploaded,
  onPickLibrary,
  source,
  onSourceChange,
  youtubeUrl,
  youtubeError,
  onYoutubeUrl,
}: {
  orgId: string;
  branchId: string;
  mediaId: string | null;
  media: Media | undefined;
  local: LocalFile | null;
  /** Titre du message (libellé du lecteur) */
  title: string;
  onLocalFile: (file: File) => void;
  onProgress: (p: UploadProgress | null, fileName: string | null) => void;
  onUploaded: (m: Media) => void;
  onPickLibrary: (m: LibraryMedia) => void;
  source: ContentSource;
  onSourceChange: (s: ContentSource) => void;
  youtubeUrl: string;
  youtubeError?: string | null;
  onYoutubeUrl: (url: string) => void;
}) {
  const { t } = useT();
  const [libraryOpen, setLibraryOpen] = useState(false);
  // Écoute : le fichier local tant qu'il est là, sinon le fichier envoyé
  const src = local?.url ?? media?.previewUrl ?? null;
  const kind = local?.kind ?? (media?.kind === "VIDEO" ? "VIDEO" : "AUDIO");

  const youtubeId = youtubeIdOf(youtubeUrl);

  const chooser = (
    <SegmentedControl
      value={source}
      onChange={(value) => onSourceChange(value as ContentSource)}
      aria-label={t("teachingForm.youtube.sourceLabel")}
      data={[
        {
          value: "FILE",
          label: (
            <Group gap={6} wrap="nowrap" justify="center">
              <IconUpload size={16} />
              {t("teachingForm.youtube.sourceFile")}
            </Group>
          ),
        },
        {
          value: "YOUTUBE",
          label: (
            <Group gap={6} wrap="nowrap" justify="center">
              <IconBrandYoutube size={16} />
              {t("teachingForm.youtube.sourceYoutube")}
            </Group>
          ),
        },
      ]}
    />
  );

  if (source === "YOUTUBE") {
    return (
      <Stack gap="lg">
        {chooser}
        <TextInput
          id="teaching-file"
          label={t("teachingForm.youtube.label")}
          description={t("teachingForm.youtube.description")}
          placeholder="https://www.youtube.com/watch?v=…"
          leftSection={<IconBrandYoutube size={18} />}
          value={youtubeUrl}
          onChange={(e) => onYoutubeUrl(e.currentTarget.value)}
          error={
            youtubeError ||
            (youtubeUrl.trim() && !youtubeId
              ? t("teachingForm.youtube.invalid")
              : null)
          }
        />
        {youtubeId && (
          <div className={classes.panel}>
            <Text fw={700} mb="xs">
              {t("teachingForm.file.watchBefore")}
            </Text>
            <div
              style={{
                aspectRatio: "16 / 9",
                borderRadius: 12,
                overflow: "hidden",
                background: "#000",
              }}
            >
              <iframe
                key={youtubeId}
                src={youtubeEmbedUrl(youtubeId)}
                title={title.trim() || t("teachingForm.file.theMessage")}
                style={{
                  width: "100%",
                  height: "100%",
                  border: 0,
                  display: "block",
                }}
                allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
        )}
        <Alert
          variant="light"
          color="gray"
          icon={<IconInfoCircle size={18} />}
          title={t("teachingForm.youtube.limitsTitle")}
        >
          {t("teachingForm.youtube.limits")}
        </Alert>
      </Stack>
    );
  }

  return (
    <Stack gap="lg">
      {chooser}
      <MediaUploader
        branchId={branchId}
        kind="SERMON"
        mediaId={mediaId}
        onUploaded={onUploaded}
        onFileSelected={onLocalFile}
        onProgress={onProgress}
        buttonId="teaching-file"
        extraActions={
          <Button
            variant="subtle"
            leftSection={<IconBooks size={18} />}
            onClick={() => setLibraryOpen(true)}
          >
            {t("teachingForm.file.pickLibrary")}
          </Button>
        }
      />

      {src && (mediaId || local) && (
        <div className={classes.panel}>
          <Group gap="xs" mb="xs">
            <IconHeadphones size={20} color="var(--app-accent-text)" />
            <Text fw={700}>
              {kind === "VIDEO"
                ? t("teachingForm.file.watchBefore")
                : t("teachingForm.file.listenBefore")}
            </Text>
          </Group>
          <Text size="sm" c="dimmed" mb="sm">
            {t("teachingForm.file.checkHint")}
          </Text>
          <PreviewPlayer
            key={src}
            id="teaching-file-preview"
            src={src}
            kind={kind}
            label={
              title.trim() || local?.name || t("teachingForm.file.theMessage")
            }
          />
        </div>
      )}

      <MediaLibraryPicker
        orgId={orgId}
        opened={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        onPick={onPickLibrary}
        currentId={mediaId}
      />
    </Stack>
  );
}
