/**
 * Where she appears (docs/设置页与编排设计.md §13): four places, each with
 * a switch of its own — in the wallpaper, floating on the desktop, in dsh's
 * page, on dsh's chat box — and the icon in the menu bar.
 */

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { desktopOffered, herApi, remotePage, type StateView } from './api.ts'
import { useT } from './i18n.tsx'
import { desktopStatus, wallpaperStatus, type DesktopStatus } from './desktop-status.ts'
import type { Apply } from './parts.tsx'

const frame = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
const Her = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g fill="var(--her-ink)" stroke="none">
    <circle cx={x} cy={y} r={3.2 * s} />
    <path d={`M${x - 4.4 * s} ${y + 10 * s}c0-4 ${2 * s}-${6 * s} ${4.4 * s}-${6 * s}s${4.4 * s} ${2 * s} ${4.4 * s} ${6 * s}z`} />
  </g>
)
/** Small drawings of each place, so the row says where at a glance. */
const PICTURES: Record<string, ReactNode> = {
  wallpaper: <><rect x="2" y="3" width="52" height="34" rx="4" fill="color-mix(in srgb, var(--her-ink) 22%, transparent)" stroke="var(--her-ink)" strokeWidth="1.4" /><Her x={41} y={18} s={1.25} /><rect x="8" y="9" width="24" height="17" rx="2" {...frame} fill="var(--her-paper)" /><path d="M8 13.5h24" {...frame} /></>,
  overlay: <><rect x="2" y="3" width="52" height="34" rx="4" {...frame} /><rect x="8" y="9" width="30" height="20" rx="2" {...frame} /><path d="M8 13.5h30" {...frame} /><Her x={42} y={22} s={1.25} /></>,
  pet: <><rect x="2" y="3" width="52" height="34" rx="4" {...frame} opacity=".45" /><rect x="26" y="10" width="24" height="20" rx="4" {...frame} fill="var(--her-paper)" /><Her x={44} y={17} /></>,
  web: <><rect x="16" y="10" width="38" height="27" fill="var(--her-ink)" opacity=".22" /><rect x="2" y="3" width="52" height="34" rx="4" {...frame} /><path d="M2 10h52M16 10v27M21 16h14M21 20h9M21 30h26" {...frame} /><Her x={43} y={16} /></>,
  avatar: <><rect x="2" y="3" width="52" height="34" rx="4" {...frame} /><rect x="9" y="22" width="38" height="10" rx="5" {...frame} /><circle cx="39" cy="19" r="4.6" fill="var(--her-ink)" /></>,
  tray: <><rect x="2" y="3" width="52" height="34" rx="4" {...frame} /><path d="M2 11h52" {...frame} /><rect x="38" y="5" width="10" height="4" rx="2" fill="var(--her-ink)" /></>,
}
const Picture = ({ name }: { name: string }) => <svg className="her-place-pic" viewBox="0 0 56 40" aria-hidden="true">{PICTURES[name]}</svg>

/** The six switches as the page shows them, in this order. */
type PlaceKey = 'wallpaper' | 'overlay' | 'pet' | 'web' | 'avatar' | 'tray'

export function chatBackgroundOn(state: StateView): boolean {
  const web = state.body.web
  // The wallpaper is its own layer now: on from its flag, or the old coupled wallpaper mode.
  return web.bg === true || (web.place === 'background' && web.scope === 'chat' && state.places.web && (remotePage || state.places.webAlways || !state.body.running || !!state.body.connectionIssue))
}

/** Same recovery action here and in 关于. A retry keeps the saved selection. */
export function DesktopNotice({ status, apply }: { status: DesktopStatus; apply: Apply }) {
  const t = useT()
  const [pending, setPending] = useState(false)
  const { action, detail, tone } = status
  if (!detail) return null
  const recover = async () => {
    setPending(true)
    try {
      await apply(action === 'retry' ? herApi.places({ wallpaper: true }) : action === 'restart' ? herApi.restartBody() : herApi.startBody())
    } finally {
      setPending(false)
    }
  }
  return (
    <p className={tone === 'bad' ? 'her-danger' : 'her-muted'} role="status">
      <span className={`her-dot ${tone}`} />{detail}
      {action && <button type="button" className="her-btn small" disabled={pending} onClick={() => void recover()}>
        {pending ? t('处理中…', 'Working…') : action === 'retry' ? t('重试壁纸', 'Retry wallpaper') : action === 'restart' ? t('重启桌面程序', 'Restart desktop app') : t('启动桌面程序', 'Start desktop app')}
      </button>}
    </p>
  )
}

/**
 * Where she appears, a row of switches under the picture on 总览: switch one
 * on and that place shows her in the picture above (and on your screen), off
 * and it is gone. "dsh中" is shown when on, also beside a desktop body.
 */
export function PlacesRow({ state, apply }: { state: StateView; apply: Apply }) {
  const t = useT()
  const p = state.places
  const body = state.body
  const offered = desktopOffered(body)
  const set = (change: Partial<StateView['places']>) => void apply(herApi.places(change)).then(ok => {
    if (!ok) return
    if (change.web) window.__herFloat?.setHidden(false)
    else if (change.web !== undefined || change.avatar !== undefined || change.petScale !== undefined) window.__herFloat?.refresh()
  })
  const webOn = chatBackgroundOn(state)
  const tiles: Array<{ key: PlaceKey; label: string; on: boolean; disabled: boolean; note?: string; change: (on: boolean) => Partial<StateView['places']> }> = [
    { key: 'wallpaper', label: t('壁纸里', 'In wallpaper'), on: offered && p.wallpaper, disabled: !offered, change: on => ({ wallpaper: on }) },
    { key: 'overlay', label: t('桌面上', 'On desktop'), on: offered && p.overlay, disabled: !offered, change: on => ({ overlay: on }) },
    { key: 'pet', label: t('浮动桌宠', 'Floating pet'), on: body.web.mode !== 'off', disabled: false, change: on => ({ pet: on }) },
    { key: 'web', label: t('在 dsh 中', 'In dsh'), on: webOn, disabled: false, change: on => ({ web: on }) },
    { key: 'avatar', label: t('dsh对话框上', 'On dsh chat box'), on: p.avatar, disabled: false, change: on => ({ avatar: on }) },
    { key: 'tray', label: state.platform === 'win32' ? t('托盘图标', 'Tray icon') : t('菜单栏图标', 'Menu bar icon'), on: offered && p.tray, disabled: !offered, change: on => ({ tray: on }) },
  ]
  const wallpaper = !state.off && offered && p.wallpaper ? wallpaperStatus(body) : undefined
  const notice = wallpaper ?? (!state.off && offered && !body.connected ? desktopStatus(body) : undefined)
  // Her size: seen on the slider at once, sent once the hand stops (a new size means a new window on the desktop).
  const [scale, setScale] = useState(p.petScale)
  const timer = useRef<ReturnType<typeof setTimeout>>()
  useEffect(() => { if (timer.current === undefined) setScale(p.petScale) }, [p.petScale])
  const resize = (value: number) => {
    setScale(value)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      timer.current = undefined
      set({ petScale: value })
    }, 450)
  }
  // Her small picture on the chat box: kept in this page's localStorage, like her drag position.
  const AVATAR_SIZE_KEY = 'dsh-her.web.avatarSize'
  const readAvatarSize = () => {
    try {
      const value = Number(localStorage.getItem(AVATAR_SIZE_KEY))
      return Number.isFinite(value) && value >= 30 && value <= 300 ? Math.round(value) : 80
    } catch { return 80 }
  }
  const [avatarSize, setAvatarSizeState] = useState(readAvatarSize)
  const resizeAvatar = (px: number) => {
    setAvatarSizeState(px)
    window.__herFloat?.setAvatarSize(px)
  }
  return (
    <section className="her-card her-places">
      <div className="her-places-row" role="group" aria-label={t('她出现在哪儿', 'Where she appears')}>
        {tiles.map(tile => (
          <label key={tile.key} className={`her-place-tile${tile.on ? ' on' : ''}${tile.disabled ? ' disabled' : ''}`} title={tile.disabled ? t('这台设备上没有桌面程序', 'No desktop app on this device') : undefined}>
            <Picture name={tile.key} />
            <span className="her-place-label">
              {tile.label}
              {tile.key === 'wallpaper' && wallpaper && <small role="status"><span className={`her-dot ${wallpaper.tone}`} />{wallpaper.label}</small>}
            </span>
            <input type="checkbox" aria-label={tile.label} checked={tile.on} disabled={tile.disabled || state.off} onChange={e => set(tile.change(e.target.checked))} />
          </label>
        ))}
      </div>
      {notice && <DesktopNotice status={notice} apply={apply} />}
      {(webOn || (offered && p.wallpaper)) && !body.web.canBackground && wallpaper === undefined
        ? <p className="her-warn">{t('还没有壁纸场景。请在「设计图 → 壁纸 → 平时」添加图片或视频。', 'No wallpaper scene yet. Add a picture or video under "Design → Wallpaper → Everyday".')}</p>
        : <p className="her-muted">{offered && t('「壁纸里」把场景铺在桌面图标后面。', '"In wallpaper" lays the scene behind the desktop icons.')}{t('「在 dsh 中」只设置对话背景，「dsh对话框上」只控制小头像。', '"In dsh" only sets the chat background; "On dsh chat box" only controls the small avatar.')}</p>}
      {webOn && body.web.canBackground && <details className="her-more"><summary>{t('调整对话背景的遮罩和朦胧', 'Adjust the chat background dim and blur')}</summary><VeilSliders state={state} apply={apply} /></details>}
      <div className="her-setrow her-places-size">
        <div><b>{t('桌宠大小', 'Pet size')}</b><span>{t('只调整浮动的桌宠，壁纸和对话背景始终铺满。', 'Only resizes the floating pet; the wallpaper and chat background always fill their space.')}</span></div>
        <span className="her-range">
          <input type="range" min={50} max={300} step={10} value={Math.round(scale * 100)} aria-label={t('桌宠大小', 'Pet size')} disabled={state.off} onChange={e => resize(Number(e.target.value) / 100)} />
          <i>{Math.round(scale * 100)}%</i>
        </span>
      </div>
      <div className="her-setrow">
        <div><b>{t('小头像大小', 'Chat avatar size')}</b><span>{t('只调整对话框上方的小头像。', 'Only resizes the small picture perched on the chat box.')}</span></div>
        <span className="her-range">
          <input type="range" min={40} max={200} step={10} value={avatarSize} aria-label={t('小头像大小', 'Chat avatar size')} disabled={state.off} onChange={e => resizeAvatar(Number(e.target.value))} />
          <i>{avatarSize}px</i>
        </span>
      </div>
      {state.off && <p className="her-faint">{t('她关着：右上角打开后，这几个开关才起作用。', 'She is off: turn her on in the upper-right corner before these switches take effect.')}</p>}
      {!state.off && !offered && <p className="her-faint">{t('这台设备上没有桌面程序：壁纸里、桌面上、菜单栏图标用不了。', 'No desktop app on this device: wallpaper, desktop, and menu bar icon are unavailable.')}</p>}
      {!state.off && offered && !p.wallpaper && !p.overlay && <p className="her-warn">{t('桌面上两处都关了：桌面上看不到她，但她还在听、还会出声，快捷键也能叫出对话小条。', 'Both desktop locations are off: you cannot see her on the desktop, but she can still listen and speak, and the shortcut can still open the chat bar.')}</p>}
    </section>
  )
}

/** As a background in the page: how clear the page reads over her. Seen at once; the same for every browser. */
export function VeilSliders({ state, apply }: { state: StateView; apply: Apply }) {
  const t = useT()
  const veil = state.body.web.veil
  const set = (change: { dim?: number; blur?: number }) => void apply(herApi.webVeil(change)).then(() => window.__herFloat?.refresh())
  return (
    <>
      <div className="her-setrow">
        <div><b>{t('遮罩', 'Dim')}</b><span>{t('越大，页面自己的底色盖得越多，字越清楚；越小，她越亮。', 'Higher values cover more of the page with its own background color, making text clearer; lower values make her brighter.')}</span></div>
        <span className="her-range"><input type="range" min={0} max={95} step={5} value={veil.dim} aria-label={t('遮罩', 'Dim')} onChange={e => set({ dim: Number(e.target.value) })} /><i>{veil.dim}%</i></span>
      </div>
      <div className="her-setrow">
        <div><b>{t('朦胧', 'Blur')}</b><span>{t('把她虚化一点，像隔着毛玻璃，打字时不抢眼。', 'Soften her as if seen through frosted glass, so she is less distracting while you type.')}</span></div>
        <span className="her-range"><input type="range" min={0} max={30} step={2} value={veil.blur} aria-label={t('朦胧', 'Blur')} onChange={e => set({ blur: Number(e.target.value) })} /><i>{veil.blur === 0 ? t('不虚化', 'No blur') : `${veil.blur}px`}</i></span>
      </div>
      <p className="her-faint">{t('在页面上也能调：点对话框上的她 → 小条右下角的 ⋯。', 'You can also adjust these on the page: click her on the chat box → ⋯ in the lower-right corner of the bar.')}</p>
    </>
  )
}
