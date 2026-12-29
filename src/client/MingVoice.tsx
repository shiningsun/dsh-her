/**
 * The local Ming voice in the voice picker (docs/Ming本地声音设计.md): install
 * it, pick a built-in voice or one of her own, and make her own voice in one
 * of two ways: design it from a description, or clone it from a recording.
 */

import { useState } from 'react'
import { OWN_PREFIX, SERVICE_NAMES, VOICES } from '../core/voices.ts'
import { herApi, playAudio, type MingDraft, type StateView } from './api.ts'
import type { Apply } from './parts.tsx'
import { choiceClass, choiceNote, type Translator } from './choice.tsx'
import { useT } from './i18n.tsx'

const DESIGN_EXAMPLE = [
  '二十多岁的年轻女性，声音温柔甜美、略带慵懒，语速适中，像在深夜轻声和恋人聊天。',
  'A woman in her twenties with a gentle, sweet, slightly languid voice, speaking at a moderate pace as if chatting softly with her partner late at night.',
] as const

/** English descriptions for Ming's built-in voices; keys are stable voice IDs. */
const MING_VOICE_DESCRIPTIONS: Record<string, string> = {
  'ming:灵风信': 'Caring, warm and reassuring, with emotional expression',
  'ming:灵雨汐': 'Soft and breathy, with emotional expression',
  'ming:灵梦': 'Very sweet and affectionate',
  'ming:灵恬': 'Sweet and gentle',
  'ming:灵小汐': 'Clear, sweet and natural',
  'ming:灵小芸': 'Gentle, like a close friend who understands you',
}

type Make = 'design' | 'clone'

export function MingSection({ state, apply, inUse, trying, playing, onListen }: { state: StateView; apply: Apply; inUse: string; trying: string; playing?: string; onListen: (id: string) => void }) {
  const t = useT()
  const ming = state.voice.ming
  const [make, setMake] = useState<Make>()
  if (ming.state === 'unsupported') {
    return (
      <div>
        <label className="her-label">{t(SERVICE_NAMES.ming, 'On-device Ming (offline, free, and expressive; available on Mac and Linux, not yet available on Windows; approximately 2 GB download)')}</label>
        <p className="her-faint">{ming.error}</p>
      </div>
    )
  }
  if (!ming.installed) {
    const busy = ming.state === 'installing'
    return (
      <div>
        <label className="her-label">{t(SERVICE_NAMES.ming, 'On-device Ming (offline, free, and expressive; available on Mac and Linux, not yet available on Windows; approximately 2 GB download)')}</label>
        <p className="her-muted">{t('完全在你的电脑上运行，不联网、不花钱，能跟着她的情绪变声，还能设计或克隆她自己的声音。要下载约 2 GB，说话时占约 2 GB 内存。', 'Runs entirely on your computer: no internet connection or payment required, with a voice that changes with her emotions. You can also design or clone a voice of her own. Requires an approximately 2 GB download and about 2 GB of memory while speaking.')}{ming.engine === 'audiocpp' && t('装好后会自动试一下用显卡和用 CPU 哪个快，挑快的用；太慢的电脑会告诉你。', 'After installation, it automatically tests whether the graphics card or CPU is faster and uses the faster option. It will let you know if your computer is too slow.')}</p>
        {busy && (
          <>
            <p className="her-muted">{ming.step}{ming.total ? t(`：${Math.round(((ming.done ?? 0) / ming.total) * 100)}%`, `: ${Math.round(((ming.done ?? 0) / ming.total) * 100)}%`) : '…'}</p>
            {ming.total !== undefined && <div className="her-progress"><div style={{ width: `${Math.round(((ming.done ?? 0) / ming.total) * 100)}%` }} /></div>}
          </>
        )}
        {ming.state === 'failed' && <p className="her-warn">{ming.error}</p>}
        <div className="her-row"><button className="her-btn" disabled={busy} onClick={() => void apply(herApi.mingInstall())}>{busy ? t('正在安装…', 'Installing…') : ming.state === 'failed' ? t('再试一次', 'Try again') : t('安装本机声音', 'Install on-device voice')}</button></div>
      </div>
    )
  }
  const settings = ming.settings
  const remove = (id: string, name: string) => {
    if (window.confirm(t(`删掉「${name}」这个声音？`, `Delete the voice “${name}”?`))) void apply(herApi.mingRemove(id))
  }
  return (
    <div>
      <label className="her-label">{t(SERVICE_NAMES.ming, 'On-device Ming (offline, free, and expressive; available on Mac and Linux, not yet available on Windows; approximately 2 GB download)')}</label>
      <p className="her-muted">{mingStateText(t, ming.state)}{ming.state === 'failed' && <> {ming.error} <button className="her-btn small" onClick={() => void apply(herApi.mingRestart())}>{t('重启', 'Restart')}</button></>}</p>
      {ming.engine === 'audiocpp' && <AudioCppBackend state={state} apply={apply} />}
      <div className="her-grid">
        {VOICES.filter(v => v.service === 'ming').map(v => {
          const description = t(v.desc, MING_VOICE_DESCRIPTIONS[v.id] ?? v.desc)
          return (
            <button key={v.id} className={choiceClass(v.id, inUse, trying)} onClick={() => onListen(v.id)}>
              {v.name}<small>{choiceNote(t, v.id, inUse, `${description}${v.id === inUse ? '' : t(' · 点一下试听', ' · Click to preview')}`, playing)}</small>
            </button>
          )
        })}
        {ming.own.map(v => (
          <div key={v.id} className={choiceClass(`${OWN_PREFIX}${v.id}`, inUse, trying)} role="button" tabIndex={0} onClick={() => onListen(`${OWN_PREFIX}${v.id}`)}>
            {v.name}<small>{choiceNote(t, `${OWN_PREFIX}${v.id}`, inUse, `${v.kind === 'design' ? t('我设计的', 'Designed by me') : t('我克隆的', 'Cloned by me')}${`${OWN_PREFIX}${v.id}` === inUse ? '' : t(' · 点一下试听', ' · Click to preview')}`, playing)}</small>
            <button className="her-btn link" onClick={e => { e.stopPropagation(); remove(v.id, v.name) }}>{t('删掉', 'Delete')}</button>
          </div>
        ))}
      </div>
      <div className="her-row">
        <button className={`her-btn ${make === 'design' ? 'primary' : ''}`} onClick={() => setMake(make === 'design' ? undefined : 'design')}>{t('设计一个声音', 'Design a voice')}</button>
        <button className={`her-btn ${make === 'clone' ? 'primary' : ''}`} onClick={() => setMake(make === 'clone' ? undefined : 'clone')}>{t('克隆一个声音', 'Clone a voice')}</button>
      </div>
      {make === 'design' && <DesignVoice apply={apply} onDone={() => setMake(undefined)} />}
      {make === 'clone' && <CloneVoice apply={apply} onDone={() => setMake(undefined)} />}
      <div className="her-row">
        {ming.engine !== 'audiocpp' && (
          <select className="her-select" style={{ width: 'auto' }} value={settings.quality} onChange={e => void apply(herApi.mingSettings({ quality: e.target.value as 'quality' | 'speed' }))}>
            <option value="quality">{t('音质优先（一句话约 2–3 秒）', 'Prioritize quality (about 2–3 seconds per sentence)')}</option>
            <option value="speed">{t('速度优先（约快一倍，音质略差）', 'Prioritize speed (about twice as fast, with slightly lower quality)')}</option>
          </select>
        )}
        <label><input type="checkbox" checked={settings.moods} onChange={e => void apply(herApi.mingSettings({ moods: e.target.checked }))} /> {t('跟着她的情绪变声', 'Change her voice with her emotions')}</label>
        <select className="her-select" style={{ width: 'auto' }} value={settings.idleMinutes ?? ''} onChange={e => void apply(herApi.mingSettings({ idleMinutes: e.target.value === '' ? -1 : Number(e.target.value) }))}>
          <option value="">{t('不说话时自动省内存（按内存大小）', 'Save memory automatically while silent (based on memory size)')}</option>
          <option value="10">{t('不说话 10 分钟后省内存', 'Save memory after 10 minutes of silence')}</option>
          <option value="30">{t('不说话 30 分钟后省内存', 'Save memory after 30 minutes of silence')}</option>
          <option value="0">{t('一直开着（占约 2 GB 内存）', 'Keep running (uses about 2 GB of memory)')}</option>
        </select>
      </div>
      <p className="her-faint">
        {t('省内存时会停掉声音程序，你一开口就重新启动（约 8 秒）。不用了可以', 'To save memory, the voice program stops and restarts when you speak (about 8 seconds). If you no longer need it, you can ')}<button className="her-btn link" onClick={() => { if (window.confirm(t('卸载本机声音？会删掉约 2 GB 的程序和模型；你自己的声音会保留。', 'Uninstall the on-device voice? This deletes about 2 GB of programs and models; your own voices will be kept.'))) void apply(herApi.mingUninstall()) }}>{t('卸载本机声音', 'uninstall the on-device voice')}</button>{t('。', '.')}
      </p>
    </div>
  )
}

/** audio.cpp: what the self-check picked, how fast, the other ways that worked, and CUDA on request. */
function AudioCppBackend({ state, apply }: { state: StateView; apply: Apply }) {
  const t = useT()
  const ming = state.voice.ming
  const info = ming.audiocpp
  if (ming.state === 'installing') {
    return (
      <>
        <p className="her-muted">{ming.step}{ming.total ? t(`：${Math.round(((ming.done ?? 0) / ming.total) * 100)}%`, `: ${Math.round(((ming.done ?? 0) / ming.total) * 100)}%`) : '…'}</p>
        {ming.total !== undefined && <div className="her-progress"><div style={{ width: `${Math.round(((ming.done ?? 0) / ming.total) * 100)}%` }} /></div>}
      </>
    )
  }
  if (info?.chosen === undefined) return null
  const seconds = (ms: number) => t(`${(ms / 1000).toFixed(1)} 秒`, `${(ms / 1000).toFixed(1)} s`)
  const working = info.results.filter(r => r.ms !== undefined && r.error === undefined)
  const failed = info.results.filter(r => r.error !== undefined)
  const key = (r: { build: string; backend: string }) => `${r.build}|${r.backend}`
  return (
    <>
      <div className="her-row">
        <span className="her-muted">{t(`正在用${info.chosen.label}，一句约 ${seconds(info.chosen.ms)}`, `Using ${info.chosen.label}; about ${seconds(info.chosen.ms)} per sentence`)}</span>
        {working.length > 1 && (
          <select className="her-select" style={{ width: 'auto' }} value={key(info.chosen)} onChange={e => { const [build, backend] = e.target.value.split('|'); void apply(herApi.mingBackend(build!, backend!)) }}>
            {working.map(r => <option key={key(r)} value={key(r)}>{r.label}{t(`：一句约 ${seconds(r.ms!)}`, `: about ${seconds(r.ms!)} per sentence`)}</option>)}
          </select>
        )}
        <button className="her-btn small" onClick={() => void apply(herApi.mingRecheck())}>{t('重新测一次', 'Test again')}</button>
        {info.cuda === 'available' && <button className="her-btn small" onClick={() => { if (window.confirm(t(`下载 NVIDIA 的 CUDA 版（约 ${info.cudaMB ?? 900} MB），测一下是不是更快？更快就自动换过去。`, `Download NVIDIA's CUDA version (about ${info.cudaMB ?? 900} MB) and test whether it is faster? If it is, it will be used automatically.`))) void apply(herApi.mingAddCuda()) }}>{t(`试试 CUDA 版（约 ${info.cudaMB ?? 900} MB）`, `Try the CUDA version (about ${info.cudaMB ?? 900} MB)`)}</button>}
      </div>
      {info.slow && <p className="her-warn">{t(`这台电脑跑本机声音比较慢（一句要 ${seconds(info.chosen.ms)}，她每次开口前都要等这么久）。建议继续用微软 Edge 的声音。`, `This computer runs on-device voices slowly (about ${seconds(info.chosen.ms)} per sentence, and she waits this long before speaking each time). I recommend continuing to use Microsoft Edge voices.`)}</p>}
      {failed.length > 0 && <p className="her-faint">{t('用不了的：', 'Unavailable: ')}{failed.map(r => t(`${r.label}（${r.error}）`, `${r.label} (${r.error})`)).join(t('；', '; '))}</p>}
    </>
  )
}

function mingStateText(t: Translator, state: string): string {
  switch (state) {
    case 'ready': return t('已就绪', 'Ready')
    case 'loading': return t('正在加载声音模型…', 'Loading the voice model…')
    case 'stopped': return t('已安装（为了省内存现在没在运行，说话时会自动启动）', 'Installed (not currently running, to save memory; starts automatically when speaking)')
    case 'failed': return t('出错了：', 'Error:')
    case 'installing': return t('正在测试…', 'Testing…')
    default: return ''
  }
}

function DesignVoice({ apply, onDone }: { apply: Apply; onDone: () => void }) {
  const t = useT()
  const [description, setDescription] = useState(t(...DESIGN_EXAMPLE))
  const [drafts, setDrafts] = useState<MingDraft[]>()
  const [chosen, setChosen] = useState<string>()
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const generate = async () => {
    setBusy(true)
    setError(undefined)
    setDrafts(undefined)
    const result = await herApi.mingDesign(description)
    setBusy(false)
    if (!result.ok) return setError(result.message)
    setDrafts(result.drafts)
    setChosen(result.drafts[0]?.id)
  }
  const keep = async () => {
    if (chosen === undefined) return
    const result = await herApi.mingKeep(chosen, name)
    if (!result.ok) return setError(result.message)
    if (await apply(herApi.saveCharacter({ voice: `${OWN_PREFIX}${result.voice.id}` }))) onDone()
  }
  return (
    <div className="her-card" style={{ background: 'none', padding: '4px 0' }}>
      <label className="her-label">{t('用一句话描述她的声音：年龄、音色、语气、语速，像什么场合说话', 'Describe her voice in one sentence: age, timbre, tone, speed, and the kind of setting she speaks in')}</label>
      <textarea className="her-textarea" style={{ minHeight: 60 }} value={description} onChange={e => setDescription(e.target.value)} />
      <div className="her-row"><button className="her-btn" disabled={busy} onClick={() => void generate()}>{busy ? t('正在生成 3 个（约 10 秒）…', 'Generating 3 voices (about 10 seconds)…') : t('生成 3 个试听', 'Generate 3 previews')}</button></div>
      <p className="her-faint">{t('同一句描述，每次生成的声音都会有点不同。挑一个最喜欢的留下来，她以后就一直用这一个。', 'Each generation from the same description sounds a little different. Keep your favorite, and she will use that voice from then on.')}</p>
      {drafts !== undefined && (
        <>
          <div className="her-row">
            {drafts.map((d, i) => (
              <button key={d.id} className={`her-btn ${chosen === d.id ? 'primary' : ''}`} onClick={() => { setChosen(d.id); playAudio(d.audio, 'wav') }}>{t(`▶ 第 ${i + 1} 个`, `▶ Voice ${i + 1}`)}</button>
            ))}
          </div>
          <div className="her-row">
            <input className="her-input" style={{ flex: 1 }} placeholder={t('给这个声音起个名字', 'Name this voice')} value={name} onChange={e => setName(e.target.value)} />
            <button className="her-btn primary" disabled={chosen === undefined || name.trim() === ''} onClick={() => void keep()}>{t('留下选中的，让她用这个声音', 'Keep the selected voice and use it for her')}</button>
          </div>
        </>
      )}
      {error !== undefined && <p className="her-danger">{error}</p>}
    </div>
  )
}

function CloneVoice({ apply, onDone }: { apply: Apply; onDone: () => void }) {
  const t = useT()
  const [draft, setDraft] = useState<MingDraft & { text: string }>()
  const [text, setText] = useState('')
  const [name, setName] = useState('')
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const upload = async (file: File | undefined) => {
    if (file === undefined) return
    setBusy(true)
    setError(undefined)
    setDraft(undefined)
    const bytes = new Uint8Array(await file.arrayBuffer())
    let binary = ''
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    const result = await herApi.mingClone(btoa(binary), file.name)
    setBusy(false)
    if (!result.ok) return setError(result.message)
    setDraft(result.draft)
    setText(result.draft.text)
  }
  const keep = async () => {
    if (draft === undefined) return
    const result = await herApi.mingKeep(draft.id, name, { text, consent })
    if (!result.ok) return setError(result.message)
    if (await apply(herApi.saveCharacter({ voice: `${OWN_PREFIX}${result.voice.id}` }))) onDone()
  }
  return (
    <div className="her-card" style={{ background: 'none', padding: '4px 0' }}>
      <p className="her-muted">{t('选一段 5–15 秒的录音：一个人清楚地说话，没有背景音乐和杂音（手机"语音备忘录"录的 m4a 就行，也可以是 wav、mp3）。超过 15 秒只用前 15 秒。录音只留在你的电脑上。', 'Choose a 5–15 second recording of one person speaking clearly, without background music or noise (an m4a recorded in the phone’s Voice Memos app works, as do wav and mp3). Only the first 15 seconds of longer recordings are used. The recording stays on your computer.')}</p>
      <input type="file" accept="audio/*,.m4a,.wav,.mp3,.aiff,.caf" disabled={busy} onChange={e => void upload(e.target.files?.[0])} />
      {busy && <p className="her-muted">{t('正在处理录音、听它说了什么…', 'Processing the recording and transcribing what was said…')}</p>}
      {draft !== undefined && (
        <>
          <div className="her-row"><button className="her-btn" onClick={() => playAudio(draft.audio, 'wav')}>{t(`▶ 听一下（${(draft.durationMs / 1000).toFixed(1)} 秒）`, `▶ Listen (${(draft.durationMs / 1000).toFixed(1)} s)`)}</button></div>
          <label className="her-label">{t('录音里说的话（自动听出来的，有错字要改对：克隆要用到它）', 'Words spoken in the recording (transcribed automatically; correct any errors because cloning uses this text)')}</label>
          <textarea className="her-textarea" style={{ minHeight: 50 }} value={text} onChange={e => setText(e.target.value)} />
          <label><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /> {t('这是我本人的声音，或者我得到了声音主人的同意（不能用明星或其他人未经同意的声音）', 'This is my own voice, or I have the voice owner’s consent (voices of celebrities or other people cannot be used without their consent)')}</label>
          <div className="her-row">
            <input className="her-input" style={{ flex: 1 }} placeholder={t('给这个声音起个名字', 'Name this voice')} value={name} onChange={e => setName(e.target.value)} />
            <button className="her-btn primary" disabled={!consent || name.trim() === '' || text.trim() === ''} onClick={() => void keep()}>{t('保存，让她用这个声音', 'Save and use this voice for her')}</button>
          </div>
        </>
      )}
      {error !== undefined && <p className="her-danger">{error}</p>}
    </div>
  )
}
