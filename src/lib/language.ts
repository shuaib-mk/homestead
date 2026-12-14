import type { Theme } from '../types'

/** Languages offered in the theme panel. Labels are in the language itself so speakers can find theirs. */
export const LANGUAGES: { code: string; label: string }[] = [
  { code: 'en', label: 'English' }, { code: 'es', label: 'Español' }, { code: 'fr', label: 'Français' },
  { code: 'de', label: 'Deutsch' }, { code: 'pt', label: 'Português' }, { code: 'it', label: 'Italiano' },
  { code: 'nl', label: 'Nederlands' }, { code: 'pl', label: 'Polski' }, { code: 'sv', label: 'Svenska' },
  { code: 'tr', label: 'Türkçe' }, { code: 'ru', label: 'Русский' }, { code: 'uk', label: 'Українська' },
  { code: 'ar', label: 'العربية' }, { code: 'he', label: 'עברית' }, { code: 'fa', label: 'فارسی' },
  { code: 'ur', label: 'اردو' }, { code: 'hi', label: 'हिन्दी' }, { code: 'bn', label: 'বাংলা' },
  { code: 'ja', label: '日本語' }, { code: 'ko', label: '한국어' }, { code: 'zh', label: '中文' },
  { code: 'id', label: 'Bahasa Indonesia' }, { code: 'sw', label: 'Kiswahili' }, { code: 'yo', label: 'Yorùbá' },
]

const RTL = new Set(['ar', 'he', 'fa', 'ur', 'yi', 'ps', 'sd', 'ug', 'dv', 'ckb'])

/** A BCP 47 tag of the simple kind we accept: a 2-3 letter language, optionally a region or script. */
export function isLangTag(s: unknown): s is string {
  return typeof s === 'string' && /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/.test(s)
}

export function pageLang(theme: Pick<Theme, 'lang'>): string {
  return isLangTag(theme.lang) ? theme.lang : 'en'
}

export function langDir(lang: string): 'rtl' | 'ltr' {
  return RTL.has(lang.split('-')[0]) ? 'rtl' : 'ltr'
}
