import logoFondClair from '@/assets/brand/eclesify-horizontal-fond-clair.svg';
import logoFondSombre from '@/assets/brand/eclesify-horizontal-fond-sombre.svg';
import classes from './BrandLogo.module.css';

/** Largeur minimale du lockup horizontal (charte Eclesify). */
const MIN_WIDTH = 96;

/**
 * Logo Eclesify (lockup horizontal), variante fond clair ou fond sombre selon le thème Mantine.
 * À ne pas confondre avec OrgLogo (logo d'un ministère).
 */
export function BrandLogo({ width = 120, badge }: { width?: number; badge?: string }) {
  const w = Math.max(width, MIN_WIDTH);
  return (
    <span className={classes.root}>
      <img src={logoFondClair} alt="Eclesify" width={w} className={`${classes.logo} ${classes.light}`} />
      <img src={logoFondSombre} alt="Eclesify" width={w} className={`${classes.logo} ${classes.dark}`} />
      {badge && <span className={classes.badge}>{badge}</span>}
    </span>
  );
}
