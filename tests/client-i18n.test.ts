import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LANGUAGE_STORAGE_KEY, normalizeLanguage, storedLanguage, t, translate } from '../src/client/i18n.ts'

test('language selection is limited to Chinese and English', () => {
  assert.equal(normalizeLanguage('en'), 'en')
  assert.equal(normalizeLanguage('zh'), 'zh')
  assert.equal(normalizeLanguage('en-US'), 'zh')
  assert.equal(normalizeLanguage(undefined), 'zh')
  assert.equal(normalizeLanguage(null), 'zh')
})

test('translation returns the selected language', () => {
  assert.equal(translate('zh', '总览', 'Overview'), '总览')
  assert.equal(translate('en', '总览', 'Overview'), 'Overview')
})

test('stored language drives non-React translation and defaults safely', () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const values = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { values.set(key, value) },
    },
  })
  try {
    assert.equal(storedLanguage(), 'zh')
    assert.equal(t('总览', 'Overview'), '总览')
    values.set(LANGUAGE_STORAGE_KEY, 'en')
    assert.equal(storedLanguage(), 'en')
    assert.equal(t('总览', 'Overview'), 'Overview')
    values.set(LANGUAGE_STORAGE_KEY, 'invalid')
    assert.equal(storedLanguage(), 'zh')
  } finally {
    if (previous === undefined) delete (globalThis as { localStorage?: unknown }).localStorage
    else Object.defineProperty(globalThis, 'localStorage', previous)
  }
})
