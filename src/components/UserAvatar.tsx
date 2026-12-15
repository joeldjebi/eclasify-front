import { Avatar, type AvatarProps } from '@mantine/core';
import { useT } from '@/i18n';
import { fullName } from '@/utils/format';

type Person = { firstName: string | null; lastName: string | null; avatarUrl?: string | null } | null | undefined;

/** Initiales d'une personne (« Esther Konan » → « EK »), « ? » sans nom. */
function userInitials(p: Person): string {
  const initials = [p?.firstName, p?.lastName]
    .map((part) => part?.trim()[0]?.toUpperCase() ?? '')
    .join('');
  return initials || '?';
}

/**
 * Photo de profil ronde, ou initiales si la personne n'en a pas.
 * `src` permet d'afficher un aperçu local pendant l'envoi.
 */
export function UserAvatar({
  user,
  src,
  size = 36,
  ...props
}: { user: Person; src?: string | null; size?: number } & Omit<AvatarProps, 'src' | 'size' | 'children'>) {
  const { t } = useT();
  return (
    <Avatar
      src={src ?? user?.avatarUrl ?? null}
      alt={t('misc.userPhotoAlt', { name: fullName(user) })}
      size={size}
      radius="xl"
      color="gray"
      variant="filled"
      styles={{ image: { objectFit: 'cover' } }}
      {...props}
    >
      {userInitials(user)}
    </Avatar>
  );
}
