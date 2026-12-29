/**
 * 形象工坊 (docs/形象工坊与多场景.md §4): make a look of your own. Pick who
 * she is on a character card, the scenes she lives in and the clips she
 * needs; the brain writes a folder with every prompt (and a clip list, as a
 * task file for MiniMax Code or a JSON list for ComfyUI). Once pictures and clips are in, frame each scene's photo
 * on the body and import the whole look.
 */

import { useCallback, useEffect, useState, type ReactNode } from 'react'
import {
  AVATAR_CLIP_PROMPT, avatarPrompt, CARD_CHOICES, CARD_LABELS, clipPrompt, customClip, describe, DESK_DIR, GENERATORS, generatorInfo, MANUAL_LABEL, newScene, POSE_WORDS, referencePrompt, sceneDir, scenePhotoPrompt,
  type CharacterCard, type ClipPlan, type Generator, type LookProject, type Pose, type ProjectScene, type WorkshopCard,
} from '../core/workshop.ts'
import type { ProjectStatus } from '../dsh/workshop.ts'
import { desktopHere, herApi, type StateView } from './api.ts'
import type { Apply } from './parts.tsx'
import { Fold, useFolds } from './fold.tsx'
import { FrameScene } from './FrameScene.tsx'
import { projectFileUrl, ProjectUpload } from './ProjectUpload.tsx'
import { useT } from './i18n.tsx'

type Item = { project: LookProject; status: ProjectStatus }
type Translate = (zh: string, en: string) => string

const OWN = '__own__'
const NEEDS_DESKTOP: readonly [string, string] = ['要选文件夹的窗口，现在只有桌面身体能弹出来', 'Only the desktop app can open a folder-picker window right now']

const copy = (text: string) => void navigator.clipboard?.writeText(text)

const GENERATOR_LABEL_EN: Record<keyof typeof GENERATORS, string> = {
  minimax: 'MiniMax Code (give it the task file to generate and download automatically)',
  comfyui: 'ComfyUI (local, image-to-video workflows such as Wan 2.2)',
  jimeng: 'Jimeng (web / app)',
  kling: 'Kling (web / app)',
  hailuo: 'Hailuo AI (MiniMax web version)',
  wanx: 'Wanxiang (web / Alibaba Cloud Model Studio)',
  vidu: 'Vidu (web)',
}

const GENERATOR_SETTINGS_EN: Record<keyof typeof GENERATORS, string> = {
  minimax: 'MiniMax-Hailuo-2.3 image-to-video, 1080P, 6 seconds.',
  comfyui: 'Image-to-video workflow (such as Wan 2.2 I2V), with the same aspect ratio as the first frame, a short edge of at least 720, and a duration of about 5 seconds (81 frames at 16 fps). Put the negative prompt in the negative node and use the same parameters for every clip.',
  jimeng: 'Image-to-video, 1080P, 5 seconds.',
  kling: 'Image-to-video, 1080P, 5 seconds.',
  hailuo: 'Image-to-video, 1080P, 6 seconds.',
  wanx: 'Image-to-video, 1080P, 5 seconds.',
  vidu: 'Image-to-video, 1080P, 4–5 seconds.',
}

const CARD_LABEL_EN: Record<keyof CharacterCard, string> = {
  gender: 'Gender', age: 'Age', skin: 'Skin tone', hairStyle: 'Hairstyle', hairColor: 'Hair color', build: 'Build',
  outfit: 'Outfit', accessories: 'Accessories', style: 'Art style', extra: 'Other features', sentence: 'Character description',
}

const CARD_CHOICE_EN: Record<string, string> = {
  女: 'Female', 男: 'Male',
  二十出头: 'Early twenties', 二十多岁: 'Twenties', 三十岁左右: 'Around thirty', 三十多岁: 'Thirties',
  白皙: 'Fair', 自然肤色: 'Natural', 小麦色: 'Tan', 深色: 'Deep',
  长直发: 'Long straight hair', 长卷发: 'Long curly hair', 中长发: 'Medium-length hair', 短发: 'Short hair', 马尾: 'Ponytail', 丸子头: 'Bun',
  黑色: 'Black', 深棕色: 'Dark brown', 栗色: 'Chestnut', 金色: 'Blonde', 银白色: 'Silver-white',
  纤细: 'Slim', 匀称: 'Balanced', 健美: 'Athletic', 丰满: 'Curvy',
  家居服: 'Loungewear', 衬衫连衣裙: 'Shirt dress', 卫衣和牛仔裤: 'Hoodie and jeans', 吊带和短裙: 'Camisole and short skirt', 西装套装: 'Suit', 针织衫和长裙: 'Knit top and long skirt', 汉服: 'Hanfu',
  无: 'None', 细框眼镜: 'Thin-framed glasses', 发卡: 'Hair clip', 耳环: 'Earrings', 项链: 'Necklace',
  写实照片: 'Photorealistic', 日系动漫: 'Japanese anime', '3D 卡通': '3D cartoon',
}

const POSE_EN: Record<Pose, string> = { stand: 'Standing', sit: 'Sitting', lie: 'Lying down' }

const EXAMPLE_LABEL_EN: Record<string, string> = {
  '做好的她（角色卡这样填出来的样子）': 'The finished character (made with a character card like this)',
  '参考图：纯色背景、全身、正面站立': 'Reference image: solid background, full body, standing front-facing',
  '桌宠片段（绿幕原片）': 'Desktop pet clip (original green-screen footage)',
  '抠好后浮在桌面上': 'Floating on the desktop after background removal',
  '场景的全屏照片': 'Full-screen scene photo',
  '框好的人物区（crop.png）': 'Framed character region (crop.png)',
  '场景片段': 'Scene clip',
  '导入后桌面上的样子': 'How she looks on the desktop after import',
}

function generatorSettings(project: Pick<LookProject, 'generator' | 'custom'>, t: Translate): string {
  const info = generatorInfo(project)
  if (project.generator !== 'manual' && project.generator in GENERATORS) return t(info.settings, GENERATOR_SETTINGS_EN[project.generator as keyof typeof GENERATORS])
  if (project.custom?.settings.trim()) return info.settings
  return t(info.settings, 'Image-to-video, same aspect ratio as the first frame, 1080P, 5–6 seconds, using the same settings for every clip.')
}

function generatorHow(project: Pick<LookProject, 'generator' | 'custom'>, t: Translate): string {
  const info = generatorInfo(project)
  const web = (tool: string) => `In ${tool}, generate one clip at a time: upload the first frame and paste the prompt. If there is a "Negative prompt" field, paste the negative prompt too; if there is a "Last frame" field, use the first-frame image there as well. Download each clip and save it under the listed file name in the corresponding folder. Every clip is listed in "生成清单.md".`
  let en: string
  switch (project.generator) {
    case 'minimax': en = 'In MiniMax Code, say: "按 <项目文件夹>/MiniMax生成任务.md 生成". It will generate, download, and save each clip.'; break
    case 'comfyui': en = 'Run each clip with your image-to-video workflow, or use a script to read "ComfyUI生成清单.json" (the first frame, prompt, negative prompt, and save path for every clip) and run them in batches. Save the outputs under the file names in the list.'; break
    case 'jimeng': en = web('Jimeng'); break
    case 'kling': en = web('Kling'); break
    case 'hailuo': en = web('Hailuo AI'); break
    case 'wanx': en = web('Wanxiang'); break
    case 'vidu': en = web('Vidu'); break
    default: en = web(info.name)
  }
  return t(info.how, en)
}

function partName(name: string, t: Translate): string {
  return name === DESK_DIR ? t('桌宠', 'Desktop pet') : name
}

export function Workshop({ state, apply, active }: { state: StateView; apply: Apply; active: boolean }) {
  const t = useT()
  const [items, setItems] = useState<Item[]>([])
  const [open, setOpen] = useState<string>()
  const [draft, setDraft] = useState<LookProject>()
  const [dirty, setDirty] = useState(false)
  const [newName, setNewName] = useState('')
  const [note, setNote] = useState<{ kind: 'ok' | 'error'; text: string }>()
  /** The scene being framed in the page. */
  const [framing, setFraming] = useState<string>()

  const reload = useCallback(async () => {
    const result = await herApi.workshopList()
    if (result.ok) setItems(result.projects)
  }, [])
  // Pictures and clips arrive in the folder while the page is open.
  useEffect(() => {
    if (!active) return
    void reload()
    const timer = setInterval(() => void reload(), 4000)
    return () => clearInterval(timer)
  }, [active, reload])

  const status = items.find(i => i.project.id === open)?.status
  const choose = (item: Item) => {
    setOpen(item.project.id)
    setDraft(structuredClone(item.project))
    setDirty(false)
    setNote(undefined)
  }
  const edit = (change: (p: LookProject) => void) => {
    setDraft(current => {
      if (current === undefined) return current
      const next = structuredClone(current)
      change(next)
      return next
    })
    setDirty(true)
  }
  const report = (result: { ok: true } | { ok: false; message: string }, done: string) => {
    setNote(result.ok ? { kind: 'ok', text: done } : { kind: 'error', text: result.message })
    return result.ok
  }

  const create = async () => {
    const result = await herApi.workshopNew(newName.trim())
    if (report(result, t('建好了，文件夹在「文稿 / dsh-her 素材」里', 'Created. The folder is in "文稿 / dsh-her 素材".')) && result.ok) {
      setNewName('')
      await reload()
      choose(result)
    }
  }
  const save = async () => {
    if (draft === undefined) return false
    const result = await herApi.workshopSave(draft)
    if (!report(result, t('已保存：提示词都写进文件夹了。她要换上这个形象，还要在第 5 步点"导入这个形象"', 'Saved: all prompts have been written to the folder. To put on this look, she still needs you to click "Import this look" in step 5.'))) return false
    setDirty(false)
    await reload()
    return true
  }
  const frame = async (scene: ProjectScene) => {
    if (dirty && !(await save())) return
    setFraming(scene.id)
  }
  const makeAvatar = async () => {
    report(await herApi.workshopAvatar(draft!.id), t('头像处理好了', 'Avatar processed'))
    await reload()
  }
  const makeAvatarClip = async () => {
    setNote({ kind: 'ok', text: t('正在处理头像视频，大约半分钟…', 'Processing the avatar video; this takes about half a minute…') })
    report(await herApi.workshopAvatarClip(draft!.id), t('会动的头像处理好了', 'Animated avatar processed'))
    await reload()
  }
  const frameWhole = async (scene: ProjectScene) => {
    if (dirty && !(await save())) return
    const info = await herApi.workshopFrameInfo(draft!.id, scene.id)
    if (!report(info, '') || !info.ok) return
    report(await herApi.workshopFrameSave(draft!.id, scene.id, { x: 0, y: 0, width: info.width, height: info.height }), t(`「${scene.name}」用整张画面：视频盖满照片，不用框了`, `"${scene.name}" now uses the whole image: the video covers the photo, with no framing needed`))
    await reload()
  }
  const assignClip = async (folder: string, file: string, clip: string) => {
    if (dirty && !(await save())) return
    const result = await herApi.workshopAssignClip(draft!.id, folder, file, clip)
    if (report(result, t(`${file} 现在是 ${clip}`, `${file} is now ${clip}`)) && result.ok) {
      setDraft(structuredClone(result.project))
      setDirty(false)
    }
    await reload()
  }
  const removeStray = async (folder: string, file: string) => {
    report(await herApi.workshopRemoveStray(draft!.id, folder, file), t(`已删掉 ${file}`, `Deleted ${file}`))
    await reload()
  }
  const importLook = async () => {
    if (dirty && !(await save())) return
    if (await apply(herApi.workshopImport(draft!.id))) setNote({ kind: 'ok', text: t('开始导入，进度在下面', 'Import started; progress is shown below') })
  }

  // Cards fold; "保存这一步" saves, folds the card and opens the next.
  const [unfolded, toggle] = useFolds<WorkshopCard>(FOLDS_KEY, Object.fromEntries(CARDS.map(c => [c, true])) as Record<WorkshopCard, boolean>)
  const saveStep = async (card: WorkshopCard) => {
    if (dirty && !(await save())) return
    const at = CARDS.indexOf(card)
    toggle(card, false)
    if (at + 1 < CARDS.length) toggle(CARDS[at + 1]!, true)
    if (!dirty) setNote({ kind: 'ok', text: t('这一步已经保存过了', 'This step has already been saved') })
  }

  const [examples, setExamples] = useState<Example[]>([])
  useEffect(() => {
    if (active) void herApi.workshopExamples().then(r => { if (r.ok) setExamples(r.examples) })
  }, [active])

  const [withMedia, setWithMedia] = useState(false)
  const exportProject = async () => {
    if (dirty && !(await save())) return
    setNote({ kind: 'ok', text: t('在桌面上弹出的窗口里选一个文件夹…', 'Choose a folder in the window that opens on the desktop…') })
    const result = await herApi.workshopExport(draft!.id, withMedia)
    if (!result.ok) report(result, '')
    else if ('cancelled' in result) setNote(undefined)
    else setNote({ kind: 'ok', text: t(`已导出 ${result.files} 个文件到 ${result.dir}`, `Exported ${result.files} files to ${result.dir}`) })
  }
  const importProject = async () => {
    setNote({ kind: 'ok', text: t('在桌面上弹出的窗口里选一个形象项目的文件夹（或里面的 形象.json）…', 'In the window that opens on the desktop, choose a look project folder (or the 形象.json inside it)…') })
    const result = await herApi.workshopImportProject()
    if (!result.ok) report(result, '')
    else if ('cancelled' in result) setNote(undefined)
    else {
      await reload()
      choose(result)
      setNote({ kind: 'ok', text: t(`已导入「${result.project.name}」，放在 ${result.status.dir}`, `Imported "${result.project.name}" into ${result.status.dir}`) })
    }
  }

  const screen = state.body.screens?.[0]
  const screenPx = screen === undefined ? undefined : { width: Math.round(screen.w * screen.scale), height: Math.round(screen.h * screen.scale) }
  const desk = status?.parts.find(p => p.folder === DESK_DIR)
  const lookId = draft === undefined ? '' : `look:${draft.id}`
  const imported = state.body.packs.some(p => p.packId === lookId)
  const inUse = imported && state.body.activePack === lookId
  const fold = (card: WorkshopCard, title: string, summary: string, done: boolean, body: ReactNode, saveLabel: string | null = t('保存这一步', 'Save this step')) => (
    <Fold title={title} summary={summary} summaryClass={done ? 'her-ok' : 'her-muted'} open={unfolded[card]} onToggle={() => toggle(card)}>
      {body}
      <ExampleStrip examples={examples.filter(e => e.card === card)} />
      {saveLabel !== null && (
        <div className="her-row">
          <button className="her-btn primary" onClick={() => void saveStep(card)}>{saveLabel}</button>
          {dirty && <span className="her-warn">{t('有改动还没保存', 'You have unsaved changes')}</span>}
        </div>
      )}
    </Fold>
  )

  return (
    <>
      <div className="her-card">
        <h2>{t('我的形象项目', 'My look projects')}</h2>
        <p className="her-muted">{t('给新形象起个名字，再选外观和场景。工坊会把图片和视频的提示词写到「文稿 / dsh-her 素材」的项目文件夹。作品做好后，放回文件夹就能导入。', 'Name a new look, then choose its appearance and scenes. The Workshop writes every picture and video prompt into a project folder under "文稿 / dsh-her 素材". Once the work is done, put the files back in the folder and import.')}</p>
        <div className="her-grid">
          {items.map(item => (
            <button key={item.project.id} className={`her-choice ${item.project.id === open ? 'on' : ''}`} onClick={() => choose(item)}>
              {item.project.name}
              <small>{progressText(item.status, t)}</small>
            </button>
          ))}
        </div>
        <div className="her-row">
          <input className="her-input" aria-label={t('新形象的名字', 'Name for the new look')} style={{ flex: 1, minWidth: 160 }} value={newName} placeholder={t('新形象的名字', 'Name for the new look')} onChange={e => setNewName(e.target.value)} />
          <button className="her-btn primary" disabled={newName.trim() === ''} onClick={() => void create()}>{t('新建形象', 'New look')}</button>
          <button className="her-btn" disabled={!desktopHere(state.body)} title={desktopHere(state.body) ? undefined : t(...NEEDS_DESKTOP)} onClick={() => void importProject()}>{t('导入已有项目…', 'Import existing project…')}</button>
        </div>
        {draft !== undefined && (
          <div className="her-row">
            <button className="her-btn" disabled={!desktopHere(state.body)} title={desktopHere(state.body) ? undefined : t(...NEEDS_DESKTOP)} onClick={() => void exportProject()}>{t(`把「${draft.name}」导出到文件夹…`, `Export "${draft.name}" to a folder…`)}</button>
            <label><input type="checkbox" checked={withMedia} onChange={e => setWithMedia(e.target.checked)} /> {t('连同图片和视频', 'Include pictures and videos')}</label>
            <span className="her-muted">{t('不勾只导出设置（形象.json 和所有提示词），很小；导出的文件夹在别的电脑上用"导入已有项目"打开。', 'If unchecked, only settings (形象.json and all prompts) are exported, so the file is small. Open the exported folder on another computer with "Import existing project".')}</span>
            <span className="her-grow" />
            <button className="her-btn" disabled={inUse} title={inUse ? t('她正在用这个形象：先在「形象」里换一个', 'She is using this look: switch to another one under "Looks" first') : undefined} onClick={() => {
              if (!window.confirm(t(`移走项目「${draft.name}」？\n它的文件夹会放进「文稿 / dsh-her 素材 / .removed」，不会直接删掉。${imported ? '\n已经导入的形象还在，要移走请到「形象」里。' : ''}`, `Move project "${draft.name}"?\nIts folder will be moved to "文稿 / dsh-her 素材 / .removed" rather than deleted.${imported ? '\nThe imported look will remain; remove it under "Looks".' : ''}`))) return
              void herApi.workshopRemove(draft.id).then(async r => {
                if (!r.ok) return setNote({ kind: 'error', text: r.message })
                setOpen(undefined)
                await reload()
                setNote({ kind: 'ok', text: t(`移走了「${r.name}」`, `Moved "${r.name}"`) })
              })
            }}>{t('移走这个项目', 'Move this project away')}</button>
          </div>
        )}
        {draft === undefined && note !== undefined && <p className={note.kind === 'error' ? 'her-danger' : 'her-ok'}>{note.text}</p>}
      </div>

      {draft !== undefined && status !== undefined && (
        <>
          {fold('look', t('1. 她长什么样', '1. What she looks like'), describe(draft.card), true, <>
            <div className="her-row">
              <div style={{ flex: 1, minWidth: 160 }}>
                <label className="her-label">{t('形象名字', 'Look name')}</label>
                <input className="her-input" value={draft.name} onChange={e => edit(p => { p.name = e.target.value })} />
              </div>
              <div style={{ flex: 1, minWidth: 160 }}>
                <label className="her-label">{t('用什么生成视频', 'Video generator')}</label>
                <select className="her-select" value={draft.generator} onChange={e => edit(p => {
                  p.generator = e.target.value as Generator
                  if (p.generator === 'manual') p.custom ??= { name: '', settings: '', prefix: '' }
                })}>
                  {(Object.keys(GENERATORS) as Array<keyof typeof GENERATORS>).map(id => <option key={id} value={id}>{t(GENERATORS[id].label, GENERATOR_LABEL_EN[id])}</option>)}
                  <option value="manual">{t(MANUAL_LABEL, 'Manual entry (another tool; enter its name and settings yourself)')}</option>
                </select>
              </div>
            </div>
            {draft.generator === 'manual' && draft.custom !== undefined && (
              <div className="her-row">
                <div style={{ flex: 1, minWidth: 140 }}>
                  <label className="her-label">{t('工具名字', 'Tool name')}</label>
                  <input className="her-input" value={draft.custom.name} placeholder={t('比如 Runway、PixVerse、自己的工作流', 'For example: Runway, PixVerse, or your own workflow')} onChange={e => edit(p => { p.custom!.name = e.target.value })} />
                </div>
                <div style={{ flex: 2, minWidth: 220 }}>
                  <label className="her-label">{t('统一设置（写进每个提示词文件的开头）', 'Shared settings (written at the start of every prompt file)')}</label>
                  <input className="her-input" value={draft.custom.settings} placeholder={generatorSettings({ generator: 'manual' }, t)} onChange={e => edit(p => { p.custom!.settings = e.target.value })} />
                </div>
                <div style={{ flex: '1 1 100%' }}>
                  <label className="her-label">{t('每段提示词前面加（可以不填；比如 LoRA 触发词、画风词）', 'Add before every prompt (optional; for example, LoRA trigger words or style words)')}</label>
                  <input className="her-input" value={draft.custom.prefix} onChange={e => edit(p => { p.custom!.prefix = e.target.value })} />
                </div>
              </div>
            )}
            <p className="her-muted">{t('统一设置：', 'Shared settings: ')}{generatorSettings(draft, t)}</p>
            <CardEditor card={draft.card} onChange={card => edit(p => { p.card = card })} />
            <label className="her-label">{t('角色描述（每张图、每段视频都用这一句，她才是同一个人；可以直接改）', 'Character description (used in every picture and video so she remains the same person; you can edit it directly)')}</label>
            <textarea className="her-textarea" style={{ minHeight: 60 }} value={draft.card.sentence} placeholder={describe({ ...draft.card, sentence: '' })} onChange={e => edit(p => { p.card.sentence = e.target.value })} />
          </>)}

          {fold('reference', t('2. 参考图（她的"身份证"）', '2. Reference image (her "identity card")'), status.reference ? t('✓ 已有 参考图.png', '✓ 参考图.png ready') : t('还没有 参考图.png', 'No 参考图.png yet'), status.reference, <>
            <p>{status.reference ? <span className="her-ok">{t('✓ 已有 参考图.png', '✓ 参考图.png ready')}</span> : <span className="her-warn">{t('还没有 参考图.png', 'No 参考图.png yet')}</span>}{t('：纯色背景、全身、正面站立。用文生图工具按下面的提示词生成，存成「参考图.png」放进项目文件夹。之后每个场景的照片都要用它当参考图。', ': Solid background, full body, standing front-facing. Generate it with a text-to-image tool using the prompt below, save it as "参考图.png", and put it in the project folder. Use it as the reference for every scene photo later.')}</p>
            <PromptBox text={referencePrompt(draft)} />
            <div className="her-row">
              <ProjectUpload projectId={draft.id} named="参考图" accept="image/png,image/jpeg" label={t('上传参考图…', 'Upload reference image…')} onDone={() => void reload()} />
              {status.reference && <a className="her-btn link" href={projectFileUrl(draft.id, '参考图.png')} download>{t('下载参考图（生成片段要用）', 'Download reference image (needed to generate clips)')}</a>}
            </div>
          </>)}

          {fold('avatar', t('头像（可选）', 'Avatar (optional)'), status.avatarClip ? t('✓ 已有，会动', '✓ Ready, animated') : status.avatar ? t('✓ 已有', '✓ Ready') : status.avatarSource ? t('上传了，还没处理', 'Uploaded, not processed yet') : t('还没有', 'None yet'), status.avatar, <>
            <p>{t('她扒在 dsh 对话框上的小图，点它可以和她说话。没有头像时显示一个"她"字。', 'This small picture of her sits on the dsh chat box; click it to talk to her. Without an avatar, the character "她" is shown instead.')}</p>
            <p className="her-muted">{t('用文生图工具，把她的头像放进"参考图 / 保持人物一致"，粘贴下面的提示词。参考图穿得少可能被拒绝，裁到只剩头再传。生成好不用改图，绿幕和桌子会自动去掉。', 'In a text-to-image tool, place her headshot in "Reference image / Keep character consistent" and paste the prompt below. A revealing reference image may be rejected, so crop it to just her head before uploading. No editing is needed after generation; the green screen and table are removed automatically.')}</p>
            <PromptBox text={avatarPrompt(draft)} />
            <div className="her-row">
              <ProjectUpload projectId={draft.id} named="头像原图" accept="image/png,image/jpeg,image/webp" label={status.avatarSource ? t('换一张…', 'Choose another…') : t('上传头像图…', 'Upload avatar image…')} onDone={() => void makeAvatar()} />
              {status.avatar && <img src={projectFileUrl(draft.id, '头像.png')} alt={t('头像', 'Avatar')} style={{ height: 72, background: 'rgba(127,127,127,.25)', borderRadius: 8 }} />}
            </div>
            <p className="her-muted">{t('想让她动起来：用这张头像图（绿幕、带桌子的原图）当首帧，生成一段 5–10 秒的视频。手不要动，否则和对话框的接缝会跳。上传后自动做成循环。', 'To animate her: use this avatar image (the original with the green screen and table) as the first frame and generate a 5–10 second video. Keep her hands still, or the join with the chat box will jump. The upload is automatically made into a loop.')}</p>
            <PromptBox text={AVATAR_CLIP_PROMPT} />
            <div className="her-row">
              <ProjectUpload projectId={draft.id} named="头像原视频" accept="video/*,.mp4,.webm,.mov" label={status.avatarClip ? t('换一段视频…', 'Choose another video…') : t('上传头像视频…', 'Upload avatar video…')} onDone={() => void makeAvatarClip()} />
              {status.avatarClip && <span className="her-ok">{t('✓ 已有会动的头像', '✓ Animated avatar ready')}</span>}
            </div>
          </>)}

          {fold('desk', t('3. 桌宠（浮在最上层时的她）', '3. Desktop pet (when she floats above everything)'), !draft.desk.on ? t('不要桌宠', 'No desktop pet') : desk === undefined ? t('还没保存', 'Not saved yet') : t(`${desk.made}/${desk.planned} 段${desk.enough ? '，够导入了' : ''}`, `${desk.made}/${desk.planned} clips${desk.enough ? ', ready to import' : ''}`), !draft.desk.on || desk?.enough === true, <>
            <label><input type="checkbox" checked={draft.desk.on} onChange={e => edit(p => { p.desk.on = e.target.checked })} /> {t('要桌宠：绿幕全身视频，导入时抠掉背景，她浮在所有窗口上面', 'Enable desktop pet: full-body green-screen videos, with the background removed on import so she floats above all windows')}</label>
            {draft.desk.on && (
              <>
                <PartStatusLine status={desk} />
                <p className="her-muted">{t('首帧用「参考图.png」，生成竖版 9:16、1080P、5–6 秒。', 'Use "参考图.png" as the first frame; generate portrait 9:16, 1080P, 5–6 second clips.')}</p>
                <div className="her-row">
                  <ProjectUpload projectId={draft.id} folder={DESK_DIR} accept="video/*,.mp4,.webm,.mov" label={t('上传片段…', 'Upload clips…')} onDone={() => void reload()} />
                  <span className="her-muted">{t('一次传多个时，文件名对不上清单的会问你是哪一段；也可以在下面每一段旁边单独上传。', 'When uploading several at once, you will be asked to identify any files whose names do not match the list. You can also upload each clip separately below.')}</span>
                </div>
                <StrayClips part={desk} clips={draft.desk.clips} onAssign={(file, clip) => void assignClip(DESK_DIR, file, clip)} onRemove={file => void removeStray(DESK_DIR, file)} />
                <ClipList project={draft} kind="desk" clips={draft.desk.clips} pose="stand" folder={DESK_DIR} have={desk?.have ?? []} onUploaded={() => void reload()} onChange={clips => edit(p => { p.desk.clips = clips })} />
              </>
            )}
          </>)}

          {fold('scene', t('4. 场景（住在壁纸里、普通窗口时的她）', '4. Scenes (when she lives in the wallpaper or a normal window)'), draft.scenes.length === 0 ? t('还没有场景', 'No scenes yet') : draft.scenes.map(sc => {
            const part = status.parts.find(p => p.folder === sceneDir(sc))
            return `${sc.name} ${part === undefined ? t('未保存', 'Not saved') : `${part.made}/${part.planned}${part.framed === true ? '' : part.photo === true ? t('·未框', ' · not framed') : t('·缺照片', ' · photo missing')}`}`
          }).join(' · '), draft.scenes.length > 0 && draft.scenes.every(sc => { const part = status.parts.find(p => p.folder === sceneDir(sc)); return part?.enough === true && part.framed === true }), <>
            <p className="her-muted">{t('每个场景是一张全屏照片，她在照片里的一块地方动。自动换场景按下面的时间和"你在不在"来选。', 'Each scene is a full-screen photo with her moving in one area. Automatic scene switching uses the times and your presence settings below.')}{screenPx === undefined ? '' : t(`你的屏幕是 ${screenPx.width}×${screenPx.height}，照片就做这么大。`, `Your screen is ${screenPx.width}×${screenPx.height}; make the photo that size.`)}</p>
            {draft.scenes.map((scene, i) => (
              <SceneEditor
                key={scene.id} project={draft} scene={scene} isDefault={(draft.default ?? draft.scenes[0]?.id) === scene.id}
                status={status.parts.find(p => p.folder === sceneDir(scene))} screen={screenPx}
                onChange={change => edit(p => { change(p.scenes[i]!) })}
                onDefault={() => edit(p => { p.default = scene.id })}
                onRemove={() => edit(p => { p.scenes.splice(i, 1) })}
                onFrame={() => void frame(scene)} onFrameWhole={() => void frameWhole(scene)}
                onAssign={(file, clip) => void assignClip(sceneDir(scene), file, clip)} onRemoveStray={file => void removeStray(sceneDir(scene), file)}
                framing={framing === scene.id} onFramed={() => { setFraming(undefined); void reload() }} onUploaded={() => void reload()}
              />
            ))}
            <button className="her-btn" onClick={() => edit(p => { p.scenes.push(newScene(`s${Date.now().toString(36)}`, `场景${p.scenes.length + 1}`)) })}>{t('加一个场景', 'Add a scene')}</button>
          </>)}

          {fold('import', t('5. 生成、导入', '5. Generate and import'), importSummary(status, state.import.state === 'running', imported, inUse, t), imported, <>
            <ol className="her-muted" style={{ margin: '4px 0', paddingLeft: 18 }}>
              <li>{t('每一步填完点"保存这一步"：提示词写进项目文件夹，所有片段列在「生成清单.md」', 'After completing each step, click "Save this step". Prompts are written to the project folder, and every clip is listed in "生成清单.md"')}{draft.generator === 'minimax' ? t('，还有给 MiniMax Code 的「MiniMax生成任务.md」', ', with "MiniMax生成任务.md" for MiniMax Code') : draft.generator === 'comfyui' ? t('，还有给脚本用的「ComfyUI生成清单.json」', ', with "ComfyUI生成清单.json" for scripts') : ''}{t('。', '.')}</li>
              <li>{generatorHow(draft, t)}</li>
              <li>{t('场景的照片放好后点"框人物区"（视频是全屏的就点"用整张画面"）；然后"导入这个形象"，她才会换上。每部分最少一段待机就能导入；没有说话片段时，她说话嘴不会动。其他的以后补，再导入一次就会更新。', 'After adding a scene photo, click "Frame character region" (or "Use whole image" for a full-screen video), then "Import this look" so she can put it on. Each part needs at least one idle clip before it can be imported. Without a speaking clip, her mouth will not move when she talks. Add the rest later and import again to update her.')}</li>
            </ol>
            <div className="her-row">
              {desktopHere(state.body)
                ? <button className="her-btn" onClick={() => void herApi.workshopOpen(draft.id).then(r => report(r, t('已打开文件夹', 'Folder opened')))}>{t('打开文件夹', 'Open folder')}</button>
                : <span className="her-muted">{t('项目在 dsh 所在电脑的 ', 'Project on the computer running dsh: ')}{status.dir}</span>}
              <button className="her-btn primary" disabled={!status.importable || state.import.state === 'running'} onClick={() => void importLook()}>{imported ? t('再导入一次（更新她）', 'Import again (update her)') : t('导入这个形象', 'Import this look')}</button>
              {inUse && <span className="her-ok">{t('✓ 她正在用这个形象', '✓ She is using this look')}</span>}
              {imported && !inUse && <span className="her-muted">{t('已导入，在上面的「外形」里可以换上。', 'Imported. You can put it on under "Appearance" above.')}</span>}
            </div>
            <ImportChecklist status={status} />
            <ImportProgress state={state} />
          </>, null)}
          {note !== undefined && <p className={`her-card ${note.kind === 'error' ? 'her-danger' : 'her-ok'}`} style={{ position: 'sticky', bottom: 8, zIndex: 1 }}>{note.text}</p>}
        </>
      )}
    </>
  )
}

const CARDS: readonly WorkshopCard[] = ['look', 'reference', 'avatar', 'desk', 'scene', 'import']
const FOLDS_KEY = 'dsh-her.workshop.open'

type Example = { card: WorkshopCard; file: string; label: string; ready: boolean }

/** A card's examples: the picture or clip once it is in examples/workshop/, else a placeholder naming the file. */
function ExampleStrip({ examples }: { examples: Example[] }) {
  const t = useT()
  if (examples.length === 0) return null
  const src = (file: string) => new URL(`/api/dsh-her/example?f=${encodeURIComponent(file)}`, document.baseURI).href
  return (
    <div className="her-examples">
      <span className="her-label">{t('示例', 'Examples')}</span>
      <div className="her-example-row">
        {examples.map(e => (
          <figure key={e.file} className="her-example">
            {!e.ready
              ? <div className="her-example-empty">{t('示例待放', 'Example to be added')}<br /><code>examples/workshop/{e.file}</code></div>
              : e.file.endsWith('.mp4')
                ? <video src={src(e.file)} muted loop playsInline onMouseEnter={ev => void ev.currentTarget.play()} onMouseLeave={ev => ev.currentTarget.pause()} />
                : <img src={src(e.file)} alt={t(e.label, EXAMPLE_LABEL_EN[e.label] ?? e.label)} />}
            <figcaption>{t(e.label, EXAMPLE_LABEL_EN[e.label] ?? e.label)}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  )
}

function progressText(status: ProjectStatus, t: Translate): string {
  if (status.parts.length === 0) return t('还没开始', 'Not started yet')
  return status.parts.map(p => `${partName(p.name, t)} ${p.made}/${p.planned}${p.framed === false ? (p.photo === true ? t('·未框', ' · not framed') : t('·缺照片', ' · photo missing')) : ''}`).join(' · ')
}

/** What a part still needs before it can be imported. */
function partMissing(status: ProjectStatus, part: ProjectStatus['parts'][number], t: Translate): string[] {
  return [
    ...(part.folder === DESK_DIR && !status.reference ? [t('参考图', 'Reference image')] : []),
    ...(part.photo === false ? [t('照片 plate.png', 'Photo plate.png')] : []),
    ...(part.photo === true && part.framed === false ? [t('框人物区（或者"用整张画面"）', 'Frame character region (or "Use whole image")')] : []),
    ...(part.enough ? [] : [t('一段待机片段', 'One idle clip')]),
  ]
}

/** The import card, folded: has she got this look yet, and if not, what would come along. */
function importSummary(status: ProjectStatus, running: boolean, imported: boolean, inUse: boolean, t: Translate): string {
  if (running) return t('正在导入…', 'Importing…')
  if (inUse) return t('✓ 已导入，她正在用这个形象', '✓ Imported; she is using this look')
  if (imported) return t('已导入', 'Imported')
  const ready = status.parts.filter(part => partMissing(status, part, t).length === 0).map(part => partName(part.name, t))
  return ready.length === 0 ? t('还差素材，点开看缺什么', 'More assets needed; open to see what is missing') : t(`还没导入：点开，点"导入这个形象"（会导入 ${ready.join('、')}）`, `Not imported yet: open this step and click "Import this look" (will import ${ready.join(', ')})`)
}

/** Each part: what importing it still needs, or that it will come along. */
function ImportChecklist({ status }: { status: ProjectStatus }) {
  const t = useT()
  const lines = status.parts.map(part => {
    const missing = partMissing(status, part, t)
    const talks = part.have.some(file => /_talk_\d+$/.test(file))
    const name = partName(part.name, t)
    return missing.length > 0
      ? <li key={part.folder} className="her-warn">{t(`${part.name}：这次不会导入，还差${missing.join('、')}`, `${name}: Will not be imported this time; still needs ${missing.join(', ')}`)}{part.strays.length > 0 ? t(`（有 ${part.strays.length} 个视频还没说是哪一段）`, ` (${part.strays.length} videos have not been matched to clips)`) : ''}</li>
      : <li key={part.folder} className="her-ok">{t(`${part.name}：可以导入`, `${name}: Ready to import`)}{talks ? '' : t('（没有说话片段，她说话时嘴不会动）', ' (no speaking clip; her mouth will not move when she talks)')}</li>
  })
  return <ul className="her-report">{lines}</ul>
}

/** Videos whose names match no clip: which clip is each? */
function StrayClips({ part, clips, onAssign, onRemove }: { part: ProjectStatus['parts'][number] | undefined; clips: ClipPlan[]; onAssign: (file: string, clip: string) => void; onRemove: (file: string) => void }) {
  const t = useT()
  if (part === undefined || part.strays.length === 0) return null
  const free = clips.filter(clip => !part.have.includes(clip.file))
  return (
    <div className="her-scenes">
      <p className="her-warn">{t('这些视频的文件名和清单对不上，还没算进去。选一下每个是哪一段：', 'These video file names do not match the list, so they have not been counted. Identify each clip:')}</p>
      {part.strays.map(file => <StrayRow key={file} file={file} free={free} onAssign={clip => onAssign(file, clip)} onRemove={() => onRemove(file)} />)}
    </div>
  )
}

function StrayRow({ file, free, onAssign, onRemove }: { file: string; free: ClipPlan[]; onAssign: (clip: string) => void; onRemove: () => void }) {
  const t = useT()
  const [clip, setClip] = useState('')
  const [sure, setSure] = useState(false)
  const chosen = free.some(c => c.file === clip) ? clip : free[0]?.file ?? ''
  return (
    <div className="her-row" style={{ margin: '3px 0' }}>
      <span style={{ flex: 1, minWidth: 180, wordBreak: 'break-all' }}>{file}</span>
      <select className="her-select" style={{ width: 200 }} value={chosen} onChange={e => setClip(e.target.value)}>
        {free.map(c => <option key={c.file} value={c.file}>{clipLabel(c, t)}</option>)}
      </select>
      <button className="her-btn small primary" disabled={chosen === ''} onClick={() => onAssign(chosen)}>{t('就是这一段', 'This is the clip')}</button>
      {sure
        ? <button className="her-btn small" onClick={onRemove}>{t('确定删掉', 'Confirm deletion')}</button>
        : <button className="her-btn small" onClick={() => setSure(true)}>{t('不用了', 'Not needed')}</button>}
    </div>
  )
}

const ROLE_WORDS: Record<string, readonly [string, string]> = { idle: ['待机', 'Idle'], talk: ['说话', 'Speaking'], listen: ['倾听', 'Listening'], think: ['思考', 'Thinking'], happy: ['开心', 'Happy'], shy: ['害羞', 'Shy'], wave: ['挥手', 'Waving'], touched: ['被戳', 'Poked'], sleepy: ['犯困', 'Sleepy'] }

/** "待机 1（stand_idle_01）" */
function clipLabel(clip: ClipPlan, t: Translate): string {
  const match = /_([a-z]+)_(\d+)$/.exec(clip.file)
  const word = match === null ? undefined : ROLE_WORDS[match[1]!]
  return word === undefined ? clip.file : t(`${word[0]} ${Number(match![2])}（${clip.file}）`, `${word[1]} ${Number(match![2])} (${clip.file})`)
}

function PartStatusLine({ status }: { status: ProjectStatus['parts'][number] | undefined }) {
  const t = useT()
  if (status === undefined) return <p className="her-muted">{t('保存后会建好这部分的文件夹。', 'The folder for this part will be created after saving.')}</p>
  return (
    <p>
      {t(`已有 ${status.made}/${status.planned} 段`, `${status.made}/${status.planned} clips ready`)}{status.enough ? <span className="her-ok">{t('，够导入了', ', ready to import')}</span> : <span className="her-warn">{t('，最少要一段待机', '; at least one idle clip is required')}</span>}
      {status.photo === false && <span className="her-warn">{t('；还没有照片 plate.png', '; photo plate.png is still missing')}</span>}
      {status.photo === true && status.framed === false && <span className="her-warn">{t('；照片有了，还没框人物区', '; photo ready, but the character region is not framed')}</span>}
      {status.framed === true && <span className="her-ok">{t('；人物区已框好', '; character region framed')}</span>}
    </p>
  )
}

function PromptBox({ text }: { text: string }) {
  const t = useT()
  return (
    <div className="her-row" style={{ alignItems: 'flex-start' }}>
      <div className="her-chat" style={{ flex: 1, margin: 0, whiteSpace: 'pre-wrap' }}>{text}</div>
      <button className="her-btn small" onClick={() => copy(text)}>{t('复制', 'Copy')}</button>
    </div>
  )
}

/** Each card field: a choice, or "自己写" and a text box. */
function CardEditor({ card, onChange }: { card: CharacterCard; onChange: (card: CharacterCard) => void }) {
  const t = useT()
  const fields = Object.keys(CARD_CHOICES) as Array<keyof typeof CARD_CHOICES>
  return (
    <div className="her-grid">
      {fields.map(field => {
        const choices = CARD_CHOICES[field]
        const own = !choices.includes(card[field])
        return (
          <div key={field}>
            <label className="her-label">{t(CARD_LABELS[field], CARD_LABEL_EN[field])}</label>
            <select className="her-select" value={own ? OWN : card[field]} onChange={e => onChange({ ...card, [field]: e.target.value === OWN ? '' : e.target.value })}>
              {choices.map(c => <option key={c} value={c}>{t(c, CARD_CHOICE_EN[c] ?? c)}</option>)}
              <option value={OWN}>{t('自己写…', 'Write my own…')}</option>
            </select>
            {own && <input className="her-input" style={{ marginTop: 4 }} value={card[field]} placeholder={field === 'age' ? t('要写成年的，比如 26 岁', 'Must be an adult, for example: 26 years old') : t('写你想要的', 'Write what you want')} onChange={e => onChange({ ...card, [field]: e.target.value })} />}
          </div>
        )
      })}
      <div style={{ gridColumn: '1 / -1' }}>
        <label className="her-label">{t(CARD_LABELS.extra, CARD_LABEL_EN.extra)}{t('（可不填）', ' (optional)')}</label>
        <input className="her-input" value={card.extra} placeholder={t('比如：左眼下有颗小痣，笑起来有酒窝', 'For example: a small mole under the left eye and dimples when smiling')} onChange={e => onChange({ ...card, extra: e.target.value })} />
      </div>
    </div>
  )
}

function SceneEditor({ project, scene, isDefault, status, screen, onChange, onDefault, onRemove, onFrame, onFrameWhole, onAssign, onRemoveStray, framing, onFramed, onUploaded }: {
  project: LookProject; scene: ProjectScene; isDefault: boolean; status: ProjectStatus['parts'][number] | undefined
  screen: { width: number; height: number } | undefined
  onChange: (change: (s: ProjectScene) => void) => void; onDefault: () => void; onRemove: () => void; onFrame: () => void; onFrameWhole: () => void
  onAssign: (file: string, clip: string) => void; onRemoveStray: (file: string) => void
  framing: boolean; onFramed: () => void; onUploaded: () => void
}) {
  const t = useT()
  return (
    <div className="her-scenes">
      <div className="her-row">
        <input className="her-input" style={{ width: 140 }} value={scene.name} onChange={e => onChange(s => { s.name = e.target.value })} />
        <select className="her-select" style={{ width: 90 }} value={scene.pose} onChange={e => onChange(s => {
          const pose = e.target.value as Pose
          // The clip names start with the pose.
          s.clips = s.clips.map(c => ({ ...c, file: c.file.replace(/^(stand|sit|lie)_/, `${pose}_`), action: c.action.replace(POSE_WORDS[s.pose], POSE_WORDS[pose]) }))
          s.pose = pose
        })}>
          {(Object.keys(POSE_WORDS) as Pose[]).map(p => <option key={p} value={p}>{t(POSE_WORDS[p], POSE_EN[p])}</option>)}
        </select>
        <label><input type="radio" checked={isDefault} onChange={onDefault} /> {t('默认场景', 'Default scene')}</label>
        <button className="her-btn small" onClick={onRemove}>{t('删掉这个场景', 'Delete this scene')}</button>
      </div>
      <label className="her-label">{t('这个地方什么样（写进照片的提示词）', 'What this place looks like (used in the photo prompt)')}</label>
      <input className="her-input" value={scene.place} placeholder={t('比如：温馨的卧室，木质床头柜和台灯，暖色灯光，窗帘半拉', 'For example: a cozy bedroom, wooden nightstand and lamp, warm lighting, curtains half-drawn')} onChange={e => onChange(s => { s.place = e.target.value })} />
      <div className="her-row">
        <span className="her-muted">{t('什么时候在这：', 'When she is here:')}</span>
        <input className="her-input" style={{ width: 90 }} value={scene.hours ?? ''} placeholder="21-24" onChange={e => onChange(s => { if (e.target.value.trim() === '') delete s.hours; else s.hours = e.target.value.trim() })} />
        <span className="her-muted">{t('点，', "o'clock,")}</span>
        <select className="her-select" style={{ width: 150 }} value={scene.user ?? ''} onChange={e => onChange(s => { if (e.target.value === '') delete s.user; else s.user = e.target.value as 'active' | 'idle' })}>
          <option value="">{t('不管你在不在', 'Whether you are here or not')}</option>
          <option value="active">{t('你在用电脑时', 'When you are using the computer')}</option>
          <option value="idle">{t('你很久没动时', 'When you have been inactive for a while')}</option>
        </select>
      </div>
      <p className="her-muted">{t('照片：用参考图生成（', 'Photo: generate with the reference image (')}{screen === undefined ? t('横版，和屏幕一样的比例', 'landscape, same aspect ratio as the screen') : `${screen.width}×${screen.height}`}{t('），存成 plate.png 放进「', '), save as plate.png in the "')}{sceneDir(scene)}{t('」文件夹。', '" folder.')}</p>
      <PromptBox text={scenePhotoPrompt(project, scene, screen)} />
      <PartStatusLine status={status} />
      <div className="her-row">
        <ProjectUpload projectId={project.id} folder={sceneDir(scene)} named="plate" accept="image/png,image/jpeg" label={t('上传照片…', 'Upload photo…')} onDone={onUploaded} />
        <ProjectUpload projectId={project.id} folder={sceneDir(scene)} accept="video/*,.mp4,.webm,.mov" label={t('上传片段…', 'Upload clips…')} onDone={onUploaded} />
        {status?.framed === true && <a className="her-btn link" href={projectFileUrl(project.id, `${sceneDir(scene)}/crop.png`)} download>{t('下载 crop.png（生成片段的首帧）', 'Download crop.png (first frame for generating clips)')}</a>}
      </div>
      {framing && <FrameScene projectId={project.id} sceneId={scene.id} sceneName={scene.name} onDone={onFramed} />}
      <div className="her-row"><button className="her-btn" disabled={status?.photo !== true} onClick={onFrame}>{t('框人物区', 'Frame character region')}</button><span className="her-muted">{t('就在这里框出她活动的那一块；之后用 crop.png 当首帧生成视频。', 'Frame the area where she moves right here, then use crop.png as the first frame to generate videos.')}</span></div>
      <div className="her-row"><button className="her-btn" disabled={status?.photo !== true} onClick={onFrameWhole}>{t('用整张画面', 'Use whole image')}</button><span className="her-muted">{t('你的视频就是整张照片动起来（海浪也会动），就点这个，不用框。视频和照片比例要一样，文件也大一些。', 'Choose this if your video animates the whole photo (including things like the waves); no framing is needed. The video and photo must have the same aspect ratio, and the file will be larger.')}</span></div>
      <StrayClips part={status} clips={scene.clips} onAssign={onAssign} onRemove={onRemoveStray} />
      <ClipList project={project} kind="scene" scene={scene} clips={scene.clips} pose={scene.pose} folder={sceneDir(scene)} have={status?.have ?? []} onUploaded={onUploaded} onChange={clips => onChange(s => { s.clips = clips })} />
    </div>
  )
}

/** The clips of one part: tick which to make, edit what she does, copy the full prompt, add your own. */
function ClipList({ project, kind, scene, clips, pose, folder, have, onUploaded, onChange }: {
  project: LookProject; kind: 'desk' | 'scene'; scene?: ProjectScene; clips: ClipPlan[]; pose: Pose; folder: string; have: string[]; onUploaded: () => void; onChange: (clips: ClipPlan[]) => void
}) {
  const t = useT()
  const [own, setOwn] = useState('')
  const set = (i: number, change: Partial<ClipPlan>) => onChange(clips.map((c, j) => (j === i ? { ...c, ...change } : c)))
  return (
    <div>
      {clips.map((clip, i) => (
        <div key={clip.file} className="her-row" style={{ margin: '3px 0' }}>
          <label style={{ width: 170 }} className={have.includes(clip.file) ? 'her-ok' : undefined}>
            <input type="checkbox" checked={clip.off !== true} disabled={clip.required === true} onChange={e => set(i, { off: !e.target.checked })} /> {have.includes(clip.file) ? '✓ ' : ''}{clip.file}
          </label>
          <input className="her-input" style={{ flex: 1, minWidth: 200 }} value={clip.action} disabled={clip.off === true} onChange={e => set(i, { action: e.target.value })} />
          <button className="her-btn small" disabled={clip.off === true} onClick={() => copy(clipPrompt(project, kind, clip, scene))}>{t('复制提示词', 'Copy prompt')}</button>
          {clip.off !== true && <ProjectUpload projectId={project.id} folder={folder} named={clip.file} small accept="video/*,.mp4,.webm,.mov" label={have.includes(clip.file) ? t('换一段', 'Replace') : t('上传', 'Upload')} onDone={onUploaded} />}
        </div>
      ))}
      <div className="her-row">
        <input className="her-input" style={{ flex: 1 }} value={own} placeholder={t('加一段自己的动作，比如：端起咖啡喝一口，再放下', 'Add your own action, for example: pick up the coffee, take a sip, then put it down')} onChange={e => setOwn(e.target.value)} />
        <button className="her-btn small" disabled={own.trim() === ''} onClick={() => { onChange([...clips, customClip(pose, clips, own)]); setOwn('') }}>{t('加上', 'Add')}</button>
      </div>
    </div>
  )
}

function ImportProgress({ state }: { state: StateView }) {
  const imp = state.import
  if (imp.state === 'running') {
    return (
      <div>
        <div className="her-progress"><div style={{ width: `${imp.total === 0 ? 0 : Math.round((imp.done / imp.total) * 100)}%` }} /></div>
        <p className="her-muted">{imp.step}</p>
      </div>
    )
  }
  if (imp.state !== 'done' && imp.state !== 'failed') return null
  return (
    <ul className="her-report">
      {imp.lines.map((line, i) => <li key={i} className={line.level === 'error' ? 'her-danger' : line.level === 'warn' ? 'her-warn' : ''}>{line.level === 'ok' ? '✅' : line.level === 'warn' ? '⚠️' : '❌'} {line.text}</li>)}
    </ul>
  )
}
