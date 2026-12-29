import { useEffect, useState } from 'react'
import { herApi, type StateView } from './api.ts'
import type { Apply } from './parts.tsx'
import { useT } from './i18n.tsx'

export function WakeCard({ state, apply }: { state: StateView; apply: Apply }) {
  const t = useT()
  const { wake } = state
  const savedAlso = wake.also.join(', ')
  const [phrase, setPhrase] = useState(wake.phrase)
  const [also, setAlso] = useState(savedAlso)
  const [seconds, setSeconds] = useState(String(wake.followUpSeconds))
  useEffect(() => {
    setPhrase(wake.phrase)
    setAlso(savedAlso)
    setSeconds(String(wake.followUpSeconds))
  }, [wake.phrase, savedAlso, wake.followUpSeconds])
  const dirty = phrase !== wake.phrase || also !== savedAlso || seconds !== String(wake.followUpSeconds)
  const save = () => void apply(herApi.wake({ phrase, also: also.split(/[,，\n]/).map(s => s.trim()).filter(Boolean), followUpSeconds: Number(seconds) || 0 }))

  return (
    <section className="her-card">
      <h2>{t('唤醒词', 'Wake Word')}</h2>
      <div className="her-setrow">
        <div><b>{t('用唤醒词叫她', 'Wake her by name')}</b><span>{t('麦克风一直开着，只有以唤醒词开头的话她才理。声音在这台电脑上识别。开着时她说话不能打断。', 'The microphone stays open, and she only answers what starts with the wake word. Speech is recognized on this computer. You cannot talk over her while this is on.')}</span></div>
        <input type="checkbox" aria-label={t('用唤醒词叫她', 'Wake her by name')} checked={wake.enabled} onChange={e => void apply(herApi.wake({ enabled: e.target.checked }))} />
      </div>
      <p><b>{t('唤醒词', 'Wake word')}</b></p>
      <input className="her-input" value={phrase} maxLength={40} aria-label={t('唤醒词', 'Wake word')} onChange={e => setPhrase(e.target.value)} />
      <p><b>{t('也算数的写法', 'Also accept')}</b> <span className="her-muted">{t('识别结果常见的别的写法，逗号分开', 'Other ways it gets heard, separated by commas')}</span></p>
      <input className="her-input" value={also} aria-label={t('也算数的写法', 'Also accept')} onChange={e => setAlso(e.target.value)} />
      <p><b>{t('接着说的时间（秒）', 'Follow-up time (seconds)')}</b> <span className="her-muted">{t('她回答完后这段时间里不用再叫', 'No wake word needed this long after she answers')}</span></p>
      <input className="her-input" type="number" min={0} max={600} value={seconds} aria-label={t('接着说的时间', 'Follow-up time')} onChange={e => setSeconds(e.target.value)} />
      <div className="her-row">
        <button className="her-btn primary" disabled={!dirty} onClick={save}>{t('保存', 'Save')}</button>
      </div>
      {wake.enabled && wake.ignored !== undefined && <p className="her-faint">{t('刚才听到但没理：', 'Last thing heard and ignored: ')}“{wake.ignored}”</p>}
    </section>
  )
}
