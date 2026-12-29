/**
 * 像素动画 (docs/像素动画设计.md §8): the list (drafts not done first), where
 * they are used (the opening clip, the chat background: each one line with
 * its switch, the rest folded), and, last, uploading one a model wrote and
 * the instructions to give that model. A file is tried in a sandbox before it
 * is kept; what is wrong is said in words to paste back to the model.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { herApi, type PixelsView } from './api.ts'
import type { Apply } from './parts.tsx'
import { inkOf, PixelFrame, probePixel, type Rgb } from './pixel/host.ts'
import { pixelSpec } from '../core/pixel-spec.ts'
import { PixelWorkshop } from './PixelWorkshop.tsx'
import { PixelExport } from './PixelExport.tsx'
import { PICTURE_ACCEPT, VIDEO_ACCEPT } from './PicturePixel.tsx'
import { showIntro } from './intro-show.ts'
import { STYLE_NAME, PIXEL_STYLES, type PixelInfo, type PixelLook, type PixelStyle } from '../core/pixel.ts'
import { useT } from './i18n.tsx'

type Note = { kind: 'ok' | 'error'; text: string }
type Item = PixelsView['items'][number]

/** Stills and infos of the ones without (those that come with her), made once in a sandbox. */
const tried = new Map<string, { thumb?: string; info?: PixelInfo }>()

const brandInk = (): Rgb => inkOf('theme', '--dsw-alias-brand-primary')
const STYLE_EN: Record<PixelStyle, string> = { blocks: 'Blocks', dots: 'Dots', code: 'Code lettering' }
const describe = (info: PixelInfo | undefined, t: (zh: string, en: string) => string) =>
  info === undefined ? '' : t(
    `${info.grid[0]} × ${info.grid[1]} · ${info.seconds > 0 ? `${info.seconds} 秒` : '一直循环'} · ${info.color === 'mono' ? '单色' : '彩色'}`,
    `${info.grid[0]} × ${info.grid[1]} · ${info.seconds > 0 ? `${info.seconds} seconds` : 'Loops forever'} · ${info.color === 'mono' ? 'Mono' : 'Color'}`,
  )

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const area = document.createElement('textarea')
    area.value = text
    document.body.append(area)
    area.select()
    const ok = document.execCommand('copy')
    area.remove()
    return ok
  }
}

/** A 像素动画 playing in a box on this page, in its sandbox. */
function Preview({ code, look, loop, round }: { code: string; look: PixelLook; loop: boolean; round: number }) {
  const box = useRef<HTMLDivElement>(null)
  const [problem, setProblem] = useState<string>()
  useEffect(() => {
    const frame = new PixelFrame()
    box.current?.append(frame.el)
    frame.on(event => { if (event.t === 'problem') setProblem(event.problems.join('；')) })
    setProblem(undefined)
    frame.play(code, look, inkOf(look.color, '--dsw-alias-label-primary'), loop ? { mode: 'loop', fade: true } : { mode: 'once', cap: 30, fade: true })
    return () => frame.destroy()
  }, [code, look.style, look.color, look.size, look.fit, loop, round])
  return (
    <>
      <div ref={box} className="her-pixel-stage" />
      {problem !== undefined && <p className="her-danger">{problem}</p>}
    </>
  )
}

function StylePick({ value, onPick, disabled }: { value: PixelStyle; onPick: (style: PixelStyle) => void; disabled?: boolean }) {
  const t = useT()
  return (
    <span className="her-seg" role="group" aria-label={t('画法', 'Style')}>
      {PIXEL_STYLES.map(style => <button key={style} className={value === style ? 'on' : ''} disabled={disabled} onClick={() => onPick(style)}>{t(STYLE_NAME[style], STYLE_EN[style])}</button>)}
    </span>
  )
}

function ColorPick({ value, onPick }: { value: string; onPick: (color: string) => void }) {
  const t = useT()
  const own = value !== 'theme'
  return (
    <span className="her-row" style={{ margin: 0, flexWrap: 'nowrap' }}>
      <select className="her-select" style={{ width: 'auto' }} value={own ? 'own' : 'theme'} onChange={e => onPick(e.target.value === 'theme' ? 'theme' : '#5b9cf0')}>
        <option value="theme">{t('跟着 dsh 的颜色', 'Use dsh theme color')}</option>
        <option value="own">{t('自己选', 'Choose a color')}</option>
      </select>
      {own && <input type="color" value={value.length === 4 ? `#${value[1]}${value[1]}${value[2]}${value[2]}${value[3]}${value[3]}` : value} onChange={e => onPick(e.target.value)} />}
    </span>
  )
}

export function PixelCard({ onSkin, pixel, apply }: { onSkin: () => void; pixel: number | undefined; apply: Apply }) {
  const t = useT()
  const [view, setView] = useState<PixelsView>()
  const [note, setNote] = useState<Note>()
  const [modelNote, setModelNote] = useState<Note>()
  const [thumbs, setThumbs] = useState<Record<string, { thumb?: string; info?: PixelInfo }>>(() => Object.fromEntries(tried))
  const [preview, setPreview] = useState<{ id: string; code: string; look: PixelLook; loop: boolean; round: number }>()
  const [paste, setPaste] = useState('')
  const [busy, setBusy] = useState(false)
  const [problems, setProblems] = useState<string[]>()
  const [workshop, setWorkshop] = useState<string>()
  /** Pictures or a video chosen here, handed to the workshop it opens. */
  const [bring, setBring] = useState<File[]>()
  const [exporting, setExporting] = useState<{ id: string; code: string; name: string; look: PixelLook }>()
  const file = useRef<HTMLInputElement>(null)
  const photos = useRef<HTMLInputElement>(null)
  const videos = useRef<HTMLInputElement>(null)
  const previewBox = useRef<HTMLDivElement>(null)

  const take = useCallback((result: Awaited<ReturnType<typeof herApi.pixelsGet>>, text?: string) => {
    if (!result.ok) return setNote({ kind: 'error', text: result.message })
    setView(result)
    if (text !== undefined) setNote({ kind: 'ok', text })
  }, [])
  useEffect(() => { void herApi.pixelsGet().then(r => take(r)) }, [take])

  // A still for each one that has none yet, one at a time.
  useEffect(() => {
    if (view === undefined) return
    let cancelled = false
    void (async () => {
      for (const item of view.items) {
        if (cancelled) return
        if (item.thumb !== undefined || tried.has(item.id)) continue
        const code = await herApi.pixelsCode(item.id)
        if (!code.ok) continue
        const result = await probePixel(code.code, brandInk())
        tried.set(item.id, { ...(result.thumb === undefined ? {} : { thumb: result.thumb }), ...(result.info === undefined ? {} : { info: result.info }) })
        if (!cancelled) setThumbs(Object.fromEntries(tried))
      }
      // Drafts not done: a still of the version they are on.
      for (const d of view.drafts) {
        const key = `draft:${d.id}:${d.changed}`
        if (cancelled) return
        if (tried.has(key)) continue
        const got = await herApi.draftGet(d.id)
        if (!got.ok || got.draft.code === '') continue
        const result = await probePixel(got.draft.code, brandInk())
        tried.set(key, { ...(result.thumb === undefined ? {} : { thumb: result.thumb }), ...(result.info === undefined ? {} : { info: result.info }) })
        if (!cancelled) setThumbs(Object.fromEntries(tried))
      }
    })()
    return () => { cancelled = true }
  }, [view])

  if (workshop !== undefined) {
    return <PixelWorkshop id={workshop} {...(bring === undefined ? {} : { files: bring })} onClose={() => {
      setWorkshop(undefined)
      setBring(undefined)
      void herApi.pixelsGet().then(r => take(r))
    }} />
  }
  if (view === undefined) return null
  const items = view.items
  /** 像素工坊 on a new draft: empty, or from one of the list. */
  const make = async (from?: string) => {
    // One's own that already has a draft goes on in it, not in another.
    const going = from === undefined ? undefined : view.drafts.find(d => d.saved === from)
    if (going !== undefined) return setWorkshop(going.id)
    const r = await herApi.draftNew(from)
    if (!r.ok) return setNote({ kind: 'error', text: r.message })
    setWorkshop(r.draft.id)
  }
  /** A new draft, opened on the pictures or video chosen. */
  const makeFrom = async (list: File[]) => {
    if (list.length === 0) return
    const r = await herApi.draftNew()
    if (!r.ok) return setNote({ kind: 'error', text: r.message })
    setBring(list)
    setWorkshop(r.draft.id)
  }
  const exportOf = async (item: Item) => {
    if (exporting?.id === item.id) return setExporting(undefined)
    const code = await herApi.pixelsCode(item.id)
    if (!code.ok) return setNote({ kind: 'error', text: code.message })
    const used = bg.id === item.id ? bg.look : introId === item.id ? intro.look : undefined
    setExporting({ id: item.id, code: code.code, name: item.name, look: used ?? { style: infoOf(item)?.color === 'color' ? 'blocks' : 'dots', color: 'theme', size: 1, fit: 'contain' } })
  }
  const infoOf = (item: Item) => item.info ?? thumbs[item.id]?.info
  const thumbOf = (item: Item) => item.thumb ?? thumbs[item.id]?.thumb
  const bg = view.background
  const setBg = (change: Record<string, unknown>) => void herApi.pixelsBackground(change).then(r => take(r))
  const setTrigger = (key: string, value: boolean | number) => setBg({ triggers: { [key]: value } })
  const intro = view.intro
  const introId = intro.source.startsWith('pixel:') ? intro.source.slice('pixel:'.length) : ''
  const setIntro = (change: Record<string, unknown>) => void herApi.introSet(change).then(async r => {
    if (!r.ok) return setNote({ kind: 'error', text: r.message })
    take(await herApi.pixelsGet())
  })

  const show = async (id: string, look: PixelLook, loop = false) => {
    const code = await herApi.pixelsCode(id)
    if (!code.ok) return setNote({ kind: 'error', text: code.message })
    setPreview(p => ({ id, code: code.code, look, loop, round: (p?.round ?? 0) + 1 }))
    setTimeout(() => previewBox.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 50)
  }

  /** Try a file a model wrote; keep it when it runs. */
  const add = async (code: string, name: string) => {
    setBusy(true)
    setProblems(undefined)
    setNote(undefined)
    const result = await probePixel(code, brandInk())
    if (!result.ok || result.info === undefined) {
      setBusy(false)
      setProblems(result.problems)
      return
    }
    const saved = await herApi.pixelsAdd({ name: name || result.info.name, code, info: result.info, ...(result.thumb === undefined ? {} : { thumb: result.thumb }), ...(result.frameMs === undefined ? {} : { frameMs: result.frameMs }) })
    setBusy(false)
    if (!saved.ok) return setProblems([saved.message])
    setPaste('')
    take(saved, t(`收好了：「${result.info.name}」。${result.warnings.length > 0 ? result.warnings.join('；') : ''}`, `Saved “${result.info.name}”. ${result.warnings.length > 0 ? result.warnings.join('; ') : ''}`))
    void show(saved.id, { style: result.info.color === 'color' ? 'blocks' : 'dots', color: 'theme', size: 1, fit: 'contain' })
  }
  const pickFile = async (list: FileList | null) => {
    const f = [...(list ?? [])][0]
    if (f === undefined) return
    void add(await f.text(), f.name.replace(/\.(m?js|txt)$/i, ''))
  }

  const triggerNames = ([
    ['click', t('点一下空白处', 'Click a blank area')],
    ['send', t('你发出消息', 'You send a message')],
    ['reply', t('dsh 回答完', 'dsh finishes replying')],
    ['open', t('打开 dsh 页面', 'Open a dsh page')],
  ] as const)
  const bgWhen = bg.triggers.loop
    ? t('一直在播', 'Playing continuously')
    : [
        ...triggerNames.filter(([key]) => bg.triggers[key]).map(([, label]) => label),
        ...(bg.triggers.everyMin > 0 ? [t(`每 ${bg.triggers.everyMin} 分钟`, `Every ${bg.triggers.everyMin} minutes`)] : []),
      ].join(t('、', ', ')) || t('什么时候都不播', 'Never plays')
  const nameOf = (id: string) => items.find(item => item.id === id)?.name ?? id

  const fixText = (list: string[]) => `我写的 dsh-her 像素动画文件运行不了，引擎报的问题是：\n${list.map(p => `- ${p}`).join('\n')}\n请按「dsh-her 像素动画」的格式改好，给我完整的文件。`

  const introText = introId === ''
    ? t('现在用的是视频（在「皮肤」页里选）。', 'A video is currently used (choose it on the “Skin” page).')
    : intro.on
      ? t(
          `「${nameOf(introId)}」，她在桌面上出场${intro.dsh ? '、打开 dsh 网页' : ''}时播，${intro.when === 'every' ? '每次都播' : '每天第一次'}。`,
          `“${nameOf(introId)}” plays when she appears on the desktop${intro.dsh ? ' and when a dsh page opens' : ''}, ${intro.when === 'every' ? 'every time' : 'the first time each day'}.`,
        )
      : t(`选了「${nameOf(introId)}」，但开机动画关着。`, `“${nameOf(introId)}” is selected, but the opening animation is off.`)
  const bgText = bg.on
    ? t(`「${nameOf(bg.id)}」，在对话后面淡淡地播：${bgWhen}。`, `“${nameOf(bg.id)}” plays faintly behind the conversation: ${bgWhen}.`)
    : t('关着。打开以后，对话后面会有很淡的一层像素动画，不挡点击。', 'Off. When enabled, a faint layer of pixel animation plays behind the conversation without blocking clicks.')

  return (
    <>
      <section className="her-card">
        <div className="her-card-head">
          <h2>{t('像素动画', 'Pixel Animations')}</h2>
          <span className="her-row" style={{ margin: 0 }}>
            <button className="her-btn small primary" onClick={() => photos.current?.click()}>{t('🖼 用图片做', '🖼 Make from images')}</button>
            <button className="her-btn small primary" onClick={() => videos.current?.click()}>{t('🎬 用视频做', '🎬 Make from video')}</button>
            <button className="her-btn small" onClick={() => void make()}>{t('🎲 做一个', '🎲 Create one')}</button>
          </span>
          <input ref={photos} type="file" multiple accept={PICTURE_ACCEPT} hidden onChange={e => { const list = [...(e.target.files ?? [])]; e.target.value = ''; void makeFrom(list) }} />
          <input ref={videos} type="file" accept={VIDEO_ACCEPT} hidden onChange={e => { const list = [...(e.target.files ?? [])]; e.target.value = ''; void makeFrom(list) }} />
        </div>
        <p className="her-muted">{t('把你、你的猫、一段视频变成会动的像素画，或者进像素工坊掷骰子、跟 AI 说。做好了 ', 'Turn yourself, your cat, or a video into animated pixel art, or roll the dice and ask AI in Pixel Workshop. When it is ready, ')}<b className="her-wechat-word">{t('导出 GIF 发微信当表情', 'export a GIF to use as a WeChat sticker')}</b>{t('，也可以当开机动画、当 dsh 对话的背景。', ', or use it as an opening animation or dsh chat background.')}</p>
        <div className="her-grid her-pixels">
          {view.drafts.filter(d => d.saved === undefined).map(d => (
            <div key={d.id} className="her-pixel draft">
              <button className="her-pixel-thumb" title={t('接着做', 'Continue editing')} onClick={() => setWorkshop(d.id)}>{thumbs[`draft:${d.id}:${d.changed}`]?.thumb === undefined ? <span>✏️</span> : <img src={thumbs[`draft:${d.id}:${d.changed}`]!.thumb} alt="" />}</button>
              <b>{d.name}</b>
              <small>{t(`没做完 · ${d.versions} 版`, `Unfinished · ${d.versions} versions`)}</small>
              <button className="her-btn small" onClick={() => setWorkshop(d.id)}>{t('接着做', 'Continue')}</button>
            </div>
          ))}
          {items.map(item => {
            const thumb = thumbOf(item)
            const uses = [introId === item.id && intro.on ? t('开机动画', 'Opening animation') : '', bg.on && bg.id === item.id ? t('对话背景', 'Chat background') : ''].filter(Boolean)
            return (
              <div key={item.id} className={`her-pixel${preview?.id === item.id ? ' on' : ''}`}>
                <button className="her-pixel-thumb" title={t('试播', 'Preview')} onClick={() => void show(item.id, { style: infoOf(item)?.color === 'color' ? 'blocks' : 'dots', color: 'theme', size: 1, fit: 'contain' }, infoOf(item)?.seconds === 0)}>
                  {thumb === undefined ? <span>…</span> : <img src={thumb} alt="" />}
                </button>
                <b>{item.name}</b>
                <small>{uses.length > 0 ? `✓ ${uses.join(t('、', ', '))}` : item.builtin ? t('自带', 'Built in') : describe(infoOf(item), t)}</small>
                <span className="her-row" style={{ margin: 0 }}>
                  <button className="her-btn small" onClick={() => void make(item.id)}>{item.builtin ? t('照着做', 'Use as starting point') : t('改一改', 'Edit')}</button>
                  <button className={`her-btn small wechat${exporting?.id === item.id ? ' on' : ''}`} title={t('导出成 GIF：加到微信表情、发给朋友', 'Export as a GIF to add to WeChat stickers or send to friends')} onClick={() => void exportOf(item)}>{t('📤 做表情', '📤 Make sticker')}</button>
                  {!item.builtin && (
                    <button className="her-btn small" title={t('移走', 'Remove')} onClick={() => {
                      if (window.confirm(t(`移走「${item.name}」？它会放进 pixels/.removed，不会直接删掉；用着它的地方改回自带的。`, `Remove “${item.name}”? It will be moved to pixels/.removed rather than deleted, and anywhere using it will switch back to a built-in animation.`))) void herApi.pixelsRemove(item.id).then(r => take(r, t('移走了。', 'Removed.')))
                    }}>{t('移走', 'Remove')}</button>
                  )}
                </span>
              </div>
            )
          })}
        </div>
        {exporting !== undefined && <PixelExport key={exporting.id} code={exporting.code} name={exporting.name} look={exporting.look} onClose={() => setExporting(undefined)} />}
        <div ref={previewBox}>
          {preview !== undefined && (
            <div className="her-pixel-preview">
              <Preview code={preview.code} look={preview.look} loop={preview.loop} round={preview.round} />
              <div className="her-row">
                <StylePick value={preview.look.style} onPick={style => setPreview({ ...preview, look: { ...preview.look, style }, round: preview.round + 1 })} />
                <ColorPick value={preview.look.color} onPick={color => setPreview({ ...preview, look: { ...preview.look, color }, round: preview.round + 1 })} />
                <button className="her-btn small" onClick={() => setPreview({ ...preview, round: preview.round + 1 })}>{t('再播一遍', 'Play again')}</button>
                <label className="her-muted"><input type="checkbox" checked={preview.loop} onChange={e => setPreview({ ...preview, loop: e.target.checked, round: preview.round + 1 })} /> {t('循环', 'Loop')}</label>
                <button className="her-btn small" onClick={() => setPreview(undefined)}>{t('关掉', 'Close')}</button>
              </div>
            </div>
          )}
        </div>
        {note !== undefined && <p className={note.kind === 'ok' ? 'her-ok' : 'her-danger'}>{note.text}</p>}
      </section>

      <section className="her-card">
        <h2>{t('用在哪儿', 'Where to use them')}</h2>
        <div className="her-setrow">
          <div><b>{t('开机动画', 'Opening animation')}</b><span>{introText}</span></div>
          <span className="her-row" style={{ margin: 0, flexWrap: 'nowrap' }}>
            <select className="her-select" style={{ width: 'auto' }} value={introId} onChange={e => setIntro(e.target.value === '' ? { source: 'skin' } : { source: `pixel:${e.target.value}`, on: true })}>
              <option value="">{t('不用像素动画', 'Do not use a pixel animation')}</option>
              {items.map(item => <option key={item.id} value={item.id}>{item.name}{item.builtin ? t('（自带）', ' (built in)') : ''}</option>)}
            </select>
            <input type="checkbox" aria-label={t('开机动画开着', 'Opening animation enabled')} checked={intro.on} onChange={e => setIntro({ on: e.target.checked })} />
          </span>
        </div>
        {introId !== '' && (
          <details className="her-more">
            <summary>{t('开机动画的更多设置', 'More opening animation settings')}</summary>
            <div className="her-setrow">
              <div><b>{t('多久播一次', 'Playback frequency')}</b></div>
              <span className="her-seg" role="group" aria-label={t('多久播一次', 'Playback frequency')}>
                <button className={intro.when === 'daily' ? 'on' : ''} onClick={() => setIntro({ when: 'daily' })}>{t('每天第一次', 'First time each day')}</button>
                <button className={intro.when === 'every' ? 'on' : ''} onClick={() => setIntro({ when: 'every' })}>{t('每次', 'Every time')}</button>
              </span>
            </div>
            <div className="her-setrow">
              <div><b>{t('打开 dsh 网页时也播', 'Also play when a dsh page opens')}</b><span>{t('只装了 dsh 版的，要开着这个才看得到。', 'If you only have the dsh version installed, this must be enabled to see it.')}</span></div>
              <input type="checkbox" checked={intro.dsh} onChange={e => setIntro({ dsh: e.target.checked })} />
            </div>
            <div className="her-setrow">
              <div><b>{t('画法', 'Style')}</b></div>
              <StylePick value={intro.look.style} onPick={style => setIntro({ look: { ...intro.look, style } })} />
            </div>
            <div className="her-setrow">
              <div><b>{t('颜色', 'Color')}</b><span>{t('跟着 dsh 的颜色时，桌面上用浅海蓝。', 'When following the dsh theme color, the desktop uses light ocean blue.')}</span></div>
              <ColorPick value={intro.look.color} onPick={color => setIntro({ look: { ...intro.look, color } })} />
            </div>
            <div className="her-setrow">
              <div><b>{t('多大', 'Size')}</b><span>{t('占屏幕的多少。', 'How much of the screen it fills.')}</span></div>
              <span className="her-range"><input type="range" min={30} max={100} value={Math.round(intro.look.size * 100)} onChange={e => setIntro({ look: { ...intro.look, size: Number(e.target.value) / 100 } })} /><i>{Math.round(intro.look.size * 100)}%</i></span>
            </div>
            <span className="her-row">
              <button className="her-btn" onClick={() => showIntro({ pixel: { id: introId, look: intro.look }, when: 'every' })}>{t('现在放一遍', 'Play now')}</button>
              <button className="her-btn" onClick={() => void herApi.introPlay().then(r => setNote(r.ok ? { kind: 'ok', text: t('在桌面上播了（桌面程序要是新版才会画像素动画）。', 'Played on the desktop (the desktop app must be up to date to render pixel animations).') } : { kind: 'error', text: r.message }))}>{t('桌面上播一次', 'Play on desktop')}</button>
              <button className="her-btn" onClick={onSkin}>{t('去皮肤页', 'Go to Skin page')}</button>
            </span>
          </details>
        )}

        <div className="her-setrow">
          <div><b>{t('dsh 对话背景', 'dsh chat background')}</b><span>{bgText}</span></div>
          <span className="her-row" style={{ margin: 0, flexWrap: 'nowrap' }}>
            <select className="her-select" style={{ width: 'auto' }} value={bg.id} onChange={e => setBg({ id: e.target.value })}>
              {items.map(item => <option key={item.id} value={item.id}>{item.name}{item.builtin ? t('（自带）', ' (built in)') : ''}</option>)}
            </select>
            <input type="checkbox" aria-label={t('对话背景开着', 'Chat background enabled')} checked={bg.on} onChange={e => setBg({ on: e.target.checked })} />
          </span>
        </div>
        <details className="her-more">
          <summary>{t('对话背景的更多设置', 'More chat background settings')}</summary>
          <div className="her-setrow">
            <div><b>{t('什么时候播', 'When to play')}</b><span>{t('遇到勾上的事就播一遍；正在播的时候再遇到不会打断。', 'Plays once when any checked event occurs; new events do not interrupt playback already in progress.')}</span></div>
            <div className="her-pixel-triggers">
              {triggerNames.map(([key, label]) => (
                <label key={key}><input type="checkbox" disabled={bg.triggers.loop} checked={bg.triggers[key]} onChange={e => setTrigger(key, e.target.checked)} />{label}</label>
              ))}
              <label>
                <input type="checkbox" disabled={bg.triggers.loop} checked={bg.triggers.everyMin > 0} onChange={e => setTrigger('everyMin', e.target.checked ? 10 : 0)} />{t('每隔', 'Every')}
                <input className="her-input her-pixel-min" type="number" min={1} max={240} disabled={bg.triggers.loop || bg.triggers.everyMin === 0} value={bg.triggers.everyMin || 10} onChange={e => setTrigger('everyMin', Math.max(1, Number(e.target.value) || 1))} />{t('分钟', 'minutes')}
              </label>
              <label><input type="checkbox" checked={bg.triggers.loop} onChange={e => setTrigger('loop', e.target.checked)} />{t('一直循环（更耗电）', 'Loop continuously (uses more power)')}</label>
            </div>
          </div>
          <div className="her-setrow">
            <div><b>{t('浓淡', 'Opacity')}</b><span>{t('越淡越不打扰你看字。', 'The fainter it is, the less it distracts from the text.')}</span></div>
            <span className="her-range"><input type="range" min={3} max={60} value={Math.round(bg.opacity * 100)} onChange={e => setBg({ opacity: Number(e.target.value) / 100 })} /><i>{Math.round(bg.opacity * 100)}%</i></span>
          </div>
          <div className="her-setrow">
            <div><b>{t('画法', 'Style')}</b><span>{t('彩色动画只能画成方块。', 'Color animations can only be drawn as blocks.')}</span></div>
            <StylePick value={bg.look.style} onPick={style => setBg({ look: { style } })} />
          </div>
          <div className="her-setrow">
            <div><b>{t('颜色', 'Color')}</b><span>{t('跟着 dsh 的颜色，浅色深色模式和皮肤都会跟着变。', 'Follow the dsh theme color, including light/dark mode and skin changes.')}</span></div>
            <ColorPick value={bg.look.color} onPick={color => setBg({ look: { color } })} />
          </div>
          <div className="her-setrow">
            <div><b>{t('大小', 'Size')}</b></div>
            <span className="her-row" style={{ margin: 0, flexWrap: 'nowrap' }}>
              <span className="her-seg" role="group" aria-label={t('大小', 'Size')}>
                <button className={bg.look.fit === 'contain' ? 'on' : ''} onClick={() => setBg({ look: { fit: 'contain' } })}>{t('放中间', 'Center')}</button>
                <button className={bg.look.fit === 'cover' ? 'on' : ''} onClick={() => setBg({ look: { fit: 'cover' } })}>{t('铺满', 'Fill')}</button>
              </span>
              {bg.look.fit === 'contain' && <span className="her-range"><input type="range" min={30} max={100} value={Math.round(bg.look.size * 100)} onChange={e => setBg({ look: { size: Number(e.target.value) / 100 } })} /><i>{Math.round(bg.look.size * 100)}%</i></span>}
            </span>
          </div>
          <span className="her-row"><button className="her-btn" onClick={() => void show(bg.id, bg.look, bg.triggers.loop)}>{t('在上面试播', 'Preview above')}</button></span>
          <p className="her-faint">{t('手机上不播；电脑开了"减少动态效果"时不播；标签页在后台时暂停。', 'Does not play on phones or when “Reduce motion” is enabled on the computer; pauses while the tab is in the background.')}</p>
        </details>
      </section>

      <section className="her-card">
        <h2>{t('像素化显示（她自己）', 'Pixelated display (her)')}</h2>
        <div className="her-setrow">
          <div><b>{t('把她画成整齐的像素格', 'Render her as a clean pixel grid')}</b><span>{t('给像素风形象用：她的视频先缩小到下面这个高度，再放大、不做平滑。生图生视频工具做出来的像素画有点糊、格子会跳，打开以后在屏幕上都是干净的方格。跟着人物走：只对现在这个人物生效。', 'For pixel-art characters: her video is first scaled down to the height below, then enlarged without smoothing. Pixel art from image/video generation tools can be blurry with shifting cells; this makes every on-screen cell crisp and square. This setting follows the character and applies only to the current one.')}</span></div>
          <input type="checkbox" checked={pixel !== undefined} onChange={e => void apply(herApi.saveCharacter({ pixel: e.target.checked ? 128 : 0 }))} />
        </div>
        {pixel !== undefined && (
          <div className="her-setrow">
            <div><b>{t('多少格高', 'Height in cells')}</b><span>{t('越少格子越大、越复古；96–160 比较像 16-bit 游戏。', 'Fewer cells mean larger, more retro pixels; 96–160 looks most like a 16-bit game.')}</span></div>
            <span className="her-seg" role="group" aria-label={t('多少格高', 'Height in cells')}>
              {[64, 96, 128, 160, 220].map(n => <button key={n} className={pixel === n ? 'on' : ''} onClick={() => void apply(herApi.saveCharacter({ pixel: n }))}>{n}</button>)}
            </span>
          </div>
        )}
        <p className="her-faint">{t('桌面上的她和 dsh 网页里的她都会换；桌面程序要是新版才会画。', 'This changes her both on the desktop and in dsh web; the desktop app must be up to date to render it.')}</p>
      </section>

      <section className="her-card">
        <h2>{t('让别的大模型写，或者传一个进来', 'Have another AI model write one, or upload one')}</h2>
        <p className="her-muted">{t('不用像素工坊也行：把说明贴给 DeepSeek、ChatGPT，让它写一个 .js 传上来。', 'You can skip Pixel Workshop: paste the instructions into DeepSeek or ChatGPT, then upload the .js file it writes.')}</p>
        <span className="her-row">
          <button className="her-btn" onClick={() => void copy(pixelSpec()).then(ok => setModelNote(ok ? { kind: 'ok', text: t('说明复制好了：贴给大模型，把第一行【】里换成你想要的画面。', 'Instructions copied. Paste them into an AI model and replace the text inside 【】 on the first line with the scene you want.') } : { kind: 'error', text: t('没能复制，展开下面的说明自己复制吧。', 'Could not copy. Expand the instructions below and copy them manually.') }))}>{t('复制给大模型的说明', 'Copy instructions for AI')}</button>
          <button className="her-btn" disabled={busy} onClick={() => file.current?.click()}>{t('上传 .js…', 'Upload .js…')}</button>
        </span>
        <input ref={file} type="file" accept=".js,.mjs,.txt,text/javascript" hidden onChange={e => { void pickFile(e.target.files); e.target.value = '' }} />
        <details className="her-more">
          <summary>{t('直接粘贴代码', 'Paste code directly')}</summary>
          <textarea className="her-textarea" spellCheck={false} placeholder={t('把大模型给你的整段代码粘贴到这里', 'Paste the complete code from the AI model here')} value={paste} onChange={e => setPaste(e.target.value)} />
          <div className="her-row">
            <button className="her-btn primary" disabled={busy || paste.trim() === ''} onClick={() => void add(paste, '')}>{busy ? t('正在试跑…', 'Testing…') : t('试跑并收下', 'Test and save')}</button>
          </div>
        </details>
        {busy && <p className="her-muted">{t('正在隔离环境里试跑……', 'Testing in a sandbox…')}</p>}
        {problems !== undefined && (
          <div className="her-pixel-problems">
            <p className="her-danger">{t('这个文件还不能用：', 'This file cannot be used yet:')}</p>
            <ul className="her-warnlist">{problems.map(p => <li key={p}>{p}</li>)}</ul>
            <button className="her-btn small" onClick={() => void copy(fixText(problems)).then(ok => setModelNote(ok ? { kind: 'ok', text: t('复制好了：贴给大模型，让它改好再传上来。', 'Copied. Paste this into the AI model, ask it to fix the file, then upload it again.') } : { kind: 'error', text: t('没能复制，自己选中上面的文字复制吧。', 'Could not copy. Select and copy the text above manually.') }))}>{t('复制给大模型', 'Copy for AI')}</button>
          </div>
        )}
        <details className="her-more">
          <summary>{t('看看说明全文', 'View full instructions')}</summary>
          <pre className="her-pixel-spec">{pixelSpec()}</pre>
        </details>
        {modelNote !== undefined && <p className={modelNote.kind === 'ok' ? 'her-ok' : 'her-danger'}>{modelNote.text}</p>}
        <p className="her-faint">{t('传进来的代码在隔离的环境里运行：连不了网，读不到你的文件和 dsh 里的任何东西；太慢或者写成死循环会被自动停掉。', 'Uploaded code runs in a sandbox: it cannot access the network, your files, or anything in dsh; code that runs too slowly or enters an infinite loop is stopped automatically.')}</p>
      </section>
    </>
  )
}
