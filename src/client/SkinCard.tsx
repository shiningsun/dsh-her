/**
 * 皮肤和开机动画, on 主界面 (docs/设置页与编排设计.md §4): pick a skin from the
 * list and the whole of dsh puts it on at once; 保存 keeps it, 取消 (or
 * leaving the page) puts the one before back. Skins of your own come as a
 * folder (skin.json and its files). Her opening clip below.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { herApi, type SkinsView } from './api.ts'
import { stopTrying, tryOn } from './skin-wear.ts'
import { uploadFile, uploadFiles, type UploadProgress } from './upload.ts'
import { openSkinDesign } from './design.ts'
import { SKIN_STEPS, SKIN_TOKENS } from '../core/skin-guide.ts'
import { Icon } from './icons.tsx'
import { useT } from './i18n.tsx'

/** English counterparts for the shared Chinese guide, applied with t() at render time. */
const SKIN_STEP_EN: ReadonlyArray<{ title: string; text: string }> = [
  { title: 'Download the template', text: 'A zip containing a ready-to-use skin.json, a background image (background.svg), and instructions. After extraction, the folder name is the skin ID (use only letters, numbers, Chinese characters, and -).' },
  { title: 'Change the colors', text: 'Edit colors in skin.json. Give each color a light and dark value, and dsh switches with the color mode. The table below explains what each color controls; omitted colors keep dsh’s original appearance.' },
  { title: 'Change the background (optional)', text: 'Put an image in the folder (png, jpg, webp, gif, avif, or svg, ideally the same size as the screen, such as 2560×1600, under 1 MB), and set its filename in background.file; dim is the darkness of the overlay, from 0 to 0.9. Use 0 for light images and about 0.3 for dark images so text stays clear. The skin’s page color sits beneath the image, so transparent patterns (such as the template’s SVG) work in both light and dark modes. To use a different image in dark mode, set background.dark.file. To omit the background, delete the entire background section.' },
  { title: 'Chat strip and font (optional)', text: 'bar controls her chat strip and the bubble above her: background for the fill, text for text, and accent for the accent color. To add a font, put a .woff2 file in the folder and write "font": {"file": "font.woff2"}; or use an installed font with "font": {"name": "LXGW WenKai"}. Only include fonts that can be freely redistributed in skins you share.' },
  { title: 'Upload, try, and save', text: 'On the Skins page, click "Upload skin" and choose the whole folder or a zip archive. Once uploaded, click it to preview it across dsh, then click Save if you are happy. Any errors are listed; everything else takes effect as usual.' },
]

const SKIN_TOKEN_EN = [
  'The base color of the entire page (covered by a background image when present)',
  'Background of cards, conversation areas, and popups',
  'Second layer: small blocks within cards and hover colors',
  'Sidebar background',
  'Selected item in the sidebar',
  'Bubbles for messages you send',
  'The input box at the bottom',
  'Brand color: accents on titles and icons',
  'Color of primary buttons, selections, and enabled switches',
  'Links',
  'Primary text (usually no need to change; if you do, keep it readable)',
  'Secondary and explanatory text',
  'Dividers and borders',
] as const

export function SkinCard() {
  const t = useT()
  const [view, setView] = useState<SkinsView>()
  const [choice, setChoice] = useState<string | null>()
  const [note, setNote] = useState<{ kind: 'ok' | 'error'; text: string }>()
  const [progress, setProgress] = useState<UploadProgress>()
  const folder = useRef<HTMLInputElement>(null)
  const zip = useRef<HTMLInputElement>(null)
  const clip = useRef<HTMLInputElement>(null)
  const [starting, setStarting] = useState(false)

  const take = useCallback((result: Awaited<ReturnType<typeof herApi.skinsGet>>, text?: string) => {
    if (!result.ok) return setNote({ kind: 'error', text: result.message })
    setView(result)
    if (text !== undefined) setNote({ kind: 'ok', text })
  }, [])
  useEffect(() => {
    void herApi.skinsGet().then(r => take(r))
    // Leaving the page without saving: the skin worn before.
    return () => { void stopTrying() }
  }, [take])
  if (view === undefined) return null

  const trying = choice !== undefined && choice !== view.current
  const pick = (id: string | null) => {
    setChoice(id)
    setNote(undefined)
    void tryOn(id)
  }
  const save = async () => {
    const result = await herApi.skinsUse(choice ?? null)
    if (!result.ok) return setNote({ kind: 'error', text: result.message })
    const worn = result.skins.find(s => s.id === result.current)
    await stopTrying(worn === undefined ? null : { id: worn.id, rev: worn.rev })
    setChoice(undefined)
    take(result, t('已保存：每个 dsh 页面都会换上。', 'Saved: every dsh page will use this skin.'))
  }
  const cancel = () => {
    setChoice(undefined)
    setNote(undefined)
    void stopTrying()
  }
  const sendSkin = async (list: FileList | null) => {
    const files = [...(list ?? [])]
    if (!files.some(f => f.name === 'skin.json')) return setNote({ kind: 'error', text: t('这个文件夹里没有 skin.json', 'This folder does not contain skin.json') })
    const top = ((files[0] as File & { webkitRelativePath?: string }).webkitRelativePath ?? '').split('/')[0] ?? ''
    const id = top.replace(/[^\w\-一-鿿]/g, '').slice(0, 40) || `skin${Date.now().toString(36)}`
    try {
      await uploadFiles(files.filter(f => !f.name.startsWith('.')), f => `/api/dsh-her/web/upload?skin=${encodeURIComponent(id)}&path=${encodeURIComponent(f.name)}`, setProgress)
      take(await herApi.skinsGet(), t(`传好了：「${id}」在下拉里，选它试试。`, `Uploaded: “${id}” is now in the dropdown. Select it to try it.`))
    } catch (error) {
      setNote({ kind: 'error', text: (error as Error).message })
    }
    setProgress(undefined)
  }
  const sendZip = async (list: FileList | null) => {
    const file = [...(list ?? [])].find(f => /\.zip$/i.test(f.name))
    if (file === undefined) return setNote({ kind: 'error', text: t('要选一个 .zip 文件', 'Choose a .zip file') })
    try {
      const answer = await uploadFile(file, `/api/dsh-her/web/upload?skinzip=1&path=${encodeURIComponent(file.name)}`, setProgress) as { id?: string; skipped?: string[] }
      const skipped = answer.skipped ?? []
      const result = await herApi.skinsGet()
      const name = result.ok ? result.skins.find(s => s.id === answer.id)?.name ?? answer.id : answer.id
      take(result, t(`传好了：「${name}」在上面的列表里，点它试试。${skipped.length > 0 ? `没收的文件：${skipped.join('、')}。` : ''}`, `Uploaded: “${name}” is in the list above. Click it to try it.${skipped.length > 0 ? ` Files not included: ${skipped.join(', ')}.` : ''}`))
    } catch (error) {
      setNote({ kind: 'error', text: (error as Error).message })
    }
    setProgress(undefined)
  }
  /** "AI 做一套" (or change this one): a conversation in dsh where the AI asks, one question at a time. */
  const startAi = async (id?: string) => {
    setStarting(true)
    setNote(undefined)
    const result = await openSkinDesign(id)
    setStarting(false)
    if (result !== undefined) setNote(result)
  }
  const sendClip = async (list: FileList | null) => {
    const files = [...(list ?? [])].filter(f => /\.(mp4|webm|mov|m4v)$/i.test(f.name))
    if (files.length === 0) return setNote({ kind: 'error', text: t('开机动画要是视频（mp4、webm；透明背景用 webm）', 'The opening animation must be a video (mp4 or webm; use webm for a transparent background)') })
    try {
      await uploadFiles(files, f => `/api/dsh-her/web/upload?library=intro&path=${encodeURIComponent(f.name)}`, setProgress)
      const name = files[0]!.name.replace(/\.[^.]+$/, '')
      take(await herApi.introSet({ source: name }), t(`传好了，开机动画用「${name}」。`, `Uploaded. The opening animation now uses “${name}”.`))
    } catch (error) {
      setNote({ kind: 'error', text: (error as Error).message })
    }
    setProgress(undefined)
  }
  const selected = choice === undefined ? view.current : choice
  const skin = view.skins.find(s => s.id === selected)
  const intro = view.intro

  const dark = document.body.hasAttribute('data-ds-dark-theme')
  const mode = dark ? 'dark' : 'light'
  /** A small picture of a skin: its page, side bar, a bubble and its accent. */
  const swatch = (item: SkinsView['skins'][number] | undefined) => {
    const color = (name: string, fallback: string) => item?.colors?.[name]?.[mode] ?? fallback
    const page = color('--dsw-alias-bg-base', dark ? '#151517' : '#ffffff')
    const picture = item?.background === undefined ? undefined : `url("/api/dsh-her/web/skin-file?id=${encodeURIComponent(item.id)}&f=${encodeURIComponent(item.background.file)}")`
    return (
      <span className="her-swatch" style={{ background: picture === undefined ? page : `${picture} center / cover` }}>
        <i style={{ background: color('--dsw-specific-sidebar-fill', dark ? '#1b1b1c' : '#f9fafb') }} />
        <b style={{ background: color('--dsw-specific-bubble', dark ? '#2c2c2e' : '#edf3fe') }} />
        <em style={{ background: item?.bar?.accent?.[mode] ?? color('--dsw-alias-state-business-primary', dark ? '#7aaaff' : '#4176e6') }} />
      </span>
    )
  }
  return (
    <>
      <section className="her-card">
        <div className="her-card-head">
          <h2>{t('皮肤', 'Skins')}</h2>
          <span className="her-row" style={{ margin: 0 }}>
            <button className="her-btn small" onClick={() => zip.current?.click()}>{t('上传 zip…', 'Upload zip…')}</button>
            <button className="her-btn small" onClick={() => folder.current?.click()}>{t('上传文件夹…', 'Upload folder…')}</button>
          </span>
          <input ref={folder} type="file" hidden {...{ webkitdirectory: '' }} onChange={e => { void sendSkin(e.target.files); e.target.value = '' }} />
          <input ref={zip} type="file" accept=".zip,application/zip" hidden onChange={e => { void sendZip(e.target.files); e.target.value = '' }} />
        </div>
        <p className="her-muted">{t('一整套样子：dsh 的颜色、背景图、字体、她的对话小条。点一个，整个 dsh 马上换给你看；保存才算数。', 'A complete look: dsh colors, background image, fonts, and her chat strip. Click one to preview it across dsh immediately; only Save makes it permanent.')}</p>
        <div className="her-grid her-skins">
          <button className={`her-choice${(selected ?? '') === '' ? ' on' : ''}`} onClick={() => pick(null)}>{swatch(undefined)}{t('dsh 原样', 'Original dsh')}<small>{t('不换', 'No change')}</small></button>
          {view.skins.map(s => (
            <button key={s.id} className={`her-choice${selected === s.id ? ' on' : ''}`} onClick={() => pick(s.id)}>
              {swatch(s)}{s.name}<small>{s.builtin === true ? t('自带', 'Built-in') : s.author ?? t('你的', 'Yours')}{s.problems.length > 0 ? t(' · 有几处没用上', ' · Some settings were not applied') : ''}</small>
            </button>
          ))}
        </div>
        {trying && (
          <div className="her-pending">
            <span>{t(`正在试「${skin?.name ?? 'dsh 原样'}」：整个 dsh 已经换给你看了，还没保存。`, `Trying “${skin?.name ?? 'Original dsh'}”: all of dsh has been changed for preview, but it has not been saved.`)}</span>
            <button className="her-btn" onClick={cancel}>{t('取消', 'Cancel')}</button>
            <button className="her-btn primary" onClick={() => void save()}>{t('保存', 'Save')}</button>
          </div>
        )}
        {skin !== undefined && skin.problems.length > 0 && <ul className="her-warnlist">{skin.problems.map(p => <li key={p}>{p}</li>)}</ul>}
        {skin !== undefined && skin.builtin !== true && !trying && (
          <div className="her-row">
            <a className="her-btn small" href={`/api/dsh-her/web/skin-zip?id=${encodeURIComponent(skin.id)}`} download={`${skin.name}.zip`}>{t(`下载「${skin.name}」（zip）`, `Download “${skin.name}” (zip)`)}</a>
            <button className="her-btn small her-ai" disabled={starting} onClick={() => void startAi(skin.id)}>{t('让 AI 改这套', 'Ask AI to edit this skin')}</button>
            <button className="her-btn small" onClick={() => {
              if (window.confirm(t(`移走皮肤「${skin.name}」？文件夹会放进 skins/.removed，不会直接删掉。`, `Move the skin “${skin.name}”? Its folder will be placed in skins/.removed rather than deleted.`))) void herApi.skinsRemove(skin.id).then(r => take(r, t('移走了。', 'Moved.')))
            }}>{t('移走', 'Move away')}</button>
          </div>
        )}
        {progress !== undefined && <p className="her-muted">{t(`正在上传 ${progress.file}（${Math.round(progress.done / Math.max(progress.total, 1) * 100)}%）`, `Uploading ${progress.file} (${Math.round(progress.done / Math.max(progress.total, 1) * 100)}%)`)}</p>}
        {note !== undefined && <p className={note.kind === 'ok' ? 'her-ok' : 'her-danger'}>{note.text}</p>}
      </section>

      <section className="her-card">
        <h2>{t('做一套新皮肤', 'Make a new skin')}</h2>
        <div className="her-make">
          <div className="her-make-way ai">
            <h3><Icon name="workshop" />{t('让 AI 带你做', 'Make one with AI')}</h3>
            <p>{t('在 dsh 里开一段对话，AI 一次问你一件事，你回个数字或一句话就行：', 'Start a conversation in dsh. The AI asks one question at a time; answer with a number or a short sentence:')}</p>
            <ol className="her-make-asks">
              <li>{t('整体色系：海蓝、樱粉、薄荷、暖杏、墨夜……或者"像夏天的海边"', 'Overall palette: ocean blue, cherry pink, mint, warm apricot, midnight… or "like a summer beach"')}</li>
              <li>{t('浅色、深色都要，还是偏哪一边', 'Both light and dark modes, or mainly one of them')}</li>
              <li>{t('强调色：按钮、选中、她的对话小条', 'Accent color: buttons, selections, and her chat strip')}</li>
              <li>{t('要不要装饰：淡淡的波浪、气泡、星点、花瓣……（AI 画成 SVG）', 'Whether to add decorations: subtle waves, bubbles, stars, petals… (drawn by the AI as SVG)')}</li>
              <li>{t('字体，和这套皮肤的名字', 'The font and the skin’s name')}</li>
            </ol>
            <p className="her-muted">{t('问完它先复述一遍，你说好它才做。做好后可以让它', 'When finished, it summarizes first and only starts after your approval. Then you can have it ')}<b>{t('直接换上', 'apply the skin directly')}</b>{t('，或者给你', ', or give you a ')}<b>{t('下载链接', 'download link')}</b>{t('（zip，能发给别人）；之后说"再深一点""强调色换紫的"它接着改。', ' (zip, so you can share it). Later, say "a little darker" or "change the accent color to purple" and it will continue editing.')}</p>
            <button className="her-btn primary" disabled={starting} onClick={() => void startAi()}>{starting ? t('正在打开对话…', 'Opening conversation…') : t('AI 做一套', 'Make one with AI')}</button>
          </div>
          <div className="her-make-way">
            <h3><Icon name="skin" />{t('自己动手做', 'Make it yourself')}</h3>
            <ol className="her-flow her-flow-one">
              {SKIN_STEPS.map((step, index) => <li key={step.title}><b>{t(step.title, SKIN_STEP_EN[index]?.title ?? step.title)}</b><span>{t(step.text, SKIN_STEP_EN[index]?.text ?? step.text)}</span></li>)}
            </ol>
            <div className="her-row">
              <a className="her-btn primary" href="/api/dsh-her/web/skin-template" download={t('dsh-her 皮肤模板.zip', 'dsh-her skin template.zip')}>{t('下载模板（zip）', 'Download template (zip)')}</a>
              <button className="her-btn" onClick={() => zip.current?.click()}>{t('上传 zip…', 'Upload zip…')}</button>
              <button className="her-btn" onClick={() => folder.current?.click()}>{t('上传文件夹…', 'Upload folder…')}</button>
            </div>
          </div>
        </div>
        <details className="her-more" open>
          <summary>{t('颜色对照表：skin.json 的 colors 里每个名字管哪一块', 'Color reference: what each name in skin.json’s colors controls')}</summary>
          <table className="her-table">
            <thead><tr><th>{t('颜色名', 'Color name')}</th><th>{t('管哪一块', 'What it controls')}</th></tr></thead>
            <tbody>{SKIN_TOKENS.map((token, index) => <tr key={token.name}><td><code>{token.name}</code></td><td>{t(token.what, SKIN_TOKEN_EN[index] ?? token.what)}</td></tr>)}</tbody>
          </table>
          <p className="her-faint">{t('每个颜色写', 'Set each color to ')} <code>{'{"light": "#…", "dark": "#…"}'}</code>{t('，浅色模式和深色模式各一个；没写的保持 dsh 原样。对话小条的颜色在', ', with one value each for light and dark modes. Omitted colors keep the original dsh appearance. Chat strip colors are set in ')} <code>bar</code>{t(' 里（background、text、accent）。', ' (background, text, and accent).')}</p>
        </details>
      </section>

      <section className="her-card">
        <h2>{t('开机动画', 'Opening animation')}</h2>
        <div className="her-setrow">
          <div><b>{t('她出场时播一段', 'Play a clip when she appears')}</b><span>{t('电脑开机、桌面程序启动，或者"叫她出来"时。点一下就跳过。', 'When the computer starts, the desktop app launches, or you "call her out." Click once to skip it.')}</span></div>
          <input type="checkbox" checked={intro.on} onChange={e => void herApi.introSet({ on: e.target.checked }).then(r => take(r))} />
        </div>
        <div className="her-setrow">
          <div><b>{t('播哪一段', 'Clip to play')}</b><span>{t('建议 2–5 秒；透明背景用 WebM，她就像从桌面上冒出来。', 'Recommended length: 2–5 seconds. Use WebM for a transparent background, so she seems to emerge from the desktop.')}</span></div>
          <span className="her-row" style={{ margin: 0, flexWrap: 'nowrap' }}>
            <select className="her-select" style={{ width: 'auto' }} value={intro.source} onChange={e => void herApi.introSet({ source: e.target.value }).then(r => take(r))}>
              <option value="skin">{view.skinIntro ? t('皮肤自带的', 'Included with the skin') : t('皮肤自带的（这套没有）', 'Included with the skin (this skin has none)')}</option>
              {intro.source.startsWith('pixel:') && <option value={intro.source}>{t('像素动画（在「像素动画」页里选）', 'Pixel animation (choose on the "Pixel Animations" page)')}</option>}
              {view.introClips.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
            </select>
            <button className="her-btn" onClick={() => clip.current?.click()}>{t('上传…', 'Upload…')}</button>
            {intro.source !== 'skin' && view.introClips.some(c => c.name === intro.source) && (
              <button className="her-btn" onClick={() => {
                if (!window.confirm(t(`移走开机动画「${intro.source}」？\n它会放进素材库的 .removed，不会直接删掉；开机动画改用皮肤自带的。`, `Move the opening animation “${intro.source}”?\nIt will be placed in the library’s .removed folder rather than deleted; the opening animation will use the one included with the skin.`))) return
                void herApi.libraryRemove('intro', intro.source).then(async r => {
                  if (!r.ok) return setNote({ kind: 'error', text: r.message })
                  take(await herApi.introSet({ source: 'skin' }), t(`移走了「${intro.source}」。`, `Moved “${intro.source}”.`))
                })
              }}>{t('移走这段', 'Move this clip')}</button>
            )}
            <input ref={clip} type="file" accept="video/*" hidden onChange={e => { void sendClip(e.target.files); e.target.value = '' }} />
          </span>
        </div>
        <div className="her-setrow">
          <div><b>{t('多久播一次', 'How often to play')}</b><span>{t('每次她出场都播，或者每天只播第一次。', 'Play every time she appears, or only the first time each day.')}</span></div>
          <select className="her-select" style={{ width: 'auto' }} value={intro.when} onChange={e => void herApi.introSet({ when: e.target.value as 'every' | 'daily' }).then(r => take(r))}>
            <option value="daily">{t('每天第一次', 'First time each day')}</option>
            <option value="every">{t('每次', 'Every time')}</option>
          </select>
        </div>
        <div className="her-setrow">
          <div><b>{t('打开 dsh 页面时也播', 'Also play when opening a dsh page')}</b><span>{t('dsh 自己的启动画面换不了，这是页面出来以后叠上去的一段。', 'dsh’s own startup screen cannot be changed; this clip is overlaid after the page appears.')}</span></div>
          <input type="checkbox" checked={intro.dsh} onChange={e => void herApi.introSet({ dsh: e.target.checked }).then(r => take(r))} />
        </div>
        <div className="her-setrow">
          <div><b>{t('看一眼', 'Preview')}</b><span>{t('现在就在桌面上播一次。', 'Play it once on the desktop now.')}</span></div>
          <button className="her-btn" onClick={() => void herApi.introPlay().then(r => setNote(r.ok ? { kind: 'ok', text: t('在桌面上播了。', 'Played on the desktop.') } : { kind: 'error', text: r.message }))}>{t('播一次', 'Play once')}</button>
        </div>
      </section>
    </>
  )
}
