import {
  Button,
  Card,
  createTheme,
  NumberInput,
  Paper,
  PasswordInput,
  SegmentedControl,
  Select,
  Table,
  TagsInput,
  Textarea,
  TextInput,
  type CSSVariablesResolver,
  type MantineColorsTuple,
} from '@mantine/core';

/*
 * Direction visuelle « A — Blanc épuré » : blanc pur, gris froids, un bleu franc pour les actions.
 * Ce sont les pochettes des enseignements qui apportent la couleur (esprit YouTube / Apple).
 *
 * Jetons — clair (par défaut) : fond #FFFFFF, surface #F2F4F7, bordure #E4E7EC, texte #0E1116,
 * texte secondaire #596170, action #2563EB (lien #1D4ED8).
 * Sombre : fond #0F1115, surface #1B1F26, bordure #2A2F38, texte #F3F5F8, secondaire #A6ADBA, action #8AB4FF.
 */

// Bleu d'action : #2563EB en nuance 6, #1D4ED8 (liens) en 7, #8AB4FF (action en mode sombre) en 3.
const blue: MantineColorsTuple = [
  '#EEF3FF',
  '#DCE6FE',
  '#BCD0FD',
  '#8AB4FF',
  '#5E93FA',
  '#3B76F6',
  '#2563EB',
  '#1D4ED8',
  '#1E40AF',
  '#1E3A8A',
];

// Gris froids (nuance 6 = texte secondaire #596170, 9 = texte #0E1116).
const gray: MantineColorsTuple = [
  '#F7F8FA',
  '#F2F4F7',
  '#E4E7EC',
  '#D0D5DD',
  '#98A2B3',
  '#7A8494',
  '#596170',
  '#3A404B',
  '#1F242C',
  '#0E1116',
];

// Palette du mode sombre (Mantine : 0 = texte, 2 = texte atténué, 4 = bordures, 6 = surfaces, 7 = fond).
const dark: MantineColorsTuple = [
  '#F3F5F8',
  '#D5DAE2',
  '#A6ADBA',
  '#7D8594',
  '#3A404B',
  '#2A2F38',
  '#1B1F26',
  '#0F1115',
  '#0B0D10',
  '#07080A',
];

const filled = { defaultProps: { variant: 'filled', radius: 'md' } };

const SYSTEM_FONT =
  '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", Inter, "Segoe UI", Roboto, "Helvetica Neue", sans-serif';

export const theme = createTheme({
  primaryColor: 'blue',
  primaryShade: { light: 6, dark: 3 },
  // Texte foncé automatique sur les fonds clairs (bouton #8AB4FF en mode sombre, pastilles ambre…)
  autoContrast: true,
  colors: { blue, gray, dark },
  black: '#0E1116',
  white: '#FFFFFF',
  fontFamily: SYSTEM_FONT,
  headings: {
    fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", Inter, "Segoe UI", Roboto, sans-serif',
    fontWeight: '700',
    sizes: {
      h1: { fontSize: '1.75rem', lineHeight: '1.2', fontWeight: '750' },
      h2: { fontSize: '1.5rem', lineHeight: '1.25' },
      h3: { fontSize: '1.25rem', lineHeight: '1.3' },
      h4: { fontSize: '1.0625rem', lineHeight: '1.35', fontWeight: '650' },
    },
  },
  radius: { xs: '6px', sm: '8px', md: '10px', lg: '14px', xl: '20px' },
  defaultRadius: 'md',
  shadows: {
    xs: '0 1px 2px rgba(16, 24, 40, 0.05)',
    sm: '0 1px 3px rgba(16, 24, 40, 0.08), 0 1px 2px rgba(16, 24, 40, 0.04)',
    md: '0 4px 12px rgba(16, 24, 40, 0.08)',
    lg: '0 12px 32px rgba(16, 24, 40, 0.10)',
    xl: '0 20px 48px rgba(16, 24, 40, 0.12)',
  },
  components: {
    // Boutons en pilule (40 px de haut en taille par défaut), comme sur le site public
    Button: Button.extend({ defaultProps: { radius: 'xl' }, styles: { root: { fontWeight: 600 } } }),
    Card: Card.extend({ defaultProps: { radius: 'lg', withBorder: true, padding: 'lg' } }),
    Paper: Paper.extend({ defaultProps: { radius: 'lg' } }),
    TextInput: TextInput.extend(filled),
    PasswordInput: PasswordInput.extend(filled),
    Select: Select.extend(filled),
    Textarea: Textarea.extend(filled),
    NumberInput: NumberInput.extend(filled),
    TagsInput: TagsInput.extend(filled),
    SegmentedControl: SegmentedControl.extend({ defaultProps: { radius: 'md' } }),
    Table: Table.extend({ defaultProps: { verticalSpacing: 'md', horizontalSpacing: 'lg' } }),
  },
});

/** Variables Mantine alignées sur les jetons « Blanc épuré » (clair et sombre). */
export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: {},
  light: {
    '--mantine-color-body': '#FFFFFF',
    '--mantine-color-text': '#0E1116',
    '--mantine-color-dimmed': '#596170',
    '--mantine-color-anchor': '#1D4ED8',
    '--mantine-color-default-border': '#E4E7EC',
    '--mantine-color-default-hover': '#F2F4F7',
    '--mantine-color-placeholder': '#7A8494',
  },
  dark: {
    '--mantine-color-body': '#0F1115',
    '--mantine-color-text': '#F3F5F8',
    '--mantine-color-dimmed': '#A6ADBA',
    '--mantine-color-anchor': '#8AB4FF',
    '--mantine-color-default': '#1B1F26',
    '--mantine-color-default-border': '#2A2F38',
    '--mantine-color-default-hover': '#272C35',
    '--mantine-color-placeholder': '#7D8594',
  },
});
