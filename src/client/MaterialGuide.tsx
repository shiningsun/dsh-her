/**
 * 素材指南 (docs/设置页与编排设计.md §14): what to make for her, each with
 * its size, its rules and a prompt to copy. The same entries as
 * docs/素材规格与提示词.md (src/core/material-guide.ts). Your character's
 * description is typed once here and goes into every prompt.
 */

import { useEffect, useState } from 'react'
import * as En from '../core/material-guide.ts'
import * as Zh from '../core/material-guide-zh.ts'
import type { GuideGroup, GuideItem, GuideStyle } from '../core/material-guide.ts'
import { Icon } from './icons.tsx'
import { useI18n, useT } from './i18n.tsx'
import type { Language } from './i18n.ts'

const { GUIDE_STYLES, isWhale } = En
interface GuideModule {
  DEFAULT_WHO: Record<GuideStyle, string>
  STYLE_LABEL: Record<GuideStyle, string>
  GUIDE: GuideItem[]
  GUIDE_GROUPS: Array<{ id: GuideGroup; title: string; about: string }>
  MUST: string
  VIDEO_RULES: string[]
  adapt(text: string, style?: GuideStyle): string
  promptFor(item: GuideItem, who: string, purpose?: boolean, style?: GuideStyle): string
  purposeLine(who: string, style?: GuideStyle): string
  guideMarkdown(own?: string, style?: GuideStyle): string
}

/** Copy text, also on a page without HTTPS (no clipboard API there). */
async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard !== undefined && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // fall through to the old way
  }
  const area = document.createElement('textarea')
  area.value = text
  area.style.cssText = 'position:fixed;left:-9999px;top:0'
  document.body.append(area)
  area.select()
  let ok = false
  try {
    ok = document.execCommand('copy')
  } catch {
    ok = false
  }
  area.remove()
  return ok
}

export function CopyButton({ text, label, primary = true }: { text: string; label?: string; primary?: boolean }) {
  const t = useT()
  const [done, setDone] = useState<'ok' | 'no'>()
  useEffect(() => {
    if (done === undefined) return
    const timer = setTimeout(() => setDone(undefined), 1800)
    return () => clearTimeout(timer)
  }, [done])
  return (
    <button className={`her-btn small${primary ? ' primary' : ''}`} onClick={() => void copyText(text).then(ok => setDone(ok ? 'ok' : 'no'))}>
      <Icon name={done === 'ok' ? 'check' : 'copy'} size={15} />{done === 'ok' ? t('已复制', 'Copied') : done === 'no' ? t('复制不了，请手动选中', 'Could not copy; select the text manually') : label ?? t('复制提示词', 'Copy prompt')}
    </button>
  )
}

/** The character's description, per character and template (each template's is kept apart). */
const whoKey = (cid: string, style: GuideStyle) => `dsh-her.guide.who.${cid}${style === 'anime' ? '' : `.${style}`}`
const STYLE_KEY = 'dsh-her.guide.style'
export const readWho = (cid: string, style: GuideStyle, language: Language = 'zh') => {
  const defaults = (language === 'en' ? En : Zh).DEFAULT_WHO
  try {
    return localStorage.getItem(whoKey(cid, style)) ?? defaults[style]
  } catch {
    return defaults[style]
  }
}

/** What 素材指南 is set to for a character (the template, her description, the purpose line), for a prompt elsewhere. */
export function guideSettings(cid: string): { style: GuideStyle; who: string; purpose: boolean } {
  let style: GuideStyle = 'anime', purpose = true
  try {
    const kept = localStorage.getItem(STYLE_KEY)
    style = GUIDE_STYLES.find(st => st === kept) ?? 'anime'
    purpose = localStorage.getItem('dsh-her.guide.purpose') !== 'off'
  } catch {
    // the defaults
  }
  return { style, who: readWho(cid, style), purpose }
}

export function MaterialGuide({ cid, onLibrary, onSkin, onPixels }: { cid: string; onLibrary: () => void; onSkin: () => void; onPixels?: () => void }) {
  const { language, t } = useI18n()
  const guide = language === 'en' ? En : Zh
  const [style, setStyle] = useState<GuideStyle>(() => {
    try {
      const kept = localStorage.getItem(STYLE_KEY)
      return GUIDE_STYLES.find(st => st === kept) ?? 'anime'
    } catch {
      return 'anime'
    }
  })
  const [who, setWho] = useState(() => readWho(cid, style, language))
  useEffect(() => { setWho(readWho(cid, style, language)) }, [cid, style, language])
  const chooseStyle = (next: GuideStyle) => {
    setStyle(next)
    setWho(readWho(cid, next, language))
    try {
      localStorage.setItem(STYLE_KEY, next)
    } catch {
      // kept until the page closes
    }
  }
  const [group, setGroup] = useState<GuideGroup>('base')
  const [purpose, setPurpose] = useState(() => {
    try {
      return localStorage.getItem('dsh-her.guide.purpose') !== 'off'
    } catch {
      return true
    }
  })
  const choosePurpose = (on: boolean) => {
    setPurpose(on)
    try {
      localStorage.setItem('dsh-her.guide.purpose', on ? 'on' : 'off')
    } catch {
      // kept until the page closes
    }
  }
  const save = (text: string) => {
    setWho(text)
    try {
      if (text === guide.DEFAULT_WHO[style]) localStorage.removeItem(whoKey(cid, style))
      else localStorage.setItem(whoKey(cid, style), text)
    } catch {
      // private window: kept until the page closes
    }
  }
  const current = guide.GUIDE_GROUPS.find(g => g.id === group)!
  return (
    <div className="her-guide">
      <section className="her-card">
        <h2>{t('她的样子由你来做', 'You create her look')}</h2>
        <p className="her-muted">{t('我们不替你生成图片和视频，只告诉你要做哪些、多大、有什么要求。把提示词复制到你常用的工具里（生图：Gemini、ChatGPT、即梦；图生视频：可灵、即梦、海螺、Vidu，要支持首尾帧），做好后传到素材库。', 'We do not generate images or videos for you; we only explain what to create, the required dimensions, and the requirements. Copy the prompts into your preferred tools (image generation: Gemini, ChatGPT, or Jimeng; image-to-video: Kling, Jimeng, Hailuo, or Vidu, with first-and-last-frame support), then upload the results to the Asset Library.')}</p>
        <ol className="her-flow">
          <li><b>{t('先定人', 'Define the character first')}</b><span>{t('做「定妆照」，多抽几次，挑最满意的一张。', 'Create a “character design portrait,” generate several versions, and pick your favorite.')}</span></li>
          <li><b>{t('做三视图', 'Create a three-view turnaround')}</b><span>{t('正面、侧面、背面。传到素材库，它会出现在总览里。', 'Front, side, and back. Upload it to the Asset Library, and it will appear in the Overview.')}</span></li>
          <li><b>{t('其余都从三视图派生', 'Derive everything else from the turnaround')}</b><span>{t('做图时把三视图传给工具当参考；做视频时先有图，再用它当首帧和尾帧。', 'When creating images, provide the turnaround as a reference. For videos, create an image first, then use it as the first and last frames.')}</span></li>
          <li><b>{t('传到素材库，在编排里摆好', 'Upload to the Asset Library and arrange everything in Choreography')}</b><span>{t('每条下面写了传到哪儿、放进哪个场景。', 'Each item explains where to upload it and which scene to place it in.')}</span></li>
        </ol>
        <p className="her-faint">{t('不用一次做完。最少只要一张「头像·站姿图」和一张「宠物·站姿图」（或「桌面·场景图」），她就能出现。', 'You do not have to finish everything at once. At minimum, one “Avatar · Standing Image” and one “Pet · Standing Image” (or one “Desktop · Scene Image”) are enough for her to appear.')}</p>
        <p className="her-faint">{t('想找灵感：去 ', 'Looking for inspiration? Browse the ')}<a href="https://treapgogo.github.io/deepseek-whale-girl/" target="_blank" rel="noreferrer">{t('鲸鱼娘开源资产库', 'Whale Girl Open-Source Asset Library')}</a>{t(' 看看（社区资源，不是我们做的；每件作品的许可不一样，用之前先看清楚）。', ' (a community resource, not made by us; licenses vary by work, so check before using anything).')}</p>
      </section>

      <section className="her-card">
        <div className="her-row">
          <h2 style={{ flex: 1, margin: 0 }}>{t('你的人物', 'Your character')}</h2>
          <span className="her-seg wrap" role="group" aria-label={t('模版', 'Templates')}>
            {GUIDE_STYLES.map(st => <button key={st} className={style === st ? 'on' : ''} aria-pressed={style === st} onClick={() => chooseStyle(st)}>{guide.STYLE_LABEL[st]}</button>)}
          </span>
          {who !== guide.DEFAULT_WHO[style] && <button className="her-btn small" onClick={() => save(guide.DEFAULT_WHO[style])}>{t('换回默认的', 'Restore the default ')}{guide.STYLE_LABEL[style]}</button>}
        </div>
        <p className="her-muted">{t('六套初始模版：二次元、真人（Cosplay 摄影）、Q版、像素四种鲸鱼娘，加真人女友和真人男友，各有自己的场景和开机画面，下面每条提示词跟着切换。选一套最接近的，再把人物设定改成你的。写一次，每条提示词里的人物设定都会换成它；派生的图只写动作和场景，外貌交给参考图，所以这段主要用在定妆照和三视图上。', 'There are six starter templates: four Whale Girl styles—anime, photorealistic (cosplay photography), chibi, and pixel art—plus a photorealistic girlfriend and boyfriend. Each has its own scenes and startup animation, and the prompts below update accordingly. Choose the closest match, then customize the character settings. You only need to write them once; every prompt will use them. Derived images describe only actions and scenes, leaving appearance to the reference images, so this description is mainly used for the character design portrait and three-view turnaround.')}</p>
        <textarea className="her-textarea" rows={9} value={who} onChange={e => save(e.target.value)} aria-label={t('你的人物设定', 'Your character settings')} />
        {style === 'pixel' && (
          <div className="her-setrow">
            <div><b>{t('像素风记得打开「像素化显示」', 'For pixel art, remember to enable “Pixelated Display”')}</b><span>{t('生图、生视频工具做出来的像素画常常有点糊、格子会跳。在「像素动画」页打开「像素化显示」，她在屏幕上就是干净整齐的像素格；开机动画也可以直接用自带的「鲸尾出水」像素动画。', 'Pixel art produced by image and video tools is often blurry or has an inconsistent grid. Enable “Pixelated Display” on the “Pixel Animation” page so she appears as clean, uniform pixels on screen. For the startup animation, you can also use the built-in “Whale Tail Emerging from the Water” pixel animation.')}</span></div>
            {onPixels !== undefined && <button className="her-btn" onClick={onPixels}>{t('去设置', 'Open settings')}</button>}
          </div>
        )}
        {isWhale(style) && <p className="her-faint"><b>{t('鲸鱼娘的每条提示词都带着：', 'Every Whale Girl prompt includes: ')}</b>{guide.MUST.replace(language === 'en' ? 'These three features must be retained: ' : '必须保留这三样：', '')}{who === guide.DEFAULT_WHO[style] ? '' : t('（换成你自己的人物后就不再加，按你的设定来）', ' (This is omitted when you use your own character; your settings take precedence.)')}</p>}
        <div className="her-setrow">
          <div><b>{t('提示词前面加一句用途说明', 'Add a purpose statement before the prompt')}</b><span>{t('「', '“')}{guide.purposeLine(who, style)}{t('」：让生图、生视频的工具知道这是做什么用的。每条提示词后面都已经带上了尺寸（视频还有时长）。', '” — this tells the image and video generation tools what the prompt is for. Every prompt already has dimensions appended (plus duration for videos).')}</span></div>
          <input type="checkbox" aria-label={t('提示词前面加一句用途说明', 'Add a purpose statement before the prompt')} checked={purpose} onChange={e => choosePurpose(e.target.checked)} />
        </div>
        <div className="her-row">
          <CopyButton text={guide.guideMarkdown(who === guide.DEFAULT_WHO[style] ? undefined : who, style)} label={t('复制整份文档（Markdown）', 'Copy the full document (Markdown)')} primary={false} />
          <a className="her-btn small" href="https://github.com/AIcivilization/dsh-her/blob/main/docs/素材规格与提示词.md" target="_blank" rel="noreferrer">{t('在网上看这份文档', 'View this document online')}</a>
        </div>
      </section>

      <div className="her-choices her-guide-tabs" role="tablist" aria-label={t('素材的种类', 'Asset types')}>
        {guide.GUIDE_GROUPS.map(g => (
          <button key={g.id} role="tab" aria-selected={g.id === group} className={`her-pick${g.id === group ? ' on' : ''}`} onClick={() => setGroup(g.id)}>
            {g.title.replace(language === 'en' ? /^\d+\.\s*/ : /^.、/, '').replace(language === 'en' ? /\s*\(.*$/ : /（.*$/, '')}<small>{guide.GUIDE.filter(i => i.group === g.id).length}</small>
          </button>
        ))}
      </div>
      <p className="her-muted her-guide-about">{guide.adapt(current.about, style)}</p>

      {guide.GUIDE.filter(item => item.group === group).map(item => <GuideCard key={item.id} guide={guide} item={item} who={who} style={style} purpose={purpose} onGo={item.group === 'skin' || item.group === 'intro' ? onSkin : onLibrary} />)}

      <section className="her-card">
        <h2>{t('每一段视频都要遵守', 'Rules for every video')}</h2>
        <ul className="her-guide-rules">{guide.VIDEO_RULES.map(rule => <li key={rule}>{rule}</li>)}</ul>
        <h2>{t('透明背景怎么来', 'How to create a transparent background')}</h2>
        <p className="her-muted">{t('视频工具一般出不了透明视频。生成时用纯绿色背景（提示词里已经写了），人物身上不要有绿色；传到素材库后，在那个素材上点「抠掉背景」，程序会另存一个带透明的，原来的留着。', 'Video tools generally cannot produce transparent video. Use a solid green background when generating (the prompts already specify this), and make sure there is no green on the character. After uploading to the Asset Library, click “Remove Background” on that asset; the program will save a separate transparent version and keep the original.')}</p>
      </section>
    </div>
  )
}

function GuideCard({ guide, item, who, style, purpose, onGo }: { guide: GuideModule; item: GuideItem; who: string; style: GuideStyle; purpose: boolean; onGo: () => void }) {
  const t = useT()
  const prompt = guide.promptFor(item, who, purpose, style)
  const text = (s: string) => guide.adapt(s, style)
  return (
    <section className="her-card her-guide-item">
      <div className="her-row her-guide-head">
        <h2>{text(item.title)}</h2>
        <span className={`her-tag${item.tool === '生图' ? '' : ' ok'}`}>{item.tool === '生图' ? t('生图', 'Image generation') : t('图生视频', 'Image-to-video')}</span>
      </div>
      <p className="her-muted">{text(item.where)}</p>
      <dl className="her-spec">
        <div><dt>{t('尺寸', 'Dimensions')}</dt><dd>{item.size}</dd></div>
        <div><dt>{t('格式', 'Format')}</dt><dd>{item.format}</dd></div>
        {item.length !== undefined && <div><dt>{t('时长', 'Duration')}</dt><dd>{item.length}</dd></div>}
      </dl>
      <ul className="her-guide-rules">{item.rules.map(rule => <li key={rule}>{text(rule)}</li>)}</ul>
      <p><b>{t('怎么做：', 'How to create it: ')}</b>{text(item.how)}</p>
      <div className="her-prompt">
        <pre>{prompt}</pre>
        <CopyButton text={prompt} />
      </div>
      <div className="her-row her-guide-foot">
        <span className="her-muted"><b>{t('做好后：', 'When finished: ')}</b>{text(item.upload)}{item.stage === undefined ? '' : `${t(' 然后：', ' Then: ')}${text(item.stage)}`}</span>
        <span className="her-grow" />
        <button className="her-btn small" onClick={onGo}>{item.group === 'skin' || item.group === 'intro' ? t('去皮肤', 'Open Skin') : t('去素材库', 'Open Asset Library')}</button>
      </div>
    </section>
  )
}
