import { Badge, Button, Card, createTheme, Paper } from '@mantine/core'

/**
 * Change these colours to match your shop. Each list runs from lightest to darkest.
 * https://mantine.dev/colors-generator makes a list from a single colour.
 */
const brand = ['#eff6f2', '#dfebe5', '#bcd6ca', '#94bfac', '#6da78f', '#4b8f75', '#2f775c', '#1b6149', '#0b4d3a', '#083a2c']
const label = ['#fff9e6', '#fff0c2', '#ffe694', '#ffdc66', '#ffd347', '#ffcc33', '#ffc933', '#dba512', '#a87c00', '#6e5100']

export const theme = createTheme({
  colors: { brand, label },
  primaryColor: 'brand',
  primaryShade: 8,
  black: '#16241e',
  fontFamily: 'Mukta, system-ui, sans-serif',
  headings: { fontWeight: '700', textWrap: 'balance' },
  defaultRadius: 'md',
  cursorType: 'pointer',
  components: {
    Button: Button.extend({ defaultProps: { size: 'md' } }),
    Paper: Paper.extend({ defaultProps: { radius: 'lg' } }),
    Card: Card.extend({ defaultProps: { radius: 'lg' } }),
    Badge: Badge.extend({ defaultProps: { tt: 'none', radius: 'sm', size: 'lg' } }),
  },
})
