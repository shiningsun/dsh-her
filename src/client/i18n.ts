export type Language = 'zh' | 'en'

export const LANGUAGE_STORAGE_KEY = 'dsh-her:language'

export function normalizeLanguage(value: unknown): Language {
  return value === 'en' ? 'en' : 'zh'
}

export function translate(language: Language, zh: string, en: string): string {
  return language === 'en' ? en : zh
}

/** Read the UI preference without assuming a DOM (tests and non-React callers). */
export function storedLanguage(): Language {
  try {
    return normalizeLanguage(globalThis.localStorage?.getItem(LANGUAGE_STORAGE_KEY))
  } catch {
    return 'zh'
  }
}

/** Convenience for non-React code such as API error formatting. */
export function t(zh: string, en: string): string {
  return translate(storedLanguage(), zh, en)
}
