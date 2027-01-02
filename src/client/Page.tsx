/**
 * The "她" page. Until she is set up it shows the seven-step wizard; after
 * that, the management page. It polls the brain every two seconds (the body
 * connecting, an import running, a sentence heard all show up on their own),
 * and every change shows the state the brain answers with.
 */

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { desktopHere, desktopOffered, herApi, remotePage, type StateView } from './api.ts'
import { serviceOf } from '../core/voices.ts'
import { useI18n, useT } from './i18n.tsx'
import { UpdateBar } from './UpdateBar.tsx'
import { CREATION_TOOLS, MAP_DETAILS, sidebarSection, type Section as NavSection } from './settings-nav.ts'
import { WakeCard } from './WakeCard.tsx'
import { ToolPolicyCard } from './ToolPolicyCard.tsx'
import { Workshop } from './Workshop.tsx'
import { Icon } from './icons.tsx'
import { ClipsCard } from './ClipsCard.tsx'
import { StageEditor } from './StageEditor.tsx'
import { SkinCard } from './SkinCard.tsx'
import { PixelCard } from './PixelCard.tsx'
import { Showcase, SheetCard } from './Showcase.tsx'
import { VoicePlugins, VoiceServices } from './VoiceServices.tsx'
import { CharacterStrip, onChanging, switchCharacter, type Changing } from './Characters.tsx'
import { PlacesRow } from './Places.tsx'
import { desktopStatus, wallpaperStatus } from './desktop-status.ts'
import { AllSettings, type Tile } from './Overview.tsx'
import { DesignMap } from './DesignMap.tsx'
import { FollowAlong } from './FollowAlong.tsx'
import { MaterialGuide } from './MaterialGuide.tsx'
import { DesignPacks, useDesigns, type DesignLibrary } from './DesignPacks.tsx'
import { onPageRequest, takePage } from './open-page.ts'
import type { SettingsPage } from '../protocol/index.ts'
import { SERVICE_SHORT, voiceLabel } from './choice.tsx'
import { BodyStatus, Dot, InitiativeCard, KeyHelp, TalkCard, MemoryView, MicCheck, ModelPicker, MODE_TEXT, ModePicker, PackPicker, PersonaEditor, platformName, ScenePicker, VoicePicker, WebModePicker, WebPlaceCard, type Apply } from './parts.tsx'

/** The project's web page (package.json homepage). */
const SITE = 'https://aicivilization.github.io/dsh-her/'

const POLL_MS = 2000

type Translate = (zh: string, en: string) => string

function LanguagePicker() {
  const { language, setLanguage, persistent, t } = useI18n()
  return (
    <div className="her-language-bar">
      {!persistent && <span className="her-warn">{t('无法保存语言选择，刷新后会还原。', 'Language choice cannot be saved and will reset after reload.')}</span>}
      <label className="her-language">
        <span>语言 / Language</span>
        <select className="her-select" aria-label="Language / 语言" value={language} onChange={event => setLanguage(event.target.value === 'en' ? 'en' : 'zh')}>
          <option value="zh">中文</option>
          <option value="en">English</option>
        </select>
      </label>
    </div>
  )
}

export function HerPage() {
  const { language } = useI18n()
  const t = useT()
  const [state, setState] = useState<StateView>()
  const [error, setError] = useState<string>()
  const [wizard, setWizard] = useState<boolean>()

  // Another character was chosen: the brain is away for a moment, then comes back as her.
  const [changing, setChanging] = useState<Changing>()
  const changingRef = useRef<Changing>()
  useEffect(() => onChanging(next => {
    changingRef.current = next
    setChanging(next)
  }), [])

  const refresh = useCallback(async () => {
    const result = await herApi.state()
    const waiting = changingRef.current
    if (result.ok) {
      setState(result.state)
      setError(undefined)
      if (waiting !== undefined && (result.state.cid === waiting.cid || Date.now() - waiting.at > 20_000)) {
        changingRef.current = undefined
        setChanging(undefined)
        window.__herFloat?.refresh()
      }
    } else if (waiting === undefined || Date.now() - waiting.at > 20_000) {
      changingRef.current = undefined
      setChanging(undefined)
      setError(result.message)
    }
  }, [])
  useEffect(() => {
    void refresh()
    const timer = setInterval(() => void refresh(), POLL_MS)
    return () => clearInterval(timer)
  }, [refresh])

  const apply: Apply = useCallback(async call => {
    const result = await call
    if (result.ok) {
      setState(result.state)
      setError(undefined)
      return true
    }
    setError(result.message)
    return false
  }, [])

  if (state === undefined) {
    return <div className="her-page" lang={language === 'en' ? 'en' : 'zh-CN'}><LanguagePicker />{error === undefined ? <p className="her-muted">{t('正在连接她的大脑…', 'Connecting to her brain…')}</p> : <p className="her-error">{t('连不上：', 'Can’t connect: ')}{error}</p>}</div>
  }
  const showWizard = wizard ?? !state.character.onboarded
  return (
    <div className="her-page" lang={language === 'en' ? 'en' : 'zh-CN'}>
      <LanguagePicker />
      {changing !== undefined && <div className="her-changing" role="status"><i />{t('正在换成', 'Switching to')} <b>{changing.name}</b>{t('：她的声音、形象和记忆一起换过来，几秒就好。', ': bringing her voice, appearance, and memories over. This will only take a few seconds.')}</div>}
      {state.off && (
        <div className="her-banner off">
          <Icon name="power" />
          <span><b>{t('她关着。', 'She is off.')}</b>{t('桌面上、网页里都不显示，不听麦克风，不说话，也不会先开口。你在 dsh 里打字给她，她还是会用文字回。', ' She is hidden on the desktop and web, does not listen to the microphone or speak, and will not start conversations. If you type to her in dsh, she will still reply in text.')}</span>
          <button className="her-btn primary" onClick={() => void apply(herApi.setOff(false))}>{t('叫她出来', 'Bring her back')}</button>
        </div>
      )}
      {showWizard
        ? <div className="her-wizard"><Wizard state={state} apply={apply} onDone={() => setWizard(false)} /></div>
        : <Manage key={state.cid} state={state} apply={apply} onWizard={() => setWizard(true)} />}
      {error !== undefined && <p className="her-error">{error}</p>}
    </div>
  )
}

const STEPS = (t: Translate) => [
  t('检查', 'Check'),
  t('身体', 'Body'),
  t('外形', 'Appearance'),
  t('人设', 'Personality'),
  t('声音', 'Voice'),
  t('麦克风', 'Microphone'),
  t('放在哪里', 'Placement'),
]

function Wizard({ state, apply, onDone }: { state: StateView; apply: Apply; onDone: () => void }) {
  const t = useT()
  const steps = STEPS(t)
  const [step, setStep] = useState(0)
  const designs = useDesigns('home')
  const next = () => setStep(s => Math.min(s + 1, steps.length - 1))
  const finish = async () => {
    if (await apply(herApi.saveCharacter({ onboarded: true }))) onDone()
  }
  const body = state.body
  const offered = desktopOffered(body)
  const ready = desktopHere(body) || body.web.connected
  const nav = (canNext: boolean, hint?: string) => (
    <div className="her-row">
      {step > 0 && <button className="her-btn" onClick={() => setStep(step - 1)}>{t('上一步', 'Back')}</button>}
      {step < steps.length - 1
        ? <button className="her-btn primary" disabled={!canNext} onClick={next}>{t('下一步', 'Next')}</button>
        : <button className="her-btn primary" onClick={() => void finish()}>{t('完成', 'Finish')}</button>}
      {hint !== undefined && <span className="her-muted">{hint}</span>}
    </div>
  )

  return (
    <>
      <div className="her-head">
        <h1>{offered ? t('让她住到你身边', 'Bring her to your side') : t('让她住到 dsh 网页里', 'Bring her to the dsh web app')}</h1>
        {state.character.onboarded && <button className="her-btn link" onClick={onDone}>{t('回到设置', 'Back to settings')}</button>}
      </div>
      <div className="her-steps">
        {steps.map((name, i) => (
          <button key={name} className={`her-step ${i === step ? 'on' : i < step ? 'done' : ''}`} aria-label={`${i + 1}. ${name}`} aria-current={i === step ? 'step' : undefined} onClick={() => setStep(i)}><i>{i < step ? <Icon name="check" size={12} /> : i + 1}</i>{name}</button>
        ))}
      </div>

      {step === 0 && !state.character.onboarded && (
        <DesignPacks state={state} apply={apply} designs={designs} compact go={onDone} skip={() => void finish()} />
      )}
      {step === 0 && (
        <div className="her-card">
          <h2>{t('先看看准备好了没有', 'Let’s check that everything is ready')}</h2>
          <p>{state.model === null ? <><Dot tone="bad" />{t('dsh 还没有可用的模型。请先在 dsh 设置里配好一个模型（比如 DeepSeek），再回来。', 'dsh does not have a model available yet. Set up a model in dsh settings (such as DeepSeek), then come back.')}</> : <><Dot tone="ok" />{t('大脑用的模型：', 'Brain model: ')}{state.model.provider} / {state.model.model}</>}</p>
          <p><Dot tone={toneOf(state.voice.speaking.status)} />{t('她的声音：', 'Her voice: ')}{speakingText(t, state.voice.speaking.status, state.voice.speaking.service)}</p>
          {(state.voice.speaking.status === 'no-key' || state.voice.speaking.status === 'no-quota') && <KeyHelp state={state} />}
          <p><Dot tone={toneOf(state.voice.status)} />{t('听你说话：', 'Listening to you: ')}{listeningText(t, state.voice.status)}</p>
          <p><Dot tone="ok" />{t('dsh 跑在 ', 'dsh is running on ')}{platformName(state.platform)}{t(' 上', '')}{remotePage ? t('，你是从别的设备打开这个网页的', '; you opened this page from another device') : ''}{t('。', '. ')}{offered ? t('她可以住在桌面上，也可以住在 dsh 网页里。', 'She can live on your desktop or in the dsh web app.') : t('她住在 dsh 网页里，不用安装桌面程序。', 'She lives in the dsh web app, so no desktop app is needed.')}</p>
          {nav(state.model !== null, state.model === null ? t('没有模型她没法说话', 'She cannot talk without a model') : undefined)}
        </div>
      )}
      {step === 1 && (
        <div className="her-card">
          <h2>{t('她的身体', 'Her body')}</h2>
          <p className="her-muted">{offered ? t('两种装法：dsh 版（她住在 dsh 网页里），dsh + 桌面版（再加一个桌面程序，她能住到桌面上、壁纸里）。默认是 dsh + 桌面版。', 'Two setups are available: dsh (she lives in the dsh web app), or dsh + desktop (an additional desktop app lets her live on your desktop and wallpaper). dsh + desktop is the default.') : t('可以在总览里把她的壁纸场景设为 dsh 对话背景。', 'You can set her wallpaper scene as the dsh chat background from Overview.')}</p>
          <BodyStatus state={state} apply={apply} />
          {nav(ready, ready ? undefined : t('也可以先跳过，之后在「住在哪儿」里再连', 'You can skip this for now and connect later under “Where She Lives”'))}
          {!ready && <div className="her-row"><button className="her-btn link" onClick={next}>{t('先跳过', 'Skip for now')}</button></div>}
        </div>
      )}
      {step === 2 && (
        <div className="her-card">
          <h2>{t('选一个外形', 'Choose an appearance')}</h2>
          <p className="her-muted">{t('外形包是一组短视频：待机、说话、几个动作。点一下就换上；也可以导入你自己生成的素材。', 'An appearance pack contains short videos for idling, speaking, and a few actions. Select one to use it, or import materials you created yourself.')}</p>
          <PackPicker state={state} apply={apply} />
          {nav(true)}
        </div>
      )}
      {step === 3 && (
        <div className="her-card">
          <h2>{t('她是谁', 'Who she is')}</h2>
          <PersonaEditor state={state} apply={apply} onSaved={next} saveLabel={t('保存，下一步', 'Save and continue')} />
          {nav(true)}
        </div>
      )}
      {step === 4 && (
        <div className="her-card">
          <h2>{t('她的声音', 'Her voice')}</h2>
          <VoicePicker state={state} apply={apply} onSaved={next} saveLabel={t('用这个声音，下一步', 'Use this voice and continue')} />
          {nav(true)}
        </div>
      )}
      {step === 5 && (
        <div className="her-card">
          <h2>{t('试试和她说话', 'Try talking to her')}</h2>
          {ready ? <MicCheck state={state} /> : <p className="her-muted">{t('身体连上之后才能用麦克风。', 'Connect her body before using the microphone.')}</p>}
          {nav(true)}
        </div>
      )}
      {step === 6 && (
        <div className="her-card">
          <h2>{offered ? t('把她放在哪里', 'Choose where she appears') : t('她在网页里', 'She lives on the web')}</h2>
          <p className="her-muted">{t('随时可以在「住在哪儿」里改。', 'You can change this anytime under “Where She Lives”.')}</p>
          {offered && <ModePicker state={state} apply={apply} />}
          {offered && !body.connected && <p className="her-muted">{t('桌面程序连上之后才能切换这几种。', 'Connect the desktop app to switch between these options.')}</p>}
          <WebModePicker state={state} apply={apply} />
          {nav(true)}
        </div>
      )}
    </>
  )
}

/**
 * Her settings, the way system settings are laid out everywhere: who she is
 * on top, a list on the left in four groups, one thing on the right at a
 * time. Nothing folds; what needs doing shows on 总览 and as a dot in the list.
 */
/** The sidebar sections come from settings-nav.ts; "tools" (the tool allowlist page) is this page's own for now. */
type Section = NavSection | 'tools'
/** Titles of the pages under 设计图 (the keys of MAP_DETAILS in settings-nav.ts, which are plain Chinese there). */
const MAP_DETAILS_LABEL = (t: Translate): Partial<Record<Section, string>> => ({
  look: t('形象包', 'Appearance Pack'),
  stage: t('编排表（高级）', 'Scene Schedule (Advanced)'),
})
type Tone = 'ok' | 'warn' | 'bad' | 'off'

/** Menu items made to stand out, with a word beside them. */
const FEATURED = (t: Translate): Partial<Record<Section, string>> => ({ pixels: t('做表情', 'Make Stickers') })

/**
 * Same shape as GROUPS in settings-nav.ts (which is plain Chinese), with every label translated and
 * the user's "tools" page added under 系统.
 */
const GROUPS = (t: Translate): Array<{ title?: string; items: Array<{ id: Section; label: string; icon: string }> }> => [
  { items: [{ id: 'home', label: t('总览', 'Overview'), icon: 'home' }] },
  { title: t('她是谁', 'Who She Is'), items: [{ id: 'persona', label: t('人设', 'Personality'), icon: 'persona' }, { id: 'voice', label: t('声音', 'Voice'), icon: 'voice' }, { id: 'memory', label: t('记忆', 'Memory'), icon: 'memory' }] },
  { title: t('她的样子', 'Her Appearance'), items: [{ id: 'workshop', label: t('制作形象', 'Create Appearance'), icon: 'workshop' }, { id: 'map', label: t('设计图', 'Design Map'), icon: 'stage' }, { id: 'skin', label: t('皮肤', 'Skin'), icon: 'skin' }, { id: 'pixels', label: t('像素动画', 'Pixel Animation'), icon: 'pixel' }, { id: 'designs', label: t('设计包', 'Design Packs'), icon: 'copy' }] },
  { title: t('相处', 'Being Together'), items: [{ id: 'speak', label: t('说话和聆听', 'Speech & Listening'), icon: 'speak' }, { id: 'initiative', label: t('主动说话', 'Starting Conversations'), icon: 'initiative' }, { id: 'talk', label: t('对话', 'Conversations'), icon: 'talk' }] },
  { title: t('系统', 'System'), items: [{ id: 'tools', label: t('工具', 'Tools'), icon: 'model' }, { id: 'model', label: t('模型', 'Model'), icon: 'model' }, { id: 'about', label: t('关于', 'About'), icon: 'about' }] },
]
/** Labels for the tabs above the 形象工坊 (CREATION_TOOLS in settings-nav.ts is plain Chinese). */
const CREATION_LABEL = (t: Translate): Record<(typeof CREATION_TOOLS)[number]['id'], string> => ({
  workshop: t('形象工坊', 'Appearance Workshop'),
  library: t('素材库', 'Material Library'),
  guide: t('素材指南', 'Material Guide'),
})

/** What each page is for, in one line under its title. */
const ABOUT = (t: Translate): Record<Section, string> => ({
  home: '',
  persona: t('可以设好几个人物，想用哪个点哪个。下面是现在这位：叫什么、是谁、怎么说话、怎么称呼你。', 'You can create several characters and select the one you want to use. Below is the current character: her name, who she is, how she speaks, and what she calls you.'),
  voice: t('她用哪个声音说话、说多快。', 'Choose the voice she speaks with and how quickly she talks.'),
  map: t('她在哪儿出现、什么时候是什么样子，都在这一张表里：一行一个地方，一列一个时刻。', 'See where she appears and how she looks at each moment in one table: each row is a place, and each column is a moment.'),
  memory: t('她记得的关于你的事。聊天时她会自己记；这里可以确认、让她忘掉。', 'Things she remembers about you. She remembers while you chat; here you can confirm memories or ask her to forget them.'),
  look: t('她长什么样：选一个现成的形象，或者导入你自己做的。', 'Choose how she looks: pick a ready-made appearance or import one you made.'),
  stage: t('什么时候显示什么：一行一类东西，一列一个场景。', 'Choose what appears when: each row is a type of material, and each column is a scene.'),
  library: t('编排用的图片、视频和 SVG 都放在这里，还有她的三视图。每个人物有自己的一份。', 'Find the images, videos, and SVGs used in her scenes, along with her three-view drawings. Each character has a separate collection.'),
  guide: t('要做哪些图和视频、多大、有什么要求，每一样都有能直接复制的提示词。', 'See which images and videos to make, their sizes and requirements, and copy-ready prompts for each one.'),
  skin: t('换整个 dsh 的样子，和她出场时播的开机动画。', 'Change the look of dsh and the startup animation that plays when she appears.'),
  pixels: t('把照片、视频变成会动的像素画：导出 GIF 发微信当表情，或者放在 dsh 对话后面、当开机动画。', 'Turn photos and videos into animated pixel art: export a GIF as a WeChat sticker, or use it behind dsh conversations or as a startup animation.'),
  designs: t('别人做的角色、皮肤、开机动画，照着设计包格式做好，装进来就能用；你的她也能导出给别人。', 'Install design packs containing characters, skins, and startup animations made by others. You can also export your character to share.'),
  workshop: t('在形象工坊新建项目，也可以打开素材库上传作品，或到素材指南复制提示词。', 'Start a new project in the Appearance Workshop, open the material library to upload your work, or copy prompts from the Material Guide.'),
  speak: t('怎么叫她、怎么跟她说话，还有麦克风好不好用。', 'Learn how to call her and talk to her, and check whether your microphone is working.'),
  initiative: t('她什么时候可以先开口，什么时候不要打扰你。', 'Choose when she can start a conversation and when she should not disturb you.'),
  talk: t('你们的对话存在哪儿、什么时候新开一段。', 'Choose where your conversations are stored and when to start a new one.'),
  tools: t('查看和修改她能使用的 DSH 全局工具白名单，以及当前实际开放的工具。', 'View and edit the DSH global tool allowlist and the tools currently enabled for her session.'),
  model: t('她的大脑用哪个模型。', 'Choose which model powers her brain.'),
  about: t('版本和更新、桌面程序，和重新走一遍向导。', 'Check versions and updates, manage the desktop app, or run the setup wizard again.'),
})

/** The pages that are one character's own (the others are shared by all of them). */
const OWN = new Set<Section>(['voice', 'memory', 'map', 'look', 'stage', 'library', 'initiative', 'talk', 'model'])

/** "设置…" on the body's menu names one of the four old pages: where each lands now. */
const FROM_MENU: Record<SettingsPage, Section> = { home: 'home', engine: 'model', her: 'persona', stage: 'stage' }

/** The page open now: kept when the whole page starts over for another character. */
let lastSection: Section = 'home'

function Manage({ state, apply, onWizard }: { state: StateView; apply: Apply; onWizard: () => void }) {
  const t = useT()
  const groups = GROUPS(t)
  const mapDetailsLabel = MAP_DETAILS_LABEL(t)
  const creationLabel = CREATION_LABEL(t)
  const featured = FEATURED(t)
  const about = ABOUT(t)
  const [section, setSectionState] = useState<Section>(() => {
    const asked = takePage()
    return asked === undefined ? lastSection : FROM_MENU[asked]
  })
  const setSection = (next: Section) => {
    lastSection = next
    setSectionState(next)
  }
  // "设置…" on the desktop body's menu.
  useEffect(() => onPageRequest(() => {
    const asked = takePage()
    if (asked !== undefined) setSection(FROM_MENU[asked])
  }), [])
  const go = (next: Section) => {
    setSection(next)
    document.querySelector('.her-page')?.scrollTo({ top: 0 })
  }
  const c = state.character
  const body = state.body
  const here = desktopHere(body) || body.web.connected
  const speaking = state.voice.speaking.status
  const pack = body.packs.find(p => p.packId === body.activePack)
  const tucked = tuckedAway(state)
  const desktop = desktopOffered(body) ? desktopStatus(body) : undefined

  /** A dot in the list where something wants attention. */
  const dots: Partial<Record<Section, Tone>> = {
    ...(state.model === null || state.problem !== undefined ? { model: 'bad' as const } : {}),
    ...(speaking === 'no-key' || speaking === 'no-quota' || speaking === 'failed' ? { voice: 'bad' as const } : {}),
    ...(desktop?.tone === 'bad' ? { about: 'bad' as const } : !here && !state.off && !tucked ? { about: 'warn' as const } : {}),
    ...(here && pack === undefined ? { look: 'warn' as const } : {}),
    ...(state.voice.status === 'failed' ? { speak: 'warn' as const } : {}),
  }
  // settings-nav.ts knows nothing of "tools"; sidebarSection passes anything it does not recognise through unchanged.
  const current = sidebarSection(section as NavSection)
  const designs = useDesigns(section as NavSection)
  /** MAP_DETAILS titles are plain Chinese in settings-nav.ts; this page keeps the translated ones. */
  const details = MAP_DETAILS as Partial<Record<Section, string>>
  const title = details[section] !== undefined ? mapDetailsLabel[section] : groups.flatMap(g => g.items).find(i => i.id === current)?.label

  return (
    <div className="her-shell">
      <Hero state={state} apply={apply} />
      <div className="her-layout">
        <nav className="her-nav" aria-label={t('她的设置', 'Her settings')}>
          {groups.map((group, i) => (
            <div key={i} className="her-nav-group">
              {group.title !== undefined && <div className="her-nav-title">{group.title}</div>}
              {group.items.map(item => (
                <button key={item.id} className={`her-nav-item${current === item.id ? ' on' : ''}${featured[item.id] === undefined ? '' : ' feature'}`} aria-current={current === item.id ? 'page' : undefined} onClick={() => go(item.id)}>
                  <Icon name={item.icon} />
                  <span>{item.label}</span>
                  {featured[item.id] !== undefined && <b className="her-nav-badge">{featured[item.id]}</b>}
                  {dots[item.id] !== undefined && <i className={`her-dot ${dots[item.id]}`} />}
                </button>
              ))}
            </div>
          ))}
          <div className="her-nav-group">
            <a className="her-nav-item her-nav-link" href={SITE} target="_blank" rel="noreferrer" title={t('项目网站：介绍、作品墙、一起来做', 'Project website: introduction, showcase, and ways to contribute')}>
              <Icon name="globe" />
              <span>{t('网站', 'Website')}</span>
              <Icon name="out" size={14} />
            </a>
          </div>
        </nav>
        <main className="her-main">
          {section !== 'home' && (
            <header className="her-title">
              <h1>{title}{state.characters.length > 1 && OWN.has(section) && <span className="her-title-who">{t(`${c.name} 的`, `${c.name}’s`)}</span>}</h1>
              <p>{about[section]}</p>
            </header>
          )}

          {section === 'home' && <Home state={state} apply={apply} go={go} designs={designs} />}

          {section === 'persona' && (
            <>
              <CharacterStrip state={state} apply={apply} />
              <Card title={t(`${c.name} 的人设`, `${c.name}’s Personality`)}><PersonaEditor state={state} apply={apply} /></Card>
            </>
          )}
          {section === 'voice' && (
            <>
              <Card><VoicePicker state={state} apply={apply} saveLabel={t('用这个声音', 'Use this voice')} /></Card>
              <Card title={t('你配的服务', 'Your services')} badge={<span className="her-faint">{t('阿里云百炼、小米 MiMo、讯飞、OpenAI 兼容、GPT-SoVITS', 'Alibaba Cloud Model Studio, Xiaomi MiMo, iFLYTEK, OpenAI-compatible, GPT-SoVITS')}</span>}><VoiceServices state={state} apply={apply} /></Card>
              <Card title={t('声音插件', 'Voice plugins')} badge={<span className="her-faint">{t('装在 dsh 里、给她声音的插件', 'Plugins installed in dsh that give her a voice')}</span>}><VoicePlugins /></Card>
            </>
          )}
          {section === 'memory' && <MemoryView state={state} apply={apply} />}

          {section === 'map' && (
            <>
              <SheetCard state={state} onGo={target => { if (target !== 'places') go(target) }} />
              <DesignMap state={state} apply={apply} go={go} prompts={designs.list?.prompts} />
              <FollowAlong state={state} go={go} />
            </>
          )}
          {details[section] !== undefined && <p><button className="her-btn small" onClick={() => go('map')}>{t('← 回到设计图', '← Back to Design Map')}</button></p>}
          {current === 'workshop' && (
            <>
              <div className="her-create-bar">
                <div className="her-tabs" role="group" aria-label={t('制作形象工具', 'Appearance creation tools')}>
                  {CREATION_TOOLS.map(tool => (
                    <button key={tool.id} className={section === tool.id ? 'her-tab on' : 'her-tab'} aria-pressed={section === tool.id} onClick={() => go(tool.id)}>
                      <Icon name={tool.icon} size={16} />{creationLabel[tool.id]}
                    </button>
                  ))}
                </div>
                <button className="her-btn small" onClick={() => go('map')}>{t('打开设计图', 'Open Design Map')} <Icon name="arrow" size={14} /></button>
              </div>
              {/* Keep an unfinished project when looking up a prompt or a file. */}
              <div hidden={section !== 'workshop'}><Workshop state={state} apply={apply} active={section === 'workshop'} /></div>
            </>
          )}
          {section === 'look' && (
            <>
              {state.stagePlaying && <Banner tone="ok" text={t('她现在按「编排」来。这里选的形象，在关掉编排以后才用。', 'She is currently following the scene schedule. The appearance selected here will be used after you turn off the schedule.')} action={t('去编排', 'Open schedule')} onClick={() => go('stage')} />}
              <SheetCard state={state} onGo={target => { if (target !== 'places') go(target) }} />
              <Card title={t('选一个形象', 'Choose an appearance')}><PackPicker state={state} apply={apply} /></Card>
              <WebPlaceCard state={state} apply={apply} />
              {body.look !== undefined && <Card title={t('场景', 'Scene')}><ScenePicker state={state} apply={apply} /></Card>}
              <Card title={t('每段画面用在哪里', 'Where each clip is used')} fold><ClipsCard /></Card>
              <LinkRow icon="workshop" title={t('想要一个自己的形象？', 'Want an appearance of your own?')} text={t('形象工坊带你一步步准备图片和视频，再导入。', 'The Appearance Workshop guides you through preparing and importing images and videos, step by step.')} onClick={() => go('workshop')} />
            </>
          )}
          {section === 'stage' && <StageEditor part="table" onLibrary={() => go('library')} />}
          {section === 'library' && <StageEditor part="library" onGuide={() => go('guide')} {...(state.sheet?.chosen === true ? { sheet: state.sheet.name } : {})} onSheet={name => void apply(herApi.sheetSet(name))} />}
          {section === 'guide' && <MaterialGuide cid={state.cid} onLibrary={() => go('library')} onSkin={() => go('skin')} onPixels={() => go('pixels')} />}
          {section === 'skin' && <SkinCard />}
          {section === 'pixels' && <PixelCard onSkin={() => go('skin')} pixel={c.pixel} apply={apply} />}
          {section === 'designs' && <DesignPacks state={state} apply={apply} designs={designs} go={go} />}

          {section === 'speak' && (
            <>
              <Card title={t('怎么跟她说话', 'How to talk to her')}>
                <ul className="her-ways">
                  <li><Keys keys={state.platform === 'darwin' ? ['⌃', '⌥', '↩'] : ['Ctrl', 'Alt', 'Enter']} /><div><b>{t('对话小条', 'Chat bar')}</b><span>{t('在哪儿都能叫出来：打字，或按住 🎙 说。双击她、点 dsh 对话框上她的小头像也行。', 'Open it anywhere to type or hold 🎙 to speak. You can also double-click her or select her small avatar on the dsh chat box.')}</span></div></li>
                  <li><Keys keys={state.platform === 'darwin' ? ['⌃', '⌥', t('空格', 'Space')] : ['Ctrl', 'Alt', t('空格', 'Space')]} /><div><b>{t('说一句', 'Say something')}</b><span>{t('按一下开始说，说完自动发出去。她说话时你开口，就能打断她。', 'Press once to start speaking; your message is sent automatically when you finish. Start talking while she speaks to interrupt her.')}</span></div></li>
                  <li><Keys keys={[state.platform === 'darwin' ? t('右 ⌥', 'Right ⌥') : t('右 Alt', 'Right Alt')]} /><div><b>{t('按住说话', 'Hold to talk')}</b><span>{t('小条打开时按住就能说；鼠标移到她身上，脚边的话筒按住也能说。', 'Hold the key while the chat bar is open to speak. You can also hover over her and hold the microphone by her feet.')}</span></div></li>
                  <li><span className="her-keys"><kbd>{t('右键她', 'Right-click her')}</kbd></span><div><b>{t('一直在听', 'Always listening')}</b><span>{t('在她的右键菜单里勾上，戴耳机长聊时用。', 'Enable this in her right-click menu for longer conversations with headphones.')}</span></div></li>
                </ul>
                {desktopOffered(body) && (
                  <div className="her-setrow">
                    <div><b>{state.platform === 'darwin' ? t('在任何程序里按住右边的 Option 说话', 'Hold the right Option key to talk in any app') : t('在任何程序里按住右 Alt 说话', 'Hold Right Alt to talk in any app')}</b><span>{t('不用先叫出小条。', 'No need to open the chat bar first. ')}{state.platform === 'darwin' ? t('第一次打开，macOS 会让你在"隐私与安全性 → 辅助功能"里允许 dsh-her；她只听这一个键。', 'The first time you use it, macOS will ask you to allow dsh-her under “Privacy & Security → Accessibility”; she listens only for this key.') : t('她只听这一个键。', 'She listens only for this key.')}{body.connected ? '' : t('桌面程序连上后生效。', ' Takes effect once the desktop app is connected.')}</span></div>
                    <input type="checkbox" aria-label={t('在任何程序里按住说话', 'Hold to talk in any app')} checked={state.places.holdKey} onChange={e => void apply(herApi.places({ holdKey: e.target.checked }))} />
                  </div>
                )}
              </Card>
              <WakeCard state={state} apply={apply} />
              <Card title={t('手机、平板上（触屏）', 'On phones and tablets (touch screens)')}>
                <ul className="her-ways">
                  <li><span className="her-keys"><kbd>{t('点她', 'Tap her')}</kbd></span><div><b>{t('脚边出现两个按钮', 'Two buttons appear by her feet')}</b><span>{t('话筒：按住说，松开发出去；键盘：打开对话小条。几秒不动就收起来。', 'Microphone: hold to speak and release to send. Keyboard: open the chat bar. The buttons hide after a few seconds of inactivity.')}</span></div></li>
                  <li><span className="her-keys"><kbd>{t('点小头像', 'Tap her avatar')}</kbd></span><div><b>{t('对话小条', 'Chat bar')}</b><span>{t('点对话框上沿的她，小条里能打字，也能按住话筒说。', 'Tap her at the top of the chat box to open the bar, where you can type or hold the microphone to speak.')}</span></div></li>
                  <li><span className="her-keys"><kbd>{t('纯聊', 'Chat only')}</kbd></span><div><b>{t('全屏只和她聊', 'Chat with her in full screen')}</b><span>{t('小条右下角 ⋯ → 纯聊模式，或者打开 dsh 网址时在后面加 ', 'Select ⋯ → Chat Only in the bottom-right corner of the chat bar, or add ')}<code>#her-chat</code>{t('（存到主屏幕，下次一点就进）。', ' to the dsh URL. Save it to your home screen to open it directly next time.')}</span></div></li>
                </ul>
                <p className="her-faint">{t('快捷键只在有键盘的电脑上用得了。用麦克风要 HTTPS（或在本机打开）。', 'Keyboard shortcuts work only on computers with a keyboard. The microphone requires HTTPS (or opening the page on this computer).')}</p>
              </Card>
              <Card title={t('她在哪儿回答', 'Where she replies')}>
                <ul className="her-ways">
                  <li><span className="her-keys"><kbd>{t('说话', 'Speaking')}</kbd></span><div><b>{t('在她头顶回答', 'Replies above her head')}</b><span>{t('用快捷键、按住话筒或"一直在听"说的话，她出声回答，字幕在头顶的气泡里，上面一小行是她听到的。', 'When you speak using a shortcut, hold the microphone, or use “Always Listening”, she replies aloud. Subtitles appear in a bubble above her head, with a small line showing what she heard.')}</span></div></li>
                  <li><span className="her-keys"><kbd>{t('打字', 'Typing')}</kbd></span><div><b>{t('在小条里回答', 'Replies in the chat bar')}</b><span>{t('小条开着的时候，对话都在小条里（她照样出声），头顶不再重复显示。关掉小条，回到头顶。', 'While the chat bar is open, the conversation stays there (she still speaks aloud) and is not repeated above her head. Close the bar to show replies above her again.')}</span></div></li>
                  <li><span className="her-keys"><kbd>{t('她先开口', 'She speaks first')}</kbd></span><div><b>{t('在她头顶', 'Above her head')}</b><span>{t('她自己想说的、被你碰到时说的，都在头顶。看完整的对话：小条里点"完整对话"。', 'Things she says on her own or when you touch her appear above her head. To see the full conversation, select “Full Conversation” in the chat bar.')}</span></div></li>
                </ul>
              </Card>
              <Card title={t('听你说话', 'Listening to you')} badge={<><Dot tone={toneOf(state.voice.status)} />{listeningText(t, state.voice.status)}</>}>
                {here ? <MicCheck state={state} /> : <p className="her-muted">{t('身体连上之后才能用麦克风。', 'Connect her body before using the microphone.')}</p>}
              </Card>
              <LinkRow icon="voices" title={t('换一家来听', 'Choose another listening service')} text={t('讯飞听写、OpenAI 兼容的识别、声音插件：在「声音」页下面的「你配的服务」里选。', 'Choose iFLYTEK dictation, OpenAI-compatible recognition, or a voice plugin under “Your Services” at the bottom of the Voice page.')} onClick={() => go('voice')} />
            </>
          )}
          {section === 'initiative' && <InitiativeCard state={state} apply={apply} />}
          {section === 'talk' && <TalkCard state={state} apply={apply} />}

          {section === 'tools' && <ToolPolicyCard state={state} apply={apply} />}

          {section === 'model' && (
            <>
              {state.problem !== undefined && <Banner tone="bad" text={t(`她刚才没能回答：${state.problem.text}`, `She couldn’t answer just now: ${state.problem.text}`)} />}
              <Card><ModelPicker state={state} apply={apply} /></Card>
            </>
          )}
          {section === 'about' && (
            <>
              <Card title={t('版本和更新', 'Version and updates')}><UpdateBar state={state} apply={apply} /></Card>
              <Card title={t('桌面程序', 'Desktop app')} badge={<><Dot tone={desktop?.tone ?? (body.web.connected ? 'ok' : 'off')} />{desktop?.label ?? (body.web.connected ? t('她在网页里', 'She is on the web') : t('没连上', 'Not connected'))}</>}>
                <BodyStatus state={state} apply={apply} />
                <p className="her-faint">{t('她出现在哪儿（壁纸、桌面、dsh 对话背景、对话框上的头像、菜单栏图标），在「总览」那张图下面的开关里选。', 'Choose where she appears (wallpaper, desktop, dsh chat background, avatar on the chat box, or menu bar icon) using the switches below the picture on Overview.')}</p>
              </Card>
              {state.materials.state !== 'none' && (
                <Card title={t('素材放在哪儿', 'Where materials are stored')}>
                  <div className="her-setrow">
                    {state.materials.state === 'moved'
                      ? <div><b>{t('每个人物有自己的素材', 'Each character has separate materials')}</b><span>{t('以前所有人物共用一个素材库；', 'All characters used to share one material library; ')}{state.materials.at === undefined || state.materials.at === 0 ? '' : `${new Date(state.materials.at).toLocaleDateString()} `}{t('整理时分给了各个人物：谁的编排、三视图、开机动画用到，就给谁，谁都没用到的给了当时的人物。整理前的样子记下来了，可以回去。', 'materials were sorted among the characters. Materials used by a character’s scenes, three-view drawings, or startup animation went to that character; unused materials went to the character active at the time. The previous arrangement was saved, so you can restore it.')}</span></div>
                      : <div><b>{t('所有人物共用一个素材库', 'All characters share one material library')}</b><span>{t('你回到了整理前。想让每个人物有自己的素材，就再整理一次。', 'You restored the previous arrangement. Organize the materials again to give each character a separate collection.')}</span></div>}
                    {state.materials.state === 'moved'
                      ? <button className="her-btn" onClick={() => { if (window.confirm(t('回到整理前？所有人物的素材放回一个共用的素材库（整理后新加的也一起放回去，同名不同的文件会带上人物的名字），她会重新启动一下。', 'Restore the previous arrangement? All characters’ materials will be returned to one shared library, including materials added after organizing. Different files with the same name will include the character’s name. She will restart briefly.'))) void apply(herApi.materialsUndo()) }}>{t('回到整理前', 'Restore previous arrangement')}</button>
                      : <button className="her-btn" onClick={() => void apply(herApi.materialsRedo())}>{t('再整理一次', 'Organize again')}</button>}
                  </div>
                </Card>
              )}
              <Card title={t('重新设置', 'Set up again')}>
                <div className="her-setrow">
                  <div><b>{t('重新走一遍向导', 'Run the setup wizard again')}</b><span>{t('七步：检查、身体、外形、人设、声音、麦克风、放在哪里。现有的设置都留着。', 'Seven steps: check, body, appearance, personality, voice, microphone, and placement. Your existing settings are kept.')}</span></div>
                  <button className="her-btn" onClick={onWizard}>{t('打开向导', 'Open wizard')}</button>
                </div>
              </Card>
              <Card title={t('她的东西放在哪儿', 'Where her data is stored')}>
                <p className="her-muted">{t('人设、记忆、对话、素材、皮肤都在这台电脑上的 ', 'Personalities, memories, conversations, materials, and skins are stored on this computer in ')}<code>~/.dsh-her</code>{t('，不上传。key 在系统钥匙串里。', ' and are not uploaded. API keys are stored in the system keychain.')}</p>
                <p className="her-muted">{t('跑在 ', 'Running on ')}{platformName(state.platform)}{t(' 上', '')}{remotePage ? t('，你是从别的设备打开这个网页的', '; you opened this page from another device') : ''}{t('。', '.')}</p>
                <div className="her-row">
                  <a className="her-btn" href="https://github.com/AIcivilization/dsh-her/blob/main/docs/使用说明.md" target="_blank" rel="noreferrer">{t('使用说明', 'User Guide')}</a>
                  <a className="her-btn" href="https://github.com/AIcivilization/dsh-her/blob/main/docs/素材规格与提示词.md" target="_blank" rel="noreferrer">{t('素材规格', 'Material Specifications')}</a>
                  <a className="her-btn" href="https://github.com/AIcivilization/dsh-her/issues" target="_blank" rel="noreferrer">{t('反馈问题', 'Report an Issue')}</a>
                </div>
              </Card>
            </>
          )}
        </main>
      </div>
    </div>
  )
}

/** You put her away in this browser yourself (the switch on 总览): not a fault, so no warning. */
const tuckedAway = (state: StateView) => !desktopHere(state.body) && !state.body.web.connected && window.__herFloat?.hidden() === true

/** Who she is and how she is, always on top: her picture, name, one line of state, and the switch. */
function Hero({ state, apply }: { state: StateView; apply: Apply }) {
  const t = useT()
  const body = state.body
  const avatar = body.web.avatar
  const wallpaper = desktopOffered(body) && state.places.wallpaper && (body.running || body.canStart) ? wallpaperStatus(body) : undefined
  const where: { tone: Tone; text: string } = state.off
    ? { tone: 'off', text: t('关着：不显示、不听、不说话', 'Off: hidden, not listening, and not speaking') }
    : wallpaper && wallpaper.tone !== 'ok' ? { tone: wallpaper.tone, text: `${t('壁纸', 'Wallpaper')} · ${wallpaper.label}` }
    : desktopHere(body) ? { tone: 'ok', text: `${t('在桌面上', 'On the desktop')} · ${body.mode === undefined ? '' : MODE_TEXT(t)[body.mode]?.title ?? body.mode}` }
    : desktopOffered(body) && body.connectionIssue ? { tone: 'bad', text: `${t('桌面程序', 'Desktop app')} · ${desktopStatus(body).label}` }
    : body.web.connected ? { tone: 'ok', text: `${t('在 dsh 网页里', 'In the dsh web app')} · ${body.web.place === 'pet' ? t('桌宠', 'Desktop pet') : t('背景', 'Background')}` }
    : desktopOffered(body) && body.running ? { tone: 'warn', text: t('桌面程序正在连…', 'Connecting to the desktop app…') }
    : tuckedAway(state) ? { tone: 'off', text: t('在这个网页里收起来了', 'Hidden on this web page') }
    : { tone: 'warn', text: t('身体没连上', 'Her body is not connected') }
  const c = state.character
  return (
    <header className={`her-hero${state.off ? ' off' : ''}`}>
      <div className="her-hero-ava">
        {avatar?.videoUrl !== undefined ? <video src={avatar.videoUrl} muted loop autoPlay playsInline />
          : avatar !== undefined && avatar.url !== '' ? <img src={avatar.url} alt="" />
          : <span>{[...c.name][0] ?? t('她', 'Her')}</span>}
      </div>
      <div className="her-hero-text">
        <h1>
          <span className="her-hero-name">{c.name}</span>
          {state.characters.length > 1 && (
            <select className="her-hero-who" aria-label={t('换一个人物', 'Switch character')} title={t('换一个人物', 'Switch character')} value={state.cid} onChange={e => {
              const next = state.characters.find(p => p.cid === e.target.value)
              if (next !== undefined && next.cid !== state.cid) void switchCharacter(next.cid, next.name)
            }}>
              {state.characters.map(p => <option key={p.cid} value={p.cid}>{p.cid === state.cid ? t(`换人物（${state.characters.length}）`, `Switch character (${state.characters.length})`) : p.name}</option>)}
            </select>
          )}
        </h1>
        <p><Dot tone={where.tone} />{where.text}{state.initiative.focus.on && !state.off ? t(' · 专注中', ' · Focusing') : ''}</p>
      </div>
      <a className="her-site" href={SITE} target="_blank" rel="noreferrer" title={t('项目网站：介绍、作品墙、一起来做', 'Project website: introduction, showcase, and ways to contribute')}>
        <Icon name="globe" />
        <span><i>dsh-her </i>{t('网站', 'Website')}</span>
      </a>
      <label className="her-power" title={state.off ? t('叫她出来', 'Bring her back') : t('关掉她：桌面上、网页里都收起来，不听、不说话；重启后也还关着', 'Turn her off: hide her on the desktop and web, stop listening and speaking; she stays off after a restart')}>
        <span>{state.off ? t('关着', 'Off') : t('她在', 'On')}</span>
        <input type="checkbox" checked={!state.off} onChange={e => void apply(herApi.setOff(!e.target.checked))} />
      </label>
    </header>
  )
}

/** 总览: what needs doing, where she is, a few things at hand, and everything she is set to. */
function Home({ state, apply, go, designs }: { state: StateView; apply: Apply; go: (section: Section) => void; designs: DesignLibrary }) {
  const t = useT()
  const [said, setSaid] = useState<{ kind: 'ok' | 'error'; text: string }>()
  const [, redraw] = useState(0)
  useEffect(() => {
    const again = () => redraw(n => n + 1)
    window.addEventListener('dsh-her:float', again)
    return () => window.removeEventListener('dsh-her:float', again)
  }, [])
  const c = state.character
  const body = state.body
  const here = desktopHere(body) || body.web.connected
  const pack = body.packs.find(p => p.packId === body.activePack)
  const speaking = state.voice.speaking.status
  const float = window.__herFloat
  const [pixelCount, setPixelCount] = useState<{ own: number; drafts: number }>()
  useEffect(() => {
    void herApi.pixelsGet().then(r => { if (r.ok) setPixelCount({ own: r.items.filter(i => !i.builtin).length, drafts: r.drafts.filter(d => d.saved === undefined).length }) })
  }, [designs.revision])
  const todo: Array<{ tone: Tone; text: string; action: string; to: Section }> = [
    ...(state.model === null ? [{ tone: 'bad' as const, text: t('dsh 还没有可用的模型，她没法回答。', 'dsh does not have a model available, so she cannot answer.'), action: t('选模型', 'Choose model'), to: 'model' as const }] : []),
    ...(state.problem !== undefined ? [{ tone: 'bad' as const, text: t(`她刚才没能回答：${state.problem.text}`, `She couldn’t answer just now: ${state.problem.text}`), action: t('换模型', 'Change model'), to: 'model' as const }] : []),
    ...(!here && !state.off && !tuckedAway(state) ? [{ tone: 'warn' as const, text: t('她的身体没连上，现在看不到她。', 'Her body is not connected, so you cannot see her right now.'), action: t('去看看', 'Check'), to: 'about' as const }] : []),
    ...(here && pack === undefined ? [{ tone: 'warn' as const, text: t('她还没有形象。', 'She does not have an appearance yet.'), action: t('选一个', 'Choose one'), to: 'look' as const }] : []),
    ...(speaking === 'no-key' || speaking === 'no-quota' || speaking === 'failed' ? [{ tone: 'bad' as const, text: t(`她的声音：${speakingText(t, speaking, state.voice.speaking.service)}`, `Her voice: ${speakingText(t, speaking, state.voice.speaking.service)}`), action: t('看声音', 'Check voice'), to: 'voice' as const }] : []),
    ...(state.voice.status === 'failed' ? [{ tone: 'warn' as const, text: t('听你说话出错了，暂时只能打字。', 'Listening failed, so you can only type for now.'), action: t('去看看', 'Check'), to: 'speak' as const }] : []),
    ...(here && !state.off && body.web.avatar === undefined ? [{ tone: 'off' as const, text: t('她还没有小头像（dsh 对话框上的那个）。', 'She does not have a small avatar yet (the one on the dsh chat box).'), action: t('去素材库', 'Open materials'), to: 'library' as const }] : []),
  ]
  const focus = state.initiative.focus.on
  const listening = state.voice.status === 'ready' ? t('能听', 'Can listen') : state.voice.status === 'off' ? t('不听', 'Not listening') : state.voice.status === 'failed' ? t('听出错了', 'Listening error') : t('准备中', 'Getting ready')
  const groups: Array<{ title: string; tiles: Tile[] }> = [
    { title: t('她是谁', 'Who She Is'), tiles: [
      { icon: 'persona', label: t('人设', 'Personality'), value: t(`${c.name}，叫你「${c.callYou || '（没设）'}」${state.characters.length > 1 ? ` · 共 ${state.characters.length} 个人物` : ''}`, `${c.name} calls you “${c.callYou || t('（没设）', '(not set)')}”${state.characters.length > 1 ? ` · ${state.characters.length} characters` : ''}`), to: 'persona' },
      { icon: 'voice', label: t('声音', 'Voice'), value: `${voiceLabel(t, state, c.voice.id)} · ${SERVICE_SHORT(t)[serviceOf(c.voice.id)]}${state.voice.speed !== 1 ? t(` · ${state.voice.speed} 倍速`, ` · ${state.voice.speed}× speed`) : ''}`, to: 'voice' },
      { icon: 'memory', label: t('记忆', 'Memory'), value: t(`记得 ${state.memory.facts.length} 件事、${state.memory.episodes.length} 个事件`, `${state.memory.facts.length} facts and ${state.memory.episodes.length} events remembered`), to: 'memory' },
    ] },
    { title: t('她的样子', 'Her Appearance'), tiles: [
      { icon: 'workshop', label: t('制作形象', 'Create Appearance'), value: t('形象工坊、素材库和提示词', 'Workshop, material library, and prompts'), to: 'workshop' },
      { icon: 'stage', label: t('设计图', 'Design Map'), value: !here ? t('身体没连上 · 一张表：地方 × 时刻', 'Body not connected · One table: places × moments') : t('一张表：地方 × 时刻', 'One table: places × moments'), to: 'map' },
      { icon: 'skin', label: t('皮肤', 'Skin'), value: state.skin ?? t('dsh 原样', 'Original dsh look'), to: 'skin' },
      { icon: 'pixel', label: t('像素动画 · 做微信表情', 'Pixel Animation · Make WeChat Stickers'), value: pixelCount === undefined || pixelCount.own + pixelCount.drafts === 0 ? t('照片、视频变像素表情', 'Turn photos and videos into pixel stickers') : t(`${pixelCount.own} 个自己做的${pixelCount.drafts > 0 ? ` · ${pixelCount.drafts} 个没做完` : ''}`, `${pixelCount.own} created${pixelCount.drafts > 0 ? ` · ${pixelCount.drafts} unfinished` : ''}`), to: 'pixels', feature: true },
      { icon: 'copy', label: t('设计包', 'Design Packs'), value: designs.current?.name ?? t('添加、应用和导出', 'Add, apply, and export'), to: 'designs' },
    ] },
    { title: t('相处', 'Being Together'), tiles: [
      { icon: 'speak', label: t('说话和聆听', 'Speech & Listening'), value: t(`按住说话${state.places.holdKey ? '' : '（关）'} · ${listening}`, `Hold to talk${state.places.holdKey ? '' : ' (off)'} · ${listening}`), to: 'speak', toggle: { on: state.places.holdKey, disabled: state.off, set: on => void apply(herApi.places({ holdKey: on })) } },
      { icon: 'initiative', label: t('主动说话', 'Starting Conversations'), value: initiativeText(t, state), to: 'initiative', toggle: { on: state.initiative.settings.on, disabled: state.off, set: on => void apply(herApi.initiativeSet({ on })) } },
      { icon: 'talk', label: t('对话', 'Conversations'), value: `${state.talk.segment?.title ?? t('还没有', 'None yet')}${state.talk.size === undefined ? '' : ` · ${state.talk.size}`}`, to: 'talk' },
    ] },
    { title: t('系统', 'System'), tiles: [
      { icon: 'model', label: t('模型', 'Model'), value: state.model === null ? t('没有可用的', 'None available') : state.model.model, to: 'model' },
      { icon: 'body', label: t('桌面程序', 'Desktop App'), value: desktopOffered(body) ? desktopStatus(body).label : t('这台设备上没有', 'Not available on this device'), to: 'about' },
      { icon: 'about', label: t('关于', 'About'), value: `dsh-her ${state.version}`, to: 'about' },
    ] },
  ]
  return (
    <>
      <UpdateBar state={state} apply={apply} />
      <DesignPacks state={state} apply={apply} designs={designs} go={go} compact />
      {todo.length > 0 && (
        <section className={`her-card${todo.some(item => item.tone !== 'off') ? ' her-todo' : ''}`}>
          <h2>{todo.some(item => item.tone !== 'off') ? t('要处理的事', 'Things to take care of') : t('还可以做的事', 'More things you can do')}</h2>
          {todo.map(item => (
            <div key={item.text} className="her-todo-row">
              <Dot tone={item.tone} />
              <span>{item.text}</span>
              <button className="her-btn small" onClick={() => go(item.to)}>{item.action}</button>
            </div>
          ))}
        </section>
      )}
      <Showcase state={state} onGo={target => (target === 'places' ? document.querySelector('.her-places')?.scrollIntoView({ behavior: 'smooth', block: 'center' }) : go(target))} />
      <PlacesRow state={state} apply={apply} />
      <DesignMap key={designs.revision} state={state} apply={apply} go={go} compact prompts={designs.list?.prompts} />
      <AllSettings groups={groups} go={go} foot={t(`记得 ${state.memory.facts.length} 件关于你的事、${state.memory.episodes.length} 个事件，写了 ${state.memory.diary.length} 天日记。点一格进那一页；带开关的可以直接在这里开关。`, `${state.memory.facts.length} facts about you and ${state.memory.episodes.length} events remembered, with ${state.memory.diary.length} days of diary entries. Select a tile to open its page; switches can be changed directly here.`)} />
      <div>
        <section className="her-card her-quick">
          <h2>{t('顺手的事', 'Quick actions')}</h2>
          <div className="her-setrow">
            <div><b>{t('专注一会儿', 'Focus for a while')}</b><span>{t('2 小时里她不先开口；你找她不受影响。', 'She will not start conversations for 2 hours; you can still talk to her anytime.')}</span></div>
            <input type="checkbox" checked={focus} disabled={state.off} onChange={e => void apply(herApi.initiativeSet({ focus: e.target.checked ? 'span' : 'off' }))} />
          </div>
          {float !== undefined && (
            <div className="her-setrow">
              <div><b>{t('在这个网页里显示她', 'Show her on this web page')}</b><span>{t('只影响这个浏览器。', 'This affects only this browser.')}</span></div>
              <input type="checkbox" checked={!float.hidden()} disabled={state.off} onChange={e => float.setHidden(!e.target.checked)} />
            </div>
          )}
          <div className="her-setrow">
            <div><b>{t('纯聊模式', 'Chat-only mode')}</b><span>{t('整个屏幕都是她的场景，只和她聊天；场景隔一会儿换一个。手机上也好用：打开 dsh 网址后面加 ', 'Fill the screen with her scenes and just chat; the scene changes every so often. It works well on phones too: add ')}<code>#her-chat</code>{t('，可以存到主屏幕。', ' to the dsh URL and save it to your home screen.')}</span></div>
            <button className="her-btn primary" disabled={state.off || window.__herFloat === undefined} onClick={() => window.__herFloat?.openChat()}>{t('进入', 'Enter')}</button>
          </div>
          <div className="her-setrow">
            <div><b>{t('让她现在说一句', 'Ask her to say something now')}</b><span>{said === undefined ? t('看看她的声音和主动说话好不好用。', 'Check how her voice and conversation starters sound.') : said.kind === 'ok' ? t(`她说：「${said.text}」`, `She said: “${said.text}”`) : said.text}</span></div>
            <button className="her-btn" disabled={state.off} onClick={() => void herApi.initiativeTry().then(r => setSaid({ kind: r.ok ? 'ok' : 'error', text: r.ok ? r.said : r.message }))}>{t('说一句', 'Say something')}</button>
          </div>
          {state.heard !== undefined && <p className="her-faint">{t(`最近听到：「${state.heard.text}」`, `Recently heard: “${state.heard.text}”`)}</p>}
        </section>
      </div>
    </>
  )
}

/** A card with an optional title, a small note on the right of it, or folded away until asked for. */
function Card({ title, badge, fold = false, children }: { title?: string; badge?: ReactNode; fold?: boolean; children: ReactNode }) {
  if (fold) {
    return (
      <details className="her-card her-details">
        <summary><h2>{title}</h2><Icon name="arrow" size={16} /></summary>
        <div className="her-details-body">{children}</div>
      </details>
    )
  }
  return (
    <section className="her-card">
      {title !== undefined && <div className="her-card-head"><h2>{title}</h2>{badge !== undefined && <span className="her-card-badge">{badge}</span>}</div>}
      {children}
    </section>
  )
}

function Banner({ tone, text, action, onClick }: { tone: Tone; text: string; action?: string; onClick?: () => void }) {
  return (
    <div className={`her-banner ${tone}`}>
      <Icon name={tone === 'ok' ? 'check' : 'alert'} />
      <span>{text}</span>
      {action !== undefined && <button className="her-btn small" onClick={onClick}>{action}</button>}
    </div>
  )
}

/** A way on to a related page. */
function LinkRow({ icon, title, text, onClick }: { icon: string; title: string; text: string; onClick: () => void }) {
  return (
    <button className="her-linkrow" onClick={onClick}>
      <Icon name={icon} />
      <span><b>{title}</b><small>{text}</small></span>
      <Icon name="arrow" size={16} />
    </button>
  )
}

function Keys({ keys }: { keys: string[] }) {
  return <span className="her-keys">{keys.map(k => <kbd key={k}>{k}</kbd>)}</span>
}

function initiativeText(t: Translate, state: StateView): string {
  const { settings, focus } = state.initiative
  if (!settings.on) return t('关着', 'Off')
  return focus.on ? t('专注中', 'Focusing') : t(`每天最多 ${settings.perDay} 次`, `Up to ${settings.perDay} times a day`)
}

function toneOf(status: string): 'ok' | 'warn' | 'bad' | 'off' {
  if (status === 'ready') return 'ok'
  if (status === 'off') return 'off'
  if (status === 'no-key' || status === 'no-quota' || status === 'failed') return 'bad'
  return 'warn'
}

function speakingText(t: Translate, status: string, service: string): string {
  const name = service === 'edge' ? t('微软 Edge', 'Microsoft Edge') : service === 'ming' ? t('本机 Ming', 'Local Ming') : t('阿里云百炼', 'Alibaba Cloud Model Studio')
  switch (status) {
    case 'ready': return t(`已就绪（${name}）`, `Ready (${name})`)
    case 'checking': return service === 'ming' ? t('正在加载本机 Ming（约 8 秒）', 'Loading Local Ming (about 8 seconds)') : t(`正在连接${name}`, `Connecting to ${name}`)
    case 'installing': return service === 'ming' ? t('正在安装本机 Ming（在「声音」里看进度）', 'Installing Local Ming (see progress under Voice)') : t('正在准备 Edge 语音组件（第一次用，一两分钟）', 'Preparing the Edge voice component (this takes a minute or two on first use)')
    case 'no-key': return t('还没有百炼的 API key，现在只用文字回答', 'No Model Studio API key yet; replies are text-only for now')
    case 'no-quota': return t('百炼的额度用完了，现在只用文字回答', 'Model Studio quota is used up; replies are text-only for now')
    case 'failed': return service === 'ming' ? t('本机 Ming 用不了，暂时只用文字（在「声音」里看原因、重启）', 'Local Ming is unavailable; using text-only replies for now (see Voice for the reason or to restart)') : t(`${name}的语音出错了，暂时只用文字（会自动重试）`, `${name} voice failed; using text-only replies for now (will retry automatically)`)
    case 'off': return t('已关闭，只用文字', 'Off; text only')
    default: return status
  }
}

function listeningText(t: Translate, status: string): string {
  switch (status) {
    case 'ready': return t('已就绪（本地识别）', 'Ready (on-device recognition)')
    case 'downloading': return t('正在下载识别模型（约 170 MB，只下一次）', 'Downloading the recognition model (about 170 MB; one-time download)')
    case 'loading': return t('正在加载', 'Loading')
    case 'failed': return t('出错了，暂时只能打字', 'Something went wrong; typing only for now')
    default: return status
  }
}

