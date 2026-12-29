/**
 * How a choice card says what it is: the one in use carries an "in use" badge;
 * one picked to try (heard, not switched to yet) has a dashed outline. Shared
 * by every picker, so "what she uses now" always looks the same.
 */

import type { ReactNode } from 'react'
import { OWN_PREFIX, voiceName } from '../core/voices.ts'
import type { StateView } from './api.ts'

export type Translator = (zh: string, en: string) => string

export function choiceClass(id: string, inUse: string, trying?: string): string {
  return `her-choice${id === inUse ? ' on' : ''}${trying !== undefined && id === trying && id !== inUse ? ' trying' : ''}`
}

/** The small line under a card's name. */
export function choiceNote(t: Translator, id: string, inUse: string, text: string, busy?: string): ReactNode {
  if (busy !== undefined && busy === id) return t('正在合成…', 'Synthesizing…')
  return id === inUse ? <><span className="her-badge">{t('✓ 正在用', '✓ In use')}</span>{text}</> : text
}

/** A voice's name, her own Ming voices included. */
export function voiceLabel(t: Translator, state: StateView, id: string): string {
  if (id.startsWith(OWN_PREFIX)) return state.voice.ming.own.find(v => `${OWN_PREFIX}${v.id}` === id)?.name ?? t('已删除的声音', 'Deleted voice')
  return voiceName(id)
}

export const SERVICE_SHORT = (t: Translator): Record<string, string> => ({
  edge: t('微软 Edge', 'Microsoft Edge'),
  cosyvoice: t('阿里云百炼', 'Alibaba Cloud Bailian'),
  ming: t('本机 Ming', 'Local Ming'),
  ext: t('外接', 'External'),
})
