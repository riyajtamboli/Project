import { useState } from 'react'
import { Button, Group, Text, TextInput } from '@mantine/core'
import { IconMapPin } from '@tabler/icons-react'
import { api } from './api.js'
import { useSubmit } from './ui.jsx'
import { t } from './i18n.js'

const KEY = 'shop.pincode'

export const daysText = (min, max) =>
  min === max ? (min === 0 ? t('today') : t(min === 1 ? 'in {n} day' : 'in {n} days', { n: min })) : t('in {min} to {max} days', { min, max })

/** "Do you deliver to me?" on the product page. Remembers the last PIN code on this device. */
export default function PincodeCheck() {
  const [pincode, setPincode] = useState(() => localStorage.getItem(KEY) ?? '')
  const [answer, setAnswer] = useState(null)
  const { busy, error, submit } = useSubmit(async () => {
    setAnswer(null)
    if (!/^[1-9]\d{5}$/.test(pincode)) throw new Error(t('Enter a 6-digit PIN code.'))
    const result = await api(`/delivery/${pincode}`)
    localStorage.setItem(KEY, pincode)
    setAnswer(result)
  })

  return (
    <div>
      <Group component="form" onSubmit={submit} gap="xs" align="start" wrap="nowrap">
        <TextInput
          label={t('Check delivery')}
          placeholder={t('PIN code')}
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
        <Button type="submit" variant="default" loading={busy} mt={25}>{t('Check')}</Button>
      </Group>
      <div aria-live="polite">
        {answer && (answer.delivers ? (
          <Text mt={6} fw={600} c="brand.8">
            {answer.minDays != null
              ? t('We deliver to {pin}, usually {days}.', { pin: answer.pincode, days: daysText(answer.minDays, answer.maxDays) })
              : t('We deliver to {pin}.', { pin: answer.pincode })}
          </Text>
        ) : (
          <Text mt={6} fw={600} c="red.9">{t("Sorry, we don't deliver to {pin} yet.", { pin: answer.pincode })}</Text>
        ))}
      </div>
    </div>
  )
}
