/**
 * 设计包 (docs/设计包格式.md): the one way designs come into the body
 * engine and go out of it. Choose a zip and see what it is first — name,
 * author, licence, what is inside — then choose which parts to put in. What
 * came in is listed with its author and licence. The character of now can
 * go out as one too.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { herApi, type DesignChoice, type DesignPreview, type DesignsList, type InstalledDesign, type StateView } from './api.ts'
import { changingCharacter } from './Characters.tsx'
import { PackPrompts } from './PackPrompts.tsx'
import { StarterPicker } from './StarterPicker.tsx'
import { sameDesign } from '../core/starter-designs.ts'
import { communityAttribution, communityReadme, sourceLink } from '../core/design-credits.ts'
import { CopyButton } from './MaterialGuide.tsx'
import type { Section } from './settings-nav.ts'
import { useT } from './i18n.tsx'
import { uploadFile, type UploadProgress } from './upload.ts'
import type { Apply } from './parts.tsx'

const SPEC = 'https://github.com/AIcivilization/dsh-her/blob/main/docs/设计包格式.md'
const LICENSES = ['仅个人使用，不许转发', 'CC BY 4.0', 'CC BY-SA 4.0', 'CC BY-NC 4.0', 'CC BY-NC-SA 4.0', 'MIT']
const ROW_LABEL: Record<string, [string, string]> = { avatar: ['头像', 'Avatar'], desktop: ['桌面', 'Desktop'], pet: ['宠物', 'Pet'], intro: ['开机动画', 'Opening animation'], sheet: ['三视图', 'Character sheet'] }
const mb = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`)

function CommunityCredits({ pack, preview = false }: { pack: DesignPreview['manifest']; preview?: boolean }) {
  const t = useT()
  const c = pack.community
  if (!c) return null
  return <details className="her-credits" open={preview}>
    <summary>{t('社区设计包 · ', 'Community design pack · ')}{pack.name}{t(' · 署名与来源', ' · Credits and sources')}</summary>
    {!preview && <p>{t('制包署名 · ', 'Pack author · ')}{pack.author}{t(' · ', ' · ')}{pack.version}
      {sourceLink(pack.homepage) && <> · <a href={pack.homepage} target="_blank" rel="noreferrer">{t('主页 ↗', 'Homepage ↗')}</a></>}</p>}
    <div className="her-credits-row">
      <a href={sourceLink(c.licenseUrl)} target="_blank" rel="noreferrer">{pack.license} ↗</a>
      <CopyButton text={communityAttribution({ ...pack, community: c })} label={t('复制发布署名', 'Copy publication credits')} primary={false} />
    </div>
    {c.credits.map((credit, index) => <div key={index} className="her-credit">
      <span>{credit.role}</span>
      <div><a href={sourceLink(credit.source)} target="_blank" rel="noreferrer">{credit.author} ↗</a>
        {credit.work && <div>{credit.work}</div>}{credit.license && <small>{credit.license}</small>}</div>
    </div>)}
    <b>{t('修改记录', 'Change log')}</b>
    <ul>{c.changes.map((change, index) => <li key={index}>{change}</li>)}</ul>
    {c.notice && <details><summary>{t('版权说明与附注', 'Copyright notice and notes')}</summary><pre>{c.notice}</pre>
      <CopyButton text={communityReadme({ ...pack, community: c })} label={t('复制完整版权说明', 'Copy full copyright notice')} primary={false} />
    </details>}
    <p className="her-faint">{t('署名和来源由制包者提供。再次导出相关内容时会保留这些记录。', 'Credits and sources are provided by the pack author. These records are kept when the content is exported again.')}</p>
  </details>
}

/** Shared by the current pack picker and the material prompts in the design map. */
export function useDesigns(section: Section) {
  const [list, setList] = useState<DesignsList>()
  const [error, setError] = useState<string>()
  const [revision, setRevision] = useState(0)
  const serial = useRef(0)
  const load = useCallback(async (applied = false) => {
    const id = ++serial.current
    const result = await herApi.designsList()
    if (id !== serial.current) return
    setError(result.ok ? undefined : result.message)
    if (result.ok) setList(result)
    if (applied) setRevision(n => n + 1)
  }, [])
  useEffect(() => {
    if (section === 'home' || section === 'designs' || section === 'map') void load()
  }, [section, load])
  const current = list?.installed.find(d => d.key === list.active)
  return { list, current, load, error, revision }
}

export type DesignLibrary = ReturnType<typeof useDesigns>

export function DesignPacks({ state, apply, designs, go, compact = false, skip }: {
  state: StateView; apply: Apply; designs: DesignLibrary; go: (to: Section) => void; compact?: boolean; skip?: () => void
}) {
  const { list, current, load, error } = designs
  const t = useT()
  const [preview, setPreview] = useState<DesignPreview>()
  const [choice, setChoice] = useState<DesignChoice>({ character: true, switchTo: true, skin: true, wearSkin: false, intro: true, setIntro: true, materials: true, pixels: true, pixelBackground: false })
  const [read, setRead] = useState(false)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<UploadProgress>()
  const [note, setNote] = useState<{ kind: 'ok' | 'error'; text: string }>()
  const file = useRef<HTMLInputElement>(null)
  const rowLabel = (row: string) => {
    const label = ROW_LABEL[row]
    return label === undefined ? row : t(label[0], label[1])
  }

  const refresh = async (record: InstalledDesign, switching: boolean) => {
    if (switching && record.cid && record.cid !== state.cid) {
      changingCharacter(record.cid, record.character ?? record.name)
      return
    }
    await Promise.all([load(true), apply(herApi.state())])
    window.__herFloat?.refresh()
  }
  const usePack = async (selection: InstalledDesign | string[]) => {
    setBusy(true)
    setNote(undefined)
    const result = Array.isArray(selection) ? await herApi.designStart(selection) : await herApi.designUse(selection.key)
    if (result.ok) {
      const pack = result.record
      await refresh(pack, true)
      const linked = pack.cid || pack.skinId || pack.intro || pack.background
      setNote({ kind: 'ok', text: linked ? t(`已选择「${pack.name}」`, `Selected “${pack.name}”`) : t('这个包仅提供素材或像素动画，可以在设计图里选用。', 'This pack only provides materials or pixel animations; you can pick them in the design map.') })
    } else {
      if (Array.isArray(selection)) await load()
      setNote({ kind: 'error', text: result.message })
    }
    setBusy(false)
  }
  const remove = async (pack: InstalledDesign) => {
    if (!window.confirm(t(`从列表删除「${pack.name}」和它的提示词？\n人物、记忆、对话、皮肤和素材都会保留。`, `Remove “${pack.name}” and its prompts from the list?\nThe character, memories, conversations, skins, and materials are all kept.`))) return
    setBusy(true)
    const result = await herApi.designRemove(pack.key)
    if (result.ok) await load()
    setNote(result.ok ? { kind: 'ok', text: t(`已从列表删除「${pack.name}」`, `Removed “${pack.name}” from the list`) } : { kind: 'error', text: result.message })
    setBusy(false)
  }
  const savePrompts = async (text: string) => {
    if (!current) return false
    setBusy(true)
    const result = await herApi.designPrompts(current.key, text)
    if (result.ok) await load()
    setNote(result.ok ? { kind: 'ok', text: t(`已保存「${current.name}」的提示词`, `Saved the prompts of “${current.name}”`) } : { kind: 'error', text: result.message })
    setBusy(false)
    return result.ok
  }

  const choose = async (files: FileList | null) => {
    const zip = [...(files ?? [])].find(f => /\.zip$/i.test(f.name))
    if (zip === undefined) return setNote({ kind: 'error', text: t('要选一个 .zip 文件', 'Choose a .zip file') })
    setNote(undefined)
    setPreview(undefined)
    setRead(false)
    try {
      const answer = await uploadFile(zip, `/api/dsh-her/web/upload?design=1&path=${encodeURIComponent(zip.name)}`, setProgress) as { preview?: DesignPreview }
      if (answer.preview !== undefined) {
        setPreview(answer.preview)
        setChoice({ character: answer.preview.character !== undefined, switchTo: true, skin: answer.preview.skin !== undefined, wearSkin: answer.preview.character === undefined, intro: answer.preview.intro !== undefined, setIntro: true, materials: true, pixels: answer.preview.pixels !== undefined, pixelBackground: answer.preview.background !== undefined })
      }
    } catch (error) {
      setNote({ kind: 'error', text: (error as Error).message })
    }
    setProgress(undefined)
  }
  const install = async () => {
    if (preview === undefined) return
    setBusy(true)
    const result = await herApi.designApply(preview.token, choice)
    if (!result.ok) {
      setBusy(false)
      return setNote({ kind: 'error', text: result.message })
    }
    const r = result.record
    const notes = result.notes.join(t('；', '; '))
    setNote({ kind: 'ok', text: t(`已添加「${r.name}」。${notes}`, `Added “${r.name}”. ${notes}`) })
    setPreview(undefined)
    await refresh(r, choice.switchTo)
    setBusy(false)
  }
  const toggle = (key: keyof DesignChoice) => (e: { target: { checked: boolean } }) => setChoice(c => ({ ...c, [key]: e.target.checked }))
  const p = preview
  const materialCount = p === undefined ? 0 : Object.values(p.materials).reduce((a, b) => a + b, 0)
  const locked = busy || progress !== undefined || !!state.starter
  const picker = <StarterPicker state={state} installed={list?.installed ?? []} locked={locked} start={ids => void usePack(ids)} upload={() => file.current?.click()} skip={skip} />
  const canInstall = p && (choice.character || choice.skin || choice.intro || choice.pixelBackground || choice.pixels || (!p.character && choice.materials && materialCount > (p.materials.intro ?? 0)))

  return (
    <>
      <section className="her-card her-designs">
        {skip ? (!p && picker) : <>
          <div className="her-card-head">
            <h2>{t('已有设计包', 'Installed design packs')}{list && <small> · {list.installed.length}</small>}</h2>
            <span className="her-row" style={{ margin: 0 }}>
              {compact ? <button className="her-btn small" onClick={() => go('designs')}>{t('详情与导出', 'Details and export')}</button>
                : <a className="her-btn small" href={SPEC} target="_blank" rel="noreferrer">{t('设计包格式', 'Design pack format')}</a>}
              <button className="her-btn small primary" disabled={locked} onClick={() => file.current?.click()}>{t('＋ 添加设计包', '+ Add design pack')}</button>
            </span>
          </div>
          {!compact && !p && <details className="her-more" open={list?.installed.length === 0 || !!state.starter}><summary>{t('默认设计包 · 听澜、汐音、小鲸（社区版）', 'Default design packs · Tinglan, Xiyin, Little Whale (community edition)')}</summary>{picker}</details>}
        </>}
        <input ref={file} type="file" accept=".zip,application/zip" hidden onChange={e => { void choose(e.target.files); e.target.value = '' }} />
        {error && <p className="her-danger" role="alert">{error} <button className="her-btn small" onClick={() => void load()}>{t('重试', 'Retry')}</button></p>}
        {!skip && !list && !error && <p className="her-muted">{t('正在读取设计包…', 'Loading design packs…')}</p>}
        {!skip && list && (list.installed.length === 0
          ? <p className="her-muted">{t('还没有设计包。可以添加 ZIP', 'No design packs yet. You can add a ZIP')}{compact && <>{t('，也可以', ', or ')}<button className="her-btn link" onClick={() => go('designs')}>{t('选默认设计包', 'choose a default design pack')}</button></>}{t('。', '.')}</p>
          : <>
            <p className="her-muted">{t('点选即应用。带人物的设计包会一起切换人物和对话。', 'Click a pack to apply it. Packs with a character also switch the character and conversation.')}</p>
            <div className="her-design-list" role="group" aria-label={t('选择设计包', 'Choose a design pack')}>
              {list.installed.map(pack => {
                const active = pack.key === current?.key
                const missing = pack.cid && !state.characters.some(c => c.cid === pack.cid)
                const kind = pack.character ?? (pack.skinId ? t('皮肤', 'Skin') : pack.intro ? t('开机动画', 'Opening animation') : pack.background ? t('像素背景', 'Pixel background') : t('素材', 'Materials'))
                return <div key={pack.key} className={`her-design-option${active ? ' on' : ''}`}>
                  <button className="her-design-use" disabled={locked || !!missing} aria-pressed={active} onClick={() => void usePack(pack)}
                    title={missing ? t('人物已移走', 'Character removed') : t(`${active ? '重新应用' : '应用'}「${pack.name}」`, `${active ? 'Reapply' : 'Apply'} “${pack.name}”`) + ` · ${new Date(pack.at).toLocaleString()}`}>
                    <b>{pack.name}</b>
                    <small>{pack.community && t('社区 · ', 'Community · ')}{missing ? t('人物已移走', 'Character removed') : active ? t('✓ 正在使用', '✓ In use') : kind} · {pack.version} · {t(`${pack.materials} 个素材`, `${pack.materials} materials`)}</small>
                  </button>
                  <button className="her-btn small" disabled={locked} aria-label={t(`删除设计包「${pack.name}」`, `Delete design pack “${pack.name}”`)} onClick={() => void remove(pack)}>{t('删除', 'Delete')}</button>
                </div>
              })}
            </div>
            {current
              ? <PackPrompts key={current.key} pack={current} text={list.prompts} state={state} busy={locked} go={go} save={savePrompts} />
              : <p className="her-faint">{t('当前人物没有选用列表中的设计包。', 'The current character does not use any design pack in the list.')}</p>}
          </>)}
        {progress !== undefined && <p className="her-muted">{t('正在读', 'Reading')} {progress.file}{t('（', ' (')}{Math.round(progress.done / Math.max(progress.total, 1) * 100)}%{t('）', ')')}</p>}
        {p !== undefined && (
          <div className="her-design">
            <div className="her-design-head">
              {p.cover !== undefined && <img className="her-design-cover" src={p.cover} alt="" />}
              <div>
                <h3>{p.manifest.name} <small>{p.manifest.version}</small></h3>
                <p className="her-muted">{t('作者：', 'By ')}{p.manifest.author}{p.manifest.homepage !== undefined && <> · <a href={p.manifest.homepage} target="_blank" rel="noreferrer">{t('主页', 'Homepage')}</a></>} · {mb(p.bytes)}</p>
                {p.manifest.description !== undefined && <p>{p.manifest.description}</p>}
                <p className="her-design-license"><b>{t('许可', 'License')}</b>{p.manifest.license}</p>
              </div>
            </div>
            <CommunityCredits pack={p.manifest} preview />
            {p.newer !== undefined && <p className="her-warn">{t('这个设计包是给 dsh-her', 'This design pack requires dsh-her')} {p.newer} {t('以上做的，你装的是', 'or later, but you have')} {state.version}{t('：有的地方可能用不上，最好先更新。', ': some parts may not work, so update first.')}</p>}
            {p.prompts && <div className="her-row">
              <span className="her-muted">{t('包含制作提示词，可随包保存。', 'Includes the production prompts, which can be saved with the pack.')}</span>
              {current && sameDesign(current, p.manifest) && (!p.manifest.community
                || (current.license === p.manifest.license && JSON.stringify(current.community) === JSON.stringify(p.manifest.community))) && (
                <button className="her-btn small" disabled={busy} onClick={async () => {
                  if (list?.prompts && !window.confirm(t('用原包里的提示词替换当前包已保存的提示词？', 'Replace the prompts saved for the current pack with those from the original pack?'))) return
                  if (await savePrompts(p.prompts!)) setPreview(undefined)
                }}>{t('只补入当前包的提示词', 'Only add the prompts to the current pack')}</button>
              )}
            </div>}
            <div className="her-design-parts">
              {p.character !== undefined && (
                <label className="her-setrow"><div><b>{t('人物「', 'Character “')}{p.character.name}{t('」', '”')}</b><span>{p.stage === undefined ? '' : <>{t('带编排（', 'Includes stage arrangement (')}{p.stage.scenes} {t('个场景）和', 'scenes) and')} {materialCount - (p.materials.intro ?? 0)} {t('个素材。', 'materials. ')}</>}{t('装成一个新人物，你现在的人物不变。「', 'Install as a new character; your current character stays unchanged. “')}{p.character.persona}…{t('」', '”')}</span></div><input type="checkbox" checked={choice.character} onChange={toggle('character')} /></label>
              )}
              {p.character !== undefined && choice.character && (
                <label className="her-setrow sub"><div><b>{t('装好就换成她', 'Switch to her after installation')}</b><span>{t('不换的话，在「人设」顶上的人物卡里点她。', 'Otherwise, click her character card at the top of “Persona”.')}</span></div><input type="checkbox" checked={choice.switchTo} onChange={toggle('switchTo')} /></label>
              )}
              {p.character === undefined && materialCount - (p.materials.intro ?? 0) > 0 && (
                <label className="her-setrow"><div><b>{t('素材', 'Materials')}</b><span>{Object.entries(p.materials).filter(([row, n]) => n > 0 && row !== 'intro').map(([row, n]) => `${rowLabel(row)}${t(' ', ': ')}${n}${t(' 个', '')}`).join(t('、', ', '))}{t('，放进素材库，在编排里用。', '; add them to the material library for use in arrangements.')}</span></div><input type="checkbox" checked={choice.materials} onChange={toggle('materials')} /></label>
              )}
              {p.skin !== undefined && (
                <label className="her-setrow"><div><b>{t('皮肤「', 'Skin “')}{p.skin.name}{t('」', '”')}</b><span>{t('变成一套新皮肤。', 'Install as a new skin.')}</span></div><input type="checkbox" checked={choice.skin} onChange={toggle('skin')} /></label>
              )}
              {p.skin !== undefined && choice.skin && (
                <label className="her-setrow sub"><div><b>{t('马上换上这套皮肤', 'Use this skin now')}</b><span>{t('不换的话，在「皮肤」里点它试。', 'Otherwise, try it from “Skins”.')}</span></div><input type="checkbox" checked={choice.wearSkin} onChange={toggle('wearSkin')} /></label>
              )}
              {p.pixels !== undefined && (
                <label className="her-setrow"><div><b>{t('像素动画 ', 'Pixel animations: ')}{p.pixels.length}{t(' 个', '')}</b><span>{p.pixels.join(t('、', ', '))}{t('：放进「像素动画」。它们是代码，只在隔离的环境里运行，连不了网，读不到你的文件。', ': Add to “Pixel Animations”. They are code that runs only in an isolated environment, with no network access or access to your files.')}</span></div><input type="checkbox" checked={choice.pixels === true} onChange={toggle('pixels')} /></label>
              )}
              {p.background !== undefined && (
                <label className="her-setrow"><div><b>{t('dsh 对话背景用「', 'Use “')}{p.background}{t('」', '” as the dsh chat background')}</b><span>{t('在对话后面播这个像素动画（点一下空白处播一遍）。', 'Play this pixel animation behind the conversation (click a blank area to play it once).')}</span></div><input type="checkbox" checked={choice.pixelBackground === true} onChange={toggle('pixelBackground')} /></label>
              )}
              {p.intro !== undefined && (
                <label className="her-setrow"><div><b>{t('开机动画「', 'Opening animation “')}{p.intro.name}{t('」', '”')}</b><span>{p.intro.pixel === true ? t('一个像素动画，放进「像素动画」。', 'Add this pixel animation to “Pixel Animations”.') : t('放进素材库。', 'Add to the material library.')}</span></div><input type="checkbox" checked={choice.intro} onChange={toggle('intro')} /></label>
              )}
              {p.intro !== undefined && choice.intro && (
                <label className="her-setrow sub"><div><b>{t('设成开机动画', 'Set as opening animation')}</b><span>{p.intro.when === 'every' ? t('每次她出场都播', 'Play every time she appears') : t('每天第一次出场时播', 'Play the first time she appears each day')}{t('。', '.')}</span></div><input type="checkbox" checked={choice.setIntro} onChange={toggle('setIntro')} /></label>
              )}
            </div>
            {(p.problems.length > 0 || p.skipped.length > 0) && (
              <ul className="her-warnlist">
                {p.problems.map(x => <li key={x}>{x}</li>)}
                {p.skipped.length > 0 && <li>{t('不收的文件：', 'Files not included: ')}{p.skipped.slice(0, 8).join(t('、', ', '))}{p.skipped.length > 8 ? <>{t(' 等', '; ')} {p.skipped.length} {t('个', 'total')}</> : ''}</li>}
              </ul>
            )}
            <label className="her-check her-design-read"><input type="checkbox" checked={read} onChange={e => setRead(e.target.checked)} />{t('我看过许可（', 'I have read the license (')}{p.manifest.license}{t('），会按它来用', ') and will follow it')}</label>
            <div className="her-row">
              <button className="her-btn" onClick={() => setPreview(undefined)}>{t('不装了', 'Cancel')}</button>
              <button className="her-btn primary" disabled={!read || !canInstall || busy} onClick={() => void install()}>{busy ? t('正在装…', 'Installing…') : t('装进来', 'Install')}</button>
            </div>
          </div>
        )}
        {note !== undefined && <p role="status" className={note.kind === 'ok' ? 'her-ok' : 'her-danger'}>{note.text}</p>}
      </section>

      {!compact && list !== undefined && list.installed.length > 0 && (
        <section className="her-card">
          <h2>{t('作者和许可', 'Authors and licenses')}</h2>
          <p className="her-muted">{t('别人的设计，用的时候请按它的许可注明出处。', 'When using someone else’s design, credit the source as required by its license.')}</p>
          {list.installed.filter(d => d.community).map(d => <CommunityCredits key={d.key} pack={d} />)}
          {list.installed.some(d => !d.community) && <div className="her-license-table"><table className="her-table">
            <thead><tr><th>{t('名字', 'Name')}</th><th>{t('作者', 'Author')}</th><th>{t('许可', 'License')}</th><th>{t('装了什么', 'Installed parts')}</th></tr></thead>
            <tbody>{list.installed.filter(d => !d.community).map(d => (
              <tr key={d.key}>
                <td>{d.homepage === undefined ? d.name : <a href={d.homepage} target="_blank" rel="noreferrer">{d.name}</a>} <span className="her-faint">{d.version}</span></td>
                <td>{d.author}</td>
                <td>{d.license}</td>
                <td>{[d.character === undefined ? '' : `${t('人物「', 'Character “')}${d.character}${t('」', '”')}`, d.skinId === undefined ? '' : t('皮肤', 'Skin'), d.materials > 0 ? `${d.materials} ${t('个素材', 'materials')}` : ''].filter(Boolean).join(t('、', ', ')) || '—'}<br /><span className="her-faint">{new Date(d.at).toLocaleDateString()}</span></td>
              </tr>
            ))}</tbody>
          </table></div>}
        </section>
      )}

      {!compact && list !== undefined && <ExportCard key={state.cid + '/' + list.active} list={list} />}
    </>
  )
}

/** The character of now as a 设计包: choose the parts, say who made it and under what licence. */
function ExportCard({ list }: { list: DesignsList }) {
  const t = useT()
  const e = list.exportable
  const [parts, setParts] = useState<Record<string, boolean>>({ character: true, stage: true, sheet: true, skin: false, intro: false })
  const [form, setForm] = useState({ name: e.character, id: '', author: '', version: '1.0.0', license: LICENSES[0]!, description: '' })
  const [credit, setCredit] = useState({ enabled: false, sourceAuthor: '', sourceUrl: '', sourceRole: '', changes: '', homepage: '' })
  useEffect(() => setForm(f => ({ ...f, name: e.character })), [e.character])
  const available: Array<{ key: string; label: string; text: string; ok: boolean }> = [
    { key: 'character', label: `${t('人设：', 'Persona: ')}${e.character}`, text: t('名字、人设、称呼、声音。不带模型、记忆和对话。', 'Name, persona, forms of address, and voice. Model, memories, and conversations are not included.'), ok: true },
    { key: 'stage', label: t('编排和它用到的素材', 'Arrangement and its materials'), text: e.stage === undefined ? t('这个人物还没有编排。', 'This character does not have an arrangement yet.') : `${e.stage.scenes} ${t('个场景、', 'scenes, ')}${e.stage.materials} ${t('个素材。', 'materials.')}${e.stage.skipped.length > 0 ? `${t('带不走的：', ' Not portable: ')}${e.stage.skipped.slice(0, 3).join(t('、', ', '))}${e.stage.skipped.length > 3 ? '…' : ''}` : ''}`, ok: e.stage !== undefined },
    { key: 'sheet', label: t('三视图', 'Character sheet'), text: e.sheet === undefined ? t('素材库里还没有她的三视图。', 'Her character sheet is not in the material library yet.') : `${t('「', '“')}${e.sheet}${t('」', '”')}`, ok: e.sheet !== undefined },
    { key: 'skin', label: t('现在的皮肤', 'Current skin'), text: e.skin === undefined ? t('现在用的不是你自己的皮肤。', 'The current skin is not your own.') : `${t('「', '“')}${e.skin}${t('」', '”')}`, ok: e.skin !== undefined },
    { key: 'intro', label: t('开机动画', 'Opening animation'), text: e.intro === undefined ? t('开机动画不是素材库里的。', 'The opening animation is not from the material library.') : `${t('「', '“')}${e.intro}${t('」', '”')}`, ok: e.intro !== undefined },
    { key: 'background', label: t('自定义像素背景', 'Custom pixel background'), text: e.background ? `${t('「', '“')}${e.background}${t('」', '”')}` : t('没有启用自定义像素背景。', 'No custom pixel background is enabled.'), ok: !!e.background },
    { key: 'prompts', label: t('当前设计包提示词', 'Current design pack prompts'), text: list.prompts ? t('包含全部已保存的制作提示词，请先确认有权分享。', 'Includes all saved production prompts; make sure you have the right to share them first.') : t('当前没有已保存的制作提示词。', 'There are no saved production prompts.'), ok: !!list.prompts },
  ]
  const chosen = available.filter(a => a.ok && parts[a.key]).map(a => a.key)
  const selected = e.sources?.filter(s => s.parts.some(p => chosen.includes(p))) ?? []
  const inherited = selected[0]
  const conflict = selected.some(s => s.license !== inherited?.license || s.licenseUrl !== inherited.licenseUrl)
  const community = !!inherited || credit.enabled
  const license = inherited?.license ?? form.license
  const licenseUrl = inherited?.licenseUrl ?? (license.startsWith('CC ') ? `https://creativecommons.org/licenses/${license.split(' ')[1]!.toLowerCase()}/4.0/` : '')
  const warning = conflict ? t('所选社区素材的许可不同，请分开导出。', 'The selected community materials have different licenses; export them separately.')
    : credit.homepage && !sourceLink(credit.homepage) ? t('请填写有效的 HTTPS 主页链接。', 'Enter a valid HTTPS homepage link.')
    : !chosen.some(key => key !== 'prompts') ? t('请先选择要导出的内容。', 'Choose what to export first.')
    : community && (!form.author.trim() || !credit.changes.trim()) ? t('请填写本次适配者和改动说明。', 'Enter the adapter and a description of the changes.')
    : !inherited && community && (!credit.sourceAuthor.trim() || !sourceLink(credit.sourceUrl) || !credit.sourceRole.trim() || !licenseUrl) ? t('请补全原作者、贡献、HTTPS 来源和许可。', 'Fill in the original author, contribution, HTTPS source, and license.') : ''
  const canExport = !warning
  const id = (form.id || form.name).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '')
  const href = `/api/dsh-her/web/design-export?${new URLSearchParams({ parts: chosen.join(','), id: id.length >= 2 ? id : `her-${Date.now().toString(36)}`, name: form.name, author: form.author, version: form.version, license, description: form.description, homepage: credit.homepage,
    ...(community ? { changes: credit.changes } : {}),
    ...(!inherited && community ? { community: '1', sourceAuthor: credit.sourceAuthor, sourceUrl: credit.sourceUrl, sourceRole: credit.sourceRole, licenseUrl } : {}) })}`
  return (
    <section className="her-card">
      <h2>{t('把现在的她导出成设计包', 'Export the current character as a design pack')}</h2>
      <p className="her-muted">{t(`选择要随「${e.character}」导出的内容。`, `Choose what to export with “${e.character}”.`)}{t('分享前请确认拥有所选素材和提示词的相应权限。', 'Before sharing, make sure you have the necessary rights to the selected materials and prompts.')}</p>
      {available.map(a => (
        <label key={a.key} className={`her-setrow${a.ok ? '' : ' her-off'}`}>
          <div><b>{a.label}</b><span>{a.text}</span></div>
          <input type="checkbox" disabled={!a.ok} checked={a.ok && parts[a.key] === true} onChange={ev => setParts(x => ({ ...x, [a.key]: ev.target.checked }))} />
        </label>
      ))}
      {inherited
        ? <div className="her-credits"><b>{t('沿用社区授权', 'Inherit the community license')}</b><p>{selected.map(s => s.name).join(t('、', ', '))} · <a href={sourceLink(inherited.licenseUrl)} target="_blank" rel="noreferrer">{license} ↗</a></p>
          {t('原署名、来源和修改记录会随包导出。只需补充这次的改动。', 'The original credits, sources, and change log are exported with the pack. You only need to add this edition’s changes.')}</div>
        : <label className="her-check"><input type="checkbox" checked={credit.enabled} onChange={ev => {
          const enabled = ev.target.checked
          setCredit(c => ({ ...c, enabled }))
          setForm(f => ({ ...f, license: enabled ? 'CC BY-NC-SA 4.0' : LICENSES[0]! }))
        }} />{t('制作社区设计包，注明外部作品和来源', 'Make a community design pack and credit external works and sources')}</label>}
      <div className="her-design-form">
        {community && !inherited && <>
          <label>{t('原作者', 'Original author')}<input className="her-input" value={credit.sourceAuthor} maxLength={120} onChange={ev => setCredit(c => ({ ...c, sourceAuthor: ev.target.value }))} /></label>
          <label>{t('贡献或作品', 'Contribution or work')}<input className="her-input" placeholder={t('例如角色立绘', 'e.g. character art')} value={credit.sourceRole} maxLength={80} onChange={ev => setCredit(c => ({ ...c, sourceRole: ev.target.value }))} /></label>
          <label>{t('原作来源', 'Source of the original work')}<input className="her-input" placeholder="https://" value={credit.sourceUrl} maxLength={1200} onChange={ev => setCredit(c => ({ ...c, sourceUrl: ev.target.value }))} /></label>
        </>}
        <label>{t('名字', 'Name')}<input className="her-input" value={form.name} maxLength={40} onChange={ev => setForm(f => ({ ...f, name: ev.target.value }))} /></label>
        <label>{t('id（英文、数字、-）', 'id (letters, numbers, and -)')}<input className="her-input" value={form.id} placeholder={id || 'my-her'} maxLength={40} onChange={ev => setForm(f => ({ ...f, id: ev.target.value }))} /></label>
        <label>{community ? t('本次适配者', 'Adapter') : t('作者', 'Author')}<input className="her-input" value={form.author} maxLength={60} onChange={ev => setForm(f => ({ ...f, author: ev.target.value }))} /></label>
        <label>{t('版本', 'Version')}<input className="her-input" value={form.version} maxLength={20} onChange={ev => setForm(f => ({ ...f, version: ev.target.value }))} /></label>
        <label>{t('许可', 'License')}<select className="her-select" disabled={!!inherited} value={license} onChange={ev => setForm(f => ({ ...f, license: ev.target.value }))}>{(inherited ? [license] : community ? LICENSES.filter(s => s.startsWith('CC ')) : LICENSES).map(l => <option key={l} value={l}>{l === LICENSES[0] ? t('仅个人使用，不许转发', 'Personal use only; no redistribution') : l}</option>)}</select></label>
        <label>{t('本次作品主页（选填）', 'Homepage for this work (optional)')}<input className="her-input" placeholder="https://" value={credit.homepage} maxLength={300} onChange={ev => setCredit(c => ({ ...c, homepage: ev.target.value }))} /></label>
        {community && <label className="wide">{t('本次改动', 'Changes in this edition')}<input className="her-input" value={credit.changes} placeholder={t('例如调整出场顺序，未改动可写原样收录', 'e.g. adjusted the appearance order; write “included unchanged” if nothing was changed')} maxLength={400} onChange={ev => setCredit(c => ({ ...c, changes: ev.target.value }))} /></label>}
        <label className="wide">{t('说明', 'Description')}<input className="her-input" value={form.description} maxLength={400} placeholder={t('一两句话：这是一个什么样的她', 'In a sentence or two: what kind of character is she?')} onChange={ev => setForm(f => ({ ...f, description: ev.target.value }))} /></label>
      </div>
      <div className="her-row">
        <a className={`her-btn primary${canExport ? '' : ' disabled'}`} aria-disabled={!canExport} href={canExport ? href : undefined} download={`${form.name || 'her'}.zip`}>{t('导出（zip）', 'Export (zip)')}</a>
        <span className={canExport ? 'her-faint' : 'her-warn'} role="status">{warning || (community ? t('请核对原作的许可范围。提示词须单独勾选。', 'Please check the scope of the original work’s license. Prompts must be selected separately.') : t('可以在 ZIP 中添加封面 cover.png。', 'You can add a cover.png to the ZIP.'))}</span>
      </div>
    </section>
  )
}
