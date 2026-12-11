import {
  Button,
  Card,
  createTheme,
  NumberInput,
  PasswordInput,
  SegmentedControl,
  Select,
  Table,
  TagsInput,
  Textarea,
  TextInput,
  type MantineColorsTuple,
} from '@mantine/core';

// Bleu des interfaces Apple (#0071e3 en nuance 6)
const blue: MantineColorsTuple = [
  '#e6f1fd',
  '#cce3fb',
  '#99c7f7',
  '#66abf3',
  '#338fef',
  '#0a7aea',
  '#0071e3',
  '#0062c4',
  '#0053a6',
  '#004488',
];

const filled = { defaultProps: { variant: 'filled', radius: 'md' } };

export const theme = createTheme({
  primaryColor: 'blue',
  primaryShade: 6,
  colors: { blue },
  fontFamily:
    '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", Inter, "Segoe UI", Roboto, "Helvetica Neue", sans-serif',
  headings: {
    fontFamily:
      '-apple-system, BlinkMacSystemFont, "SF Pro Display", Inter, "Segoe UI", Roboto, sans-serif',
    fontWeight: '700',
    sizes: {
      h1: { fontSize: '2.5rem', lineHeight: '1.1' },
      h2: { fontSize: '1.75rem', lineHeight: '1.2' },
      h3: { fontSize: '1.25rem', lineHeight: '1.3' },
      h4: { fontSize: '1.125rem', lineHeight: '1.3' },
    },
  },
  radius: { xs: '6px', sm: '8px', md: '10px', lg: '16px', xl: '20px' },
  defaultRadius: 'md',
  components: {
    Button: Button.extend({ defaultProps: { radius: 'xl' } }),
    Card: Card.extend({ defaultProps: { radius: 'xl', withBorder: true, padding: 'lg' } }),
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
