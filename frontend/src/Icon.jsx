const ICONS = {
  person: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM6.5 19c.8-2.6 3-4 5.5-4s4.7 1.4 5.5 4',
  box: 'M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3ZM4 7.5l8 4.5 8-4.5M12 12v9',
  coupon: 'M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4V6ZM15 9l-6 6M9.5 9.5h.01M14.5 14.5h.01',
  wallet: 'M3 6h18v13H3V6ZM21 10h-6a2.5 2.5 0 0 0 0 5h6M15.5 12.5h.01',
  pin: 'M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11ZM14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z',
  heart: 'M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11Z',
  gift: 'M3 8h18v4H3V8ZM5 12v8h14v-8M12 8v12M12 8S7 8 7 5.500c0-2.500 4-2.500 5 2.500 1-5 5-5 5-2.500C17 8 12 8 12 8Z',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15L6 16ZM10 21h4',
  shop: 'M4 12v8h16v-8M5 4h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0ZM10 20v-5h4v5',
  logout: 'M10 4H4v16h6M9 12h11M16 8l4 4-4 4',
  arrow: 'M6 9l6 6 6-6',
}

export default function Icon({ name }) {
  return (
    <svg className={`icon ${name}`} viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  )
}
