/**
 * 设计图 (docs/设计图与整体整理.md §3): one table, a row for each place she
 * is (dsh 头像, 桌宠, 壁纸, 开机, 对话背景, 皮肤), a column for each moment
 * (the eight, and the ones you add). A cell is what that place shows at
 * that moment; empty means "as 平时". Click one to see how to make it, put
 * materials in, or take them out. It is her 编排 underneath: every change
 * is saved at once (as a new version, so it can be taken back), and she
 * plays it.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { herApi, type PixelsView, type SkinsView, type StageView, type StateView } from './api.ts'
import type { Apply } from './parts.tsx'
import { uploadFiles, type UploadProgress } from './upload.ts'
import { CopyButton, guideSettings } from './MaterialGuide.tsx'
import { PromptText } from './PackPrompts.tsx'
import { designPrompts, promptsForMaterial, type DesignPrompt } from '../core/design-prompts.ts'
import { Loop, introOf } from './Overview.tsx'
import { showIntro } from './intro-show.ts'
import { addCustom, CUSTOM_KINDS, customScenes, filled, guideFor, isMoment, momentOf, MOMENTS, moveCustom, NOT_YET, ROW_MOMENTS, toMap, type MapRow } from '../pack/design-map.ts'
import { adapt, GUIDE, promptFor } from '../core/material-guide.ts'
import type { Cell, Scene, Stage, When, WhenKind } from '../pack/stage.ts'
import { whenText } from './StageEditor.tsx'
import { tidyItems, type TidyItem } from '../pack/tidy.ts'
import { mapChanged } from './FollowAlong.tsx'
import { useT } from './i18n.tsx'

type Translate = ReturnType<typeof useT>
type Section = 'stage' | 'library' | 'guide' | 'skin' | 'pixels' | 'look' | 'workshop' | 'designs' | 'initiative'
/** The rows of the table: the 编排's own, and two kept elsewhere (开机, 对话背景). */
type Row = 'avatar' | 'pet' | 'desktop' | 'intro' | 'background' | 'skin'
const rowDefinitions = (t: Translate): Array<{ id: Row; name: string; about: string }> => [
  { id: 'avatar', name: t('dsh 头像', 'dsh avatar'), about: t('站在 dsh 对话框上沿的小她', 'Her small image above the dsh chat box') },
  { id: 'pet', name: t('桌宠', 'Desktop pet'), about: t('浮在桌面上的她，背景透明', 'She floats on the desktop with a transparent background') },
  { id: 'desktop', name: t('壁纸', 'Wallpaper'), about: t('桌面壁纸和 dsh 对话背景共用的场景，开关各自独立', 'A scene shared by the desktop wallpaper and the dsh chat background, each with its own switch') },
  { id: 'intro', name: t('开机', 'Startup'), about: t('她出场时播一遍', 'Plays once when she appears') },
  { id: 'background', name: t('像素背景', 'Pixel background'), about: t('叠在 dsh 对话背景上的像素动画', 'A pixel animation layered over the dsh chat background') },
  { id: 'skin', name: t('皮肤', 'Skin'), about: t('整个 dsh 的样子', 'The appearance of the entire dsh interface') },
]
const isLibraryRow = (row: Row): row is 'avatar' | 'pet' | 'desktop' => row === 'avatar' || row === 'pet' || row === 'desktop'
/** The place switch of a row (总览's "她出现在哪儿"). */
const PLACE: Partial<Record<Row, 'avatar' | 'overlay' | 'wallpaper'>> = { avatar: 'avatar', pet: 'overlay', desktop: 'wallpaper' }

const fileUrl = (row: string, name: string) => `/api/dsh-her/web/library-file?row=${encodeURIComponent(row)}&name=${encodeURIComponent(name)}`
const stemOf = (file: string) => file.replace(/\.[^.]+$/, '').trim()

const kindNames = (t: Translate): Partial<Record<WhenKind, string>> => ({
  hours: t('每天几点到几点', 'Daily time range'), days: t('星期几', 'Days of the week'), dates: t('日期', 'Dates'), active: t('你在用电脑', 'You are using the computer'), idle: t('你离开电脑', 'You are away from the computer'), random: t('每隔一阵随机来一次', 'At random intervals'), 'she-chooses': t('她自己选（聊到时）', 'She chooses (when it comes up)'), 'you-ask': t('你叫她换', 'You ask her to change'),
})
const weekDays = (t: Translate): string[] => [t('日', 'Sun'), t('一', 'Mon'), t('二', 'Tue'), t('三', 'Wed'), t('四', 'Thu'), t('五', 'Fri'), t('六', 'Sat')]
const fresh = (kind: WhenKind): When => {
  switch (kind) {
    case 'hours': return { on: 'hours', hours: '7-10' }
    case 'days': return { on: 'days', days: [0, 6] }
    case 'dates': return { on: 'dates', from: '01-01', to: '01-03' }
    case 'random': return { on: 'random', everyMinutes: [20, 60] }
    default: return { on: kind } as When
  }
}

export function DesignMap({ state, apply, go, compact = false, prompts = '' }: { state: StateView; apply: Apply; go: (section: Section) => void; compact?: boolean; prompts?: string }) {
  const t = useT()
  const entries = useMemo(() => designPrompts(prompts), [prompts])
  const rows = rowDefinitions(t)
  const [view, setView] = useState<StageView>()
  const [pixels, setPixels] = useState<PixelsView>()
  const [skins, setSkins] = useState<SkinsView>()
  const [open, setOpen] = useState<{ row: Row; scene: string } | { column: string } | { add: true } | { tidy: true }>()
  const [note, setNote] = useState<{ kind: 'ok' | 'error'; text: string }>()
  const panel = useRef<HTMLDivElement>(null)

  const load = useCallback(async () => {
    const [v, p, s] = await Promise.all([herApi.stageGet(), herApi.pixelsGet(), herApi.skinsGet()])
    if (v.ok) setView(v)
    if (p.ok) setPixels(p)
    if (s.ok) setSkins(s)
  }, [])
  useEffect(() => { void load() }, [load])
  // 照着做一遍 opens a cell from outside.
  useEffect(() => {
    const opening = (event: Event) => {
      const { row, scene } = (event as CustomEvent<{ row: Row; scene: string }>).detail
      setOpen({ row, scene })
    }
    window.addEventListener('dsh-her:map-open', opening)
    return () => window.removeEventListener('dsh-her:map-open', opening)
  }, [])
  useEffect(() => { if (open !== undefined) setTimeout(() => panel.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 30) }, [open])

  const map = useMemo(() => (view?.stage === undefined ? undefined : toMap(view.stage).stage), [view?.stage])
  const tidy = useMemo(() => (map === undefined || view === undefined ? [] : tidyItems(map, view.library)), [map, view])
  if (view === undefined || pixels === undefined || skins === undefined) return compact ? null : <p className="her-muted">{t('正在读设计图…', 'Loading design map…')}</p>
  if (map === undefined) return <p className="her-danger">{t('编排文件用不了：', 'The choreography file cannot be used: ')}{view.problems.join(t('；', '; '))}</p>

  /** A change to the map: saved at once (a new version of her 编排), and she plays it. */
  const change = async (edit: (stage: Stage) => void, said?: string) => {
    const next = structuredClone(map)
    edit(next)
    const saved = await herApi.stageSave(next)
    if (!saved.ok) return setNote({ kind: 'error', text: saved.message })
    let result: typeof saved = saved
    if (!saved.playing) {
      const played = await herApi.stagePlay(true)
      if (played.ok) result = played
    }
    setView(result)
    setNote(said === undefined ? undefined : { kind: 'ok', text: said })
    mapChanged()
  }
  const setCell = (sceneId: string, row: string, cell: Cell | undefined) => change(stage => {
    const scene = stage.scenes.find(s => s.id === sceneId)
    if (scene === undefined) return
    if (cell === undefined || cell.use.length === 0) delete scene.cells[row]
    else scene.cells[row] = cell
  })

  const custom = customScenes(map)
  const columns: Array<{ id: string; name: string; about: string; scene: Scene; custom: boolean }> = [
    ...MOMENTS.map(m => ({ id: m.id, name: m.name, about: m.about, scene: map.scenes.find(s => s.id === m.id)!, custom: false })),
    ...custom.map(s => ({ id: s.id, name: s.name, about: (s.when ?? []).map(w => whenText(w, t)).join(' / ') || t('没有时机', 'No timing'), scene: s, custom: true })),
  ]
  const usable = (row: Row, column: string): boolean => {
    if (row === 'intro' || row === 'background') return column === 'base'
    if (row === 'skin') return column === 'base'
    return isMoment(column) ? ROW_MOMENTS[row as MapRow].includes(column) : true
  }
  const intro = skins.intro
  const clip = introOf(skins)
  const bg = pixels.background
  const nameOfPixel = (id: string) => pixels.items.find(i => i.id === id)?.name ?? id
  const count = filled(map, { intro: intro.on && (clip.pixel !== undefined || clip.url !== undefined), background: bg.on })
  const skinName = state.skin ?? t('dsh 原样', 'Original dsh')
  const rowOn = (row: Row): boolean | undefined => {
    const place = PLACE[row]
    if (place !== undefined) return state.places[place]
    if (row === 'intro') return intro.on
    if (row === 'background') return bg.on
    return undefined
  }
  const setRowOn = (row: Row, on: boolean) => {
    const place = PLACE[row]
    if (place !== undefined) return void apply(herApi.places({ [place]: on }))
    if (row === 'intro') return void herApi.introSet({ on }).then(() => { void load(); mapChanged() })
    if (row === 'background') return void herApi.pixelsBackground(on && !bg.triggers.open && !bg.triggers.reply && !bg.triggers.loop ? { on, triggers: { click: true, open: true, reply: true } } : { on }).then(r => { if (r.ok) setPixels(r) })
  }

  const cellContent = (row: Row, column: { id: string; scene: Scene }): ReactNode => {
    if (!usable(row, column.id)) return <span className="her-map-no" title={row === 'pet' || row === 'desktop' ? NOT_YET : undefined}>—</span>
    if (row === 'intro') return clip.pixel !== undefined ? <span className="her-chip">{t('像素·', 'Pixel: ')}{nameOfPixel(clip.pixel)}</span> : clip.url !== undefined ? <span className="her-chip">{intro.source === 'skin' ? t('皮肤自带的', 'Included with skin') : intro.source}</span> : <span className="her-map-add">＋</span>
    if (row === 'background') return <span className="her-chip">{t('像素·', 'Pixel: ')}{nameOfPixel(bg.id)}</span>
    if (row === 'skin') return <span className="her-chip">{skinName}</span>
    const cell = column.scene.cells[row]
    if (cell === undefined || cell.use.length === 0) return column.id === 'base' ? <span className="her-map-add">＋</span> : <span className="her-map-same">{t('同平时', 'Same as default')}</span>
    const first = cell.use[0]!
    const material = first.startsWith('pack:') ? undefined : view.library[row].find(m => m.name === first || m.id === first || m.files.some(f => stemOf(f) === first))
    return (
      <span className="her-map-fill">
        {first.startsWith('pack:')
          ? <span className="her-chip">{t('形象包·', 'Appearance pack: ')}{view.packs.find(p => `pack:${p.id}` === first)?.name ?? first.slice(5)}</span>
          : material === undefined
            ? <span className="her-chip bad" title={t('素材不在了', 'Material is missing')}>{first}</span>
            : material.kind === 'video'
              ? <video src={`${fileUrl(row, material.name)}#t=0.1`} muted preload="metadata" playsInline />
              : <img src={fileUrl(row, material.name)} alt="" />}
        {cell.use.length > 1 && <i>{cell.use.length}</i>}
      </span>
    )
  }

  const opened = open !== undefined && 'row' in open ? open : undefined
  const openedColumn = open !== undefined && 'column' in open ? columns.find(c => c.id === open.column) : undefined

  return (
    <section className={`her-card her-map${compact ? ' compact' : ''}`}>
      <div className="her-card-head">
        <h2>{t('设计图', 'Design Map')}</h2>
        <span className="her-row" style={{ margin: 0 }}>
          <span className="her-muted">{t(`填了 ${count.done} / ${count.of} 格`, `${count.done} / ${count.of} cells filled`)}</span>
          {tidy.length > 0 && <button className="her-btn small primary" onClick={() => setOpen({ tidy: true })}>{t(`整理（${tidy.length}）`, `Tidy up (${tidy.length})`)}</button>}
        </span>
      </div>
      <p className="her-muted">{t('一行是她出现的一个地方，一列是一个时刻。点一格：看这一格要什么、怎么做，传素材或者从已有的里选。空着的格子沿用"平时"。改了马上生效。', 'Each row is a place where she appears, and each column is a moment. Click a cell to see what it needs and how to make it, upload materials, or choose existing ones. Empty cells inherit from "Default". Changes take effect immediately.')}</p>
      {note !== undefined && <p className={note.kind === 'ok' ? 'her-ok' : 'her-danger'}>{note.text}</p>}
      {[...view.missing, ...(view.playing ? view.playNotes : [])].length > 0 && (
        <details className="her-more"><summary>{t(`有 ${[...view.missing, ...(view.playing ? view.playNotes : [])].length} 条要留意`, `${[...view.missing, ...(view.playing ? view.playNotes : [])].length} items need attention`)}</summary>
          <ul className="her-warnlist">{[...view.missing, ...(view.playing ? view.playNotes : [])].map(p => <li key={p}>{p}</li>)}</ul>
        </details>
      )}

      <div className="her-map-scroll">
        <table className="her-map-table">
          <thead>
            <tr>
              <th />
              {columns.map(c => (
                <th key={c.id} className={`${c.custom ? 'custom' : ''}${c.scene.off === true ? ' off' : ''}${openedColumn?.id === c.id ? ' on' : ''}`} title={c.about} onClick={() => setOpen(c.custom ? { column: c.id } : undefined)}>
                  {c.name}{c.custom && c.scene.off === true ? t('（关）', ' (off)') : ''}
                </th>
              ))}
              <th><button className="her-btn small" title={t('加一个时刻', 'Add a moment')} onClick={() => setOpen({ add: true })}>＋ {t('时刻', 'Moment')}</button></th>
            </tr>
          </thead>
          <tbody>
            {rows.map(row => {
              const on = rowOn(row.id)
              return (
                <tr key={row.id}>
                  <td className="her-map-row" title={row.about}>
                    <span>{row.name}</span>
                    {on !== undefined && <input type="checkbox" aria-label={t(`${row.name}开着`, `${row.name} enabled`)} checked={on} disabled={state.off} onChange={e => setRowOn(row.id, e.target.checked)} />}
                  </td>
                  {columns.map(c => {
                    const can = usable(row.id, c.id)
                    const isOpen = opened?.row === row.id && opened.scene === c.id
                    return (
                      <td key={c.id} className={`her-map-cell${can ? '' : ' no'}${isOpen ? ' on' : ''}`} onClick={() => can && setOpen(isOpen ? undefined : { row: row.id, scene: c.id })}>
                        {cellContent(row.id, c)}
                      </td>
                    )
                  })}
                  <td />
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div ref={panel}>
        {opened !== undefined && isLibraryRow(opened.row) && (
          <CellPanel key={`${opened.row}:${opened.scene}`} cid={state.cid} view={view} row={opened.row} prompts={entries} scene={map.scenes.find(s => s.id === opened.scene)!}
            onCell={cell => void setCell(opened.scene, opened.row, cell)} onView={setView} onClose={() => setOpen(undefined)} onGuide={() => go('guide')} />
        )}
        {opened?.row === 'intro' && (
          <Panel title={t('开机', 'Startup')} onClose={() => setOpen(undefined)}>
            <p className="her-muted">{t(`她出场时在屏幕中间播一遍；${intro.on ? `开着，${intro.when === 'every' ? '每次' : '每天第一次'}，${intro.dsh ? '打开 dsh 网页时也播' : '只在桌面上'}` : '现在关着'}。`, `She plays once in the center of the screen when she appears; ${intro.on ? `enabled: ${intro.when === 'every' ? 'every time' : 'the first time each day'}, ${intro.dsh ? 'also when the dsh web page opens' : 'on the desktop only'}` : 'currently off'}.`)}</p>
            <div className="her-map-intro">
              <div className="her-ov-stage">{clip.pixel !== undefined ? <Loop id={clip.pixel} look={intro.look} /> : clip.url !== undefined ? <video src={clip.url} muted loop autoPlay playsInline /> : <span className="her-faint">{t('没有', 'None')}</span>}</div>
              <div className="her-row">
                <select className="her-select" value={intro.source} onChange={e => void herApi.introSet({ source: e.target.value, on: true }).then(() => load())}>
                  <option value="skin">{skins.skinIntro ? t('皮肤自带的视频', 'Video included with the skin') : t('皮肤自带的（这套没有）', 'Included with the skin (none in this skin)')}</option>
                  {skins.introClips.map(c => <option key={c.name} value={c.name}>{t('视频：', 'Video: ')}{c.name}</option>)}
                  {pixels.items.map(item => <option key={item.id} value={`pixel:${item.id}`}>{t('像素：', 'Pixel animation: ')}{item.name}</option>)}
                </select>
                <button className="her-btn small" disabled={clip.pixel === undefined && clip.url === undefined} onClick={() => showIntro(clip.pixel !== undefined ? { pixel: { id: clip.pixel, look: intro.look }, when: 'every' } : { url: clip.url!, when: 'every' })}>▶ {t('放一遍', 'Play once')}</button>
              </div>
              <div className="her-row">
                <span className="her-seg" role="group" aria-label={t('多久播一次', 'Playback frequency')}>
                  <button className={intro.when === 'daily' ? 'on' : ''} onClick={() => void herApi.introSet({ when: 'daily' }).then(() => load())}>{t('每天第一次', 'First time each day')}</button>
                  <button className={intro.when === 'every' ? 'on' : ''} onClick={() => void herApi.introSet({ when: 'every' }).then(() => load())}>{t('每次', 'Every time')}</button>
                </span>
                <label className="her-muted"><input type="checkbox" checked={intro.dsh} onChange={e => void herApi.introSet({ dsh: e.target.checked }).then(() => load())} /> {t('打开 dsh 网页时也播', 'Also play when the dsh web page opens')}</label>
              </div>
            </div>
            <MaterialPrompts entries={entries} names={[clip.pixel ? nameOfPixel(clip.pixel).split('（')[0]! : intro.source]} />
            <GuideBits cid={state.cid} ids={guideFor('intro', 'base')} onGuide={() => go('guide')} />
            <p className="her-faint">{t('开机视频传到这里：', 'Upload startup videos here: ')}<button className="her-btn small" onClick={() => go('skin')}>{t('去皮肤页传', 'Upload on the Skin page')}</button>{t('；用代码画的：', '; for code-drawn animations: ')}<button className="her-btn small" onClick={() => go('pixels')}>{t('去像素动画', 'Go to Pixel Animations')}</button></p>
          </Panel>
        )}
        {opened?.row === 'background' && (
          <Panel title={t('像素背景', 'Pixel background')} onClose={() => setOpen(undefined)}>
            <MaterialPrompts entries={entries} names={[nameOfPixel(bg.id).split('（')[0]!]} />
            <p className="her-muted">{t(`dsh 对话后面很淡的一层像素动画，不挡点击；${bg.on ? `浓度 ${Math.round(bg.opacity * 100)}%` : '现在关着'}。什么时候播、浓淡、画法在「像素动画」页细调。`, `A faint pixel-animation layer behind the dsh conversation that does not block clicks; ${bg.on ? `opacity ${Math.round(bg.opacity * 100)}%` : 'currently off'}. Fine-tune its timing, opacity, and rendering on the Pixel Animations page.`)}</p>
            <div className="her-map-intro">
              <div className="her-ov-stage her-ov-chat"><Loop id={bg.id} look={bg.look} opacity={bg.opacity} /><div className="her-ov-lines" aria-hidden="true"><i /><i className="me" /><i /><i className="short" /></div></div>
              <div className="her-row">
                <select className="her-select" value={bg.id} onChange={e => void herApi.pixelsBackground({ id: e.target.value }).then(r => { if (r.ok) setPixels(r) })}>
                  {pixels.items.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
                <button className="her-btn small" onClick={() => go('pixels')}>{t('细调、做一个', 'Fine-tune or create one')}</button>
              </div>
            </div>
          </Panel>
        )}
        {opened?.row === 'skin' && (
          <Panel title={t('皮肤', 'Skin')} onClose={() => setOpen(undefined)}>
            <p className="her-muted">{t(`现在是「${skinName}」。换整个 dsh 的颜色、字体和背景图，在皮肤页选或者做一套。`, `Current skin: “${skinName}”. Change the colors, fonts, and background image for the entire dsh interface by selecting or creating a set on the Skin page.`)}</p>
            <MaterialPrompts entries={entries} names={state.skin ? [state.skin] : []} />
            <GuideBits cid={state.cid} ids={guideFor('skin', 'base')} onGuide={() => go('guide')} />
            <button className="her-btn" onClick={() => go('skin')}>{t('去皮肤页', 'Go to Skin page')}</button>
          </Panel>
        )}
        {openedColumn !== undefined && (
          <MomentEditor key={openedColumn.id} scene={openedColumn.scene} index={custom.findIndex(s => s.id === openedColumn.id)} count={custom.length}
            onChange={edit => void change(stage => { const s = stage.scenes.find(x => x.id === openedColumn.id); if (s !== undefined) edit(s) })}
            onMove={to => void change(stage => moveCustom(stage, openedColumn.id, to))}
            onRemove={() => { void change(stage => { stage.scenes = stage.scenes.filter(s => s.id !== openedColumn.id) }, t(`删掉了"${openedColumn.name}"。退回之前的版本在「高级」里。`, `Removed "${openedColumn.name}". Restore an earlier version under Advanced.`)); setOpen(undefined) }}
            onClose={() => setOpen(undefined)} />
        )}
        {open !== undefined && 'add' in open && (
          <AddMoment onAdd={(name, when) => { let id = ''; void change(stage => { id = addCustom(stage, name, when) }, t(`加了"${name || '新时刻'}"：点它的格子放素材。`, `Added "${name || 'New moment'}": click its cells to add materials.`)).then(() => setOpen({ column: id })) }} onClose={() => setOpen(undefined)} />
        )}
        {open !== undefined && 'tidy' in open && (
          <TidyPanel items={tidy} onClose={() => setOpen(undefined)} onApply={(item, choice) => void change(stage => applyTidy(stage, item, choice), choice === 'skip' ? undefined : t('放好了。', 'Done.'))} />
        )}
      </div>

      <div className="her-row her-map-foot">
        {!compact && <button className="her-btn small" onClick={() => go('library')}>{t('全部素材', 'All materials')}</button>}
        {!compact && <button className="her-btn small" onClick={() => go('guide')}>{t('素材指南全文', 'Full Material Guide')}</button>}
        {!compact && <button className="her-btn small" onClick={() => go('look')}>{t('导入形象包', 'Import appearance pack')}</button>}
        {!compact && <button className="her-btn small" onClick={() => go('workshop')}>{t('形象工坊', 'Appearance Workshop')}</button>}
        {!compact && <button className="her-btn small" onClick={() => go('stage')}>{t('高级：编排表和旧版本', 'Advanced: choreography table and previous versions')}</button>}
        {compact && <span className="her-faint">{t('设计图页屏幕更宽，还有全部素材、素材指南和「照着做一遍」。', 'The Design Map page has a wider view, plus All Materials, the Material Guide, and Follow Along.')}</span>}
      </div>
    </section>
  )
}

function Panel({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const t = useT()
  return (
    <div className="her-map-panel">
      <div className="her-row"><h3 style={{ flex: 1, margin: 0 }}>{title}</h3><button className="her-btn small" onClick={onClose}>{t('收起', 'Collapse')}</button></div>
      {children}
    </div>
  )
}

/** How to make what a cell needs (from 素材指南): size, rules, the prompt to copy. */
function GuideBits({ cid, ids, onGuide }: { cid: string; ids: string[]; onGuide: () => void }) {
  const t = useT()
  const { style, who, purpose } = guideSettings(cid)
  const items = ids.map(id => GUIDE.find(g => g.id === id)).filter((g): g is (typeof GUIDE)[number] => g !== undefined)
  if (items.length === 0) return <p className="her-faint">{t('这一格素材指南里没有专门的一条：照着同一行"平时"的做法，换成这个时刻的动作。', 'The Material Guide has no dedicated entry for this cell. Follow the instructions for "Default" in the same row, adapting the action to this moment.')}<button className="her-btn small" onClick={onGuide}>{t('看素材指南', 'View Material Guide')}</button></p>
  return (
    <details className="her-more her-map-guide" open={items.length === 1}>
      <summary>{t('素材指南模板（', 'Material Guide templates (')}{items.map(i => adapt(i.title, style)).join(t('、', ', '))}{t('）', ')')}</summary>
      {items.map(item => {
        const prompt = promptFor(item, who, purpose, style)
        return (
          <div key={item.id} className="her-map-guide-item">
            <b>{adapt(item.title, style)}</b> <span className="her-tag">{item.tool}</span>
            <p className="her-muted">{item.size} · {item.format}{item.length === undefined ? '' : ` · ${item.length}`}</p>
            <ul className="her-guide-rules">{item.rules.map(r => <li key={r}>{adapt(r, style)}</li>)}</ul>
            <p><b>{t('怎么做：', 'How to make it: ')}</b>{adapt(item.how, style)}</p>
            <div className="her-prompt"><pre>{prompt}</pre><CopyButton text={prompt} /></div>
          </div>
        )
      })}
    </details>
  )
}

function MaterialPrompts({ entries, names }: { entries: DesignPrompt[]; names: string[] }) {
  const t = useT()
  const matches = names.flatMap(name => promptsForMaterial(entries, name))
  return matches.length === 0 ? null : (
    <details className="her-more her-map-guide" open>
      <summary>{t('当前设计包提示词', 'Current design pack prompts')}</summary>
      {matches.map((entry, i) => <div className="her-map-guide-item" key={i}>
        <b>{[entry.group, entry.title].filter(Boolean).join(' · ')}</b>
        <PromptText text={entry.text} />
      </div>)}
    </details>
  )
}

function CellPanel({ cid, view, row, scene, prompts, onCell, onView, onClose, onGuide }: { cid: string; view: StageView; row: 'avatar' | 'pet' | 'desktop'; scene: Scene; prompts: DesignPrompt[]; onCell: (cell: Cell | undefined) => void; onView: (view: StageView) => void; onClose: () => void; onGuide: () => void }) {
  const t = useT()
  const [progress, setProgress] = useState<UploadProgress>()
  const [error, setError] = useState<string>()
  const [keying, setKeying] = useState<string>()
  const file = useRef<HTMLInputElement>(null)
  const cell = scene.cells[row]
  const used = cell?.use ?? []
  const library = view.library[row]
  const find = (use: string) => library.find(m => m.name === use || m.id === use || m.files.some(f => stemOf(f) === use))
  const moment = momentOf(scene.id)
  const rowName = rowDefinitions(t).find(r => r.id === row)!.name
  const packs = view.packs.filter(p => (row === 'desktop' ? p.layer === 'scene' : row === 'pet' ? p.layer === 'overlay' : false))
  const others = library.filter(m => !used.some(u => find(u)?.id === m.id))
  const set = (use: string[], pick = cell?.pick) => onCell(use.length === 0 ? undefined : { ...(cell ?? {}), use, ...(pick === undefined ? {} : { pick }) })
  const send = async (list: FileList | null) => {
    const chosen = [...(list ?? [])].filter(f => /\.(mp4|webm|mov|m4v|png|jpe?g|webp|gif|svg)$/i.test(f.name) && !f.name.startsWith('.'))
    if (chosen.length === 0) return setError(t('只收图片（png、jpg、webp、gif、svg）和视频（mp4、webm、mov）', 'Only images (png, jpg, webp, gif, svg) and videos (mp4, webm, mov) are accepted'))
    setError(undefined)
    try {
      await uploadFiles(chosen, f => `/api/dsh-her/web/upload?library=${row}&path=${encodeURIComponent(f.name)}`, setProgress)
    } catch (failure) {
      setError((failure as Error).message)
    }
    setProgress(undefined)
    // What came in goes into this cell.
    set([...used, ...chosen.map(f => stemOf(f.name)).filter(n => !used.includes(n))])
  }
  const keyOut = async (name: string) => {
    setKeying(name)
    const result = await herApi.libraryKey(row, name)
    setKeying(undefined)
    if (result.ok) onView(result)
    else setError(result.message)
  }
  return (
    <Panel title={`${rowName} · ${scene.name}`} onClose={onClose}>
      <p className="her-muted">{moment?.about ?? (scene.when ?? []).map(w => whenText(w, t)).join(' / ')}{scene.id === 'base' ? t('。别的时刻空着时都用这一格。', '. Other moments use this cell when empty.') : t('。空着就用"平时"那一格。', '. If empty, the "Default" cell is used.')}</p>
      <div className="her-map-items">
        {used.map(u => {
          const m = u.startsWith('pack:') ? undefined : find(u)
          return (
            <div key={u} className="her-clip">
              {u.startsWith('pack:')
                ? <div className="her-map-pack">{t('形象包', 'Appearance pack')}<br /><b>{view.packs.find(p => `pack:${p.id}` === u)?.name ?? u.slice(5)}</b><small>{t('说话、听、睡由它自己演', 'The pack handles speaking, listening, and sleeping')}</small></div>
                : m === undefined
                  ? <div className="her-map-pack bad">{t('「', '“')}{u}{t('」', '”')}<br /><small>{t('素材不在了', 'Material is missing')}</small></div>
                  : m.kind === 'video'
                    ? <video src={fileUrl(row, m.name)} muted loop preload="metadata" playsInline onMouseEnter={e => void e.currentTarget.play().catch(() => {})} onMouseLeave={e => { e.currentTarget.pause() }} />
                    : <img src={fileUrl(row, m.name)} alt={m.name} className="her-clip-img" />}
              <div><b>{m?.name ?? (u.startsWith('pack:') ? '' : u)}</b></div>
              {(m?.warnings ?? []).slice(0, 2).map(w => <div key={w} className="her-warn" style={{ fontSize: 12 }}>⚠ {w}</div>)}
              <div className="her-row">
                <button className="her-btn small" onClick={() => set(used.filter(x => x !== u))}>{t('不放这儿', 'Remove from this cell')}</button>
                {m !== undefined && row !== 'desktop' && !m.file.endsWith('.svg') && m.info !== undefined && m.info.alpha !== true && (
                  <button className="her-btn small" disabled={keying !== undefined} onClick={() => void keyOut(m.name)}>{keying === m.name ? t('正在抠…', 'Removing background…') : t('抠掉背景', 'Remove background')}</button>
                )}
              </div>
            </div>
          )
        })}
        {used.length === 0 && <p className="her-faint">{t('还空着。', 'Still empty.')}</p>}
      </div>
      {used.length > 1 && (
        <div className="her-row">
          <span className="her-muted">{t(`${used.length} 段：`, `${used.length} clips:`)}</span>
          <label><input type="radio" checked={cell?.pick !== 'random'} onChange={() => set(used, 'rotate')} /> {t('轮着播', 'Rotate')}</label>
          <label><input type="radio" checked={cell?.pick === 'random'} onChange={() => set(used, 'random')} /> {t('随机', 'Random')}</label>
        </div>
      )}
      <div className="her-row">
        <button className="her-btn small primary" disabled={progress !== undefined} onClick={() => file.current?.click()}>{progress === undefined ? t('传新的', 'Upload new') : t(`正在传 ${progress.done + 1}/${progress.total}…`, `Uploading ${progress.done + 1}/${progress.total}…`)}</button>
        <input ref={file} type="file" multiple hidden accept="image/*,video/mp4,video/webm,video/quicktime,.svg" onChange={e => { void send(e.target.files); e.target.value = '' }} />
        {(others.length > 0 || packs.length > 0) && (
          <select className="her-select" style={{ width: 'auto' }} value="" onChange={e => { if (e.target.value !== '') set([...used, e.target.value]) }}>
            <option value="">{t('从已有的里选…', 'Choose an existing item…')}</option>
            {others.map(m => <option key={m.id} value={m.name}>{m.name}</option>)}
            {packs.filter(p => !used.includes(`pack:${p.id}`)).map(p => <option key={p.id} value={`pack:${p.id}`}>{t('形象包·', 'Appearance pack: ')}{p.name}</option>)}
          </select>
        )}
      </div>
      {error !== undefined && <p className="her-danger">{error}</p>}
      <MaterialPrompts entries={prompts} names={used.map(u => find(u)?.name ?? u)} />
      <GuideBits cid={cid} ids={guideFor(row, scene.id)} onGuide={onGuide} />
    </Panel>
  )
}

/** One condition of a moment you added, to change. */
function WhenField({ when, onChange, onRemove }: { when: When; onChange: (when: When) => void; onRemove: () => void }) {
  const t = useT()
  const kindName = kindNames(t)
  const week = weekDays(t)
  return (
    <div className="her-row">
      <span style={{ minWidth: 104 }}>{kindName[when.on] ?? whenText(when, t)}</span>
      {when.on === 'hours' && <input className="her-input" style={{ width: 90 }} value={when.hours} title={t('比如 7-10，或者 23-7（跨过半夜）', 'For example, 7-10 or 23-7 (across midnight)')} onChange={e => onChange({ on: 'hours', hours: e.target.value })} />}
      {when.on === 'days' && week.map((w, d) => (
        <label key={d} className="her-muted"><input type="checkbox" checked={when.days.includes(d)} onChange={e => onChange({ on: 'days', days: e.target.checked ? [...when.days, d].sort() : when.days.filter(x => x !== d) })} />{w}</label>
      ))}
      {when.on === 'dates' && <>
        <input className="her-input" style={{ width: 76 }} value={when.from} title={t('月-日，比如 01-28', 'Month-day, for example 01-28')} onChange={e => onChange({ ...when, from: e.target.value })} />
        <span>{t('到', 'to')}</span>
        <input className="her-input" style={{ width: 76 }} value={when.to} title={t('月-日，比如 02-04', 'Month-day, for example 02-04')} onChange={e => onChange({ ...when, to: e.target.value })} />
      </>}
      {when.on === 'random' && <>
        <input className="her-input" style={{ width: 56 }} type="number" min={1} value={when.everyMinutes[0]} onChange={e => onChange({ on: 'random', everyMinutes: [Number(e.target.value) || 1, when.everyMinutes[1]] })} />
        <span>{t('到', 'to')}</span>
        <input className="her-input" style={{ width: 56 }} type="number" min={1} value={when.everyMinutes[1]} onChange={e => onChange({ on: 'random', everyMinutes: [when.everyMinutes[0], Number(e.target.value) || 1] })} />
        <span>{t('分钟', 'minutes')}</span>
      </>}
      <button className="her-btn small" onClick={onRemove}>{t('去掉', 'Remove')}</button>
    </div>
  )
}

/** The conditions of a moment you add: any of them brings it; "同时" makes all of them needed. */
function WhenList({ whens, together, onChange }: { whens: When[]; together: boolean; onChange: (whens: When[], together: boolean) => void }) {
  const t = useT()
  const kindName = kindNames(t)
  const [adding, setAdding] = useState<WhenKind>('hours')
  return (
    <>
      {whens.map((w, i) => <WhenField key={i} when={w} onChange={next => onChange(whens.map((x, j) => (j === i ? next : x)), together)} onRemove={() => onChange(whens.filter((_, j) => j !== i), together)} />)}
      <div className="her-row">
        <select className="her-select" style={{ width: 'auto' }} value={adding} onChange={e => setAdding(e.target.value as WhenKind)}>
          {CUSTOM_KINDS.map(k => <option key={k} value={k}>{kindName[k]}</option>)}
        </select>
        <button className="her-btn small" onClick={() => onChange([...whens, fresh(adding)], together)}>{t('加上', 'Add')}</button>
        {whens.length > 1 && <label className="her-muted"><input type="checkbox" checked={together} onChange={e => onChange(whens, e.target.checked)} /> {t('要同时满足（比如周末并且 14–18 点）', 'All conditions must match (for example, weekends and 14–18)')}</label>}
      </div>
    </>
  )
}

/** A moment's conditions as stored: several together are one "all". */
const pack = (whens: When[], together: boolean): When[] => (together && whens.length > 1 ? [{ on: 'all', of: whens }] : whens)
const unpack = (whens: When[] | undefined): { whens: When[]; together: boolean } => {
  const list = whens ?? []
  return list.length === 1 && list[0]!.on === 'all' ? { whens: list[0]!.of, together: true } : { whens: list, together: false }
}

function AddMoment({ onAdd, onClose }: { onAdd: (name: string, when: When[]) => void; onClose: () => void }) {
  const t = useT()
  const [name, setName] = useState('')
  const [whens, setWhens] = useState<When[]>([{ on: 'hours', hours: '7-10' }])
  const [together, setTogether] = useState(false)
  return (
    <Panel title={t('加一个时刻', 'Add a moment')} onClose={onClose}>
      <div className="her-row"><label className="her-muted" style={{ width: 56 }}>{t('名字', 'Name')}</label><input className="her-input" style={{ flex: 1 }} value={name} placeholder={t('比如：早上、周末下午、打麻将、过年', 'For example: morning, weekend afternoon, mahjong, New Year')} onChange={e => setName(e.target.value)} /></div>
      <p className="her-muted" style={{ marginBottom: 4 }}>{t('什么时候（满足任何一个就是这个时刻）：', 'When (any one condition activates this moment):')}</p>
      <WhenList whens={whens} together={together} onChange={(w, t) => { setWhens(w); setTogether(t) }} />
      <button className="her-btn primary" disabled={whens.length === 0} onClick={() => onAdd(name, pack(whens, together))}>{t('加上这个时刻', 'Add this moment')}</button>
      <p className="her-faint">{t('几个时刻同时满足时：被摸、她说话这些一下子的事最先；你加的时刻比"你不在""夜里"优先；你加的之间，排在后面的优先。', 'When several moments match, momentary events such as being touched or her speaking take priority. Your custom moments take priority over "You are away" and "Night"; among custom moments, those farther right take priority.')}</p>
    </Panel>
  )
}

function MomentEditor({ scene, index, count, onChange, onMove, onRemove, onClose }: { scene: Scene; index: number; count: number; onChange: (edit: (scene: Scene) => void) => void; onMove: (to: number) => void; onRemove: () => void; onClose: () => void }) {
  const t = useT()
  const [name, setName] = useState(scene.name)
  const { whens, together } = unpack(scene.when)
  const chooses = whens.some(w => w.on === 'she-chooses')
  return (
    <Panel title={`${t('时刻：', 'Moment: ')}${scene.name}`} onClose={onClose}>
      <div className="her-row">
        <label className="her-muted" style={{ width: 56 }}>{t('名字', 'Name')}</label>
        <input className="her-input" style={{ flex: 1 }} value={name} onChange={e => setName(e.target.value)} onBlur={() => { if (name.trim() !== '' && name !== scene.name) onChange(s => { s.name = name.trim() }) }} />
      </div>
      <WhenList whens={whens} together={together} onChange={(w, t) => onChange(s => { s.when = pack(w, t) })} />
      {chooses && (
        <div className="her-row">
          <label className="her-muted" style={{ width: 56 }}>{t('给她看', 'For her')}</label>
          <input className="her-input" style={{ flex: 1 }} defaultValue={scene.about ?? ''} placeholder={t('一句话：这是什么场景，比如：陪你打麻将，手里摸着牌', 'One sentence describing the scene, such as: playing mahjong with you, holding a tile')} onBlur={e => onChange(s => { if (e.target.value === '') delete s.about; else s.about = e.target.value })} />
        </div>
      )}
      <div className="her-row">
        <label><input type="checkbox" checked={scene.off === true} onChange={e => onChange(s => { if (e.target.checked) s.off = true; else delete s.off })} /> {t('暂时不用', 'Disable for now')}</label>
        <span style={{ flex: 1 }} />
        <button className="her-btn small" disabled={index <= 0} title={t('往左：优先得少一点', 'Move left: lower priority')} onClick={() => onMove(index - 1)}>← {t('左移', 'Move left')}</button>
        <button className="her-btn small" disabled={index >= count - 1} title={t('往右：优先得多一点', 'Move right: higher priority')} onClick={() => onMove(index + 1)}>{t('右移', 'Move right')} →</button>
        <button className="her-btn small" onClick={() => { if (window.confirm(t(`删掉"${scene.name}"这个时刻？它格子里的素材还在素材里。`, `Delete the "${scene.name}" moment? Its materials remain in the Material Library.`))) onRemove() }}>{t('删掉', 'Delete')}</button>
      </div>
    </Panel>
  )
}

/** 整理 (§7): what looks misplaced, unplaced or lost, each with a suggestion to take or leave. */
function TidyPanel({ items, onApply, onClose }: { items: TidyItem[]; onApply: (item: TidyItem, choice: 'yes' | 'skip') => void; onClose: () => void }) {
  const t = useT()
  return (
    <Panel title={t('整理', 'Tidy up')} onClose={onClose}>
      <p className="her-muted">{t('按名字猜的：哪些素材放错了格子、哪些还没放、哪些编排里写着却找不到。每一条你说了算；"不用"以后就不再提。', 'Suggestions inferred from names: misplaced or unplaced materials, and materials referenced by the choreography but missing. You decide each one; "Skip" dismisses it permanently.')}</p>
      {items.map(item => (
        <div key={item.key} className="her-todo-row">
          <span>{item.text}</span>
          {item.suggest !== undefined && <button className="her-btn small primary" onClick={() => onApply(item, 'yes')}>{item.suggest}</button>}
          <button className="her-btn small" onClick={() => onApply(item, 'skip')}>{t('不用', 'Skip')}</button>
        </div>
      ))}
      {items.length === 0 && <p className="her-ok">{t('都放好了。', 'Everything is in place.')}</p>}
    </Panel>
  )
}

/** Take or leave a suggestion: either way it is not asked again. */
function applyTidy(stage: Stage, item: TidyItem, choice: 'yes' | 'skip'): void {
  const ignored = Array.isArray(stage.tidyIgnored) ? stage.tidyIgnored as string[] : []
  stage.tidyIgnored = [...ignored.filter(k => k !== item.key), item.key]
  if (choice !== 'yes' || item.action === undefined) return
  const { row, add, remove } = item.action
  for (const [sceneId, use] of remove ?? []) {
    const cell = stage.scenes.find(s => s.id === sceneId)?.cells[row]
    if (cell === undefined) continue
    cell.use = cell.use.filter(u => u !== use)
    if (cell.use.length === 0) delete stage.scenes.find(s => s.id === sceneId)!.cells[row]
  }
  for (const [sceneId, use] of add ?? []) {
    const scene = stage.scenes.find(s => s.id === sceneId)
    if (scene === undefined) continue
    const cell = scene.cells[row] ?? { use: [] }
    if (!cell.use.includes(use)) cell.use.push(use)
    scene.cells[row] = cell
  }
}
