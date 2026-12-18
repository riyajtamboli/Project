import { Badge, Button, Card, createTheme, Paper } from '@mantine/core'

/**
 * Change these colours to match your shop. Each list runs from lightest to darkest.
 * https://mantine.dev/colors-generator makes a list from a single colour.
 */
const brand = ['#eef4ff', '#dbe7ff', '#b8cffd', '#8fb2fa', '#6797f6', '#4583f3', '#2a72f0', '#1f5fd6', '#174fb8', '#0f3a8c']
// The yellow of the "Buy now" button and the badges.
const label = ['#fffbe6', '#fff4bf', '#ffec8f', '#ffe25c', '#ffd933', '#ffd014', '#ffc800', '#e0a800', '#b38600', '#7a5b00']

export const theme = createTheme({
  colors: { brand, label },
  primaryColor: 'brand',
  primaryShade: 7,
  black: '#212121',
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
