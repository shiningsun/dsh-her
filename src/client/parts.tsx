/**
 * Pieces shared by the wizard and the management page. Each takes the latest
 * state and `apply`, which sends a change and takes the state the brain
 * answers with (the page never shows a local guess).
 */

import { useEffect, useState } from 'react'
import { serviceOf, VOICES, type VoiceService } from '../core/voices.ts'
import { choiceClass, choiceNote, SERVICE_SHORT, voiceLabel, type Translator } from './choice.tsx'
import { desktopHere, desktopOffered, herApi, modelCatalog, playAudio, remotePage, type ModelGroup, type Result, type StateView } from './api.ts'
import { BodyManual } from './BodyManual.tsx'
import { MingSection } from './MingVoice.tsx'
import { DesktopNotice, VeilSliders } from './Places.tsx'
import { desktopStatus } from './desktop-status.ts'
import { DashscopeKey } from './VoiceServices.tsx'
import type { VoicesView } from './api.ts'
import { insideFolder, uploadFiles, worthSending, type UploadProgress } from './upload.ts'
import { cardFromPng } from '../core/persona-card.ts'
import { useT } from './i18n.tsx'

export type Apply = (call: Promise<Result<{ state: StateView }>>) => Promise<boolean>

export const MODE_TEXT = (t: Translator): Record<string, { title: string; desc: string }> => ({
  overlay: { title: t('浮在最上层', 'Above all windows'), desc: t('像桌宠一样在所有窗口上面，可以拖动、点她', 'Like a desktop pet above every window; drag her or click her') },
  wallpaper: { title: t('住在壁纸里', 'In the wallpaper'), desc: t('在桌面图标和所有窗口下面，只看不点；按快捷键叫她出来', 'Below desktop icons and all windows; look but do not click, and use the shortcut to call her out') },
  window: { title: t('普通窗口', 'Regular window'), desc: t('一个可以关掉的窗口', 'A window you can close') },
})

export function Dot({ tone }: { tone: 'ok' | 'warn' | 'bad' | 'off' }) {
  return <span className={`her-dot ${tone === 'off' ? '' : tone}`} />
}

export function BodyStatus({ state, apply }: { state: StateView; apply: Apply }) {
  const t = useT()
  const [manual, setManual] = useState(false)
  const body = state.body
  const install = body.install
  const busy = install.state === 'checking' || install.state === 'downloading' || install.state === 'installing'
  const progress = busy && (
    <div>
      <div className="her-progress"><div style={{ width: `${install.total ? Math.round(((install.done ?? 0) / install.total) * 100) : 0}%` }} /></div>
      <p className="her-muted">{install.state === 'checking' ? t('正在看有没有新版本…', 'Checking for a new version…') : install.state === 'installing' ? t('正在安装…', 'Installing…') : t(`正在下载身体程序 ${install.latest ?? ''}（${mb(install.done)} / ${mb(install.total)} MB）`, `Downloading desktop app ${install.latest ?? ''} (${mb(install.done)} / ${mb(install.total)} MB)`)}</p>
      {install.state === 'downloading' && (
        <div className="her-row">
          {install.installed === undefined
            ? <button className="her-btn small" title={t('不装桌面程序，她只住在 dsh 网页里；以后想装，在这里还能装', 'Do not install the desktop app; she will live only in the dsh web page. You can install it here later.')} onClick={() => void apply(herApi.bodyChoose('dsh'))}>{t('只要 dsh 版', 'dsh only')}</button>
            : <button className="her-btn small" onClick={() => void apply(herApi.bodyCancel())}>{t('取消', 'Cancel')}</button>}
          <button className="her-btn link" onClick={() => { setManual(true); void apply(herApi.bodyCancel()) }}>{t('太慢？换成用下载软件下载', 'Too slow? Download with a download manager')}</button>
        </div>
      )}
    </div>
  )
  const failed = install.state === 'failed' && <p className="her-danger">{t('下载安装没成功：', 'Download and installation failed: ')}{install.error}</p>
  // Nothing to install for whoever is looking: she is in this page.
  if (!desktopOffered(body)) {
    return (
      <div>
        {body.web.connected
          ? <p><Dot tone="ok" />{t(`她住在这个 dsh 网页里（${webWhere(t, body.web)}）。不用安装任何东西，用手机或别的电脑打开这个网页，她也在。`, `She lives in this dsh web page (${webWhere(t, body.web)}). Nothing needs to be installed; open this page on a phone or another computer and she will be there too.`)}</p>
          : body.web.mode === 'off'
            ? <p><Dot tone="off" />{t('你把她从网页里关了：在"放在哪里"可以打开。', 'You turned her off on the web page. You can turn her on under "Where she lives".')}</p>
            : <p><Dot tone="warn" />{t('她正在进到这个网页里…', 'She is appearing on this page…')}</p>}
        <p className="her-muted">{remotePage ? t(`dsh 跑在另一台电脑（${platformName(state.platform)}）上，你是从别的设备打开这个网页的，所以这里不需要桌面程序。`, `dsh runs on another computer (${platformName(state.platform)}), and you opened this page from another device, so no desktop app is needed here.`) : t(`dsh 跑在 ${platformName(state.platform)} 上，这个系统没有桌面程序，她就住在网页里。`, `dsh runs on ${platformName(state.platform)}. This system has no desktop app, so she lives on the web page.`)}</p>
      </div>
    )
  }
  if (body.connected) {
    return (
      <div>
        <p><Dot tone="ok" />{t(`身体已连上（${body.info?.os}，版本 ${body.info?.version}）`, `Desktop app connected (${body.info?.os}, version ${body.info?.version})`)}{body.pack === undefined ? '' : t(`，外形：${body.pack.name}`, `, appearance: ${body.pack.name}`)}</p>
        {install.restart === true && (
          <div className="her-row">
            <span>{t(`新版本 ${install.installed} 已经装好，重启一下身体就用上了。`, `Version ${install.installed} is installed. Restart the desktop app to use it.`)}</span>
            <button className="her-btn primary" onClick={() => void apply(herApi.restartBody())}>{t('重启身体', 'Restart desktop app')}</button>
          </div>
        )}
        {progress}
        {failed}
        {manual && <BodyManual apply={apply} onInstalled={() => setManual(false)} />}
      </div>
    )
  }
  return (
    <div>
      {body.web.connected && <p><Dot tone="ok" />{t(`她现在住在这个网页里（${webWhere(t, body.web)}）。`, `She currently lives on this web page (${webWhere(t, body.web)}).`)}</p>}
      {(body.running || body.canStart || body.connectionIssue) && <DesktopNotice status={desktopStatus(body)} apply={apply} />}
      {!body.running && !body.canStart && <InstallWays state={state} />}
      {!body.running && !body.canStart && !busy && (
        <div className="her-row">
          <button className="her-btn primary" onClick={() => { setManual(false); void apply(install.choice === 'dsh' ? herApi.bodyChoose('both') : herApi.installBody()) }}>{install.choice === 'dsh' ? t('改成 dsh + 桌面版', 'Switch to dsh + desktop') : install.state === 'failed' ? t('再下载一次', 'Download again') : t('直接下载安装', 'Download and install')}</button>
          <button className={`her-btn ${manual ? 'primary' : ''}`} onClick={() => setManual(!manual)}>{t('用下载软件下载', 'Use a download manager')}</button>
          {install.choice !== 'dsh' && <button className="her-btn" onClick={() => void apply(herApi.bodyChoose('dsh'))}>{t('只要 dsh 版', 'dsh only')}</button>}
          <span className="her-muted">{t('桌面程序是一个单独的小程序（Mac 约 150 MB，Windows 约 210 MB），装在 dsh-her 自己的文件夹里，装好就自动启动。直接下载慢的话，可以复制链接用下载软件下。', 'The desktop app is a separate small program (about 150 MB on Mac and 210 MB on Windows), installed in dsh-her’s own folder and started automatically after installation. If the direct download is slow, copy the link into a download manager.')}</span>
        </div>
      )}
      {progress}
      {failed}
      {manual && !body.canStart && <BodyManual apply={apply} onInstalled={() => setManual(false)} />}
    </div>
  )
}

/** The two installation options in a line: which one this is, and what the other would be. */
function InstallWays({ state }: { state: StateView }) {
  const t = useT()
  const install = state.body.install
  const busy = install.state === 'checking' || install.state === 'downloading' || install.state === 'installing'
  if (install.choice === 'dsh') return <p className="her-muted">{t('现在是 ', 'Using ')}<b>{t('dsh 版', 'dsh only')}</b>{t('：她住在 dsh 网页里，不装桌面程序。想让她也住到桌面上、壁纸里，就改成 dsh + 桌面版。', ': she lives in the dsh web page, with no desktop app installed. Switch to dsh + desktop if you also want her on the desktop or in the wallpaper.')}</p>
  return (
    <p className="her-muted">
      {t('有两种装法：', 'There are two installation options: ')}<b>{t('dsh 版', 'dsh only')}</b>{t('（她住在 dsh 网页里）和 ', '(she lives in the dsh web page) and ')}<b>{t('dsh + 桌面版', 'dsh + desktop')}</b>{t('（再加一个桌面程序，她能住到桌面上、壁纸里）。默认是 dsh + 桌面版，dsh 启动后桌面程序会自己下载安装', '(adds a desktop app so she can live on the desktop or in the wallpaper). The default is dsh + desktop; the desktop app downloads and installs itself after dsh starts')}{busy ? t('，现在正在下', ', and it is downloading now') : ''}{t('；只想要 dsh 版，点"只要 dsh 版"。', '; if you only want dsh, click "dsh only".')}
    </p>
  )
}

const webWhere = (t: Translator, web: StateView['body']['web']) => (web.place === 'pet' ? t('右下角，能拖动', 'bottom-right corner, draggable') : web.scope === 'page' ? t('整个页面的背景', 'background of the entire page') : t('对话窗口的背景', 'background of the conversation window'))

const mb = (bytes: number | undefined) => ((bytes ?? 0) / 1e6).toFixed(0)

/** The name of the system dsh runs on. */
export function platformName(platform: string): string {
  return platform === 'darwin' ? 'macOS' : platform === 'win32' ? 'Windows' : platform === 'linux' ? 'Linux' : platform
}

export function PackPicker({ state, apply }: { state: StateView; apply: Apply }) {
  const t = useT()
  const body = state.body
  const imp = state.import
  // With no body here the list still shows, to tidy up; choosing waits for one.
  const live = body.connected || body.web.connected
  return (
    <div>
      {!live && <p className="her-muted">{t('身体连上之后才能选外形；不用的可以先移走。', 'Connect the desktop app before choosing an appearance. You can move unused ones aside now.')}</p>}
      {live && <Presets state={state} apply={apply} />}
      <div className="her-grid">
        {body.packs.map(pack => (
          <div key={pack.packId} className="her-choice-wrap">
            <button className={`her-choice ${pack.packId === body.activePack ? 'on' : ''}`} disabled={!live} onClick={() => void apply(herApi.usePack(pack.packId))}>
              {pack.name}
              <small>{choiceNote(t, pack.packId, body.activePack ?? '', `${pack.packId.startsWith('look:') ? t('多场景形象', 'Multi-scene look') : pack.layer === 'scene' ? t('壁纸场景', 'Wallpaper scene') : t('桌宠', 'Desktop pet')} · ${t(`${pack.actions.filter(a => !a.id.startsWith('scene_')).length} 个动作`, `${pack.actions.filter(a => !a.id.startsWith('scene_')).length} actions`)}${pack.emotions.length > 0 ? ` · ${t(`${pack.emotions.length} 种情绪`, `${pack.emotions.length} emotions`)}` : ''}`)}</small>
            </button>
            {pack.packId !== body.activePack && pack.packId !== 'look:stage' && (
              <button className="her-choice-x" aria-label={t(`移走「${pack.name}」`, `Move "${pack.name}" aside`)} title={t('移走（放进 .removed，不会直接删掉）', 'Move aside (into .removed; not permanently deleted)')} onClick={() => {
                if (window.confirm(t(`移走「${pack.name}」？\n它会放进 dsh-her 文件夹里的 .removed，不会直接删掉；编排里用到它的格子会显示"不在了"。`, `Move "${pack.name}" aside?\nIt will be moved into .removed in the dsh-her folder rather than permanently deleted. Any choreography cells using it will show that it is missing.`))) void apply(herApi.packRemove(pack.packId))
              }}>×</button>
            )}
          </div>
        ))}
        {body.packs.length === 0 && state.presets.list.length === 0 && <p className="her-muted">{t('还没有导入过外形包。', 'No appearance packs have been imported yet.')}</p>}
      </div>
      {live && <div className="her-row">
        {desktopHere(body)
          ? <button className="her-btn" disabled={imp.state === 'picking' || imp.state === 'running'} onClick={() => void apply(herApi.pickPack())}>{t('导入我的素材…', 'Import my assets…')}</button>
          : <UploadPack apply={apply} busy={imp.state === 'running'} />}
        <span className="her-muted">{desktopHere(body) ? t('会在身体那台电脑上弹出选择文件夹的窗口。', 'A folder picker will open on the computer running the desktop app.') : t('选一个素材文件夹，传上去就导入。', 'Choose an asset folder to upload and import it.')}{t('素材怎么做、怎么命名，见', 'See the ')}<a href="https://github.com/AIcivilization/dsh-her/blob/main/docs/素材生成提示词.md" target="_blank" rel="noreferrer">{t('素材规格', 'asset specifications')}</a>{t('。', ' for how to create and name assets.')}</span>
      </div>}
      {imp.state === 'picking' && <p className="her-muted">{t('请在桌面上弹出的窗口里选择素材文件夹…', 'Choose an asset folder in the desktop picker…')}</p>}
      {imp.state === 'running' && (
        <div>
          <div className="her-progress"><div style={{ width: `${imp.total === 0 ? 0 : Math.round((imp.done / imp.total) * 100)}%` }} /></div>
          <p className="her-muted">{imp.step}{t(`（${imp.done}/${imp.total}）`, ` (${imp.done}/${imp.total})`)}</p>
        </div>
      )}
      {(imp.state === 'done' || imp.state === 'failed') && (
        <ul className="her-report">
          {imp.lines.map((line, i) => <li key={i} className={line.level === 'error' ? 'her-danger' : line.level === 'warn' ? 'her-warn' : ''}>{line.level === 'ok' ? '✅' : line.level === 'warn' ? '⚠️' : '❌'} {line.text}</li>)}
        </ul>
      )}
    </div>
  )
}

/**
 * Ready-made looks from the release: nothing is shown until one is offered, so
 * the way in stays making her from your own pictures and clips.
 */
function Presets({ state, apply }: { state: StateView; apply: Apply }) {
  const t = useT()
  const { list, active } = state.presets
  const [error, setError] = useState<string>()
  useEffect(() => {
    void herApi.presetsList().then(result => { if (!result.ok) setError(result.message) })
  }, [])
  if (list.length === 0) return error === undefined ? null : <p className="her-faint">{t('现成的形象暂时读不到：', 'Ready-made looks are temporarily unavailable: ')}{error}</p>
  const here = (id: string, kind: string) => state.body.packs.some(p => p.packId === (kind === 'look' ? `look:${id}` : id))
  return (
    <div>
      <label className="her-label">{t('现成的形象（点一下就用，不用自己做）', 'Ready-made looks (click to use; no need to make your own)')}</label>
      <div className="her-grid">
        {list.map(preset => {
          const installed = here(preset.id, preset.kind)
          const fetching = active?.id === preset.id && active.state === 'downloading'
          return (
            <button key={preset.id} className="her-choice" disabled={active?.state === 'downloading'} onClick={() => void apply(installed ? herApi.usePack(preset.kind === 'look' ? `look:${preset.id}` : preset.id) : herApi.presetUse(preset.id))}>
              {preset.preview !== undefined && <img src={`/api/dsh-her/web/preset-preview?id=${preset.id}`} alt="" style={{ display: 'block', width: '100%', borderRadius: 6, marginBottom: 6 }} />}
              {preset.name}
              <small>{fetching ? t(`正在下载 ${Math.round((active.done / Math.max(1, active.total)) * 100)}%`, `Downloading ${Math.round((active.done / Math.max(1, active.total)) * 100)}%`) : installed ? t('已经有了，点一下换上', 'Already installed; click to use') : <>{preset.desc ?? ''}{t(`（${Math.max(1, Math.round(preset.size / 1e6))} MB）`, ` (${Math.max(1, Math.round(preset.size / 1e6))} MB)`)}</>}</small>
            </button>
          )
        })}
      </div>
      {active?.state === 'downloading' && <button className="her-btn small" onClick={() => void apply(herApi.presetCancel())}>{t('取消下载', 'Cancel download')}</button>}
      {active?.state === 'failed' && <p className="her-error">{t('没能下载：', 'Download failed: ')}{active.error}</p>}
    </div>
  )
}


/**
 * Her conversations: all kept in her workspace in dsh. Which one you are in,
 * a new one, an earlier one; when a new one starts by itself (off by default).
 */
export function TalkCard({ state, apply }: { state: StateView; apply: Apply }) {
  const t = useT()
  const { talk } = state
  const open = (id: string) => window.__herOpenSession?.(id)
  const canOpen = window.__herOpenSession !== undefined
  const others = talk.segments.filter(s => s.id !== talk.current)
  const { split } = talk
  return (
    <>
      <section className="her-card">
        <div className="her-setrow">
          <div><b>{talk.segment?.title ?? t('还没有对话', 'No conversation yet')}</b><span>{t(`现在这一段${talk.size === undefined ? '' : `，${talk.size}`}。你在哪儿和她说（桌面、网页、打字、说话），都进这一段，存在 dsh 左侧的"她"工作区里。`, `This is the current conversation${talk.size === undefined ? '' : `, ${talk.size}`}. However you talk to her—desktop, web, typing, or voice—it all goes into this conversation in the "Her" workspace on the left side of dsh.`)}</span></div>
          <span className="her-row" style={{ margin: 0, flexWrap: 'nowrap' }}>
            {canOpen && talk.current !== null && <button className="her-btn" onClick={() => open(talk.current!)}>{t('在 dsh 里看', 'Open in dsh')}</button>}
            <button className="her-btn primary" onClick={() => void apply(herApi.talkNew())}>{t('新开一段', 'New conversation')}</button>
          </span>
        </div>
        <p className="her-faint">{t('她记得的事每一段都能用上，新开一段不会让她忘了你。', 'What she remembers is available in every conversation; starting a new one will not make her forget you.')}</p>
      </section>
      {others.length > 0 && (
        <section className="her-card">
          <h2>{t('之前的对话', 'Previous conversations')}</h2>
          <ul className="her-list">
            {others.slice(0, 8).map(s => (
              <li key={s.id}>
                <span className="grow">{s.title}</span>
                {canOpen && <button className="her-btn small" onClick={() => open(s.id)}>{t('看', 'View')}</button>}
                <button className="her-btn small" title={t('之后说的话就进这一段', 'Future messages will go into this conversation')} onClick={() => void apply(herApi.talkResume(s.id))}>{t('接着这段聊', 'Resume')}</button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="her-card">
        <h2>{t('自动新开一段', 'Start new conversations automatically')}</h2>
        <div className="her-setrow">
          <div><b>{t('隔了很久没说话', 'After a long silence')}</b><span>{t('再开口时就是新的一段。', 'Speaking again starts a new conversation.')}</span></div>
          <select className="her-select" style={{ width: 130 }} value={split.idleHours ?? ''} onChange={e => void apply(herApi.talkSplit({ idleHours: e.target.value === '' ? null : Number(e.target.value) }))}>
            <option value="">{t('不按时间', 'Not based on time')}</option>
            {[2, 6, 12, 24].map(h => <option key={h} value={h}>{t(`隔 ${h} 小时`, `After ${h} hours`)}</option>)}
          </select>
        </div>
        <div className="her-setrow">
          <div><b>{t('这一段太长了', 'When a conversation gets too long')}</b><span>{t('越长，她每次回答越慢、越贵。', 'The longer it gets, the slower and more expensive each reply becomes.')}</span></div>
          <select className="her-select" style={{ width: 130 }} value={split.maxTokens ?? ''} onChange={e => void apply(herApi.talkSplit({ maxTokens: e.target.value === '' ? null : Number(e.target.value) }))}>
            <option value="">{t('不按长度', 'Not based on length')}</option>
            {[30_000, 60_000, 100_000].map(n => <option key={n} value={n}>{t(`约 ${n / 10_000} 万字`, `About ${n / 1_000}k characters`)}</option>)}
          </select>
        </div>
        <div className="her-setrow">
          <div><b>{t('每天一段', 'One conversation per day')}</b><span>{t('每天第一次说话时新开一段。', 'Start a new conversation with the first message each day.')}</span></div>
          <input type="checkbox" checked={split.daily} onChange={e => void apply(herApi.talkSplit({ daily: e.target.checked }))} />
        </div>
        <p className="her-faint">{t('默认都关着：一直接着同一段说。打开的几条里，满足任何一条就新开。', 'All are off by default, so the same conversation continues. If several are enabled, meeting any condition starts a new one.')}</p>
      </section>
    </>
  )
}

const QUIET_CHOICES = (t: Translator): Array<[string, number, number]> => [
  [t('23:30 到 8:30', '23:30 to 8:30'), 1410, 510],
  [t('22:00 到 9:00', '22:00 to 9:00'), 1320, 540],
  [t('一直可以', 'Always available'), 0, 0],
]

/** Her speaking first: whether, how often, when not; focus; why she is quiet right now; a try. */
export function InitiativeCard({ state, apply }: { state: StateView; apply: Apply }) {
  const t = useT()
  const { settings, focus, why, today, last } = state.initiative
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const here = state.body.connected || state.body.web.connected
  const quietChoices = QUIET_CHOICES(t)
  const tryNow = async () => {
    setBusy(true)
    setError(undefined)
    const result = await herApi.initiativeTry()
    setBusy(false)
    if (!result.ok) setError(result.message)
  }
  return (
    <>
      <section className="her-card">
        <div className="her-setrow">
          <div><b>{t('让她主动说话', 'Let her speak first')}</b><span>{t('你回到电脑前、有日子的事快到了、或者你们很久没说话时，她会自己说一句。你连着几次没回，她就慢慢少说，直到你先开口。', 'She will say something on her own when you return to the computer, when a dated event is approaching, or after you have not spoken for a long time. If you do not reply several times in a row, she will gradually speak less until you speak first.')}</span></div>
          <input type="checkbox" checked={settings.on} onChange={e => void apply(herApi.initiativeSet({ on: e.target.checked }))} />
        </div>
        {settings.on && (
          <>
            <div className="her-setrow">
              <div><b>{t('每天最多几次', 'Daily maximum')}</b><span>{t(`今天已经主动说了 ${today} 次。`, `She has spoken first ${today} ${today === 1 ? 'time' : 'times'} today.`)}</span></div>
              <select className="her-select" style={{ width: 110 }} value={settings.perDay} onChange={e => void apply(herApi.initiativeSet({ perDay: Number(e.target.value) }))}>
                {[1, 2, 3, 5, 8].map(n => <option key={n} value={n}>{t(`${n} 次`, `${n} ${n === 1 ? 'time' : 'times'}`)}</option>)}
              </select>
            </div>
            <div className="her-setrow">
              <div><b>{t('安静时段', 'Quiet hours')}</b><span>{t('这段时间里她不先开口。', 'She will not speak first during this period.')}</span></div>
              <select className="her-select" style={{ width: 150 }} value={`${settings.quietFrom}-${settings.quietTo}`} onChange={e => { const [from, to] = e.target.value.split('-').map(Number); void apply(herApi.initiativeSet({ quietFrom: from!, quietTo: to! })) }}>
                {quietChoices.map(([label, from, to]) => <option key={`${from}-${to}`} value={`${from}-${to}`}>{from === 0 && to === 0 ? t('没有安静时段', 'No quiet hours') : label}</option>)}
                {!quietChoices.some(([, from, to]) => from === settings.quietFrom && to === settings.quietTo) && <option value={`${settings.quietFrom}-${settings.quietTo}`}>{t('自定义', 'Custom')}</option>}
              </select>
            </div>
          </>
        )}
      </section>
      {settings.on && (
        <section className="her-card">
          <h2>{t('专注', 'Focus')}</h2>
          <div className="her-setrow">
            <div><b>{focus.on ? (focus.until === -1 ? t('专注中，到你关掉为止', 'Focused until you turn it off') : t(`专注中，到 ${new Date(focus.until).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`, `Focused until ${new Date(focus.until).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`)) : t('先别打扰我', 'Do not disturb me for now')}</b><span>{t('开会、打游戏时用：她不先开口；你找她说话不受影响。', 'Use during meetings or games: she will not speak first, but you can still talk to her.')}</span></div>
            <span className="her-row" style={{ margin: 0, flexWrap: 'nowrap' }}>
              {focus.on
                ? <button className="her-btn" onClick={() => void apply(herApi.initiativeSet({ focus: 'off' }))}>{t('结束专注', 'End focus')}</button>
                : <><button className="her-btn" onClick={() => void apply(herApi.initiativeSet({ focus: 'span' }))}>{t('2 小时', '2 hours')}</button><button className="her-btn" onClick={() => void apply(herApi.initiativeSet({ focus: 'always' }))}>{t('到我关掉', 'Until I turn it off')}</button></>}
            </span>
          </div>
        </section>
      )}
      <section className="her-card">
        <h2>{t('现在', 'Now')}</h2>
        <div className="her-setrow">
          <div><b>{why === undefined ? t('她现在可以开口', 'She can speak now') : t(`她现在不会开口：${why}`, `She will not speak now: ${why}`)}</b><span>{last === undefined ? t('还没有主动说过话。', 'She has not spoken first yet.') : t(`最近一次：「${last.text}」`, `Most recent: “${last.text}”`)}</span></div>
          <button className="her-btn" disabled={busy || !here} title={here ? undefined : t('身体连上之后才能试', 'Connect the desktop app to try this')} onClick={() => void tryNow()}>{busy ? t('她在想…', 'She is thinking…') : t('让她说一句', 'Ask her to say something')}</button>
        </div>
        {error !== undefined && <p className="her-error">{error}</p>}
      </section>
    </>
  )
}

/** A materials folder from the browser to the brain, imported there (no desktop body to pick it on). */
function UploadPack({ apply, busy }: { apply: Apply; busy: boolean }) {
  const t = useT()
  const [progress, setProgress] = useState<UploadProgress>()
  const [error, setError] = useState<string>()
  const send = async (chosen: File[]) => {
    const files = chosen.filter(worthSending)
    if (files.length === 0) return setError(t('这个文件夹里没有素材（视频、图片）', 'This folder contains no assets (videos or images)'))
    setError(undefined)
    const created = await herApi.webNewBatch()
    if (!created.ok) return setError(created.message)
    try {
      await uploadFiles(files, file => `/api/dsh-her/web/upload?batch=${encodeURIComponent(created.batch)}&path=${encodeURIComponent(insideFolder(file))}`, setProgress)
    } catch (failure) {
      setProgress(undefined)
      return setError((failure as Error).message)
    }
    setProgress(undefined)
    const top = (chosen[0] as File & { webkitRelativePath?: string }).webkitRelativePath?.split('/')[0]
    const result = await herApi.webImportBatch(created.batch, top)
    if (!result.ok) setError(result.message)
    else await apply(Promise.resolve(result))
  }
  return (
    <>
      <label className={`her-btn ${busy || progress !== undefined ? 'her-disabled' : ''}`}>
        {progress === undefined ? t('上传素材文件夹…', 'Upload asset folder…') : t(`正在上传 ${progress.file}（${progress.total === 0 ? 0 : Math.round((progress.done / progress.total) * 100)}%）`, `Uploading ${progress.file} (${progress.total === 0 ? 0 : Math.round((progress.done / progress.total) * 100)}%)`)}
        <input type="file" hidden disabled={busy || progress !== undefined} {...{ webkitdirectory: '', directory: '' }} onChange={e => { void send([...(e.target.files ?? [])]); e.target.value = '' }} />
      </label>
      {error !== undefined && <p className="her-danger">{error}</p>}
    </>
  )
}

export function PersonaEditor({ state, apply, onSaved, saveLabel }: { state: StateView; apply: Apply; onSaved?: () => void; saveLabel?: string }) {
  const t = useT()
  const c = state.character
  const [name, setName] = useState(c.name)
  const [callYou, setCallYou] = useState(c.callYou)
  const [pronoun, setPronoun] = useState<string>(c.pronoun)
  const [persona, setPersona] = useState(c.persona)
  const [idea, setIdea] = useState('')
  const [busy, setBusy] = useState<'expand' | 'try' | 'save' | 'card'>()
  const [error, setError] = useState<string>()
  const [chat, setChat] = useState<Array<{ who: 'you' | 'her'; text: string }>>([])
  const [line, setLine] = useState('')
  const dirty = name !== c.name || callYou !== c.callYou || pronoun !== c.pronoun || persona !== c.persona

  const [card, setCard] = useState('')
  const readCard = async () => {
    setBusy('card')
    setError(undefined)
    const result = await herApi.personaCard(card)
    setBusy(undefined)
    if (!result.ok) return setError(result.message)
    setName(result.card.name)
    setPersona(result.card.persona)
    if (result.card.callYou !== '') setCallYou(result.card.callYou)
    setCard('')
  }
  /** A card as a file: text or JSON as it is, a card PNG for the character inside. */
  const cardFile = async (file: File) => {
    setError(undefined)
    if (/\.png$/i.test(file.name)) {
      const inside = cardFromPng(new Uint8Array(await file.arrayBuffer()))
      if (inside === undefined) return setError(t('这张图片里没有人设卡的内容', 'This image contains no character card data'))
      return setCard(inside)
    }
    setCard(await file.text())
  }

  const expand = async () => {
    setBusy('expand')
    setError(undefined)
    const result = await herApi.expandPersona({ name, idea, callYou, pronoun })
    setBusy(undefined)
    if (result.ok) setPersona(result.persona)
    else setError(result.message)
  }
  const tryOne = async () => {
    const message = line.trim()
    if (message === '') return
    setBusy('try')
    setLine('')
    const history = [...chat, { who: 'you' as const, text: message }]
    setChat(history)
    const result = await herApi.tryPersona({ name, persona, callYou, pronoun, history: chat, message })
    setBusy(undefined)
    setChat(result.ok ? [...history, { who: 'her', text: result.reply }] : history)
    if (!result.ok) setError(result.message)
  }
  const save = async () => {
    setBusy('save')
    const ok = await apply(herApi.saveCharacter({ name, persona, callYou, pronoun }))
    setBusy(undefined)
    if (ok) onSaved?.()
  }
  return (
    <div>
      <div className="her-row">
        <div style={{ flex: 1, minWidth: 140 }}><label className="her-label">{t('她的名字', 'Her name')}</label><input className="her-input" value={name} onChange={e => setName(e.target.value)} /></div>
        <div style={{ flex: 1, minWidth: 140 }}><label className="her-label">{t('她怎么称呼你', 'What she calls you')}</label><input className="her-input" value={callYou} placeholder={t('比如：阿文', 'For example: Wen')} onChange={e => setCallYou(e.target.value)} /></div>
        <div style={{ width: 120 }}>
          <label className="her-label">{t('提到你时用', 'Pronoun for you')}</label>
          <select className="her-select" value={pronoun} onChange={e => setPronoun(e.target.value)}>
            <option value="他">{t('他', 'He')}</option><option value="她">{t('她', 'She')}</option><option value="TA">TA</option>
          </select>
        </div>
      </div>
      <label className="her-label">{t('一句话描述她（可选），让模型帮你写成完整人设', 'Describe her in one sentence (optional), and let the model write a complete persona')}</label>
      <div className="her-row">
        <input className="her-input" style={{ flex: 1 }} value={idea} placeholder={t('比如：二十五岁的编剧，爱吐槽，喜欢猫和火锅', 'For example: a 25-year-old screenwriter with a sharp wit who loves cats and hot pot')} onChange={e => setIdea(e.target.value)} />
        <button className="her-btn" disabled={busy !== undefined || idea.trim() === ''} onClick={() => void expand()}>{busy === 'expand' ? t('正在写…', 'Writing…') : t('帮我写', 'Write it for me')}</button>
      </div>
      <label className="her-label">{t('已经有人设卡？贴进来或选文件（文字、JSON、带卡的 PNG），模型会拆成名字和人设，你看过再保存', 'Already have a character card? Paste it or choose a file (text, JSON, or PNG with card data). The model will extract the name and persona for you to review before saving.')}</label>
      <textarea className="her-textarea" style={{ minHeight: 64 }} value={card} placeholder={t('把人设卡的内容贴在这里', 'Paste the character card contents here')} onChange={e => setCard(e.target.value)} />
      <div className="her-row">
        <button className="her-btn" disabled={busy !== undefined || card.trim() === ''} onClick={() => void readCard()}>{busy === 'card' ? t('正在拆…', 'Extracting…') : t('拆成人设', 'Extract persona')}</button>
        <label className="her-btn">{t('选文件', 'Choose file')}<input type="file" accept=".txt,.md,.json,.png" style={{ display: 'none' }} onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file !== undefined) void cardFile(file) }} /></label>
      </div>
      <label className="her-label">{t('人设（可以直接改）', 'Persona (editable)')}</label>
      <textarea className="her-textarea" value={persona} onChange={e => setPersona(e.target.value)} />
      <label className="her-label">{t('先试聊几句（不会进她的记忆）', 'Try a few messages first (these will not enter her memory)')}</label>
      {chat.length > 0 && (
        <div className="her-chat">{chat.map((m, i) => <div key={i} className={m.who}>{m.who === 'you' ? t('你：', 'You: ') : t(`${name}：`, `${name}: `)}{m.text}</div>)}</div>
      )}
      <div className="her-row">
        <input className="her-input" style={{ flex: 1 }} value={line} placeholder={t('说一句试试', 'Say something to try it')} onChange={e => setLine(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') void tryOne() }} />
        <button className="her-btn" disabled={busy !== undefined || persona.trim() === ''} onClick={() => void tryOne()}>{busy === 'try' ? '…' : t('发送', 'Send')}</button>
      </div>
      {error !== undefined && <p className="her-error">{error}</p>}
      <div className="her-row">
        <button className="her-btn primary" disabled={busy !== undefined || (!dirty && onSaved === undefined)} onClick={() => void save()}>{saveLabel ?? t('保存', 'Save')}</button>
        {dirty ? <span className="her-warn">{t('有改动还没保存', 'Unsaved changes')}</span> : onSaved === undefined && <span className="her-muted">{t('✓ 已保存，她正在用这份人设', '✓ Saved; she is using this persona')}</span>}
      </div>
    </div>
  )
}

/** Shown when her cloud voice has no key (how to add one; never typed into this page) or no quota left. */
export function KeyHelp({ state }: { state: StateView }) {
  const t = useT()
  if (state.voice.speaking.status === 'no-quota') {
    return (
      <div className="her-warn">
        <p>{t('百炼账号的额度用完了，她现在只用文字回答。', 'Your Bailian account quota is exhausted, so she is answering with text only for now.')}</p>
        <p>{t('到阿里云百炼控制台开通按量付费；如果已经开通，把"仅使用免费额度"关掉。弄好后最多半分钟她就能说话，不用重启。', 'Enable pay-as-you-go billing in the Alibaba Cloud Bailian console. If it is already enabled, turn off "Use free quota only". She should be able to speak within 30 seconds, with no restart needed.')}</p>
        <p className="her-faint">{state.voice.speaking.error}</p>
      </div>
    )
  }
  return (
    <div className="her-warn">
      <p>{t('她的声音用阿里云百炼（CosyVoice），还没有 API Key，现在只用文字回答。', 'Her voice uses Alibaba Cloud Bailian (CosyVoice), but no API Key is configured, so she is answering with text only for now.')}</p>
      <p>{t('在「声音」页下面「你配的服务」的阿里云百炼里填 API Key（或者在上面"阿里云百炼"那个标签里填），不用重启。', 'Enter an API Key for Alibaba Cloud Bailian under "Your services" at the bottom of the "Voice" page (or in the "Alibaba Cloud Bailian" tab above). No restart is needed.')}</p>
      <p className="her-faint">{t('key 存进系统钥匙串', 'The key is stored in the system keychain')}{state.platform === 'darwin' ? '' : t('（这台电脑上是只有你能读的文件）', ' (in a file only you can read on this computer)')}{t('，不要贴到聊天里。', '; do not paste it into chats.')}</p>
    </div>
  )
}

const BUILTIN_VOICE_DESCRIPTIONS_EN: Record<string, string> = {
  'zh-CN-XiaoxiaoNeural': 'Warm and natural',
  'zh-CN-XiaoyiNeural': 'Lively and cute',
  'zh-TW-HsiaoChenNeural': 'Gentle, with a Taiwanese accent',
  'zh-TW-HsiaoYuNeural': 'Clear and bright, with a Taiwanese accent',
  'zh-CN-liaoning-XiaobeiNeural': 'Hearty, with a Northeastern dialect',
  'zh-CN-shaanxi-XiaoniNeural': 'Shaanxi dialect',
  'zh-HK-HiuMaanNeural': 'Cantonese',
  longanrou_v3: 'Gentle, like a close friend',
  longxing_v3: 'Warm and gentle, like the girl next door',
  longanhuan_v3: 'Cheerful and energetic',
  longanqin_v3: 'Friendly and upbeat',
  longanling_v3: 'Clever and lively',
  longhua_v3: 'Energetic and sweet',
  longfeifei_v3: 'Sweet and affectionate',
  longantai_v3: 'Cutesy, with a Taiwanese accent',
  longwan_v3: 'Delicate and soft-spoken',
  longyingling_v3: 'Warm and empathetic',
  longanwen_v3: 'Elegant and intellectual',
  longxiaochun_v3: 'Intellectual and positive',
}

export function VoicePicker({ state, apply, onSaved, saveLabel }: { state: StateView; apply: Apply; onSaved?: () => void; saveLabel?: string }) {
  const t = useT()
  const inUse = state.character.voice
  // Clicking a voice plays it and marks it to try; she only switches when you say so.
  const [trying, setTrying] = useState(inUse.id)
  const [speed, setSpeed] = useState(inUse.speed)
  const [error, setError] = useState<string>()
  const [playing, setPlaying] = useState<string>()
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string>()
  // One service at a time (tabs), starting on the one she uses.
  /** Local Ming cannot run where dsh runs (Windows for now): its tab is grey. */
  const mingOff = state.voice.ming.state === 'unsupported'
  /** A tab: a service of her own (edge, cosyvoice, ming), or one from outside, `ext:<provider>` (yours, or a plugin's). */
  const tabOf = (id: string): string => (serviceOf(id) === 'ext' ? `ext:${id.split(':')[1] ?? ''}` : serviceOf(id))
  const [service, setService] = useState<string>(mingOff && serviceOf(inUse.id) === 'ming' ? 'edge' : tabOf(inUse.id))
  const [voices, setVoices] = useState<VoicesView>()
  useEffect(() => {
    const load = () => void herApi.voicesGet().then(r => { if (r.ok) setVoices(r) })
    load()
    // A service added or a plugin shown below: its tab appears here.
    window.addEventListener('dsh-her:voices-changed', load)
    return () => window.removeEventListener('dsh-her:voices-changed', load)
  }, [])
  const yours = voices?.providers ?? []
  const plugins = (voices?.plugins ?? []).filter(p => p.shown)
  /** A voice's name, an outside one's too. */
  const labelOf = (id: string): string => {
    if (serviceOf(id) !== 'ext') return voiceLabel(t, state, id)
    if (id === inUse.id && state.voice.extName !== undefined) return state.voice.extName
    const [, provider = '', voice = ''] = /^ext:([\w-]+):(.*)$/.exec(id) ?? []
    const plugin = voices?.plugins.find(p => p.provider === provider)
    const own = plugin?.voices.find(v => v.id === voice) ?? (yours.find(p => p.id === provider)?.kind === 'mimo' ? voices?.mimoVoices.find(v => v.id === voice) : undefined)
    const where = plugin?.name ?? yours.find(p => p.id === provider)?.name ?? provider
    return own === undefined ? `${where}·${voice || t('默认', 'Default')}` : t(`${own.name}（${where}）`, `${own.name} (${where})`)
  }
  const paidOf = (id: string) => {
    const [, provider = '', voice = ''] = /^ext:([\w-]+):(.*)$/.exec(id) ?? []
    return voices?.plugins.find(p => p.provider === provider)?.voices.find(v => v.id === voice)?.paid === true
  }
  const serviceShort = SERVICE_SHORT(t)
  const { status: speaking, error: speakingError } = state.voice.speaking
  const listen = async (which: string) => {
    if (saving) return
    setSaveError(undefined)
    setTrying(which)
    setPlaying(which)
    setError(undefined)
    const result = await herApi.previewVoice(which, speed, t(`你好呀，我是${state.character.name}，我在你桌面上等你好久啦。今天过得怎么样？`, `Hi, I'm ${state.character.name}. I've been waiting for you on your desktop for so long. How was your day?`))
    setPlaying(undefined)
    if (result.ok) playAudio(result.audio, result.format)
    else setError(result.message)
  }
  const save = async () => {
    setSaving(true)
    setSaveError(undefined)
    const result = await herApi.saveCharacter({ voice: trying, speed })
    setSaving(false)
    // Keep failures beside the confirmation button, even after the next state poll.
    if (!result.ok) return setSaveError(result.message)
    if (await apply(Promise.resolve(result))) onSaved?.()
  }
  const changed = trying !== inUse.id || speed !== inUse.speed
  return (
    <div>
      <p className="her-now">{t('正在用：', 'Using: ')}<b>{labelOf(inUse.id)}</b>{t('（', ' (')}{serviceOf(inUse.id) === 'ext' ? (plugins.some(p => inUse.id.startsWith(`ext:${p.provider}:`)) ? t('声音插件', 'Voice plugin') : t('你配的服务', 'Your service')) : serviceShort[serviceOf(inUse.id)]}{t('，语速 ', ', speed ')}{inUse.speed.toFixed(1)}{t('）', ')')}<Dot tone={speakingTone(speaking)} />{speakingShort(t, speaking)}</p>
      {(speaking === 'no-key' || speaking === 'no-quota') && <KeyHelp state={state} />}
      {speaking === 'off' && <p className="her-warn">{t('她的声音已关闭（插件设置里 voice.enabled 是 false），只用文字回答。', 'Her voice is off (voice.enabled is false in the plugin settings), so she answers with text only.')}</p>}
      {speaking === 'installing' && state.voice.speaking.service === 'edge' && <p className="her-muted">{t('第一次用，正在准备 Edge 语音组件（一两分钟）…', 'Preparing the Edge voice component for first use (a minute or two)…')}</p>}
      {speaking === 'failed' && <p className="her-warn">{t('她的声音出错了：', 'Her voice failed: ')}{speakingError ?? t('未知原因', 'Unknown reason')}{t('。', '. ')}{state.voice.speaking.service === 'ming' ? '' : t('会自动重试。', 'It will retry automatically.')}</p>}
      <div className="her-voice-groups">
        <div className="her-tabs her-subtabs">
          <span className="her-voice-group">{t('自带的', 'Built in')}</span>
          {(['edge', 'ming'] as VoiceService[]).map(id => (
            <button key={id} className={`her-tab ${service === id ? 'on' : ''}`} disabled={id === 'ming' && mingOff} title={id === 'ming' && mingOff ? state.voice.ming.error : undefined} onClick={() => setService(id)}>
              {serviceShort[id]}{tabOf(inUse.id) === id && <span className="her-badge her-badge-inline">{t('在用', 'In use')}</span>}
            </button>
          ))}
        </div>
        <div className="her-tabs her-subtabs">
          <span className="her-voice-group">{t('你配的服务', 'Your services')}</span>
          <button className={`her-tab ${service === 'cosyvoice' ? 'on' : ''}`} onClick={() => setService('cosyvoice')}>
            {t('阿里云百炼', 'Alibaba Cloud Bailian')}{tabOf(inUse.id) === 'cosyvoice' && <span className="her-badge her-badge-inline">{t('在用', 'In use')}</span>}
          </button>
          {yours.map(p => (
            <button key={p.id} className={`her-tab ${service === `ext:${p.id}` ? 'on' : ''}`} onClick={() => setService(`ext:${p.id}`)}>
              {p.name}{tabOf(inUse.id) === `ext:${p.id}` && <span className="her-badge her-badge-inline">{t('在用', 'In use')}</span>}
            </button>
          ))}
        </div>
        {plugins.length > 0 && (
          <div className="her-tabs her-subtabs">
            <span className="her-voice-group">{t('声音插件', 'Voice plugins')}</span>
            {plugins.map(p => (
              <button key={p.provider} className={`her-tab ${service === `ext:${p.provider}` ? 'on' : ''}`} onClick={() => setService(`ext:${p.provider}`)}>
                {p.name}{tabOf(inUse.id) === `ext:${p.provider}` && <span className="her-badge her-badge-inline">{t('在用', 'In use')}</span>}
              </button>
            ))}
          </div>
        )}
      </div>
      {service === 'ming' && <MingSection state={state} apply={apply} inUse={inUse.id} trying={trying} {...(playing === undefined ? {} : { playing })} onListen={id => void listen(id)} />}
      {(service === 'edge' || service === 'cosyvoice') && (
        <div>
          <label className="her-label">{service === 'edge' ? t('微软 Edge（免费，要联网）', 'Microsoft Edge (free; internet required)') : t('阿里云百炼 CosyVoice（要 key，按字数付费）', 'Alibaba Cloud Bailian CosyVoice (key required; billed by character count)')}</label>
          {service === 'cosyvoice' && voices !== undefined && voices.keys['dashscope.apiKey'] !== true && <DashscopeKey view={voices} onView={setVoices} />}
          <div className="her-grid">
            {VOICES.filter(v => v.service === service).map(v => (
              <button key={v.id} className={choiceClass(v.id, inUse.id, trying)} disabled={speaking === 'off'} onClick={() => void listen(v.id)}>
                {v.name}<small>{choiceNote(t, v.id, inUse.id, `${t(v.desc, BUILTIN_VOICE_DESCRIPTIONS_EN[v.id] ?? v.desc)}${v.id === inUse.id ? '' : t(' · 点一下试听', ' · Click to preview')}`, playing)}</small>
              </button>
            ))}
          </div>
        </div>
      )}
      {service.startsWith('ext:') && voices !== undefined && (
        <OutsideVoices key={service} view={voices} tab={service.slice(4)} inUse={inUse.id} trying={trying} {...(playing === undefined ? {} : { playing })} off={speaking === 'off'} onListen={id => void listen(id)} />
      )}
      <div className="her-row">
        <span className="her-muted">{t('语速 ', 'Speed ')}{speed.toFixed(1)}</span>
        <input type="range" min={0.7} max={1.4} step={0.1} disabled={saving} value={speed} onChange={e => { setSaveError(undefined); setSpeed(Number(e.target.value)) }} />
        <button className="her-btn" disabled={saving || speaking === 'off'} onClick={() => void listen(trying)}>{t('用这个语速试听', 'Preview at this speed')}</button>
      </div>
      {changed && (
        <div className="her-pending">
          <span>
            {t(`你在试「${labelOf(trying)}」`, `You are previewing "${labelOf(trying)}"`)}{speed !== inUse.speed ? t(`，语速 ${speed.toFixed(1)}`, ` at speed ${speed.toFixed(1)}`) : ''}{t('，还没换上。', ' and have not switched yet.')}{paidOf(trying) ? t('这个音色收费：换上以后她每说一句都会计费。', 'This is a paid voice: every sentence she speaks will be billed after you switch.') : ''}
            {saveError !== undefined && <strong className="her-error" role="alert" style={{ display: 'block' }}>{t('声音没保存成功：', 'Voice could not be saved: ')}{saveError}</strong>}
          </span>
          <button className="her-btn primary" disabled={saving} onClick={() => void save()}>{saving ? t('正在保存…', 'Saving…') : onSaved === undefined ? t(`换成「${labelOf(trying)}」`, `Switch to "${labelOf(trying)}"`) : saveLabel ?? t('用这个声音', 'Use this voice')}</button>
          <button className="her-btn" disabled={saving} onClick={() => { setSaveError(undefined); setTrying(inUse.id); setSpeed(inUse.speed) }}>{t('不换了', 'Keep current voice')}</button>
        </div>
      )}
      {!changed && onSaved !== undefined && <div className="her-row"><button className="her-btn primary" onClick={() => onSaved()}>{saveLabel ?? t('用这个声音', 'Use this voice')}</button></div>}
      <p className="her-faint">{t('Edge 的声音免费，但不是微软公开的正式接口，可能哪天失效；本机 Ming 不联网、免费、能表达情绪，还能设计或克隆她自己的声音，但要先装（约 2 GB）。你配的服务（百炼、小米 MiMo、讯飞……）要在下面填 key；声音插件是装在 dsh 里的别的插件，在下面「声音插件」里管。', 'Edge voices are free but use an unofficial, private Microsoft interface that could stop working. Local Ming works offline for free, expresses emotion, and can design or clone her own voice, but requires an installation of about 2 GB. Your services (Bailian, Xiaomi MiMo, iFlytek, etc.) require a key below. Voice plugins are other plugins installed in dsh and are managed under "Voice plugins" below.')}</p>
      {error !== undefined && <p className="her-error">{error}</p>}
    </div>
  )
}

function speakingTone(status: string): 'ok' | 'warn' | 'bad' | 'off' {
  if (status === 'ready') return 'ok'
  if (status === 'off') return 'off'
  return status === 'checking' || status === 'installing' ? 'warn' : 'bad'
}

function speakingShort(t: Translator, status: string): string {
  switch (status) {
    case 'ready': return t('正常', 'Ready')
    case 'checking': return t('正在准备', 'Preparing')
    case 'installing': return t('正在安装', 'Installing')
    case 'no-key': return t('缺 key', 'Missing key')
    case 'no-quota': return t('额度用完', 'Quota exhausted')
    case 'off': return t('已关闭', 'Off')
    default: return t('出错了', 'Error')
  }
}

const DEFAULT_CHOICE = ''

export function ModelPicker({ state, apply }: { state: StateView; apply: Apply }) {
  const t = useT()
  const chosen = state.character.model
  const [groups, setGroups] = useState<ModelGroup[]>()
  const [loadError, setLoadError] = useState<string>()
  const [choice, setChoice] = useState(chosen === undefined ? DEFAULT_CHOICE : `${chosen.provider}/${chosen.model}`)
  const [effort, setEffort] = useState(chosen?.effort ?? '')
  const [saved, setSaved] = useState(false)
  useEffect(() => {
    void modelCatalog().then(result => {
      if (result.ok) setGroups(result.groups)
      else setLoadError(result.message)
    })
  }, [])
  const [provider, model] = choice === DEFAULT_CHOICE ? [undefined, undefined] : [choice.slice(0, choice.indexOf('/')), choice.slice(choice.indexOf('/') + 1)]
  const efforts = groups?.find(g => g.id === provider)?.models.find(m => m.id === model)?.reasoning?.efforts ?? []
  const nameOf = (p: string, m: string) => {
    const group = groups?.find(g => g.id === p)
    return `${group?.name ?? p} · ${group?.models.find(x => x.id === m)?.name ?? m}`
  }
  const save = async () => {
    setSaved(false)
    const value = provider === undefined ? null : { provider, model, ...(effort === '' ? {} : { effort }) }
    if (await apply(herApi.saveCharacter({ model: value }))) setSaved(true)
  }
  const changed = choice !== (chosen === undefined ? DEFAULT_CHOICE : `${chosen.provider}/${chosen.model}`) || effort !== (chosen?.effort ?? '')
  return (
    <div>
      <p className="her-now">
        {t('正在用：', 'Using: ')}{state.model === null ? <b>{t('没有可用的模型', 'No model available')}</b> : <b>{nameOf(state.model.provider, state.model.model)}</b>}
        {state.model?.effort ? t(`（思考：${state.model.effort}）`, ` (Thinking: ${state.model.effort})`) : ''}
        {state.model !== null && !state.model.chosen && t('（跟随 dsh 的默认模型）', ' (following dsh’s default model)')}
        <Dot tone={state.model === null || state.problem !== undefined ? 'bad' : 'ok'} />{state.model === null ? t('她没法说话', 'She cannot speak') : state.problem !== undefined ? t('上一次回答失败了', 'The last reply failed') : t('正常', 'Ready')}
      </p>
      {state.problem !== undefined && <p className="her-alert">{state.problem.text}</p>}
      {loadError !== undefined && <p className="her-error">{t('拿不到 dsh 的模型列表：', 'Could not load dsh’s model list: ')}{loadError}</p>}
      <div className="her-row">
        <select className="her-select" style={{ flex: 1, minWidth: 220 }} value={choice} disabled={groups === undefined} onChange={e => { setChoice(e.target.value); setEffort('') }}>
          <option value={DEFAULT_CHOICE}>{t('跟随 dsh 的默认模型', 'Follow dsh’s default model')}</option>
          {chosen !== undefined && groups !== undefined && !groups.some(g => g.id === chosen.provider && g.models.some(m => m.id === chosen.model)) && (
            <option value={`${chosen.provider}/${chosen.model}`}>{chosen.provider} / {chosen.model}{t('（不在 dsh 的模型列表里）', ' (not in dsh’s model list)')}</option>
          )}
          {groups?.map(g => (
            <optgroup key={g.id} label={g.name}>
              {g.models.map(m => <option key={m.id} value={`${g.id}/${m.id}`}>{m.name}</option>)}
            </optgroup>
          ))}
        </select>
        <select className="her-select" style={{ width: 150 }} value={effort} disabled={efforts.length === 0} onChange={e => setEffort(e.target.value)}>
          <option value="">{t('思考：默认', 'Thinking: Default')}</option>
          {efforts.map(x => <option key={x.id} value={x.id}>{t('思考：', 'Thinking: ')}{x.name}</option>)}
        </select>
        <button className="her-btn primary" disabled={groups === undefined || !changed} onClick={() => void save()}>{changed ? t('换成这个模型', 'Use this model') : t('正在用这个', 'Currently in use')}</button>
      </div>
      {changed && <p className="her-warn">{t('选了新的模型，还没换上：点"换成这个模型"。', 'A new model is selected but not active yet. Click "Use this model".')}</p>}
      {saved && !changed && <p className="her-ok">{t('已换好，从她的下一句话开始生效；之前聊过的都还在。', 'Model changed. It takes effect from her next reply, and previous conversations are still here.')}</p>}
      <p className="her-faint">{t('聊天要的是快：选 Flash 一类的快模型、思考选 Low（或 Off），她开口会快很多。模型的账号和价格在 dsh 的设置里管。', 'For responsive conversation, choose a fast model such as Flash and set thinking to Low (or Off). Model accounts and pricing are managed in dsh settings.')}</p>
    </div>
  )
}

export function MicCheck({ state }: { state: StateView }) {
  const t = useT()
  if (!desktopHere(state.body) && !window.isSecureContext) {
    return (
      <div>
        <p className="her-warn">{t('浏览器只在 HTTPS 或 localhost 下才让网页用麦克风，所以这样打开时只能打字给她（双击她，或者右键菜单）。', 'Browsers only let web pages use the microphone over HTTPS or localhost, so when opened this way you can only type to her (double-click her or use the right-click menu).')}</p>
        <p className="her-muted">{t('想说话：用 SSH 隧道从 localhost 打开（', 'To speak: use an SSH tunnel to open localhost (')}<code>ssh -L 3000:127.0.0.1:3000 你的VPS</code>{t('，再开 http://localhost:3000），或者给 dsh 配 HTTPS。见', ', then open http://localhost:3000), or configure HTTPS for dsh. See ')}<a href="https://github.com/AIcivilization/dsh-her/blob/main/docs/VPS部署.md" target="_blank" rel="noreferrer">{t('VPS 部署', 'VPS deployment')}</a>{t('。', '.')}</p>
      </div>
    )
  }
  const shortcut = state.platform === 'darwin' ? t('⌃⌥空格', '⌃⌥Space') : t('Ctrl+Alt+空格', 'Ctrl+Alt+Space')
  const fresh = state.heard !== undefined && Date.now() - state.heard.at < 120_000
  return (
    <div>
      <p>{t('按 ', 'Press ')}<b>{shortcut}</b>{t('，对着麦克风说一句话（比如"你好呀"）。第一次会弹出麦克风权限请求，请允许。', ' and say something into the microphone (for example, "Hi there"). Allow the microphone permission request when it first appears.')}</p>
      <p>{t('她脚下的小圆点亮起表示在听，变绿表示听到了声音。', 'The small dot at her feet lights up while she is listening and turns green when it hears sound.')}</p>
      <p>{fresh ? <><Dot tone="ok" />{t('我听到了：「', 'I heard: “')}{state.heard!.text}{t('」', '”')}</> : <span className="her-muted">{t('还没听到……', 'Nothing heard yet…')}</span>}</p>
      <p className="her-faint">{t('听不清时：换个安静的地方，或者检查系统设置里选的麦克风。外放时她的声音可能被当成你在说话，戴耳机效果最好。', 'If she cannot hear clearly, move somewhere quieter or check the microphone selected in system settings. With speakers on, her voice may be detected as yours, so headphones work best.')}</p>
    </div>
  )
}

/** The scenes of the look on screen: which one she is in, when each comes up, switching on or off. */
export function ScenePicker({ state, apply }: { state: StateView; apply: Apply }) {
  const t = useT()
  const look = state.body.look
  if (look === undefined) return null
  return (
    <div className="her-scenes">
      <p><b>{look.name}</b>{t(' 的场景', ' scenes')}{look.desk ? t('（"浮在最上层"时显示桌宠，换场景在其他两种模式下看得到）', ' (in "Above all windows" mode she appears as a desktop pet; scene changes are visible in the other two modes)') : ''}</p>
      <div className="her-row">
        <label><input type="checkbox" checked={look.auto} onChange={e => void apply(herApi.setLook({ auto: e.target.checked }))} /> {t('自动换场景', 'Change scenes automatically')}</label>
        <label><input type="checkbox" checked={look.locked} onChange={e => void apply(herApi.setLook({ locked: e.target.checked }))} /> {t('待在现在这里不动', 'Stay in the current scene')}</label>
      </div>
      {look.scenes.map(scene => (
        <div key={scene.id} className="her-row her-scene">
          <label><input type="checkbox" checked={scene.on} disabled={scene.id === look.current} onChange={e => void apply(herApi.setLook({ on: { [scene.id]: e.target.checked } }))} /> {scene.name}</label>
          {scene.id === look.current && <span className="her-tag ok">{t('现在在这', 'Current scene')}</span>}
          <span className="her-muted">{scene.when}</span>
          <button className="her-btn" disabled={scene.id === look.current || !scene.on} onClick={() => void apply(herApi.setLook({ go: scene.id }))}>{t('现在去这里', 'Go here now')}</button>
        </div>
      ))}
      <p className="her-muted">{t('自动换场景时，每个场景至少待 20 分钟，你们说话的时候不换。跟她说"去卧室吧""就待在这"也行。', 'When changing scenes automatically, she stays in each scene for at least 20 minutes and does not switch while you are talking. You can also say things like "Go to the bedroom" or "Stay here".')}</p>
    </div>
  )
}

export function ModePicker({ state, apply }: { state: StateView; apply: Apply }) {
  const t = useT()
  const current = state.body.mode
  const modeText = MODE_TEXT(t)
  return (
    <div className="her-grid">
      {(['overlay', 'wallpaper', 'window'] as const).map(mode => (
        <button key={mode} className={`her-choice ${current === mode ? 'on' : ''}`} disabled={!state.body.connected} onClick={() => void apply(herApi.setMode(mode))}>
          {modeText[mode]!.title}<small>{choiceNote(t, mode, current ?? '', modeText[mode]!.desc)}</small>
        </button>
      ))}
    </div>
  )
}

const WEB_MODES = (t: Translator): Array<['auto' | 'on' | 'off', string, string]> => [
  ['auto', t('自动', 'Automatic'), t('桌面程序没在运行时，住在 dsh 网页里', 'Live in the dsh web page when the desktop app is not running')],
  ['on', t('一直在网页里', 'Always on the web'), t('也显示在 dsh 网页里（有桌面身体时不出声）', 'Also appear in the dsh web page (silent while the desktop app is present)')],
  ['off', t('不在网页里', 'Not on the web'), t('只用桌面身体', 'Use only the desktop app')],
]

/** Whether she also lives in DSH's own page (for a computer with no desktop, or no desktop body). */
export function WebModePicker({ state, apply }: { state: StateView; apply: Apply }) {
  const t = useT()
  // With no desktop body in reach, "auto" and "always" are the same thing.
  const offered = desktopOffered(state.body)
  const current = !offered && state.body.web.mode === 'on' ? 'auto' : state.body.web.mode
  const webModes = WEB_MODES(t)
  const modes = offered ? webModes : webModes.filter(([mode]) => mode !== 'on').map(([mode, title, desc]): ReturnType<typeof WEB_MODES>[number] => (mode === 'auto' ? [mode, t('住在网页里', 'Live on the web'), t('有壁纸场景时，默认显示在 dsh 对话后面', 'With a wallpaper scene on, shown behind the dsh chat by default')] : [mode, title, t('这个网页里不显示她，打字和说话都用不了', 'She is not shown on this web page, and typing and speaking are unavailable')]))
  return (
    <div>
      <label className="her-label">{t('dsh 网页里的她', 'Her on the dsh web page')}</label>
      <div className="her-grid">
        {modes.map(([mode, title, desc]) => (
          <button key={mode} className={choiceClass(mode, current)} onClick={() => void apply(herApi.webSet(mode))}>
            {title}<small>{choiceNote(t, mode, current, desc)}</small>
          </button>
        ))}
      </div>
    </div>
  )
}

/**
 * How she shows in this page: a figure on it or the scene behind it, how much
 * of the page, and a switch for now (kept per browser, so it can be turned off
 * here at work and stay on at home).
 */
export function WebPlaceCard({ state, apply }: { state: StateView; apply: Apply }) {
  const t = useT()
  const web = state.body.web
  const [, redraw] = useState(0)
  useEffect(() => {
    const again = () => redraw(n => n + 1)
    window.addEventListener('dsh-her:float', again)
    return () => window.removeEventListener('dsh-her:float', again)
  }, [])
  const float = window.__herFloat
  const choose = async (change: { place?: 'pet' | 'background'; scope?: 'page' | 'chat' }) => {
    if (await apply(herApi.webPlace(change))) float?.refresh()
  }
  if (!web.show && !web.connected && !remotePage) return null
  const hidden = float?.hidden() === true
  return (
    <div className="her-card">
      <h2>{t('她在网页里的样子', 'How she appears on the web page')}</h2>
      <div className="her-row">
        <span>{hidden ? <><Dot tone="off" />{t('暂时关掉了', 'Temporarily hidden')}</> : <><Dot tone="ok" />{t('正在显示', 'Visible')}</>}</span>
        <button className="her-btn small" onClick={() => float?.setHidden(!hidden)}>{hidden ? t('打开', 'Show') : t('暂时关掉', 'Hide for now')}</button>
        <span className="her-muted">{t('只影响这个浏览器。', 'This only affects this browser.')}</span>
      </div>
      <div className="her-grid">
        <button className={choiceClass('pet', web.place)} onClick={() => void choose({ place: 'pet' })}>{t('桌宠', 'Desktop pet')}<small>{choiceNote(t, 'pet', web.place, t('浮在页面上，能拖动、点她', 'Float above the page; drag her or click her'))}</small></button>
        <button className={choiceClass('background', web.place)} disabled={!web.canBackground} onClick={() => void choose({ place: 'background' })}>{t('背景', 'Background')}<small>{choiceNote(t, 'background', web.place, web.canBackground ? t('场景铺在页面后面，文字浮在上面', 'Place the scene behind the page with text above it') : t('这个形象还没有场景：到形象工坊加一个再导入', 'This look has no scenes yet: add one in the appearance workshop and import it again'))}</small></button>
      </div>
      {web.place === 'background' && (
        <div className="her-grid">
          <button className={choiceClass('page', web.scope)} onClick={() => void choose({ scope: 'page' })}>{t('整个页面', 'Entire page')}<small>{choiceNote(t, 'page', web.scope, t('连左边的列表一起', 'Include the list on the left'))}</small></button>
          <button className={choiceClass('chat', web.scope)} onClick={() => void choose({ scope: 'chat' })}>{t('只在对话窗口', 'Conversation window only')}<small>{choiceNote(t, 'chat', web.scope, t('左边的列表不变', 'Leave the list on the left unchanged'))}</small></button>
        </div>
      )}
      {web.place === 'background' && <VeilSliders state={state} apply={apply} />}
      {web.place === 'background' && <p className="her-muted">{t('背景不能点：对话框上的她（或者"她"按钮）可以打字、说话或者暂时关掉。', 'The background cannot be clicked. Use her in the conversation window (or the "Her" button) to type, speak, or hide her temporarily.')}</p>}
    </div>
  )
}

export function MemoryView({ state, apply }: { state: StateView; apply: Apply }) {
  const t = useT()
  const [report, setReport] = useState<string>()
  const { diary, lastDigestDay } = state.memory
  // Newest first, so what she just noted is on top.
  const facts = [...state.memory.facts].reverse()
  const episodes = [...state.memory.episodes].reverse()
  const today = new Date().toDateString()
  const isNew = (at: string) => new Date(at).toDateString() === today
  const digest = async () => {
    setReport(t('正在整理…', 'Organizing…'))
    const result = await herApi.digest()
    setReport(result.ok ? result.report : result.message)
    if (result.ok) await apply(Promise.resolve(result))
  }
  const download = async () => {
    const result = await herApi.exportMemory()
    if (!result.ok) return
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([result.markdown], { type: 'text/markdown' }))
    link.download = `她记得的事-${new Date().toISOString().slice(0, 10)}.md`
    link.click()
    URL.revokeObjectURL(link.href)
  }
  const forget = (id: string, text: string) => {
    if (window.confirm(t(`让她忘掉这条？\n\n${text}`, `Make her forget this item?\n\n${text}`))) void apply(herApi.memoryRemove([id]))
  }
  return (
    <div>
      <div className="her-card">
        <h2>{t(`关于你（${facts.length}）`, `About you (${facts.length})`)}</h2>
        <p className="her-muted">{t('她聊天时自己记下的直接生效；聊完一分钟后她会把刚才的话过一遍，挑出来的先"待确认"，7 天后自动确认，敏感的要你点确认。', 'Facts she notes during chat take effect immediately. One minute after a conversation, she reviews it; extracted facts start as "pending", are confirmed automatically after 7 days, and sensitive facts require your confirmation.')}</p>
        <ul className="her-list">
          {facts.map(f => (
            <li key={f.id}>
              <span className="grow">{f.text}</span>
              {isNew(f.createdAt) && <span className="her-tag ok">{t('今天', 'Today')}</span>}
              {f.status === 'candidate' && <span className="her-tag warn">{t('待确认', 'Pending')}</span>}
              {f.sensitive && <span className="her-tag bad">{t('敏感', 'Sensitive')}</span>}
              {f.status === 'candidate' && <button className="her-btn small" onClick={() => void apply(herApi.memoryConfirm([f.id]))}>{t('确认', 'Confirm')}</button>}
              <button className="her-btn small" onClick={() => forget(f.id, f.text)}>{t('忘掉', 'Forget')}</button>
            </li>
          ))}
          {facts.length === 0 && <li className="her-muted">{t('还没有', 'None yet')}</li>}
        </ul>
      </div>
      <div className="her-card">
        <h2>{t(`事件（${episodes.length}）`, `Events (${episodes.length})`)}</h2>
        <p className="her-muted">{t('有日期的事，在当天和前一天她会自然地提起。', 'For dated events, she will naturally mention them the day before and on the day itself.')}</p>
        <ul className="her-list">
          {episodes.map(e => (
            <li key={e.id}>
              <span className="her-faint">{e.at.slice(0, 10)}</span>
              <span className="grow">{e.text}</span>
              {isNew(e.at) && <span className="her-tag ok">{t('今天', 'Today')}</span>}
              {e.due !== undefined && <span className="her-tag">{e.due}</span>}
              <button className="her-btn small" onClick={() => forget(e.id, e.text)}>{t('忘掉', 'Forget')}</button>
            </li>
          ))}
          {episodes.length === 0 && <li className="her-muted">{t('还没有', 'None yet')}</li>}
        </ul>
      </div>
      <div className="her-card">
        <h2>{t(`她的日记（${diary.length} 天）`, `Her diary (${diary.length} days)`)}</h2>
        <p className="her-muted">{t('日记每天写一篇：你最后一次和她说话 30 分钟后（或 23:30 以后）。上次写到：', 'She writes one diary entry each day, 30 minutes after your last message (or after 23:30). Last entry: ')}{lastDigestDay ?? t('还没有', 'None yet')}</p>
        <p>{diary.length === 0 ? <span className="her-muted">{t('还没有', 'None yet')}</span> : diary.join(t('、', ', '))}</p>
        <div className="her-row">
          <button className="her-btn" onClick={() => void digest()}>{t('现在整理今天', 'Organize today now')}</button>
          <button className="her-btn" onClick={() => void download()}>{t('导出全部（Markdown）', 'Export all (Markdown)')}</button>
        </div>
        {report !== undefined && <p className="her-muted">{report}</p>}
      </div>
    </div>
  )
}

/** A plugin's or a service's voices: searched, grouped by where they come from, each a click to hear. */
function OutsideVoices({ view, tab, inUse, trying, playing, off, onListen }: { view: VoicesView; tab: string; inUse: string; trying: string; playing?: string; off: boolean; onListen: (id: string) => void }) {
  const t = useT()
  const [query, setQuery] = useState('')
  const [typed, setTyped] = useState('')
  const plugin = view.plugins.find(p => p.provider === tab)
  const mine = view.providers.find(p => p.id === tab)
  if (plugin === undefined && mine === undefined) return <p className="her-muted">{t('它不在了：插件没在运行，或者服务去掉了。', 'It is no longer available: the plugin is not running or the service was removed.')}</p>
  const list = plugin?.voices ?? (mine?.kind === 'mimo' ? view.mimoVoices : undefined)
  if (list === undefined) {
    // iFlytek, OpenAI-compatible services, GPT-SoVITS: no list to choose from; the voice's name is typed.
    const id = `ext:${tab}:${typed.trim()}`
    return (
      <div>
        <label className="her-label">{mine!.name}</label>
        {mine!.kind !== 'sovits' && (
          <div className="her-row">
            <input className="her-input" style={{ flex: 1 }} placeholder={mine!.kind === 'xfyun' ? t('发音人，比如 xiaoyan、aisjiuxu', 'Speaker, such as xiaoyan or aisjiuxu') : t('音色，比如 alloy、nova', 'Voice, such as alloy or nova')} value={typed} onChange={e => setTyped(e.target.value)} />
            <button className="her-btn" disabled={off} onClick={() => onListen(id)}>{t('试听', 'Preview')}</button>
          </div>
        )}
        {mine!.kind === 'sovits' && <button className="her-btn" disabled={off} onClick={() => onListen(`ext:${tab}:`)}>{t('试听（用参考音频）', 'Preview (using reference audio)')}</button>}
        {(view.keys[`${tab}.apiKey`] === false) && <p className="her-warn">{t('还没填 key：在下面「你配的服务」里填。', 'No key yet: enter it under "Your services" below.')}</p>}
      </div>
    )
  }
  const q = query.trim().toLowerCase()
  const found = q === '' ? list : list.filter(v => `${v.name} ${v.source ?? ''} ${(v.tags ?? []).join(' ')} ${v.lang ?? ''} ${v.gender === 'female' ? t('女', '女 female') : v.gender === 'male' ? t('男', '男 male') : ''}`.toLowerCase().includes(q))
  const groups = new Map<string, typeof found>()
  for (const v of found) (groups.get(v.source ?? '') ?? groups.set(v.source ?? '', []).get(v.source ?? '')!).push(v)
  let shown = 0
  const SHOW = 240
  return (
    <div>
      <div className="her-row">
        <label className="her-label" style={{ margin: 0 }}>{plugin?.name ?? mine!.name}</label>
        <span className="her-muted">{t(`${list.length} 个音色`, `${list.length} voices`)}</span>
        {list.length > 12 && <input className="her-input" style={{ flex: 1, minWidth: 140 }} placeholder={t('搜名字、来源、男女、温柔、御姐……', 'Search names, sources, genders, gentle, mature…')} value={query} onChange={e => setQuery(e.target.value)} />}
      </div>
      {plugin !== undefined && !plugin.status.ready && <p className="her-warn">{plugin.name}{t('现在用不了：', ' is unavailable: ')}{plugin.status.reason ?? t('没说原因', 'No reason given')}{plugin.status.fix === undefined ? '' : t(`（${plugin.status.fix}）`, ` (${plugin.status.fix})`)}</p>}
      {mine?.kind === 'mimo' && view.keys[`${tab}.apiKey`] === false && <p className="her-warn">{t('还没填小米 MiMo 的 API Key：在下面「你配的服务」里填。', 'No Xiaomi MiMo API Key yet: enter it under "Your services" below.')}</p>}
      {[...groups].map(([source, voices]) => {
        const rest = Math.max(0, SHOW - shown)
        const visible = voices.slice(0, rest)
        shown += visible.length
        if (visible.length === 0) return null
        return (
          <div key={source}>
            {source !== '' && groups.size > 1 && <div className="her-voice-source">{source}<span className="her-faint"> · {voices.length}</span></div>}
            <div className="her-grid">
              {visible.map(v => {
                const id = `ext:${tab}:${v.id}`
                const about = [v.gender === 'female' ? t('女声', 'Female') : v.gender === 'male' ? t('男声', 'Male') : '', v.lang !== undefined && v.lang !== 'zh' ? v.lang : '', ...(v.tags ?? []).slice(0, 2), v.cloned ? t('克隆的', 'Cloned') : '', v.paid ? t('收费', 'Paid') : ''].filter(Boolean).join(' · ')
                return (
                  <button key={v.id} className={`${choiceClass(id, inUse, trying)}${v.paid ? ' paid' : ''}`} disabled={off} onClick={() => onListen(id)}>
                    {v.name}<small>{choiceNote(t, id, inUse, `${about === '' ? '' : `${about} · `}${id === inUse ? '' : t('点一下试听', 'Click to preview')}`, playing)}</small>
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}
      {found.length > SHOW && <p className="her-faint">{t(`只列了前 ${SHOW} 个，搜一下找别的。`, `Only the first ${SHOW} are listed. Search to find others.`)}</p>}
      {found.length === 0 && <p className="her-muted">{t('没有找到。', 'No matches found.')}</p>}
    </div>
  )
}
