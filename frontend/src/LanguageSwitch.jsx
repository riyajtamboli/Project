import { Button, Menu } from '@mantine/core'
import { IconCheck, IconLanguage } from '@tabler/icons-react'
import { LANGUAGES, currentLang, setLang, t } from './i18n.js'

/** EN / हिं / मरा in the header. The choice is remembered on this device. */
export default function LanguageSwitch() {
  const lang = currentLang()
  const short = LANGUAGES.find(([code]) => code === lang)[2]
  return (
    <Menu position="bottom-end" shadow="lg" radius="lg" width={180}>
      <Menu.Target>
        <Button className="header-button" variant="subtle" px="xs" aria-label={t('Language')} leftSection={<IconLanguage size={20} aria-hidden />}>
          {short}
        </Button>
      </Menu.Target>
      <Menu.Dropdown>
        {LANGUAGES.map(([code, name]) => (
          <Menu.Item
            key={code}
            lang={code}
            onClick={() => setLang(code)}
            rightSection={code === lang && <IconCheck size={16} aria-hidden />}
            fw={code === lang ? 650 : 400}
          >
            {name}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  )
}
