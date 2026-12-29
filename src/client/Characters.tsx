/**
 * Several characters (docs/设置页与编排设计.md §12): a row of cards at the
 * top of 人设. Click one and the brain starts again for her: her persona,
 * voice, model, look and 编排, memory and conversations all come with her.
 */

import { useState } from 'react'
import { herApi, type StateView } from './api.ts'
import { Icon } from './icons.tsx'
import { useT } from './i18n.tsx'
import type { Apply } from './parts.tsx'

/** The page waits for the brain to come back as her (it is away for a moment). */
export interface Changing {
  cid: string
  name: string
  at: number
}
let listener: ((changing: Changing) => void) | undefined
export const onChanging = (fn: (changing: Changing) => void): (() => void) => {
  listener = fn
  return () => { if (listener === fn) listener = undefined }
}

/** A design installation or an explicit switch restarts the same character service. */
export function changingCharacter(cid: string, name: string): void {
  listener?.({ cid, name, at: Date.now() })
}

/** Choose another character from anywhere on the page; the message when it could not be done. */
export async function switchCharacter(cid: string, name: string): Promise<string | undefined> {
  const result = await herApi.characterUse(cid)
  if (!result.ok) return result.message
  changingCharacter(cid, name)
  return undefined
}

export function CharacterStrip({ state, apply }: { state: StateView; apply: Apply }) {
  const t = useT()
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [copy, setCopy] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [asking, setAsking] = useState<string>()
  const avatar = state.body.web.avatar

  const use = async (cid: string, label: string) => {
    if (cid === state.cid || busy) return
    setBusy(true)
    setError(undefined)
    const problem = await switchCharacter(cid, label)
    setBusy(false)
    if (problem !== undefined) setError(problem)
  }
  const add = async () => {
    setBusy(true)
    setError(undefined)
    const result = await herApi.characterNew(name, copy)
    setBusy(false)
    if (!result.ok) return setError(result.message)
    setAdding(false)
    setName('')
    listener?.({ cid: result.cid, name: name.trim() === '' ? t('新人物', 'New character') : name.trim(), at: Date.now() })
  }

  return (
    <section className="her-people-box">
      <div className="her-people" role="list" aria-label={t('人物', 'Characters')}>
        {state.characters.map(c => (
          <div key={c.cid} role="listitem" className={`her-person${c.active ? ' on' : ''}`}>
            <button className="her-person-main" disabled={busy} aria-current={c.active ? 'true' : undefined} onClick={() => void use(c.cid, c.name)} title={c.active ? t('正在用她', 'Currently in use') : `${t('换成', 'Switch to')} ${c.name}`}>
              <span className="her-person-ava">
                {c.active && avatar?.videoUrl !== undefined ? <video src={avatar.videoUrl} muted loop autoPlay playsInline />
                  : c.active && avatar !== undefined && avatar.url !== '' ? <img src={avatar.url} alt="" />
                  : <i>{[...c.name][0] ?? t('她', 'Her')}</i>}
              </span>
              <b>{c.name}</b>
              <small>{c.active ? t('正在用', 'In use') : c.line === '' ? t('点一下换成她', 'Click to switch to her') : c.line}</small>
            </button>
            {!c.active && !c.first && (
              asking === c.cid
                ? <span className="her-person-ask">{t('删掉她？', 'Delete her?')}<button className="her-btn small" onClick={() => void apply(herApi.characterRemove(c.cid)).then(() => setAsking(undefined))}>{t('删', 'Delete')}</button><button className="her-btn small" onClick={() => setAsking(undefined)}>{t('不删', 'Keep')}</button></span>
                : <button className="her-person-x" aria-label={`${t('删掉', 'Delete')} ${c.name}`} title={t('删掉这个人物（她的记忆和对话会留在 characters/.removed 里）', 'Delete this character (her memories and conversations will remain in characters/.removed)')} onClick={() => setAsking(c.cid)}>×</button>
            )}
          </div>
        ))}
        {!adding && state.characters.length < 12 && (
          <button className="her-person add" onClick={() => setAdding(true)}>
            <span className="her-person-ava"><Icon name="plus" /></span>
            <b>{t('新人物', 'New character')}</b>
            <small>{t('再设一个不同的她', 'Create another version of her')}</small>
          </button>
        )}
      </div>
      {adding && (
        <div className="her-people-new">
          <input className="her-input" autoFocus value={name} maxLength={20} placeholder={t('她叫什么（可以先空着）', 'What is her name? (you can leave this blank)')} onChange={e => setName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') void add() }} />
          <label className="her-check"><input type="checkbox" checked={copy} onChange={e => setCopy(e.target.checked)} />{t('照着', 'Copy')} {state.character.name}{t(' 复制一份（人设、模型、形象）', ' (persona, model, and appearance)')}</label>
          <span className="her-grow" />
          <button className="her-btn" onClick={() => setAdding(false)}>{t('算了', 'Cancel')}</button>
          <button className="her-btn primary" disabled={busy} onClick={() => void add()}>{t('建好，换成她', 'Create and switch to her')}</button>
        </div>
      )}
      {error !== undefined && <p className="her-error">{error}</p>}
      <p className="her-muted her-people-note">{t('人设、声音、模型、设计图（连同素材、开机动画、对话背景）、皮肤、记忆、对话都跟着人物走。外接的语音服务、声音插件和像素动画是大家共用的。', 'Persona, voice, model, design (including materials, opening animation, and chat background), skin, memories, and conversations belong to each character. External voice services, voice plugins, and pixel animations are shared by everyone.')}</p>
    </section>
  )
}
