/**
 * The picture on 总览 (docs/设置页与编排设计.md §15): one scene with
 * everything of hers as it really is now — the clip in the wallpaper, her
 * floating on top, her bubble, the talk bar, dsh's window in its skin with
 * her in the page and her small picture on the chat box — and a line from
 * each to a label saying what it is and how it is set. A label is a button
 * to where that is set. Places that are switched off show faded.
 */

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { StackedView } from '../../body/renderer/stacked.ts'
import type { ShowMedia } from '../dsh/web-body.ts'
import { desktopOffered, type StateView } from './api.ts'
import { chatBackgroundOn } from './Places.tsx'
import { useT } from './i18n.tsx'
import { desktopStatus, wallpaperStatus } from './desktop-status.ts'

type Tone = 'ok' | 'warn' | 'bad' | 'off'
export type ShowTarget = 'places' | 'stage' | 'look' | 'library' | 'skin' | 'voice' | 'speak' | 'guide'

/** A clip whose transparency is a mask below the colour: drawn through a canvas. */
function Stacked({ url, className }: { url: string; className: string }) {
  const holder = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const box = holder.current
    if (box === null) return
    const video = document.createElement('video')
    video.muted = true
    video.loop = true
    video.playsInline = true
    video.style.cssText = 'position:absolute;width:1px;height:1px;opacity:0;pointer-events:none'
    let view: StackedView
    try {
      video.src = new URL(url, document.baseURI).href
      view = new StackedView(video)
    } catch {
      return
    }
    view.canvas.className = 'her-show-canvas'
    box.append(video, view.canvas)
    void video.play().catch(() => {})
    return () => {
      video.pause()
      video.removeAttribute('src')
      video.load()
      box.replaceChildren()
    }
  }, [url])
  return <span ref={holder} className={className} />
}

function Media({ media, className }: { media: ShowMedia; className: string }) {
  if (media.kind === 'image') return <img className={className} src={media.url} alt="" draggable={false} />
  if (media.layout === 'stacked') return <Stacked url={media.url} className={className} />
  return <video className={className} src={media.url} muted loop autoPlay playsInline />
}

interface Callout {
  key: string
  n: number
  title: string
  tone: Tone
  text: string
  to: ShowTarget
  /** Whether it is in the picture now: off, it is gone, and so are its mark and line. */
  shown: boolean
  /** The thing itself, in % of the screen. */
  at: { x: number; y: number }
  /** The label: which edge of the picture it sits on, and how far along it (% of the picture). */
  side: 'left' | 'right' | 'top' | 'bottom'
  pos: number
}

/** The screen inside the picture, in % of the picture. */
const SCREEN = { left: 20, top: 10, width: 60, height: 76 }
const px = (x: number) => SCREEN.left + SCREEN.width * x / 100
const py = (y: number) => SCREEN.top + SCREEN.height * y / 100

/** How you talked to her: by voice she answers over her head, by typing in the talk bar (never both at once). */
type Talk = 'voice' | 'type'

export function Showcase({ state, onGo }: { state: StateView; onGo: (target: ShowTarget) => void }) {
  const t = useT()
  const [talk, setTalk] = useState<Talk>('voice')
  const body = state.body
  const places = state.places
  const offered = desktopOffered(body)
  const off = state.off
  const { desktop, pet } = state.show
  const avatar = body.web.avatar
  const voiceOk = state.voice.speaking.status === 'ready'
  const lastLine = [...state.talk.lines].reverse().find(line => line.who === 'her')?.text
  const said = lastLine === undefined ? t('你回来啦～今天过得怎么样？', 'Welcome back~ How was your day?') : [...lastLine].length > 30 ? `${[...lastLine].slice(0, 30).join('')}…` : lastLine
  const mac = state.platform === 'darwin'

  const wallpaper = !off && offered && places.wallpaper ? wallpaperStatus(body) : undefined
  const waiting = offered && !body.connected ? desktopStatus(body) : undefined
  const wallpaperOn = wallpaper?.tone === 'ok'
  const overlayOn = !off && offered && places.overlay && body.connected
  const webOn = !off && chatBackgroundOn(state)
  const avatarOn = !off && places.avatar
  const trayOn = offered && places.tray && body.connected

  /** Where her answer shows: over her head where she is seen (floating, else the wallpaper, else the page), or in the talk bar. */
  const bubbleAt = overlayOn ? { right: 4, bottom: 62, at: { x: 88, y: 30 } }
    : wallpaperOn ? { right: 8, bottom: 50, at: { x: 84, y: 44 } }
    : webOn && desktop !== undefined ? { right: 41, bottom: 63, at: { x: 52, y: 33 } }
    : undefined
  const barAt = overlayOn ? { right: 27, at: { x: 56, y: 86 } } : { right: 33, at: { x: 50, y: 86 } }
  const typing = talk === 'type' && !off

  const status = (on: boolean, has: boolean, name: string | undefined, none: string): { tone: Tone; text: string } =>
    off ? { tone: 'off', text: t('她关着', 'She is off') }
      : !on ? { tone: 'off', text: t('关着，在下面打开', 'Off; turn it on below') }
      : !has ? { tone: 'warn', text: none }
      : { tone: 'ok', text: name ?? t('显示着', 'Showing') }
  const noDesk = { tone: 'off' as const, text: t('这台设备上没有桌面程序', 'No desktop app on this device') }
  const reply: { tone: Tone; text: string } = off ? { tone: 'off', text: t('她关着', 'She is off') }
    : typing ? { tone: 'ok', text: t('打字时：在对话小条里，头顶不重复；同时出声', 'When typing: in the chat bar only, not repeated above her head; with audio') }
    : bubbleAt === undefined ? { tone: voiceOk ? 'ok' : 'warn', text: t('说话时：桌面和网页里都没开，只出声', 'When speaking: neither desktop nor web is enabled; audio only') }
    : { tone: voiceOk ? 'ok' : 'warn', text: voiceOk ? t('说话时：出声，字在她头顶', 'When speaking: audio plays and text appears above her head') : t('说话时：声音没准备好，只出字', 'When speaking: audio is not ready; text only') }

  const all: Callout[] = [
    { key: 'web', n: 1, title: t('dsh 对话背景', 'dsh chat background'), side: 'top', pos: px(54), at: { x: 38, y: 40 }, to: desktop === undefined ? 'library' : 'places', shown: webOn,
      ...status(webOn, desktop !== undefined, desktop?.name, t('还没有壁纸场景', 'No wallpaper scene yet')) },
    { key: 'tray', n: 2, title: mac ? t('菜单栏图标', 'Menu bar icon') : t('托盘图标', 'Tray icon'), side: 'top', pos: px(90), at: { x: 90, y: 2.4 }, to: 'places', shown: trayOn,
      ...(waiting && places.tray ? { tone: waiting.tone, text: waiting.label } : offered ? { tone: trayOn ? 'ok' as const : 'off' as const, text: trayOn ? t('点它出菜单', 'Click it to open the menu') : t('关着，在下面打开', 'Off; turn it on below') } : noDesk) },
    { key: 'dsh', n: 3, title: t('dsh 的皮肤', 'dsh skin'), side: 'left', pos: 20, at: { x: 5, y: 15 }, to: 'skin', shown: true,
      tone: state.skin === null ? 'off' : 'ok', text: state.skin ?? t('dsh 原样，可以换', 'Default dsh; can be changed') },
    { key: 'avatar', n: 4, title: t('dsh 对话框上', 'On dsh chat box'), side: 'left', pos: 55, at: { x: 44.5, y: 61 }, to: avatar === undefined ? 'library' : 'stage', shown: avatarOn,
      ...status(avatarOn, avatar !== undefined, t('点它打开对话小条', 'Click it to open the chat bar'), t('还没有头像素材', 'No avatar material yet')) },
    typing
      ? { key: 'reply', n: 5, title: t('她的回答', 'Her reply'), side: 'bottom', pos: px(barAt.at.x), at: barAt.at, to: 'speak', shown: true, ...reply }
      : { key: 'reply', n: 5, title: t('她的回答', 'Her reply'), side: 'right', pos: 36, at: bubbleAt?.at ?? { x: 88, y: 30 }, to: 'speak', shown: bubbleAt !== undefined && !off, ...reply },
    { key: 'desktop', n: 6, title: t('壁纸里', 'In wallpaper'), side: 'right', pos: 16, at: { x: 84, y: 11 }, to: wallpaperOn && desktop === undefined ? 'library' : state.stagePlaying ? 'stage' : 'look', shown: wallpaperOn,
      ...(wallpaper && !wallpaperOn ? { tone: wallpaper.tone, text: wallpaper.label }
        : offered ? status(wallpaperOn, desktop !== undefined, desktop?.name, t('还没有桌面的图或视频', 'No desktop image or video yet')) : noDesk) },
    { key: 'pet', n: 7, title: t('桌面上的她', 'Her on the desktop'), side: 'right', pos: 63, at: { x: 91.5, y: 68 }, to: overlayOn && pet === undefined ? 'library' : state.stagePlaying ? 'stage' : 'look', shown: overlayOn,
      ...(!off && waiting && places.overlay ? { tone: waiting.tone, text: waiting.label } : offered ? status(overlayOn, pet !== undefined, pet?.name, t('还没有宠物的图或视频', 'No pet image or video yet')) : noDesk) },
  ]
  // Something switched off: its label leads to the switches under the picture.
  const callouts = all.map(c => (c.shown || c.key === 'dsh' || c.key === 'reply' ? c : { ...c, to: 'places' as const }))
  /** Where a label's line leaves it, in % of the picture. */
  const from = (c: Callout): { x: number; y: number } =>
    c.side === 'left' ? { x: SCREEN.left - 1.4, y: c.pos } : c.side === 'right' ? { x: SCREEN.left + SCREEN.width + 1.4, y: c.pos }
      : c.side === 'top' ? { x: c.pos, y: SCREEN.top - 2.4 } : { x: c.pos, y: SCREEN.top + SCREEN.height + 2.4 }
  const figure = (className: string): ReactNode => (pet !== undefined
    ? <span className={className}><Media media={pet} className="her-show-fill" /></span>
    : <span className={`${className} none`} />)

  return (
    <section className="her-card her-show">
      <div className="her-row her-show-head">
        <h2>{t('她现在的样子', 'How she looks now')}</h2>
        <span className="her-faint her-grow">{t('真正在显示的图和视频。点文字去设置；下面的开关打开哪儿，她就出现在哪儿。', 'The actual images and videos on display. Click text to configure; use the switches below to choose where she appears.')}</span>
        <span className="her-seg" role="group" aria-label={t('你怎么跟她说', 'How you talk to her')}>
          <button className={talk === 'voice' ? 'on' : ''} aria-pressed={talk === 'voice'} onClick={() => setTalk('voice')}>{t('说话时', 'When speaking')}</button>
          <button className={talk === 'type' ? 'on' : ''} aria-pressed={talk === 'type'} onClick={() => setTalk('type')}>{t('打字时', 'When typing')}</button>
        </span>
      </div>
      <div className="her-show-stage">
        <div className="her-show-screen">
          {wallpaperOn && desktop !== undefined && <span className="her-show-desk"><Media media={desktop} className="her-show-fill cover" /></span>}
          {wallpaperOn && desktop === undefined && <span className="her-show-desk none">{t('壁纸里还没有图或视频', 'No image or video in the wallpaper yet')}</span>}
          <div className="her-show-menubar"><i /><i /><i /><span className="her-grow" />{trayOn && <b>{t('她', 'Her')}</b>}<em>9:41</em></div>
          <div className="her-show-dsh">
            <div className="her-show-side"><i /><i className="on" /><i /><i /></div>
            <div className="her-show-chat">
              {webOn && desktop !== undefined && <span className="her-show-webbg" style={{ ['--veil' as string]: `${body.web.veil.dim}%`, ['--soft' as string]: `${body.web.veil.blur / 4}px` }}><Media media={desktop} className="her-show-fill cover" /></span>}
              <p className="you" /><p /><p className="short" /><p className="you short" />
              <div className="her-show-box">
                <span>{t('想和她说点什么…', 'Say something to her…')}</span>
                {avatarOn && (
                  <span className={`her-show-ava${avatar === undefined ? ' none' : ''}`}>
                    {avatar?.videoUrl !== undefined ? <video src={avatar.videoUrl} muted loop autoPlay playsInline />
                      : avatar?.clipUrl !== undefined ? <Stacked url={avatar.clipUrl} className="her-show-fill" />
                      : avatar !== undefined && avatar.url !== '' ? <img src={avatar.url} alt="" draggable={false} /> : null}
                  </span>
                )}
              </div>
            </div>
          </div>
          {overlayOn && figure('her-show-pet')}
          {!typing && bubbleAt !== undefined && !off && (
            <div className="her-show-bubble" style={{ right: `${bubbleAt.right}%`, bottom: `${bubbleAt.bottom}%` }}><em>{t('「我回来了」', '“I’m back”')}</em>{said}</div>
          )}
          {typing && (
            <div className="her-show-bar" style={{ right: `${barAt.right}%` }}>
              <p className="you">{t('我回来了', 'I’m back')}</p>
              <p>{said}</p>
              <div className="her-show-bar-row"><span>{t('打字，或按住话筒说', 'Type, or hold the microphone to speak')}</span><i /><i className="send" /></div>
            </div>
          )}
          {off && <span className="her-show-offchip">{t('她关着', 'She is off')}</span>}
          {callouts.filter(c => c.shown).map(c => <span key={c.key} className={`her-show-mark ${c.tone}`} style={{ left: `${c.at.x}%`, top: `${c.at.y}%` }}>{c.n}</span>)}
        </div>
        <svg className="her-show-lines" aria-hidden="true">
          {callouts.filter(c => c.shown).map(c => {
            const a = from(c)
            return <line key={c.key} className={c.tone} x1={`${a.x}%`} y1={`${a.y}%`} x2={`${px(c.at.x)}%`} y2={`${py(c.at.y)}%`} />
          })}
        </svg>
        {callouts.map(c => (
          <button key={c.key} className={`her-show-label ${c.side} ${c.tone}${c.shown ? '' : ' gone'}`} style={c.side === 'left' || c.side === 'right' ? { top: `${c.pos}%` } : { left: `${c.pos}%` }} onClick={() => onGo(c.to)}>
            <b><i>{c.n}</i>{c.title}</b>
            <small><span className={`her-dot ${c.tone}`} />{c.text}</small>
          </button>
        ))}
      </div>
    </section>
  )
}

/** Her 三视图 on 总览: the one picture every other picture and clip of her is made from. */
export function SheetCard({ state, onGo }: { state: StateView; onGo: (target: ShowTarget) => void }) {
  const t = useT()
  const sheet = state.sheet
  return (
    <section className="her-card her-sheet">
      <div className="her-sheet-pic">
        {sheet === null
          ? <button className="her-sheet-none" onClick={() => onGo('guide')}><b>{t('还没有三视图', 'No character sheet yet')}</b><span>{t('正面、侧面、背面，画在一张图里。照着「素材指南」做一张，传到素材库。', 'Front, side, and back views in one image. Follow the “Material Guide” to make one, then upload it to the material library.')}</span></button>
          : <a href={sheet.url} target="_blank" rel="noreferrer" title={t('点开看大图', 'Open full-size image')}><img src={sheet.url} alt={`${state.character.name}${t(' 的三视图', "'s character sheet")}`} /></a>}
      </div>
      <div className="her-sheet-text">
        <h2>{state.character.name}{t(' 的三视图', "'s character sheet")}</h2>
        <p className="her-muted">{t('她的基础形象。头像、桌面、宠物的每一张图、每一段视频，都拿这张当参考来做，所以她在哪儿都是同一个人。', 'Her base appearance. Every avatar, desktop, and pet image or clip uses this as a reference, so she remains the same person everywhere.')}</p>
        <div className="her-sheet-flow" aria-hidden="true"><span>{t('定妆照', 'Reference portrait')}</span><i /><span className="on">{t('三视图', 'Character sheet')}</span><i /><span>{t('头像', 'Avatar')}</span><span>{t('桌面', 'Desktop')}</span><span>{t('宠物', 'Pet')}</span><span>{t('开机动画', 'Opening animation')}</span></div>
        <div className="her-row">
          <button className="her-btn primary" onClick={() => onGo('guide')}>{t('素材指南：尺寸和提示词', 'Material Guide: sizes and prompts')}</button>
          <button className="her-btn" onClick={() => onGo('library')}>{sheet === null ? t('上传三视图', 'Upload character sheet') : t('换一张', 'Change image')}</button>
        </div>
      </div>
    </section>
  )
}
