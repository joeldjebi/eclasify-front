import logoClair from '@/assets/brand/eclesify-horizontal-clair.png';
import logoSombre from '@/assets/brand/eclesify-horizontal-sombre.png';
import classes from './BrandLogo.module.css';

/** Largeur minimale du lockup horizontal (charte Eclesify, brand/nouveau-logo). */
const MIN_WIDTH = 72;

/** Proportions du lockup compact (symbole + nom, sans slogan). */
const RATIO = 579 / 192;

/**
 * Logo Eclesify (lockup horizontal compact) : symbole en couleur, nom en Inter à l'encre de la
 * charte (#0E1116 sur fond clair, #F3F5F8 sur fond sombre), selon le thème Mantine. À ne pas confondre avec OrgLogo
 * (logo d'un ministère).
 */
export function BrandLogo({ width = 120, badge }: { width?: number; badge?: string }) {
  const w = Math.max(width, MIN_WIDTH);
  const h = Math.round(w / RATIO);
  return (
    <span className={classes.root}>
      <img src={logoClair} alt="Eclesify" width={w} height={h} className={`${classes.logo} ${classes.light}`} />
      <img src={logoSombre} alt="Eclesify" width={w} height={h} className={`${classes.logo} ${classes.dark}`} />
      {badge && <span className={classes.badge}>{badge}</span>}
    </span>
  );
}
