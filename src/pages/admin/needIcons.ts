import {
  IconBook,
  IconCloud,
  IconHeart,
  IconHeartHandshake,
  IconHelpCircle,
  IconHome,
  IconPill,
  IconSeedling,
  IconSparkles,
  IconSun,
  IconUsers,
  IconWallet,
  type Icon,
} from '@tabler/icons-react';

/**
 * Icônes des besoins « Pour ce que vous vivez » (`iconKey`), dans l'ordre de la grille.
 * Même liste que NEED_ICON_KEYS (eclasify-back/src/testimonies/need-icons.ts) : chaque clé est
 * connue de l'app (`needIcon`, impact_widgets.dart) et du site (`NEED_ICONS`, impact.ts).
 * Les dessins reprennent ceux du site. N'ajoutez pas de clé sans l'ajouter dans ces trois fichiers.
 */
export const NEED_ICONS: { key: string; label: string; icon: Icon }[] = [
  { key: 'grief', label: 'Deuil', icon: IconHeart },
  { key: 'anxiety', label: 'Anxiété', icon: IconCloud },
  { key: 'family', label: 'Famille', icon: IconUsers },
  { key: 'finance', label: 'Finances', icon: IconWallet },
  { key: 'healing', label: 'Guérison', icon: IconPill },
  { key: 'doubt', label: 'Doute', icon: IconHelpCircle },
  { key: 'forgiveness', label: 'Pardon', icon: IconHeartHandshake },
  { key: 'new-believer', label: 'Nouveau croyant', icon: IconSeedling },
  { key: 'youth', label: 'Jeunesse', icon: IconSparkles },
  { key: 'home', label: 'Foyer', icon: IconHome },
  { key: 'sun', label: 'Espérance', icon: IconSun },
  { key: 'book', label: 'Parole', icon: IconBook },
];

/** Icône d'une clé ; une clé inconnue montre l'icône par défaut du site (étincelles). */
export const needIconOf = (key: string): Icon => NEED_ICONS.find((i) => i.key === key)?.icon ?? IconSparkles;
