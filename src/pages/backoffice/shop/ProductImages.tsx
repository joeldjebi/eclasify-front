import { ActionIcon, Badge, Box, Button, FileButton, Group, Image, Loader, Stack, Text, Tooltip } from '@mantine/core';
import { IconArrowLeft, IconArrowRight, IconLink, IconPhotoPlus, IconTrash } from '@tabler/icons-react';
import { useState } from 'react';
import { api } from '@/api/client';
import { MAX_PRODUCT_IMAGES } from '@/api/shop';
import { ImageLinkField } from '@/components/ImageLinkField';
import { useT } from '@/i18n';
import { notifyError } from '@/utils/notify';

export interface ProductImage {
  key: string;
  url: string;
}

const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;

/** Photos du produit : envoi multiple, ordre (la première est la principale), suppression. */
export function ProductImages({
  orgId,
  value,
  onChange,
  disabled,
}: {
  orgId: string;
  value: ProductImage[];
  onChange: (images: ProductImage[]) => void;
  disabled?: boolean;
}) {
  const { t } = useT();
  const [uploading, setUploading] = useState(0);
  const [linking, setLinking] = useState(false);

  const upload = async (files: File[]) => {
    const room = MAX_PRODUCT_IMAGES - value.length;
    const picked = files.slice(0, Math.max(0, room));
    if (files.length > picked.length) notifyError(new Error(t('shop.images.limit', { n: MAX_PRODUCT_IMAGES })));
    let next = value;
    setUploading(picked.length);
    for (const file of picked) {
      try {
        if (!TYPES.includes(file.type)) throw new Error(t('shop.images.badFormat', { name: file.name }));
        if (file.size > MAX_BYTES) throw new Error(t('shop.images.tooLarge', { name: file.name }));
        const form = new FormData();
        form.append('file', file);
        const image = await api.upload<ProductImage>(`/organizations/${orgId}/shop/images`, form);
        next = [...next, image];
        onChange(next);
      } catch (e) {
        notifyError(e);
      } finally {
        setUploading((n) => n - 1);
      }
    }
  };

  const move = (from: number, to: number) => {
    const next = [...value];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  };

  return (
    <Stack gap="sm">
      <Group gap="md" align="flex-start">
        {value.map((img, i) => (
          <Stack key={img.key} gap={6} align="center" w={120}>
            <Box pos="relative">
              <Image src={img.url} w={120} h={120} radius="md" fit="cover" alt={t('shop.images.alt', { n: i + 1 })} />
              {i === 0 && (
                <Badge pos="absolute" top={6} left={6} size="sm">
                  {t('shop.images.main')}
                </Badge>
              )}
            </Box>
            {!disabled && (
              <Group gap={4} wrap="nowrap">
                <Tooltip label={t('shop.images.moveLeft')}>
                  <ActionIcon variant="default" size="sm" disabled={i === 0} aria-label={t('shop.images.moveLeft')} onClick={() => move(i, i - 1)}>
                    <IconArrowLeft size={14} />
                  </ActionIcon>
                </Tooltip>
                <Tooltip label={t('shop.images.moveRight')}>
                  <ActionIcon variant="default" size="sm" disabled={i === value.length - 1} aria-label={t('shop.images.moveRight')} onClick={() => move(i, i + 1)}>
                    <IconArrowRight size={14} />
                  </ActionIcon>
                </Tooltip>
                <Tooltip label={t('common.remove')}>
                  <ActionIcon variant="light" color="red" size="sm" aria-label={t('common.remove')} onClick={() => onChange(value.filter((x) => x.key !== img.key))}>
                    <IconTrash size={14} />
                  </ActionIcon>
                </Tooltip>
              </Group>
            )}
          </Stack>
        ))}
        {uploading > 0 &&
          Array.from({ length: uploading }, (_, i) => (
            <Box key={`up-${i}`} w={120} h={120} style={{ display: 'grid', placeItems: 'center', borderRadius: 12, background: 'var(--app-surface-muted)' }}>
              <Loader size="sm" />
            </Box>
          ))}
      </Group>
      {!disabled && linking && (
        <ImageLinkField
          labels={{
            link: t('shop.images.linkLabel'),
            invalid: t('shop.images.linkInvalid'),
            loadError: t('shop.images.linkLoadError'),
            preview: t('shop.images.linkPreview'),
            duplicate: t('shop.images.linkDuplicate'),
          }}
          confirmLabel={t('shop.images.linkAdd')}
          duplicate={(url) => value.some((x) => x.key === url)}
          onCancel={() => setLinking(false)}
          onConfirm={(url) => {
            onChange([...value, { key: url, url }]);
            setLinking(false);
          }}
        />
      )}
      {!disabled && (
        <Group gap="sm">
          <FileButton onChange={(files) => void upload(files)} accept={TYPES.join(',')} multiple>
            {(props) => (
              <Button {...props} variant="light" leftSection={<IconPhotoPlus size={16} />} disabled={value.length + uploading >= MAX_PRODUCT_IMAGES}>
                {value.length ? t('shop.images.add') : t('shop.images.addFirst')}
              </Button>
            )}
          </FileButton>
          <Button
            variant="default"
            leftSection={<IconLink size={16} />}
            disabled={linking || value.length + uploading >= MAX_PRODUCT_IMAGES}
            onClick={() => setLinking(true)}
          >
            {t('shop.images.addByLink')}
          </Button>
          <Text size="xs" c="dimmed">
            {t('shop.images.hint', { n: MAX_PRODUCT_IMAGES })}
          </Text>
        </Group>
      )}
    </Stack>
  );
}
