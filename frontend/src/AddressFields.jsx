import { Select, SimpleGrid, TextInput } from '@mantine/core'
import { INDIAN_STATES, isIndianState } from './indianStates.js'
import { t } from './i18n.js'

export const BLANK_ADDRESS = { fullName: '', phone: '', line: '', city: '', state: '', pincode: '' }

export const sameAddress = (a, b) => Object.keys(BLANK_ADDRESS).every((key) => a[key].trim() === b[key].trim())

/** The address boxes, used at checkout and on the Saved Addresses page. */
export default function AddressFields({ value, onChange, errors = {} }) {
  const field = (name, label, props) => (
    <TextInput label={t(label)} value={value[name]} onChange={(e) => onChange({ ...value, [name]: e.target.value })} error={errors[name]} required {...props} />
  )
  return (
    <SimpleGrid cols={{ base: 1, xs: 2 }}>
      {field('fullName', 'Full name', { autoComplete: 'name', maxLength: 100 })}
      {field('phone', 'Mobile number', { type: 'tel', inputMode: 'numeric', autoComplete: 'tel-national', pattern: '[6-9][0-9]{9}', title: t('10-digit mobile number'), placeholder: t('10 digits, without +91') })}
      {field('line', 'House number and street', { autoComplete: 'street-address', maxLength: 300, style: { gridColumn: '1 / -1' } })}
      {field('city', 'City', { autoComplete: 'address-level2', maxLength: 100 })}
      <Select
        label={t('State')}
        data={INDIAN_STATES}
        value={isIndianState(value.state) ? value.state : null}
        onChange={(state) => onChange({ ...value, state: state ?? '' })}
        error={errors.state}
        searchable
        required
        autoComplete="address-level1"
        nothingFoundMessage={t('No state by that name')}
      />
      {field('pincode', 'PIN code', { inputMode: 'numeric', autoComplete: 'postal-code', pattern: '[1-9][0-9]{5}', title: t('6-digit PIN code') })}
    </SimpleGrid>
  )
}

export function AddressText({ address: a }) {
  return <address><strong>{a.fullName}</strong><br />{a.line}<br />{a.city}, {a.state} {a.pincode}<br />{a.phone}</address>
}
