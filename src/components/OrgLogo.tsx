import { Avatar } from '@mantine/core';
import { IconBuildingChurch } from '@tabler/icons-react';
import { useT } from '@/i18n';

/** Initiales d'un ministère (« Église Parole de Vie » → « EP »). */
function orgInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return words
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
}

/** Logo d'un ministère, ou ses initiales (ou une église) s'il n'en a pas. */
export function OrgLogo({
  name,
  acronym,
  logoUrl,
  size = 36,
  radius = 10,
  color = 'blue',
}: {
  name: string;
  /** Sigle, affiché à la place des initiales s'il existe */
  acronym?: string | null;
  logoUrl: string | null | undefined;
  size?: number;
  radius?: number | string;
  color?: string;
}) {
  const { t } = useT();
  const initials = acronym || orgInitials(name);
  // Sigle long : texte plus petit pour tenir dans la vignette
  const fontSize = initials.length > 3 ? Math.max(9, Math.round((size * 1.1) / initials.length)) : undefined;
  return (
    <Avatar
      src={logoUrl || null}
      alt={t('misc.orgLogoAlt', { name })}
      size={size}
      radius={radius}
      color={color}
      variant="light"
      styles={{ image: { objectFit: 'cover', backgroundColor: '#fff' }, placeholder: fontSize ? { fontSize } : undefined }}
    >
      {initials || <IconBuildingChurch size={Math.round(size / 2)} stroke={1.6} />}
    </Avatar>
  );
}
