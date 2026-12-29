import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { LANGUAGE_STORAGE_KEY, normalizeLanguage, storedLanguage, translate, type Language } from './i18n.ts'

interface I18nValue {
  language: Language
  setLanguage: (language: Language) => void
  persistent: boolean
  t: (zh: string, en: string) => string
}

const I18nContext = createContext<I18nValue | undefined>(undefined)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(storedLanguage)
  const [persistent, setPersistent] = useState(true)

  const setLanguage = useCallback((next: Language) => {
    try {
      if (globalThis.localStorage === undefined) throw new Error('localStorage unavailable')
      globalThis.localStorage.setItem(LANGUAGE_STORAGE_KEY, next)
      setPersistent(true)
    } catch {
      // Storage can be unavailable in a restricted webview; the page still switches.
      setPersistent(false)
    }
    setLanguageState(next)
  }, [])

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === LANGUAGE_STORAGE_KEY) setLanguageState(normalizeLanguage(event.newValue))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const t = useCallback((zh: string, en: string) => translate(language, zh, en), [language])
  const value = useMemo(() => ({ language, setLanguage, persistent, t }), [language, setLanguage, persistent, t])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nValue {
  const value = useContext(I18nContext)
  if (value === undefined) throw new Error('useI18n must be used inside I18nProvider')
  return value
}

export function useT(): (zh: string, en: string) => string {
  return useI18n().t
}
