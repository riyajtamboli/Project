import { HI, MR } from './translations.js'

/** The site's languages: code, name in that language, and the short label for the header switch. */
export const LANGUAGES = [
  ['en', 'English', 'EN'],
  ['hi', 'हिंदी', 'हिं'],
  ['mr', 'मराठी', 'मरा'],
]

const KEY = 'shop.lang'
const DICTIONARIES = { hi: HI, mr: MR }

function saved() {
  try {
    const lang = localStorage.getItem(KEY)
    return LANGUAGES.some(([code]) => code === lang) ? lang : 'en'
  } catch {
    return 'en'
  }
}

let lang = saved()
if (typeof document !== 'undefined') document.documentElement.lang = lang

export const currentLang = () => lang

/** Changes the language. The app is redrawn by LanguageRoot, which listens for the event. */
export function setLang(next) {
  lang = next
  localStorage.setItem(KEY, next)
  document.documentElement.lang = next
  window.dispatchEvent(new Event('language'))
}

/**
 * The text in the chosen language. Texts are looked up by their English wording; anything not translated
 * shows in English. {name} in the text is filled from vars: t('Only {n} left', { n: 3 }).
 */
export function t(text, vars) {
  const dictionary = DICTIONARIES[lang]
  let out = (dictionary && dictionary[text]) || text
  if (vars) out = out.replace(/\{(\w+)\}/g, (all, name) => (name in vars ? vars[name] : all))
  return out
}

/** For dates: the chosen language's month names, with ordinary digits. */
export const locale = () => `${lang}-IN-u-nu-latn`
