/**
 * 像素工坊 (docs/像素工坊设计.md): a draft of a 像素动画, playing all the
 * time; its look (style, colour, size) changed at once without touching the
 * code; grid, frame rate and length written into the file as one line; a
 * version for each change, any of them a click away; the die, the AI and a
 * picture to start from. Kept simple: three ways in, two ways to use it.
 */

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { herApi, type ChatView, type DraftView } from './api.ts'
import { inkOf, PixelFrame, probePixel } from './pixel/host.ts'
import { FACES, hslHex, rollDice, type DiceRoll } from '../core/pixel-dice.ts'
import { cleanLook, codeBytes, PIXEL_SIZES, sizeText, PIXEL_STYLES, type PixelInfo, type PixelLook } from '../core/pixel.ts'
import { describeChange, infoOverride, withInfo, withoutInfo, WORKSHOP_FPS, WORKSHOP_GRIDS, type InfoChange } from '../core/pixel-workshop.ts'
import type { Picture } from '../core/pixel-picture.ts'
import { MOTIONS, pictureCode, readPictureFile, type Motion } from '../core/pixel-motion.ts'
import { PICTURE_ACCEPT, PicturePixel, sortSources, VIDEO_ACCEPT, type SourceKind } from './PicturePixel.tsx'
import { PixelExport } from './PixelExport.tsx'
import { readGifSource, type GifSource } from '../core/pixel-gif.ts'
import { withBrand } from '../core/pixel-brand.ts'
import { showIntro } from './intro-show.ts'
import { showPixelBackground } from './pixel-bg.ts'
import { useT } from './i18n.tsx'

type Note = { kind: 'ok' | 'error'; text: string; chat?: boolean }

const RECENT = 'dsh-her.dice'
/** Things to start from, ours. */
const IDEAS: Array<[string, string]> = [
  ['一只小鲸鱼从左边游到右边，一路吐泡泡', 'A little whale swims from left to right, blowing bubbles'],
  ['下雪的夜晚，一盏路灯亮着', 'A street lamp glows on a snowy night'],
  ['一颗跳动的心，跳的时候冒出小星星', 'A beating heart releases tiny stars with every beat'],
  ['海浪拍上沙滩，留下一个贝壳', 'Waves wash onto a beach and leave a seashell'],
]
const MOTION_TEXT: Record<Motion, { name: [string, string]; about: [string, string] }> = {
  float: { name: ['浮动', 'Float'], about: ['轻轻上下浮着', 'Gently float up and down'] },
  breathe: { name: ['呼吸', 'Breathe'], about: ['上半身慢慢起伏，脚不动', 'Upper body rises and falls slowly while the feet stay still'] },
  sway: { name: ['摇摆', 'Sway'], about: ['跟着节奏左右晃，越往上晃得越多', 'Sway from side to side, with more movement higher up'] },
  hop: { name: ['跳一跳', 'Hop'], about: ['原地一跳一跳', 'Hop in place'] },
  walk: { name: ['走来走去', 'Walk'], about: ['从左走到右，转身走回来', 'Walk left to right, then turn and walk back'] },
  turn: { name: ['转身', 'Turn'], about: ['每两秒转一次身', 'Turn around every two seconds'] },
  sparkle: { name: ['闪闪发光', 'Sparkle'], about: ['身边冒出一闪一闪的小星星', 'Tiny twinkling stars appear nearby'] },
  still: { name: ['不动', 'Still'], about: ['站着不动（多帧的话只换帧）', 'Stand still (multi-frame images only change frames)'] },
}
const inkFor = (color: string) => inkOf(color, '--dsw-alias-label-primary')

function readRecent(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(RECENT) ?? '[]') as unknown
    return Array.isArray(raw) ? raw.filter((s): s is string => typeof s === 'string').slice(0, 50) : []
  } catch {
    return []
  }
}
function keepRecent(print: string): string[] {
  const next = [print, ...readRecent()].slice(0, 50)
  try {
    localStorage.setItem(RECENT, JSON.stringify(next))
  } catch {
    // only this page's memory then
  }
  return next
}

/** The draft playing, in one sandbox kept for it: a colour change only changes the ink. */
function Stage({ code, look, round, empty }: { code: string; look: PixelLook; round: number; empty: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const frame = useRef<PixelFrame>()
  const [problem, setProblem] = useState<string>()
  useEffect(() => {
    const f = new PixelFrame()
    frame.current = f
    box.current?.append(f.el)
    f.on(event => {
      if (event.t === 'problem') setProblem(event.problems.join('；'))
      else if (event.t === 'playing') setProblem(undefined)
    })
    return () => {
      f.destroy()
      frame.current = undefined
    }
  }, [])
  useEffect(() => {
    if (code === '') frame.current?.stop()
    else frame.current?.play(code, look, inkFor(look.color), { mode: 'loop', fade: true })
  }, [code, look.style, look.size, look.fit, round])
  useEffect(() => { frame.current?.setInk(inkFor(look.color)) }, [look.color])
  return (
    <div className="her-ws-stage">
      <div ref={box} className="her-ws-frame" />
      {code === '' && <div className="her-ws-empty">{empty}</div>}
      {problem !== undefined && <p className="her-danger her-ws-problem">{problem}</p>}
    </div>
  )
}

/** #rrggbb as hue (0–360), saturation and lightness (0–1). */
function hexHsl(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  const r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = d / (1 - Math.abs(2 * l - 1))
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, Math.min(1, s), l]
}
/** 调色轮: the angle is the hue, the distance from the middle how strong; a slider for how light. Or dsh's own colour. */
function ColorWheel({ value, onPick }: { value: string; onPick: (color: string) => void }) {
  const t = useT()
  const theme = value === 'theme'
  const [h, s, l] = theme ? [210, 0.7, 0.62] : hexHsl(value.length === 4 ? `#${value[1]}${value[1]}${value[2]}${value[2]}${value[3]}${value[3]}` : value)
  const wheel = useRef<HTMLDivElement>(null)
  const pick = (e: ReactPointerEvent<HTMLDivElement>) => {
    const box = wheel.current?.getBoundingClientRect()
    if (box === undefined) return
    const dx = e.clientX - (box.left + box.width / 2), dy = e.clientY - (box.top + box.height / 2)
    const hue = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360
    const sat = Math.min(1, Math.hypot(dx, dy) / (box.width / 2))
    onPick(hslHex(hue, sat, theme ? 0.62 : l))
  }
  const stops = [0, 60, 120, 180, 240, 300, 360].map(d => `hsl(${d} 90% ${Math.round((theme ? 0.62 : l) * 100)}%)`).join(',')
  const angle = h * Math.PI / 180
  return (
    <div className="her-wheel-box">
      <div
        ref={wheel}
        className={`her-wheel${theme ? ' off' : ''}`}
        style={{ background: `radial-gradient(circle closest-side, hsl(0 0% ${Math.round((theme ? 0.62 : l) * 100)}%), transparent), conic-gradient(${stops})` }}
        role="slider"
        aria-label={t('颜色', 'Color')}
        aria-valuetext={theme ? t('跟着 dsh 的颜色', 'Follow the DSH color') : value}
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); pick(e) }}
        onPointerMove={e => { if (e.buttons === 1) pick(e) }}
      >
        {!theme && <i style={{ left: `${50 + Math.sin(angle) * s * 50}%`, top: `${50 - Math.cos(angle) * s * 50}%`, background: value }} />}
      </div>
      <div className="her-wheel-side">
        <label className="her-muted"><input type="checkbox" checked={theme} onChange={e => onPick(e.target.checked ? 'theme' : '#5b9cf0')} /> {t('跟着 dsh 的颜色', 'Follow the DSH color')}</label>
        <span className="her-range"><input type="range" min={30} max={85} disabled={theme} value={Math.round(l * 100)} onChange={e => onPick(hslHex(h, s, Number(e.target.value) / 100))} /><i>{t('亮度', 'Lightness')}</i></span>
        {!theme && <span className="her-wheel-chip" style={{ background: value }}>{value}</span>}
      </div>
    </div>
  )
}

export function PixelWorkshop({ id, onClose, files }: { id: string; onClose: () => void; files?: File[] }) {
  const t = useT()
  const [draft, setDraft] = useState<DraftView>()
  const [look, setLook] = useState<PixelLook>()
  const [name, setName] = useState('')
  const [info, setInfo] = useState<PixelInfo>()
  const [problems, setProblems] = useState<string[]>()
  const [note, setNote] = useState<Note>()
  const [busy, setBusy] = useState(false)
  const [die, setDie] = useState<{ face: string; rolling: boolean; said?: string }>({ face: '🎲', rolling: false })
  const [round, setRound] = useState(0)
  const lookTimer = useRef<ReturnType<typeof setTimeout>>()
  const autoName = useRef(false)
  const [chat, setChat] = useState<ChatView>()
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const msgs = useRef<HTMLDivElement>(null)
  const [pictureFiles, setPictureFiles] = useState<File[]>()
  const [gifOffer, setGifOffer] = useState<{ source: GifSource; files: File[] }>()
  const [exporting, setExporting] = useState(false)
  const [dropping, setDropping] = useState(false)
  const picturePick = useRef<HTMLInputElement>(null)
  const videoPick = useRef<HTMLInputElement>(null)
  const [pictureLeft, setPictureLeft] = useState<string>()
  const sayBox = useRef<HTMLTextAreaElement>(null)
  const [, tick] = useState(0)
  const thinkingSince = useRef<number>()

  const take = useCallback((result: Awaited<ReturnType<typeof herApi.draftGet>>) => {
    if (!result.ok) {
      setNote({ kind: 'error', text: result.message })
      return undefined
    }
    setDraft(result.draft)
    return result.draft
  }, [])

  /** Pictures or a video to turn; a GIF made here (its file inside) is offered as its file first. */
  const pickFiles = useCallback(async (list: File[]) => {
    const { files: chosen, left } = sortSources(list)
    if (chosen.length === 0) return
    setGifOffer(undefined)
    setPictureLeft(left)
    if (chosen.length === 1 && chosen[0]!.type === 'image/gif' && chosen[0]!.size < 30 * 1024 * 1024) {
      const source = readGifSource(new Uint8Array(await chosen[0]!.arrayBuffer()))
      if (source !== undefined) return setGifOffer({ source, files: chosen })
    }
    setPictureFiles(chosen)
  }, [])
  const brought = useRef(false)
  useEffect(() => {
    if (brought.current || files === undefined || files.length === 0) return
    brought.current = true
    void pickFiles(files)
  }, [files, pickFiles])

  useEffect(() => {
    void herApi.draftGet(id).then(r => {
      const d = take(r)
      if (d === undefined) return
      setLook(d.look)
      setName(d.name)
      autoName.current = d.autoName
    })
  }, [id, take])

  // The chat, asked for every half second while the AI works (every two otherwise). It also brings code
  // the AI handed in: tried here in a sandbox, with three frames drawn in characters, and sent back.
  useEffect(() => {
    let gone = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let draftRev = 0
    const answered = new Set<string>()
    const tick = async () => {
      const r = await herApi.chatView(id)
      if (gone) return
      if (!r.ok) {
        timer = setTimeout(() => void tick(), 3000)
        return
      }
      const c = r.chat
      setChat(prev => (prev?.rev === c.rev ? prev : c))
      if (draftRev !== 0 && c.draftRev !== draftRev) {
        const d = take(await herApi.draftGet(id))
        if (d !== undefined) setLook(d.look)
      }
      draftRev = c.draftRev
      const probe = c.probe
      if (probe !== undefined && !answered.has(probe.req)) {
        answered.add(probe.req)
        void probePixel(probe.code, inkFor('theme'), true).then(result => herApi.chatProbe(id, probe.req, result))
      }
      if (!gone) timer = setTimeout(() => void tick(), c.busy || probe !== undefined ? 500 : 2000)
    }
    void tick()
    return () => {
      gone = true
      clearTimeout(timer)
    }
  }, [id, take])

  useEffect(() => {
    const box = msgs.current
    if (box !== null) box.scrollTop = box.scrollHeight
  }, [chat?.rev])

  // How long the AI has been at it: a model may think for a minute before it answers.
  const working = sending || chat?.busy === true
  useEffect(() => {
    if (!working) {
      thinkingSince.current = undefined
      return
    }
    thinkingSince.current ??= Date.now()
    const timer = setInterval(() => tick(n => n + 1), 1000)
    return () => clearInterval(timer)
  }, [working])

  // What the version shown is: tried in a sandbox of its own.
  useEffect(() => {
    if (draft === undefined || draft.code === '') return setInfo(undefined)
    let gone = false
    void probePixel(draft.code, inkFor('theme')).then(r => {
      if (gone) return
      setInfo(r.info)
      setProblems(r.ok ? undefined : r.problems)
    })
    return () => { gone = true }
  }, [draft?.code])

  if (draft === undefined || look === undefined) return note === undefined ? null : <section className="her-card"><p className="her-danger">{note.text}</p><button className="her-btn" onClick={onClose}>{t('返回', 'Back')}</button></section>

  const changeLook = (change: Partial<PixelLook>) => {
    const next = { ...look, ...change }
    setLook(next)
    clearTimeout(lookTimer.current)
    lookTimer.current = setTimeout(() => void herApi.draftSet(id, { look: next }), 400)
  }
  const rename = (value: string) => {
    autoName.current = false
    if (value.trim() !== '' && value.trim() !== draft.name) void herApi.draftSet(id, { name: value.trim() }).then(take)
  }

  const roll = () => {
    if (die.rolling) return
    const result: DiceRoll = rollDice(readRecent())
    keepRecent(result.print)
    setDie({ face: '🎲', rolling: true })
    let k = 0
    const spin = setInterval(() => setDie({ face: FACES[k++ % FACES.length]!.emoji, rolling: true }), 90)
    setTimeout(() => {
      clearInterval(spin)
      const said = `${result.face.emoji} ${result.face.name} · ${result.recipe.name}${result.under === undefined ? '' : `，底下叠着 ${result.under.face.emoji} ${result.under.recipe.name}`}`
      setDie({ face: result.face.emoji, rolling: false, said })
      setLook(result.look)
      void (async () => {
        const added = take(await herApi.draftAdd(id, result.code, `🎲 ${said}`, result.look))
        if (added === undefined || !autoName.current) return
        setName(result.spec.name)
        take(await herApi.draftSet(id, { name: result.spec.name, auto: true }))
      })()
    }, 800)
  }

  const changeInfo = (change: InfoChange) => {
    if (draft.code === '') return
    clearTimeout(lookTimer.current)
    void herApi.draftAdd(id, withInfo(draft.code, change), describeChange(change), look).then(take)
  }

  /** Keep it as a 像素动画 (again, the same one); its id. */
  const save = async (): Promise<string | undefined> => {
    if (draft.code === '') return undefined
    setBusy(true)
    setNote(undefined)
    const tried = await probePixel(draft.code, inkFor('theme'))
    if (!tried.ok || tried.info === undefined) {
      setBusy(false)
      setProblems(tried.problems)
      return undefined
    }
    if (name.trim() !== '' && name.trim() !== draft.name) await herApi.draftSet(id, { name: name.trim() })
    await herApi.draftSet(id, { look })
    const saved = await herApi.draftSave(id, { info: tried.info, ...(tried.thumb === undefined ? {} : { thumb: tried.thumb }), ...(tried.frameMs === undefined ? {} : { frameMs: tried.frameMs }) })
    setBusy(false)
    if (!saved.ok) {
      setNote({ kind: 'error', text: saved.message })
      return undefined
    }
    setDraft(saved.draft)
    return saved.pixel
  }
  const saveAnd = async (then?: (pixel: string) => Promise<Note>) => {
    const pixel = await save()
    if (pixel === undefined) return
    setNote(then === undefined ? { kind: 'ok', text: t(`存好了：「${name.trim() || draft.name}」，在像素动画列表里。之后再存，就是更新它。`, `Saved “${name.trim() || draft.name}” to the pixel animation list. Saving again will update it.`) } : await then(pixel))
  }
  const exportJs = () => {
    const url = URL.createObjectURL(new Blob([withBrand(draft.code)], { type: 'text/javascript' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `${(name.trim() || draft.name).replace(/[\\/:*?"<>|]/g, '')}.js`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  /** The opening clip: on, also when a dsh page opens, and shown right now. */
  const useAsIntro = () => saveAnd(async pixel => {
    const r = await herApi.introSet({ source: `pixel:${pixel}`, look, on: true, dsh: true })
    if (!r.ok) return { kind: 'error', text: r.message }
    showIntro({ pixel: { id: pixel, look }, when: 'every' })
    const big = size > PIXEL_SIZES.intro ? t(`这个动画约 ${sizeText(size)}，当开机动画建议 200 KB 以内：她每次出场都要先把它读进来、跑起来，小一点开得快（格子矮一点、帧少一点就小了）。`, `This animation is about ${sizeText(size)}. For a startup animation, keep it under 200 KB: she must load and run it every time she appears, so a smaller file starts faster (use a smaller grid or fewer frames).`) : ''
    return { kind: 'ok', text: t(`开机动画换成「${name.trim() || draft.name}」了，刚才先放了一遍。以后她在桌面上出场、打开 dsh 网页时都会播（${r.intro.when === 'every' ? '每次' : '每天第一次'}）。多久播一次在「像素动画」页里改。${big}`, `The startup animation is now “${name.trim() || draft.name}” and was just previewed. It will play when she appears on the desktop or when the DSH web app opens (${r.intro.when === 'every' ? 'every time' : 'the first time each day'}). Change its frequency on the Pixel Animations page. ${big}`) }
  })
  /** The chat background: on, and when it was off, played at more times than a click, so it is seen. */
  const useAsBackground = () => saveAnd(async pixel => {
    const before = await herApi.pixelsGet()
    const wasOff = !before.ok || !before.background.on
    const r = await herApi.pixelsBackground({ on: true, id: pixel, look, ...(wasOff ? { triggers: { click: true, open: true, reply: true } } : {}) })
    if (!r.ok) return { kind: 'error', text: r.message }
    const shown = showPixelBackground(r.background)
    const when = [r.background.triggers.loop ? t('一直在播', 'Playing continuously') : '', r.background.triggers.open ? t('打开 dsh 时', 'When DSH opens') : '', r.background.triggers.reply ? t('dsh 回答完', 'After a DSH reply') : '', r.background.triggers.click ? t('点一下对话空白处', 'When empty conversation space is clicked') : '', r.background.triggers.send ? t('你发出消息', 'When you send a message') : ''].filter(Boolean)
    return {
      kind: 'ok',
      chat: shown,
      text: t(`dsh 对话背景换成「${name.trim() || draft.name}」了。它在对话的后面淡淡地播：${when.join('、') || '现在什么时候都不播，去「像素动画」页勾上'}。${shown ? '打开任何一个对话就会先放一遍。' : '手机上、开了"减少动态效果"时不播。'}`, `The DSH conversation background is now “${name.trim() || draft.name}”. It plays subtly behind the conversation: ${when.join(', ') || 'no playback times are enabled; select them on the Pixel Animations page'}. ${shown ? 'Open any conversation to preview it.' : 'It does not play on mobile or when Reduce Motion is enabled.'}`),
    }
  })

  /** A picture made into a pixel picture: a new version with it floating, and a word in the chat. */
  const takePicture = async (picture: Picture, kind: SourceKind) => {
    const label = (pictureFiles?.[0]?.name ?? '图片').replace(/\.[^.]+$/, '').slice(0, 30) || '图片'
    const pictureLook: PixelLook = picture.palette === undefined ? look : { ...look, style: 'blocks' }
    const many = picture.frames.length > 1 ? `，${picture.frames.length} 帧` : ''
    const from = kind === 'video' ? '🎬 视频转的像素动画' : kind === 'gif' ? '🖼 动图转的像素动画' : kind === 'pictures' ? '🖼 几张图转的像素动画' : '🖼 图片转的像素图'
    const added = take(await herApi.draftAdd(id, pictureCode(picture, label), `${from}（${picture.w} × ${picture.h}${many}）`, pictureLook))
    if (added === undefined) return
    setLook(pictureLook)
    setPictureFiles(undefined)
    if (autoName.current) {
      setName(label)
      take(await herApi.draftSet(id, { name: label, auto: true }))
    }
    const r = await herApi.chatNote(id, `${kind === 'video' ? '🎬 视频' : '🖼'}转成了像素${many === '' ? '图' : '动画'}（${picture.w} × ${picture.h} 格${many}），放进了 v${added.current}，现在轻轻浮着。点画面下面「动起来」换个动作；想要别的，在下面说，比如：眨眨眼、挥挥手。`)
    if (r.ok) setChat(r.chat)
  }

  /** The file a GIF made here carried: a new version, with the look it was made with. */
  const openGifSource = async (source: GifSource) => {
    setGifOffer(undefined)
    const sourceLook = source.look === undefined ? look : cleanLook(source.look, look)
    const added = take(await herApi.draftAdd(id, source.code, `📥 从 GIF${source.name === '' ? '' : `「${source.name}」`}里取出的动画文件`, sourceLook))
    if (added === undefined) return
    setLook(sourceLook)
    if (autoName.current && source.name !== '') {
      setName(source.name)
      take(await herApi.draftSet(id, { name: source.name, auto: true }))
    }
  }

  const say = async (text: string) => {
    if (text.trim() === '' || sending) return
    setSending(true)
    setNote(undefined)
    const r = await herApi.chatSend(id, text)
    setSending(false)
    if (!r.ok) return setNote({ kind: 'error', text: r.message })
    setInput('')
    setChat(r.chat)
  }
  const thinking = sending || chat?.busy === true
  const openInDsh = async () => {
    const r = await herApi.chatSession(id)
    if (!r.ok) return setNote({ kind: 'error', text: r.message })
    if (window.__herOpenSession === undefined) setNote({ kind: 'ok', text: t('在左侧她的工作区里，打开"做像素动画：…"那段对话。', 'In her workspace on the left, open the conversation named “Make a pixel animation: …”') })
    else window.__herOpenSession(r.sessionId)
  }

  const current = draft.versions.find(v => v.n === draft.current)
  const at = draft.versions.findIndex(v => v.n === draft.current)
  const pickVersion = (n: number) => {
    clearTimeout(lookTimer.current)
    void herApi.draftPick(id, n).then(r => { const d = take(r); if (d !== undefined) setLook(d.look) })
  }
  // A file made from pictures: its picture, to move it another way with a click.
  const read = draft.code === '' ? undefined : readPictureFile(draft.code)
  const pic = read === undefined ? undefined : {
    ...read,
    // Not as made here: the AI (or a person) has changed it since.
    changed: read.motion === undefined || pictureCode(read.picture, read.name, read.motion).trimEnd() !== withoutInfo(draft.code),
  }
  const move = (motion: Motion, each?: number) => {
    if (read === undefined) return
    const picture = each === undefined ? read.picture : { ...read.picture, each }
    const made = pictureCode(picture, read.name || draft.name, motion)
    // The workshop's own settings (grid, frame rate, length) stay.
    const over = infoOverride(draft.code)
    clearTimeout(lookTimer.current)
    const note = each === undefined ? `🕺 动起来：${MOTIONS.find(m => m.id === motion)!.name}` : `🕺 每帧 ${each} 秒`
    void herApi.draftAdd(id, Object.keys(over).length > 0 ? withInfo(made, over) : made, note, look).then(take)
  }
  const start = (
    <div className="her-ws-start">
      <p>{t('从哪儿开始？', 'Where would you like to start?')}<span>{t('图片、视频也可以直接拖进来', 'You can also drag images or videos here')}</span></p>
      <div className="her-ws-tiles">
        <button className="main" onClick={() => picturePick.current?.click()}><i>🖼</i><b>{t('用图片', 'Use images')}</b><small>{t('照片、几张图或动图', 'A photo, several images, or an animated image')}</small></button>
        <button className="main" onClick={() => videoPick.current?.click()}><i>🎬</i><b>{t('用视频', 'Use a video')}</b><small>{t('选其中几秒', 'Choose a few seconds')}</small></button>
        <button onClick={roll}><i>🎲</i><b>{t('掷骰子', 'Roll the dice')}</b><small>{t('随机出一个', 'Create something random')}</small></button>
        <button onClick={() => sayBox.current?.focus()}><i>💬</i><b>{t('跟 AI 说', 'Tell the AI')}</b><small>{t('说你想要的画面', 'Describe the scene you want')}</small></button>
      </div>
    </div>
  )
  // What sits on top: a GIF made here to open, a picture or video being turned, the start, or the draft playing.
  const top = gifOffer !== undefined ? (
    <div className="her-ws-picture">
      <div className="her-ws-picture-head">
        <b>{t('这张 GIF 是用 dsh-her 做的', 'This GIF was made with dsh-her')}{gifOffer.source.name === '' ? '' : ` “${gifOffer.source.name}”`}</b>
        <button className="her-btn small" onClick={() => setGifOffer(undefined)}>{t('不用了', 'Not now')}</button>
      </div>
      <span className="her-muted">{t('里面带着它的动画文件，可以接着改。文件是别人写的代码，也只在隔离的环境里跑。', 'It contains its animation file so you can continue editing. The file is code written by someone else and still runs only in an isolated environment.')}</span>
      <span className="her-row" style={{ margin: 0 }}>
        <button className="her-btn primary" onClick={() => void openGifSource(gifOffer.source)}>{t('打开它的文件接着改', 'Open its animation file and continue editing')}</button>
        <button className="her-btn" onClick={() => { setPictureFiles(gifOffer.files); setGifOffer(undefined) }}>{t('当普通动图转像素', 'Convert it as a regular animated image')}</button>
      </span>
    </div>
  ) : pictureFiles !== undefined
    ? <PicturePixel files={pictureFiles} {...(pictureLeft === undefined ? {} : { left: pictureLeft })} onUse={takePicture} onCancel={() => setPictureFiles(undefined)} />
    : draft.code === '' ? start : undefined
  const grid = info?.grid
  const mono = info === undefined || info.color === 'mono'
  const size = codeBytes(draft.code)
  // Why the buttons at the bottom cannot be used yet: said, not just greyed out.
  const waiting = pictureFiles !== undefined
    ? t('上面转好的还没放进草稿：先点「放进草稿」，才能保存、当开机动画、当背景、导出。', 'The converted image above has not been added to the draft yet. Click “Add to Draft” before saving, using it as a startup animation or background, or exporting.')
    : gifOffer !== undefined ? t('先选上面那张 GIF 怎么用。', 'Choose how to use the GIF above first.')
      : draft.code === '' ? t('还没有画面：先用图片、视频、骰子或者跟 AI 说做一个，才能保存、当开机动画、当背景、导出。', 'There is no scene yet. Use images, video, the dice, or the AI to create one before saving, using it as a startup animation or background, or exporting.') : undefined

  return (
    <section
      className={`her-card${dropping ? ' her-dropping' : ''}`}
      onDragOver={e => {
        if (![...e.dataTransfer.items].some(item => item.kind === 'file')) return
        e.preventDefault()
        setDropping(true)
      }}
      onDragLeave={e => { if (e.currentTarget === e.target) setDropping(false) }}
      onDrop={e => {
        e.preventDefault()
        setDropping(false)
        void pickFiles([...e.dataTransfer.files])
      }}
    >
      <div className="her-card-head">
        <h2>{t('像素工坊', 'Pixel Workshop')}</h2>
        <button className="her-btn small" onClick={onClose}>{t('← 返回像素动画', '← Back to Pixel Animations')}</button>
      </div>
      <div className="her-ws">
        <div className="her-ws-main">
          {top}
          {draft.code !== '' && <div hidden={top !== undefined}><Stage code={draft.code} look={look} round={round} empty={null} /></div>}
          {draft.versions.length > 0 && (
            <>
              <div className="her-vnav" role="group" aria-label={t('版本', 'Versions')}>
                <button title={t('上一版', 'Previous version')} disabled={at <= 0} onClick={() => pickVersion(draft.versions[at - 1]!.n)}>‹</button>
                <select className="her-select" aria-label={t('第几版', 'Version')} value={draft.current} onChange={e => pickVersion(Number(e.target.value))}>
                  {draft.versions.map(v => <option key={v.n} value={v.n}>v{v.n}　{v.note.slice(0, 40)}</option>)}
                </select>
                <button title={t('下一版', 'Next version')} disabled={at >= draft.versions.length - 1} onClick={() => pickVersion(draft.versions[at + 1]!.n)}>›</button>
                <button title={t('从头再播一遍', 'Replay from the beginning')} onClick={() => setRound(r => r + 1)}>↻</button>
              </div>
              <p className="her-faint">v{draft.current}: {current?.note || '—'}{info === undefined ? '' : ` · ${info.grid[0]} × ${info.grid[1]} · ${t(`每秒 ${info.fps} 帧`, `${info.fps} fps`)} · ${info.seconds > 0 ? t(`${info.seconds} 秒一遍`, `${info.seconds} seconds per run`) : t('一直循环', 'Loops continuously')} · ${sizeText(size)}`}</p>
            </>
          )}
          {pic !== undefined && (
            <div className="her-ws-move">
              <b>{t('动起来', 'Animate')}</b>
              <span className="her-seg wrap" role="group" aria-label={t('动起来', 'Animate')}>
                {MOTIONS.map(m => <button key={m.id} title={t(MOTION_TEXT[m.id].about[0], MOTION_TEXT[m.id].about[1])} className={pic.motion === m.id ? 'on' : ''} onClick={() => move(m.id)}>{t(MOTION_TEXT[m.id].name[0], MOTION_TEXT[m.id].name[1])}</button>)}
              </span>
              {pic.picture.frames.length > 1 && (
                <span className="her-row" style={{ margin: 0 }}>
                  <span className="her-muted">{t(`${pic.picture.frames.length} 帧，每帧 ${pic.picture.each ?? 0.1} 秒`, `${pic.picture.frames.length} frames, ${pic.picture.each ?? 0.1} seconds each`)}</span>
                  <span className="her-seg" role="group" aria-label={t('换帧快慢', 'Frame speed')}>
                    <button onClick={() => move(pic.motion ?? 'still', Math.min(2, Math.round((pic.picture.each ?? 0.1) * 1.4 * 1000) / 1000))}>{t('慢一点', 'Slower')}</button>
                    <button onClick={() => move(pic.motion ?? 'still', Math.max(0.03, Math.round((pic.picture.each ?? 0.1) / 1.4 * 1000) / 1000))}>{t('快一点', 'Faster')}</button>
                  </span>
                </span>
              )}
              {pic.changed && <span className="her-faint">{t('这一版 AI 改过：换动作会从原图重新做，AI 改的地方要再跟它说一次（也可以用 ‹ 回到这一版）。', 'The AI changed this version. Choosing a motion rebuilds it from the original image, so repeat any AI edits you still want (or use ‹ to return to this version).')}</span>}
            </div>
          )}
          {problems !== undefined && <ul className="her-warnlist">{problems.map(p => <li key={p}>{p}</li>)}</ul>}
        </div>

        <div className="her-ws-chat">
          <div className="her-ws-chat-head">
            <b>{t('和 AI 一起做', 'Create with AI')}</b>
            {chat?.sessionId !== undefined && <button className="her-btn small" onClick={() => void openInDsh()}>{t('在 dsh 里看这段对话', 'View this conversation in DSH')}</button>}
          </div>
          <div className="her-ws-msgs" ref={msgs}>
            {(chat?.items.length ?? 0) === 0 && (
              <div className="her-ws-hello">
                <p>{t('说你想要什么画面，AI 写好代码，在左边播给你看。哪里不好看，接着说，直到满意。', 'Describe the scene you want. The AI writes the code and previews it on the left. Keep giving feedback until you are happy with it.')}</p>
                <div className="her-ws-ideas">{IDEAS.map(([zh, en]) => { const idea = t(zh, en); return <button key={zh} disabled={thinking} onClick={() => void say(idea)}>{idea}</button> })}</div>
              </div>
            )}
            {chat?.items.map((m, i) => <div key={i} className={`her-msg ${m.who}${m.ok === false ? ' bad' : ''}`}>{m.text}</div>)}
            {thinking && <div className="her-msg note">{t('AI 正在做……', 'AI is working…')}{thinkingSince.current === undefined ? '' : t(`${Math.round((Date.now() - thinkingSince.current) / 1000)} 秒`, `${Math.round((Date.now() - thinkingSince.current) / 1000)}s`)}</div>}
          </div>
          <div className="her-ws-say">
            <textarea
              ref={sayBox}
              className="her-textarea"
              rows={2}
              value={input}
              placeholder={draft.code === '' ? t('比如：一只小鲸鱼从左边游到右边，吐泡泡', 'For example: a little whale swims from left to right, blowing bubbles') : t('哪里不好看？比如：泡泡多一点，游得慢一点', 'What should change? For example: more bubbles and slower swimming')}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  void say(input)
                }
              }}
            />
            {chat?.busy === true
              ? <button className="her-btn small" onClick={() => void herApi.chatStop(id).then(r => { if (r.ok) setChat(r.chat) })}>{t('停', 'Stop')}</button>
              : <button className="her-btn small primary" disabled={sending || input.trim() === ''} onClick={() => void say(input)}>{sending ? '…' : t('发送', 'Send')}</button>}
          </div>
          {size > PIXEL_SIZES.aiHeavy && (
            <p className="her-ws-heavy">
              {t(`这一版约 ${sizeText(size)}。${size > PIXEL_SIZES.aiTooBig ? 'AI 改不了这么大的文件' : 'AI 改起来会又贵又慢'}：它要先读完整个文件，改完再整个写回来；100 多 KB 的文件光读就要几万个 token，写回来超过了模型一次能写的长度。换动作用左边的「动起来」，不经过 AI；想让 AI 改，把格子调矮、帧数调少再转一次。`, `This version is about ${sizeText(size)}. ${size > PIXEL_SIZES.aiTooBig ? 'The AI cannot edit a file this large' : 'AI editing will be expensive and slow'}: it must read the entire file and write the whole file back. A file over 100 KB takes tens of thousands of tokens just to read, and writing it back exceeds the model’s single-response limit. Use Animate on the left to change motion without AI. For AI editing, use a smaller grid and fewer frames, then convert again.`)}
            </p>
          )}
          <p className="her-faint">{t('用的是你在 dsh 里选的模型。AI 交来的代码先在隔离的环境里试跑，通过了才存成新的一版。', 'This uses the model you selected in DSH. AI-generated code is tested in an isolated environment first and is saved as a new version only if it passes.')}</p>
        </div>

        <div className="her-ws-side">
          <div className="her-ws-dice">
            <button className={`her-die${die.rolling ? ' rolling' : ''}`} onClick={roll} disabled={die.rolling} aria-label={t('掷骰子', 'Roll the dice')}>{die.face}</button>
            <div>
              <b>{t('掷骰子', 'Roll the dice')}</b>
              <span className="her-muted">{die.said ?? t('六个面，六个方向，每次都不一样。', 'Six faces and six directions, with something different every time.')}</span>
            </div>
            <span className="her-row" style={{ margin: 0, marginLeft: 'auto', flex: 'none' }}>
              <button className="her-btn small" onClick={() => picturePick.current?.click()}>{t('🖼 用图片', '🖼 Use images')}</button>
              <button className="her-btn small" onClick={() => videoPick.current?.click()}>{t('🎬 用视频', '🎬 Use video')}</button>
            </span>
            <input ref={picturePick} type="file" multiple accept={PICTURE_ACCEPT} hidden onChange={e => { const list = [...(e.target.files ?? [])]; e.target.value = ''; void pickFiles(list) }} />
            <input ref={videoPick} type="file" accept={VIDEO_ACCEPT} hidden onChange={e => { const list = [...(e.target.files ?? [])]; e.target.value = ''; void pickFiles(list) }} />
          </div>

          <div className="her-ws-set">
            <b>{t('画法', 'Style')}</b>
            <span className="her-seg" role="group" aria-label={t('画法', 'Style')}>
              {PIXEL_STYLES.map(style => <button key={style} className={look.style === style ? 'on' : ''} disabled={!mono} onClick={() => changeLook({ style })}>{style === 'blocks' ? t('方块', 'Blocks') : style === 'dots' ? t('圆点', 'Dots') : t('代码字', 'Code')}</button>)}
            </span>
          </div>
          <div className="her-ws-set">
            <b>{t('颜色', 'Color')}</b>
            {mono ? <ColorWheel value={look.color} onPick={color => changeLook({ color })} /> : <span className="her-muted">{t('这是彩色动画，颜色在画面里；想换颜色，跟 AI 说。', 'This is a color animation and its colors are in the scene. Ask the AI to change them.')}</span>}
          </div>
          <details className="her-more her-ws-fold">
            <summary>{t('更多设置：格子、时长、快慢、大小', 'More settings: grid, duration, speed, and size')}</summary>
          <div className="her-ws-set">
            <b>{t('格子', 'Grid')}</b>
            <span className="her-seg wrap" role="group" aria-label={t('格子', 'Grid')}>
              {WORKSHOP_GRIDS.map(g => <button key={g.label} disabled={draft.code === ''} className={grid?.[0] === g.grid[0] && grid[1] === g.grid[1] ? 'on' : ''} title={`${g.grid[0]} × ${g.grid[1]}`} onClick={() => changeInfo({ grid: g.grid })}>{g.label === '粗' ? t('粗', 'Coarse') : g.label === '中' ? t('中', 'Medium') : g.label === '默认' ? t('默认', 'Default') : g.label === '细' ? t('细', 'Fine') : g.label === '很细' ? t('很细', 'Finer') : t('最细', 'Finest')}</button>)}</span>
          </div>
          <div className="her-ws-set">
            <b>{t('时长', 'Duration')}</b>
            <span className="her-row" style={{ margin: 0 }}>
              <span className="her-seg" role="group" aria-label={t('时长', 'Duration')}>
                <button disabled={draft.code === ''} className={info?.seconds === 0 ? 'on' : ''} onClick={() => changeInfo({ seconds: 0 })}>{t('一直循环', 'Loop continuously')}</button>
                <button disabled={draft.code === ''} className={info !== undefined && info.seconds > 0 ? 'on' : ''} onClick={() => changeInfo({ seconds: info !== undefined && info.seconds > 0 ? info.seconds : 5 })}>{t('播一遍', 'Play once')}</button>
              </span>
              {info !== undefined && info.seconds > 0 && (
                <span className="her-seg" role="group" aria-label={t('几秒', 'Seconds')}>
                  {[2, 3, 5, 8].map(sec => <button key={sec} className={info.seconds === sec ? 'on' : ''} onClick={() => changeInfo({ seconds: sec })}>{t(`${sec} 秒`, `${sec}s`)}</button>)}
                </span>
              )}
            </span>
          </div>
          <div className="her-ws-set">
            <b>{t('每秒几帧', 'Frames per second')}</b>
            <span className="her-seg" role="group" aria-label={t('每秒几帧', 'Frames per second')}>
              {WORKSHOP_FPS.map(fps => <button key={fps} disabled={draft.code === ''} className={info?.fps === fps ? 'on' : ''} onClick={() => changeInfo({ fps })}>{fps}</button>)}
            </span>
          </div>
          <div className="her-ws-set">
            <b>{t('大小', 'Size')}</b>
            <span className="her-row" style={{ margin: 0, flexWrap: 'nowrap' }}>
              <span className="her-seg" role="group" aria-label={t('大小', 'Size')}>
                <button className={look.fit === 'contain' ? 'on' : ''} onClick={() => changeLook({ fit: 'contain' })}>{t('放中间', 'Contain')}</button>
                <button className={look.fit === 'cover' ? 'on' : ''} onClick={() => changeLook({ fit: 'cover' })}>{t('铺满', 'Cover')}</button>
              </span>
              {look.fit === 'contain' && <span className="her-range"><input type="range" min={30} max={100} value={Math.round(look.size * 100)} onChange={e => changeLook({ size: Number(e.target.value) / 100 })} /><i>{Math.round(look.size * 100)}%</i></span>}
            </span>
          </div>
          </details>
        </div>
      </div>

      {exporting && draft.code !== '' && <PixelExport code={draft.code} name={name.trim() || draft.name} look={look} onClose={() => setExporting(false)} />}
      <div className="her-ws-foot">
        <input className="her-input" aria-label={t('名字', 'Name')} value={name} maxLength={40} onChange={e => setName(e.target.value)} onBlur={e => rename(e.target.value)} />
        <button className="her-btn primary" disabled={busy || waiting !== undefined} title={waiting ?? t('存进像素动画列表；以后再存就是更新它', 'Save to the pixel animation list; saving again updates it')} onClick={() => void saveAnd()}>{busy ? t('正在试跑…', 'Testing…') : draft.saved === undefined ? t('💾 保存', '💾 Save') : t('💾 保存（更新）', '💾 Save (update)')}</button>
        <button className="her-btn" disabled={busy || waiting !== undefined} title={waiting} onClick={() => void useAsIntro()}>{t('当开机动画', 'Use as startup animation')}</button>
        <button className="her-btn" disabled={busy || waiting !== undefined} title={waiting} onClick={() => void useAsBackground()}>{t('当 dsh 对话背景', 'Use as DSH conversation background')}</button>
        <button className={`her-btn wechat${exporting ? ' on' : ''}`} disabled={waiting !== undefined} title={waiting ?? t('导出成 GIF：加到微信表情、发给朋友', 'Export as a GIF for WeChat stickers or sharing')} onClick={() => setExporting(x => !x)}>{t('📤 导出 GIF · 微信表情', '📤 Export GIF · WeChat sticker')}</button>
        <details className="her-ws-menu">
          <summary className="her-btn">{t('更多', 'More')}</summary>
          <div>
            <button className="her-btn small" disabled={draft.code === ''} onClick={exportJs}>{t('导出 .js', 'Export .js')}</button>
            <button className="her-btn small" onClick={() => {
              if (window.confirm(t('扔掉这个草稿？它的所有版本会放进 pixel-drafts/.removed，不会直接删掉；已经存进像素动画的不受影响。', 'Discard this draft? All its versions will move to pixel-drafts/.removed instead of being permanently deleted. Saved pixel animations are unaffected.'))) void herApi.draftRemove(id).then(onClose)
            }}>{t('扔掉草稿', 'Discard draft')}</button>
          </div>
        </details>
      </div>
      {waiting !== undefined && <p className="her-muted her-ws-waiting">{waiting}</p>}
      {note !== undefined && (
        <p className={note.kind === 'ok' ? 'her-ok' : 'her-danger'}>
          {note.text}
          {note.chat === true && window.__herOpenSession !== undefined && <> <button className="her-btn small" onClick={() => void openInDsh()}>{t('去对话里看看', 'Open the conversation')}</button></>}
        </p>
      )}
      <p className="her-faint">{t('草稿会自己存着，每一次改动都是新的一版，用 ‹ › 回到任意一版。', 'Drafts are saved automatically. Every change creates a new version; use ‹ › to return to any version.')}</p>
    </section>
  )
}
