import { Button, Group, Stack, Text } from '@mantine/core';
import { IconBooks, IconHeadphones } from '@tabler/icons-react';
import { useState } from 'react';
import type { UploadProgress } from '@/api/client';
import type { LibraryMedia, Media } from '@/api/types';
import { MediaUploader } from '@/components/MediaUploader';
import { useT } from '@/i18n';
import { PreviewPlayer } from '../series-batch/PreviewPlayer';
import classes from './form.module.css';
import { MediaLibraryPicker } from './MediaLibraryPicker';

/** Fichier choisi sur l'ordinateur pendant cette visite : écouté sans attendre la fin de l'envoi. */
export interface LocalFile {
  name: string;
  url: string;
  kind: 'AUDIO' | 'VIDEO';
}

/**
 * Le fichier du message : dépôt audio ou vidéo avec progression, ou choix dans la médiathèque,
 * puis écoute (ou visionnage) avant l'envoi pour vérifier que c'est le bon.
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
}) {
  const { t } = useT();
  const [libraryOpen, setLibraryOpen] = useState(false);
  // Écoute : le fichier local tant qu'il est là, sinon le fichier envoyé
  const src = local?.url ?? media?.previewUrl ?? null;
  const kind = local?.kind ?? (media?.kind === 'VIDEO' ? 'VIDEO' : 'AUDIO');

  return (
    <Stack gap="lg">
      <MediaUploader
        branchId={branchId}
        kind="SERMON"
        mediaId={mediaId}
        onUploaded={onUploaded}
        onFileSelected={onLocalFile}
        onProgress={onProgress}
        buttonId="teaching-file"
        extraActions={
          <Button variant="subtle" leftSection={<IconBooks size={18} />} onClick={() => setLibraryOpen(true)}>
            {t('teachingForm.file.pickLibrary')}
          </Button>
        }
      />

      {src && (mediaId || local) && (
        <div className={classes.panel}>
          <Group gap="xs" mb="xs">
            <IconHeadphones size={20} color="var(--app-accent-text)" />
            <Text fw={700}>{kind === 'VIDEO' ? t('teachingForm.file.watchBefore') : t('teachingForm.file.listenBefore')}</Text>
          </Group>
          <Text size="sm" c="dimmed" mb="sm">
            {t('teachingForm.file.checkHint')}
          </Text>
          <PreviewPlayer key={src} id="teaching-file-preview" src={src} kind={kind} label={title.trim() || local?.name || t('teachingForm.file.theMessage')} />
        </div>
      )}

      <MediaLibraryPicker orgId={orgId} opened={libraryOpen} onClose={() => setLibraryOpen(false)} onPick={onPickLibrary} currentId={mediaId} />
    </Stack>
  );
}
