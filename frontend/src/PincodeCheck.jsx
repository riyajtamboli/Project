import { useState } from 'react'
import { Button, Group, Text, TextInput } from '@mantine/core'
import { IconMapPin } from '@tabler/icons-react'
import { api } from './api.js'
import { useSubmit } from './ui.jsx'

const KEY = 'shop.pincode'

export const daysText = (min, max) =>
  min === max ? (min === 0 ? 'today' : `in ${min} ${min === 1 ? 'day' : 'days'}`) : `in ${min} to ${max} days`

/** "Do you deliver to me?" on the product page. Remembers the last PIN code on this device. */
export default function PincodeCheck() {
  const [pincode, setPincode] = useState(() => localStorage.getItem(KEY) ?? '')
  const [answer, setAnswer] = useState(null)
  const { busy, error, submit } = useSubmit(async () => {
    setAnswer(null)
    if (!/^[1-9]\d{5}$/.test(pincode)) throw new Error('Enter a 6-digit PIN code.')
    const result = await api(`/delivery/${pincode}`)
    localStorage.setItem(KEY, pincode)
    setAnswer(result)
  })

  return (
    <div>
      <Group component="form" onSubmit={submit} gap="xs" align="start" wrap="nowrap">
        <TextInput
          label="Check delivery"
          placeholder="PIN code"
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={6}
          leftSection={<IconMapPin size={18} aria-hidden />}
          value={pincode}
          onChange={(e) => {
            setPincode(e.target.value.replace(/\D/g, ''))
            setAnswer(null)
          }}
          error={error?.message}
          w={190}
        />
        <Button type="submit" variant="default" loading={busy} mt={25}>Check</Button>
      </Group>
      <div aria-live="polite">
        {answer && (answer.delivers ? (
          <Text mt={6} fw={600} c="brand.8">
            We deliver to {answer.pincode}{answer.minDays != null ? `, usually ${daysText(answer.minDays, answer.maxDays)}` : ''}.
          </Text>
        ) : (
          <Text mt={6} fw={600} c="red.9">Sorry, we don't deliver to {answer.pincode} yet.</Text>
        ))}
      </div>
    </div>
  )
}
