import { useEffect, useState } from 'react'
import { herApi, type StateView } from './api.ts'
import type { Apply } from './parts.tsx'
import { useT } from './i18n.tsx'
import { groupState, TOOL_GROUPS, toggleGroup, type ToolGroup } from '../core/tool-groups.ts'

export function ToolPolicyCard({ state, apply }: { state: StateView; apply: Apply }) {
  const t = useT()
  const configuredKey = state.tools.allow.join('\n')
  const [selected, setSelected] = useState<Set<string>>(() => new Set(state.tools.allow))
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  useEffect(() => {
    setSelected(new Set(state.tools.allow))
    setSaved(false)
  }, [configuredKey])

  const toggle = (name: string) => {
    setSelected(current => {
      const next = new Set(current)
      if (next.has(name)) next.delete(name)
      else next.add(name)
      return next
    })
    setSaved(false)
  }
  const toggleCapability = (group: ToolGroup) => {
    setSelected(current => toggleGroup(group, state.tools.available, current))
    setSaved(false)
  }
  const save = async () => {
    setBusy(true)
    const ok = await apply(herApi.toolsSet([...selected].sort()))
    setBusy(false)
    setSaved(ok)
  }
  const tools = [...new Set([...state.tools.available, ...state.tools.allow])].sort((a, b) => a.localeCompare(b))
  const filtered = tools.filter(name => name.toLowerCase().includes(query.trim().toLowerCase()))
  const effective = state.tools.effective
  return (
    <section className="her-card">
      <h2>{t('DSH 工具白名单', 'DSH Tool Allowlist')}</h2>
      <p className="her-muted">{t('勾选她能使用的 DSH 工具。只有勾选的全局工具才会开放。记忆、表演和皮肤等她自己的工具不受影响。', 'Select which DSH tools she may use. Only checked global tools are enabled. Her own memory, action, and appearance tools are unaffected.')}</p>
      <p><b>{t('当前生效：', 'Effective now: ')}</b>{effective.length > 0 ? effective.join(', ') : t('还没有开放的全局工具（或她的会话还没打开）', 'No global tools enabled (or her session has not opened yet)')}</p>
      <h3>{t('按能力开启', 'Capabilities')}</h3>
      <div className="her-capability-list" role="group" aria-label={t('能力', 'Capabilities')}>
        {TOOL_GROUPS.map(group => {
          const { own, all, empty, checked, partial } = groupState(group, state.tools.available, selected)
          if (empty) return null
          return (
            <label key={group.id} className="her-capability" title={all.join(', ')}>
              <input type="checkbox" checked={checked} ref={box => { if (box !== null) box.indeterminate = partial }} disabled={!state.tools.canEdit || busy} onChange={() => toggleCapability(group)} />
              <span>
                <b>{t(...group.name)}{group.risky === true && <span className="her-badge">{t('高风险', 'High risk')}</span>}</b>
                <span className="her-muted">{t(...group.about)} · {own.filter(name => selected.has(name)).length}/{own.length}</span>
              </span>
            </label>
          )
        })}
      </div>
      <h3>{t('单个工具', 'Individual tools')}</h3>
      <div className="her-row">
        <input className="her-input" type="search" value={query} disabled={busy} placeholder={t('搜索工具…', 'Search tools…')} aria-label={t('搜索工具', 'Search tools')} onChange={event => setQuery(event.target.value)} />
        <span className="her-muted">{t(`${state.tools.available.length} 个可用工具 · ${selected.size} 个已允许`, `${state.tools.available.length} available · ${selected.size} allowed`)}</span>
      </div>
      <div className="her-tool-list" role="group" aria-label={t('可用工具', 'Available tools')}>
        {filtered.map(name => (
          <label key={name} className="her-tool-option" title={name}>
            <input type="checkbox" checked={selected.has(name)} disabled={!state.tools.canEdit || busy} onChange={() => toggle(name)} />
            <code>{name}</code>
            {!state.tools.available.includes(name) && <span className="her-badge">{t('自定义', 'Custom')}</span>}
          </label>
        ))}
        {filtered.length === 0 && <p className="her-muted">{t('没有匹配的工具。', 'No matching tools.')}</p>}
      </div>
      <div className="her-row">
        <button className="her-btn primary" disabled={!state.tools.canEdit || busy} onClick={() => void save()}>{busy ? t('正在保存…', 'Saving…') : t('保存白名单', 'Save allowlist')}</button>
        {saved && <span className="her-ok">{t('已保存。重启 DSH 后生效。', 'Saved. Restart DSH to apply.')}</span>}
      </div>
      {!state.tools.canEdit && <p className="her-warn">{t('这个 DSH 配置编辑器不可用，暂时只能查看。', 'The DSH configuration editor is unavailable; this list is read-only here.')}</p>}
      <p className="her-faint">{t('保存后需要重启 DSH，让她的会话按新白名单重新打开。这个列表不会改变 DSH 的沙箱或审批策略。Shell、文件、电脑控制等高风险工具请单独、谨慎开启。', 'Restart DSH after saving so her session reopens with the new allowlist. This does not change DSH sandbox or approval policies. Enable high-risk tools such as shell, filesystem, or computer control only with deliberate care.')}</p>
    </section>
  )
}
