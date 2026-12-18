import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ActionIcon, Combobox, Group, Highlight, Text, TextInput, useCombobox } from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { IconSearch } from '@tabler/icons-react'
import { api } from './api.js'
import { useShop } from './shop.jsx'
import { Photo } from './ui.jsx'
import { t } from './i18n.js'

/** The header search: product names appear as you type; Enter still searches everything. */
export default function SearchBox() {
  const { money } = useShop()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const current = params.get('q') ?? ''
  const [text, setText] = useState(current)
  const [typed] = useDebouncedValue(text.trim(), 180)
  const [found, setFound] = useState({ for: '', items: [] })
  const combobox = useCombobox({ onDropdownClose: () => combobox.resetSelectedOption() })
  useEffect(() => setText(current), [current])

  useEffect(() => {
    if (typed.length < 2) {
      setFound({ for: typed, items: [] })
      return
    }
    const controller = new AbortController()
    api(`/products/suggest?q=${encodeURIComponent(typed)}`, { signal: controller.signal }).then(
      (items) => setFound({ for: typed, items }),
      () => {}, // suggestions are a help: if they fail, searching still works
    )
    return () => controller.abort()
  }, [typed])

  const search = (words) => {
    combobox.closeDropdown()
    navigate(words ? `/?q=${encodeURIComponent(words)}` : '/')
  }
  const items = found.items
  const open = text.trim().length >= 2 && items.length > 0

  return (
    <Combobox
      store={combobox}
      onOptionSubmit={(value) => {
        if (value === 'search') return search(text.trim())
        combobox.closeDropdown()
        setText('')
        document.activeElement?.blur()
        navigate(`/product/${value}`)
      }}
      withinPortal
      position="bottom-start"
      offset={4}
    >
      <form
        className="search"
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          search(text.trim())
        }}
      >
        <Combobox.Target>
          <TextInput
            type="search"
            size="md"
            aria-label={t('Search products')}
            placeholder={t('Search products')}
            autoComplete="off"
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              combobox.openDropdown()
              combobox.updateSelectedOptionIndex()
            }}
            onFocus={() => combobox.openDropdown()}
            onBlur={() => combobox.closeDropdown()}
            rightSection={<ActionIcon type="submit" size={34} aria-label={t('Search')}><IconSearch size={18} aria-hidden /></ActionIcon>}
          />
        </Combobox.Target>
      </form>
      <Combobox.Dropdown hidden={!open} className="suggestions">
        <Combobox.Options aria-label={t('Suggested products')}>
          {items.map((p) => (
            <Combobox.Option value={String(p.id)} key={p.id}>
              <Group gap="sm" wrap="nowrap">
                <span className="suggestion-photo"><Photo product={p} /></span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <Highlight highlight={text.trim()} size="sm" fw={600} truncate>{p.name}</Highlight>
                  <Text size="xs" c="gray.7">{p.category} · {money(p.price)}{p.inStock ? '' : ` · ${t('Out of stock')}`}</Text>
                </div>
              </Group>
            </Combobox.Option>
          ))}
          <Combobox.Option value="search" className="suggestion-all">
            <Group gap="sm" wrap="nowrap">
              <IconSearch size={18} aria-hidden />
              <Text size="sm">{t('See all results for “{q}”', { q: text.trim() })}</Text>
            </Group>
          </Combobox.Option>
        </Combobox.Options>
      </Combobox.Dropdown>
    </Combobox>
  )
}
