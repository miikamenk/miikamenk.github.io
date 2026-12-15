import { createI18n } from 'vue-i18n'
import en from './locales/en.json'
import zh from './locales/zh.json'
import fi from './locales/fi.json'

export const SUPPORTED_LOCALES = ['en', 'fi', 'zh'] as const
export type Locale = (typeof SUPPORTED_LOCALES)[number]
export const DEFAULT_LOCALE: Locale = 'en'

export const isLocale = (v: unknown): v is Locale =>
  typeof v === 'string' && (SUPPORTED_LOCALES as readonly string[]).includes(v)

const saved = localStorage.getItem('locale')

const i18n = createI18n({
  legacy: false,
  locale: isLocale(saved) ? saved : DEFAULT_LOCALE,
  fallbackLocale: DEFAULT_LOCALE,
  messages: { en, zh, fi },
})

export default i18n
