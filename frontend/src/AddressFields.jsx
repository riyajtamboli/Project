import { Field } from './ui.jsx'

export const BLANK_ADDRESS = { fullName: '', phone: '', line: '', city: '', state: '', pincode: '' }

export const sameAddress = (a, b) => Object.keys(BLANK_ADDRESS).every((key) => a[key].trim() === b[key].trim())

/** The address boxes, used at checkout and on the Saved Addresses page. */
export default function AddressFields({ value, onChange, errors = {} }) {
  const field = (name, label, props) => (
    <Field label={label} value={value[name]} onChange={(e) => onChange({ ...value, [name]: e.target.value })} error={errors[name]} required {...props} />
  )
  return (  
    <div className="fields">
      {field('fullName', 'Full name', { autoComplete: 'name', maxLength: 100 })}
      {field('phone', 'Mobile number', { type: 'tel', inputMode: 'numeric', autoComplete: 'tel-national', pattern: '[6-9][0-9]{9}', title: '10-digit mobile number', hint: '10 digits, without +91' })}
      {field('line', 'House number and street', { autoComplete: 'street-address', maxLength: 300, wide: true })}
      {field('city', 'City', { autoComplete: 'address-level2', maxLength: 100 })}
      {field('state', 'State', { autoComplete: 'address-level1', maxLength: 100 })}
      {field('pincode', 'PIN code', { inputMode: 'numeric', autoComplete: 'postal-code', pattern: '[1-9][0-9]{5}', title: '6-digit PIN code' })}
    </div>
  )
}
