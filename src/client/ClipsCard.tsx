/**
 * 画面 (was a tab of the body's own settings window): the clips of one look,
 * and, in a development pack (clips.json), what each is used for. An imported
 * pack goes by its file names, so it is only shown here. Saving shows her the
 * new layout at once.
 */

import { useCallback, useEffect, useState } from 'react'
import { herApi } from './api.ts'
import { useT } from './i18n.tsx'
import type { ClipUse, ClipsView } from '../pack/types.ts'

const USES: Array<[ClipUse, string, string]> = [
  ['idle', '待机（同类的轮流播）', 'Idle (rotate similar clips)'], ['listen', '听你说话', 'Listening to you'], ['talk', '她说话', 'Talking'], ['think', '她在想', 'Thinking'],
  ['shy', '害羞', 'Shy'], ['happy', '开心', 'Happy'], ['fall-asleep', '趴下睡着（进入睡觉）', 'Lying down to sleep (entering sleep)'], ['sleep', '睡着（循环）', 'Asleep (looping)'], ['none', '不用', 'Unused'],
]

export function ClipsCard() {
  const t = useT()
  const [packs, setPacks] = useState<Array<{ id: string; name: string }>>([])
  const [view, setView] = useState<ClipsView>()
  const [edits, setEdits] = useState<Record<string, { use: ClipUse; desc: string }>>({})
  const [note, setNote] = useState<{ kind: 'ok' | 'error'; text: string }>()

  const load = useCallback(async (pack?: string) => {
    const result = await herApi.lookClips(pack)
    if (!result.ok) return setNote({ kind: 'error', text: result.message })
    setPacks(result.packs)
    setView(result.view)
    setEdits({})
  }, [])
  useEffect(() => { void load() }, [load])

  if (packs.length === 0) return <p className="her-muted">{t('还没有外形：先在上面选一个现成的，或者导入你自己的素材。', 'No appearances yet: choose a ready-made one above, or import your own materials.')}</p>
  const value = (id: string, use: ClipUse, desc: string) => edits[id] ?? { use, desc }
  const change = (id: string, current: { use: ClipUse; desc: string }, patch: Partial<{ use: ClipUse; desc: string }>) => setEdits(e => ({ ...e, [id]: { ...current, ...patch } }))
  const save = async () => {
    if (view === undefined) return
    const changes = view.clips.map(c => ({ id: c.id, ...value(c.id, c.use, c.desc) }))
    const result = await herApi.lookClipsSave(view.packId, changes)
    setNote(result.ok ? { kind: 'ok', text: t('已保存，她马上换成新的编排。', 'Saved. She will use the new arrangement immediately.') } : { kind: 'error', text: result.message })
    if (result.ok) await load(view.packId)
  }
  const dirty = Object.keys(edits).length > 0
  return (
    <div>
      <div className="her-row">
        <select className="her-select" style={{ width: 'auto', maxWidth: 280 }} value={view?.packId ?? ''} onChange={e => void load(e.target.value)}>
          {packs.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        {view?.editable === true && <button className="her-btn primary" disabled={!dirty} onClick={() => void save()}>{t('保存', 'Save')}</button>}
        {note !== undefined && <span className={note.kind === 'ok' ? 'her-ok' : 'her-danger'}>{note.text}</span>}
      </div>
      {view !== undefined && (
        <p className="her-muted">
          {view.editable
            ? <>{t('「', '“')}{view.name}{t('」的每一段用在哪里，由你来定。同一类的几段会轮流播；"趴下睡着"在你 10 分钟没理她时播一次，接着播"睡着"；你一开口或点她就醒。鼠标移到画面上预览。', '” lets you choose where each clip is used. Clips of the same type play in rotation. “Lying down to sleep” plays once after you ignore her for 10 minutes, followed by “Asleep”; she wakes when you speak or click her. Hover over a clip to preview it.')}</>
            : <>{t('「', '“')}{view.name}{t('」是导入的外形包，片段的用途由文件名决定（命名规则见素材规格），这里只能看。', '” is an imported appearance pack. Clip purposes are determined by file names (see the material specification for naming rules), so this view is read-only.')}</>}
        </p>
      )}
      <div className="her-clips">
        {view?.clips.map(c => {
          const current = value(c.id, c.use, c.desc)
          return (
            <div key={c.id} className={`her-clip${current.use === 'none' ? ' off' : ''}`}>
              <video src={c.url} muted loop preload="metadata" playsInline
                onMouseEnter={e => void e.currentTarget.play().catch(() => {})}
                onMouseLeave={e => { e.currentTarget.pause(); e.currentTarget.currentTime = 0 }} />
              {view.editable
                ? <>
                  <select className="her-input" value={current.use} onChange={e => change(c.id, current, { use: e.target.value as ClipUse })}>
                    {USES.map(([use, zh, en]) => <option key={use} value={use}>{t(zh, en)}</option>)}
                  </select>
                  <input className="her-input" value={current.desc} placeholder={t('说明（可不填）', 'Description (optional)')} onChange={e => change(c.id, current, { desc: e.target.value })} />
                </>
                : <div className="her-faint">{c.desc}</div>}
              <div className="her-faint">{c.id} · {(c.durationMs / 1000).toFixed(1)} {t('秒', 's')}</div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
