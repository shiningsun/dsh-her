/**
 * The 声音 page's two lower cards (docs/设置页与编排设计.md §7, §20;
 * docs/声音插件约定.md): 你配的服务 — 阿里云百炼, 小米 MiMo, 讯飞, an
 * OpenAI-style service, a GPT-SoVITS server of your own, each with its key —
 * and 声音插件 — the dsh plugins that give her voices, each shown or not as
 * the person chooses, and, when there are none, a word about one to install.
 * Their voices are chosen above, in the picker. Keys go to the keychain (or
 * a file only you can read) and are never shown again.
 */

import { useEffect, useState } from 'react'
import { herApi, type StateView, type VoicesView } from './api.ts'
import type { Apply } from './parts.tsx'
import type { ProviderConfig, ProviderKind } from '../voice/external.ts'
import { serviceOf } from '../core/voices.ts'
import { useT } from './i18n.tsx'

type Translation = readonly [string, string]

export const KIND: Record<ProviderKind, string> = { xfyun: '讯飞', openai: 'OpenAI 兼容', sovits: 'GPT-SoVITS', mimo: '小米 MiMo', plugin: '声音插件' }
const KIND_EN: Record<ProviderKind, string> = { xfyun: 'iFlytek', openai: 'OpenAI-compatible', sovits: 'GPT-SoVITS', mimo: 'Xiaomi MiMo', plugin: 'Voice plugin' }
const SECRET: Record<ProviderKind, string[]> = { xfyun: ['apiKey', 'apiSecret'], openai: ['apiKey'], sovits: [], mimo: ['apiKey'], plugin: [] }
const FIELDS: Record<ProviderKind, Array<[keyof ProviderConfig, Translation, Translation]>> = {
  xfyun: [['appId', ['APPID', 'APPID'], ['讯飞控制台里的 APPID', 'The APPID from the iFlytek console']]],
  openai: [
    ['baseUrl', ['地址', 'Address'], ['https://api.openai.com/v1，或本地的 http://127.0.0.1:8000/v1', 'https://api.openai.com/v1, or a local http://127.0.0.1:8000/v1']],
    ['model', ['合成模型', 'Speech model'], ['tts-1', 'tts-1']],
    ['asrModel', ['识别模型', 'Recognition model'], ['whisper-1', 'whisper-1']],
  ],
  sovits: [
    ['baseUrl', ['地址', 'Address'], ['http://127.0.0.1:9880', 'http://127.0.0.1:9880']],
    ['refAudio', ['参考音频（服务器上的路径）', 'Reference audio (path on the server)'], ['/path/参考.wav', '/path/reference.wav']],
    ['promptText', ['参考音频里说的话', 'Words spoken in the reference audio'], ['', '']],
    ['promptLang', ['参考语言', 'Reference language'], ['zh', 'zh']],
  ],
  mimo: [],
  plugin: [],
}
/** Where to get each one's key. */
const HELP: Partial<Record<ProviderKind | 'dashscope', { text: Translation; url: string }>> = {
  dashscope: { text: ['在阿里云百炼控制台新建 API Key，复制过来', 'Create an API Key in the Alibaba Cloud Bailian console and copy it here'], url: 'https://bailian.console.aliyun.com/?tab=model#/api-key' },
  mimo: { text: ['用小米账号登录 MiMo 开放平台，新建一个普通 API Key（不是 Token Plan 的）；语音合成官方标的是限时免费', 'Sign in to the MiMo open platform with a Xiaomi account and create a regular API Key (not a Token Plan key); speech synthesis is officially listed as free for a limited time'], url: 'https://platform.xiaomimimo.com/console/api-keys' },
  xfyun: { text: ['在讯飞开放平台控制台建一个应用，复制 APPID、APIKey、APISecret', 'Create an app in the iFlytek open platform console and copy its APPID, APIKey, and APISecret'], url: 'https://console.xfyun.cn/services/tts' },
}
const fieldName = (field: string) => (field === 'apiKey' ? 'API Key' : field === 'apiSecret' ? 'API Secret' : field)

/** One key: typed once, kept, never shown again. */
function KeyField({ view, provider, field, onView }: { view: VoicesView; provider: string; field: string; onView: (view: VoicesView, said?: string) => void }) {
  const t = useT()
  const [value, setValue] = useState('')
  const name = `${provider}.${field}`
  return (
    <div className="her-row">
      <label className="her-muted" style={{ width: 110 }}>{fieldName(field)}</label>
      <input className="her-input" style={{ flex: 1 }} type="password" autoComplete="off" placeholder={view.keys[name] === true ? t('已填（要换就再填一次）', 'Filled in (enter it again to replace it)') : t('还没填', 'Not filled in yet')} value={value} onChange={e => setValue(e.target.value)} />
      <button className="her-btn small" disabled={value.trim() === ''} onClick={() => void herApi.voicesSecret(provider, field, value).then(r => { setValue(''); if (r.ok) onView(r, t('已存好。', 'Saved.')) })}>{t('存好', 'Save')}</button>
    </div>
  )
}

/** 阿里云百炼's key, here and wherever she says she has none. */
export function DashscopeKey({ view, onView }: { view: VoicesView; onView: (view: VoicesView, said?: string) => void }) {
  const t = useT()
  if (view.dashscopeFromEnv) return <p className="her-faint">{t('百炼的 key 来自环境变量 DASHSCOPE_API_KEY，在这里改不了。', 'The Bailian key comes from the DASHSCOPE_API_KEY environment variable and cannot be changed here.')}</p>
  return (
    <>
      <KeyField view={view} provider="dashscope" field="apiKey" onView={onView} />
      <p className="her-faint">{t(...HELP.dashscope!.text)}{t('：', ': ')}<a href={HELP.dashscope!.url} target="_blank" rel="noreferrer">{t('打开百炼的 API Key 页面', 'Open the Bailian API Key page')}</a>{t('。', '. ')}{view.keys['dashscope.apiKey'] ? t('已经有了，能用。', 'Already set and ready to use.') : ''}</p>
    </>
  )
}

/** 你配的服务. */
export function VoiceServices({ state, onChange }: { state: StateView; apply: Apply; onChange?: () => void }) {
  const t = useT()
  const [view, setView] = useState<VoicesView>()
  const [draft, setDraft] = useState<ProviderConfig[]>([])
  const [note, setNote] = useState<{ kind: 'ok' | 'error'; text: string }>()
  const take = (result: Awaited<ReturnType<typeof herApi.voicesGet>>, text?: string) => {
    if (!result.ok) return setNote({ kind: 'error', text: result.message })
    setView(result)
    setDraft(result.providers.map(p => ({ ...p })))
    if (text !== undefined) setNote({ kind: 'ok', text })
    onChange?.()
    window.dispatchEvent(new Event('dsh-her:voices-changed'))
  }
  useEffect(() => { void herApi.voicesGet().then(r => take(r)) }, [])
  if (view === undefined) return <p className="her-muted">{t('正在读…', 'Loading…')}</p>

  const save = async (providers = draft, listen = view.listen) => take(await herApi.voicesSave({ providers, ...(listen === undefined ? {} : { listen }), ...(view.hidden === undefined ? {} : { hidden: view.hidden }) }), t('已保存。上面"选一个声音"里多了它的标签。', 'Saved. Its tab has been added to "Choose a voice" above.'))
  const add = (kind: ProviderKind) => {
    const id = `${kind}${draft.filter(p => p.kind === kind).length + 1}`
    setDraft([...draft, { id, kind, name: t(KIND[kind], KIND_EN[kind]) }])
  }
  const listeners = [...draft.filter(p => p.kind === 'xfyun' || p.kind === 'openai'), ...view.plugins.filter(p => p.listens && p.shown).map((p): ProviderConfig => ({ id: p.provider, kind: 'plugin', name: p.name }))]

  return (
    <div>
      <p className="her-muted">{t('要 key 的声音服务在这里填；填好以后，在上面"选一个声音"里点它的标签选音色、试听。她的口型和动作只看声音多长，换哪家都行。key 存进系统钥匙串（Mac）或只有你能读的文件，填完就不再显示。', 'Enter keys for voice services here. Once configured, click its tab under "Choose a voice" above to select and preview voices. Her lip movements and actions depend only on the audio duration, so any provider works. Keys are stored in the system keychain (Mac) or a file only you can read, and are never displayed again after entry.')}</p>

      <div className="her-card her-voice-provider">
        <b>{t('阿里云百炼', 'Alibaba Cloud Bailian')} <span className="her-faint">· CosyVoice{serviceOf(state.character.voice.id) === 'cosyvoice' ? t(' · 她正在用', ' · In use') : ''}</span></b>
        <DashscopeKey view={view} onView={(r, said) => take({ ok: true, ...r }, said)} />
      </div>

      {draft.map((p, i) => {
        const using = state.character.voice.id.startsWith(`ext:${p.id}:`)
        const saved = view.providers.some(x => x.id === p.id)
        return (
          <div key={p.id} className="her-card her-voice-provider">
            <div className="her-row">
              <b style={{ flex: 1 }}>{p.name} <span className="her-faint">· {t(KIND[p.kind], KIND_EN[p.kind])}{using ? t(' · 她正在用', ' · In use') : ''}{saved ? '' : t(' · 还没保存', ' · Not saved yet')}</span></b>
              <button className="her-btn small" onClick={() => { const next = draft.filter((_, j) => j !== i); setDraft(next); void save(next, view.listen === p.id ? undefined : view.listen) }}>{t('去掉', 'Remove')}</button>
            </div>
            <div className="her-row">
              <label className="her-muted" style={{ width: 110 }}>{t('名字', 'Name')}</label>
              <input className="her-input" style={{ flex: 1 }} value={p.name} onChange={e => setDraft(draft.map((d, j) => j === i ? { ...d, name: e.target.value } : d))} />
            </div>
            {FIELDS[p.kind].map(([field, label, hint]) => (
              <div key={field} className="her-row">
                <label className="her-muted" style={{ width: 110 }}>{t(...label)}</label>
                <input className="her-input" style={{ flex: 1 }} placeholder={t(...hint)} value={String(p[field] ?? '')} onChange={e => setDraft(draft.map((d, j) => j === i ? { ...d, [field]: e.target.value } : d))} />
              </div>
            ))}
            {saved
              ? SECRET[p.kind].map(field => <KeyField key={field} view={view} provider={p.id} field={field} onView={(r, said) => take({ ok: true, ...r }, said)} />)
              : SECRET[p.kind].length > 0 && <p className="her-faint">{t('先点下面的"保存"，再填 key。', 'Click "Save" below first, then enter the key.')}</p>}
            {HELP[p.kind] !== undefined && <p className="her-faint">{t(...HELP[p.kind]!.text)}{t('：', ': ')}<a href={HELP[p.kind]!.url} target="_blank" rel="noreferrer">{t('打开', 'Open')}</a></p>}
            {p.kind === 'mimo' && <p className="her-faint">{t('小米 MiMo 不能调语速，用正常语速说。', 'Xiaomi MiMo does not support speed adjustment and speaks at a normal pace.')}</p>}
          </div>
        )
      })}
      <div className="her-row">
        <span className="her-muted">{t('加一个：', 'Add one:')}</span>
        {(['mimo', 'xfyun', 'openai', 'sovits'] as const).map(k => <button key={k} className="her-btn small" onClick={() => add(k)}>{t(KIND[k], KIND_EN[k])}</button>)}
        <button className="her-btn primary" onClick={() => void save()}>{t('保存', 'Save')}</button>
      </div>
      <div className="her-row">
        <span className="her-muted">{t('听你说话用：', 'Listen to you with:')}</span>
        <select className="her-select" style={{ width: 'auto' }} value={view.listen ?? ''} onChange={e => void save(draft, e.target.value === '' ? undefined : e.target.value)}>
          <option value="">{t('本机识别（离线）', 'On-device recognition (offline)')}</option>
          {listeners.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <span className="her-faint">{t('外接的出错时，自动退回本机识别。', 'If an external service fails, recognition automatically falls back to the on-device service.')}</span>
      </div>
      {note !== undefined && <p className={note.kind === 'ok' ? 'her-ok' : 'her-danger'}>{note.text}</p>}
    </div>
  )
}

/** Voice plugins we know of, to tell a person about when none is installed (ours first; more as there are good ones). */
const KNOWN_PLUGINS: Array<{ npm: string; provider: string; name: Translation; about: Translation }> = [
  { npm: 'dsh-voice-engine', provider: 'voice-engine', name: ['声音引擎', 'Voice Engine'], about: ['讯飞、Edge、本机 Ming、小米 MiMo、DeepSeek 等几百个音色，还能克隆你自己的声音。也是我们做的，装不装你说了算。', 'Hundreds of voices from iFlytek, Edge, on-device Ming, Xiaomi MiMo, DeepSeek, and more, plus cloning for your own voice. We make it too, but installing it is entirely your choice.'] },
]

/** 声音插件: every plugin that gives her voices, its state, and whether its voices are shown above. */
export function VoicePlugins({ onChange }: { onChange?: () => void }) {
  const t = useT()
  const [view, setView] = useState<VoicesView>()
  const [error, setError] = useState<string>()
  useEffect(() => { void herApi.voicesGet().then(r => (r.ok ? setView(r) : setError(r.message))) }, [])
  if (view === undefined) return error === undefined ? <p className="her-muted">{t('正在读…', 'Loading…')}</p> : <p className="her-danger">{error}</p>
  const show = async (provider: string, on: boolean) => {
    const hidden = new Set(view.hidden ?? [])
    if (on) hidden.delete(provider)
    else hidden.add(provider)
    const r = await herApi.voicesSave({ providers: view.providers, ...(view.listen === undefined ? {} : { listen: view.listen }), hidden: [...hidden] })
    if (r.ok) {
      setView(r)
      onChange?.()
      window.dispatchEvent(new Event('dsh-her:voices-changed'))
    window.dispatchEvent(new Event('dsh-her:voices-changed'))
    } else setError(r.message)
  }
  const missing = KNOWN_PLUGINS.filter(k => !view.plugins.some(p => p.provider === k.provider))
  return (
    <div>
      {view.plugins.length > 0 && <p className="her-muted">{t('装在 dsh 里、给她提供声音的插件。打开"在这里显示"，它的音色就出现在上面"选一个声音"的标签里。', 'Plugins installed in dsh that provide her voices. Turn on "Show here" to add its voices to the tabs under "Choose a voice" above.')}</p>}
      {view.plugins.map(p => (
        <div key={p.provider} className="her-setrow">
          <div>
            <b>{p.name}</b>
            <span>
              {p.status.ready
                ? t(`${p.voices.length} 个音色${p.listens ? '，也能听你说话' : ''}`, `${p.voices.length} voices${p.listens ? '; it can also hear you' : ''}`)
                : t(`现在用不了：${p.status.reason ?? '没说原因'}${p.status.fix === undefined ? '' : `（${p.status.fix}）`}`, `Currently unavailable: ${p.status.reason ?? 'No reason given'}${p.status.fix === undefined ? '' : ` (${p.status.fix})`}`)}
              {p.voices.some(v => v.paid) ? t('；有些音色收费，选的时候会标出来', '; some voices are paid and will be marked when selected') : ''}
              {p.about === undefined ? '' : t(`。${p.about}`, `. ${p.about}`)}
            </span>
          </div>
          <label className="her-muted"><input type="checkbox" checked={p.shown} onChange={e => void show(p.provider, e.target.checked)} /> {t('在这里显示', 'Show here')}</label>
        </div>
      ))}
      {missing.length > 0 && (
        <div className="her-card her-voice-provider">
          <b>{view.plugins.length === 0 ? t('想要更多声音？', 'Want more voices?') : t('还可以装', 'You can also install')}</b>
          {missing.map(k => (
            <p key={k.npm} className="her-muted"><b>{t(...k.name)}</b>{t('（', ' (')}<code>{k.npm}</code>{t('）：', '): ')}{t(...k.about)}{t(' 在 dsh 的插件页搜 ', ' Search for ')}<code>{k.npm}</code>{t(' 安装，装好后回到这里就能选它的音色。', ' on the dsh plugins page to install it. Once installed, return here to choose its voices.')}</p>
          ))}
        </div>
      )}
      <p className="her-faint">{t('别人做的声音插件也能接：照着', 'Third-party voice plugins can also be connected: follow the ')}<a href="https://github.com/AIcivilization/dsh-her/blob/main/docs/声音插件约定.md" target="_blank" rel="noreferrer">{t('声音插件约定', 'voice plugin convention')}</a>{t('登记，就和上面的一样出现在这里。克隆真人的声音要本人同意。', ' to register them, and they will appear here just like those above. Cloning a real person’s voice requires their consent.')}</p>
    </div>
  )
}
