import {
  IconBook,
  IconCross,
  IconFeather,
  IconFlame,
  IconMicrophone,
  IconMusic,
  IconPray,
  IconStar,
  type Icon,
} from '@tabler/icons-react';

/**
 * Icônes des types de serviteurs (`iconKey`), dans l'ordre de la grille.
 * Même liste que SERVANT_ICON_KEYS (eclasify-back/src/servants/servant-rules.ts). Une clé ajoutée
 * ici doit aussi l'être côté API, app et site.
 */
export const SERVANT_ICONS: { key: string; label: string; icon: Icon }[] = [
  { key: 'book', label: 'Parole', icon: IconBook },
  { key: 'flame', label: 'Feu', icon: IconFlame },
  { key: 'cross', label: 'Croix', icon: IconCross },
  { key: 'dove', label: 'Colombe', icon: IconFeather },
  { key: 'hands', label: 'Prière', icon: IconPray },
  { key: 'mic', label: 'Micro', icon: IconMicrophone },
  { key: 'music', label: 'Louange', icon: IconMusic },
  { key: 'star', label: 'Étoile', icon: IconStar },
];

/** Icône d'une clé ; une clé inconnue montre une étoile. */
export const servantIconOf = (key: string): Icon => SERVANT_ICONS.find((i) => i.key === key)?.icon ?? IconStar;
