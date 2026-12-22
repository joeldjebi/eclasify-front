import { Alert, Box, Button, Checkbox, Group, Image, Radio, Select, Stack, Text } from '@mantine/core';
import { IconInfoCircle, IconPhotoOff } from '@tabler/icons-react';
import type { AgeRating, ContentAccess } from '@/api/types';
import { MediaUploader } from '@/components/MediaUploader';
import { useT } from '@/i18n';

const AGE_RATINGS: AgeRating[] = ['ALL', 'AGE_12', 'AGE_16'];

/** Accès proposés : seul « Gratuit » existe pour l'instant ; les autres sont annoncés, pas encore choisissables. */
const ACCESS_SOON = ['PAID', 'SUBSCRIPTION'] as const;

/**
 * Réglages propres aux films, documentaires et dramas : âge conseillé, affiche verticale, accès et
 * (pour un titre) attestation des droits de diffusion. Sert à l'enseignement et à la série drama.
 */
export function FilmFields({
  branchId,
  ageRating,
  onAgeRating,
  posterId,
  posterUrl,
  onPoster,
  access,
  rightsAttested,
  onRightsAttested,
  firstReview = false,
  errors = {},
}: {
  branchId: string;
  ageRating: AgeRating | null;
  onAgeRating: (v: AgeRating) => void;
  posterId: string | null;
  /** Affiche déjà enregistrée (lien signé), montrée tant qu'elle n'est pas remplacée */
  posterUrl?: string | null;
  onPoster: (id: string | null) => void;
  access: ContentAccess;
  /** Absent : pas d'attestation (série drama, attestée épisode par épisode) */
  rightsAttested?: boolean;
  onRightsAttested?: (v: boolean) => void;
  /** Premier film du ministère : vérifié par l'équipe Eclesify avant d'apparaître */
  firstReview?: boolean;
  errors?: { ageRating?: string; rights?: string };
}) {
  const { t } = useT();
  return (
    <Stack gap="lg">
      {firstReview && (
        <Alert color="blue" radius="md" icon={<IconInfoCircle size={18} />}>
          {t('teachingForm.film.firstReview')}
        </Alert>
      )}
      <Radio.Group
        id="teaching-age"
        label={t('teachingForm.film.ageLabel')}
        description={t('teachingForm.film.ageHelp')}
        value={ageRating ?? ''}
        onChange={(v) => onAgeRating(v as AgeRating)}
        error={errors.ageRating}
        withAsterisk
      >
        <Group mt="xs" gap="lg">
          {AGE_RATINGS.map((a) => (
            <Radio key={a} value={a} label={t(`labels.ageRating.${a}`)} />
          ))}
        </Group>
      </Radio.Group>

      <Box>
        <Text fw={600} size="sm">
          {t('teachingForm.film.posterLabel')}
        </Text>
        <Text size="xs" c="dimmed" mb="xs">
          {t('teachingForm.film.posterHelp')}
        </Text>
        <Group align="flex-start" gap="md" wrap="nowrap">
          {posterUrl && posterId && (
            <Image src={posterUrl} alt="" w={80} h={120} radius="sm" fit="cover" style={{ flexShrink: 0 }} />
          )}
          <Stack gap={4} style={{ flex: 1, minWidth: 0 }}>
            <MediaUploader branchId={branchId} kind="IMAGE" compact mediaId={posterId} onUploaded={(m) => onPoster(m.id)} />
            {posterId && (
              <Button variant="subtle" color="gray" size="xs" leftSection={<IconPhotoOff size={14} />} onClick={() => onPoster(null)} style={{ alignSelf: 'flex-start' }}>
                {t('teachingForm.film.posterRemove')}
              </Button>
            )}
          </Stack>
        </Group>
      </Box>

      <Select
        id="teaching-access"
        label={t('teachingForm.film.accessLabel')}
        description={t('teachingForm.film.accessHelp')}
        value={access}
        onChange={() => undefined}
        allowDeselect={false}
        data={[
          { value: 'FREE', label: t('labels.contentAccess.FREE') },
          ...ACCESS_SOON.map((a) => ({ value: a, label: t('teachingForm.film.soon', { label: t(`labels.contentAccess.${a}`) }), disabled: true })),
        ]}
        maw={360}
      />

      {onRightsAttested && (
        <Checkbox
          id="teaching-rights"
          label={t('teachingForm.film.rightsLabel')}
          description={t('teachingForm.film.rightsHelp')}
          checked={Boolean(rightsAttested)}
          onChange={(e) => onRightsAttested(e.currentTarget.checked)}
          error={errors.rights}
        />
      )}
    </Stack>
  );
}
