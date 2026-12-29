/**
 * The wake word: in "always listening", only what starts with it is meant for
 * her. It is matched on the recognized text, so other ways the recognizer tends
 * to write it are listed too. Pure.
 */

export interface WakeSettings {
  enabled: boolean
  phrase: string
  /** Other spellings to accept ("Hi Ginny" for "Hi Jinni"). */
  also: string[]
  /** After she is woken or has spoken, this long without needing the wake word again. */
  followUpSeconds: number
}

export const DEFAULT_WAKE: WakeSettings = {
  enabled: false,
  phrase: 'Hi Jinni',
  also: ['Hi Ginny', 'Hi Genie', 'Hi Jenny', 'Hey Jinni'],
  followUpSeconds: 20,
}

const normalize = (text: string): string => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

export function cleanWake(value: unknown): WakeSettings {
  const saved = (typeof value === 'object' && value !== null ? value : {}) as Partial<WakeSettings>
  const spelling = (v: unknown): v is string => typeof v === 'string' && normalize(v).length >= 2 && v.length <= 40
  const seconds = saved.followUpSeconds
  return {
    enabled: saved.enabled === true,
    phrase: spelling(saved.phrase) ? saved.phrase.trim() : DEFAULT_WAKE.phrase,
    also: Array.isArray(saved.also) ? saved.also.filter(spelling).map(s => s.trim()).slice(0, 20) : [...DEFAULT_WAKE.also],
    followUpSeconds: typeof seconds === 'number' && Number.isFinite(seconds) ? Math.min(600, Math.max(0, Math.round(seconds))) : DEFAULT_WAKE.followUpSeconds,
  }
}

/** Edit distance. */
function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1))
    row = next
  }
  return row[b.length]!
}

const LATIN = /[a-z0-9]/i
const WORD = /[\p{L}\p{N}]/u

/** What was said after the wake word ('' for the word alone); undefined: it does not start with it. */
export function matchWake(text: string, settings: Pick<WakeSettings, 'phrase' | 'also'>): string | undefined {
  const spellings = [settings.phrase, ...settings.also].map(normalize).filter(s => s !== '')
  const longest = Math.max(...spellings.map(s => s.length))
  let best: { at: number; off: number } | undefined
  for (let at = 1; at <= text.length; at++) {
    // Only where a word ends: never inside an English word.
    if (!WORD.test(text[at - 1]!) || (LATIN.test(text[at - 1]!) && LATIN.test(text[at] ?? ''))) continue
    const head = normalize(text.slice(0, at))
    if (head.length > longest + 1) break
    for (const spelling of spellings) {
      const off = distance(head, spelling)
      // One letter wrong is let through, except in very short words.
      if (off <= (spelling.length >= 6 ? 1 : 0) && (best === undefined || off < best.off)) best = { at, off }
    }
  }
  return best === undefined ? undefined : text.slice(best.at).replace(/^[^\p{L}\p{N}]+/u, '')
}
