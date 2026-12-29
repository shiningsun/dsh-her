/**
 * Capabilities for the tool allowlist page: one checkbox for the tools a job
 * takes. Only a way of ticking names; what is saved is still the plain list.
 */

export interface ToolGroup {
  id: string
  name: [zh: string, en: string]
  about: [zh: string, en: string]
  /** Lets her change things on this computer. */
  risky?: boolean
  /** The tools that are this capability: ticking adds them, unticking removes them. A trailing `*` matches a prefix. */
  tools: readonly string[]
  /** Also needed for it to work: ticking adds them, unticking leaves them. */
  requires?: readonly string[]
}

const READ_FILES = [
  'read', 'glob', 'grep', 'read_image',
  'ops_read_files', 'ops_glob', 'ops_grep', 'ops_stat', 'ops_diff', 'ops_inspect_local_file',
  'ops_read_pdf', 'ops_read_docx', 'ops_read_table',
]

export const TOOL_GROUPS: readonly ToolGroup[] = [
  {
    id: 'web', name: ['搜索和阅读网页', 'Search and read the web'], about: ['查资料、看天气、打开网页', 'Look things up, check the weather, open pages'],
    tools: ['web_search', 'web_fetch', 'platform_search', 'video_search', 'advanced_search', 'multi_search', 'research', 'cache_search', 'domain_search', 'free_search_test', 'weather'],
  },
  {
    id: 'read', name: ['读取文件', 'Read files'], about: ['查看和搜索这台电脑上的文件', 'View and search files on this computer'],
    tools: READ_FILES, requires: ['ops_result'],
  },
  {
    id: 'edit', name: ['修改和删除文件', 'Edit and delete files'], about: ['写入、移动、删除文件（同时开启读取）', 'Write, move, and delete files (also turns on reading)'], risky: true,
    tools: ['write', 'edit', 'ops_write_file', 'ops_edit_file', 'ops_replace', 'ops_copy', 'ops_move', 'ops_remove'],
    requires: [...READ_FILES, 'ops_result'],
  },
  {
    id: 'shell', name: ['运行命令', 'Shell access'], about: ['运行任意命令，能做的事不受上面几项限制', 'Run any command, which is not limited by the other choices here'], risky: true,
    tools: ['ops_bash', 'bash', 'pwsh', 'job_output', 'job_list', 'job_kill'], requires: ['ops_result'],
  },
  {
    id: 'computer', name: ['控制电脑', 'Control the computer'], about: ['看屏幕、点鼠标、打字、管理进程和注册表', 'See the screen, click, type, manage processes and the registry'], risky: true,
    tools: ['mcp__windows__*', 'windows_desktop', 'windows_mcp_doctor'],
  },
  {
    id: 'browser', name: ['操作浏览器', 'Control a browser'], about: ['打开网页、点击、填表', 'Open pages, click, and fill in forms'], risky: true,
    tools: ['dsh_browser_*'],
  },
  {
    id: 'office', name: ['处理 Office 文档', 'Office documents'], about: ['渲染、转换、重新计算', 'Render, convert, and recalculate'],
    tools: ['office_*'],
  },
  {
    id: 'mail', name: ['查看邮箱', 'Check email'], about: ['只读：查看和搜索 dsh-mail 里已连接的邮箱，不能发送或删除', 'Read-only: look through the mailboxes connected in dsh-mail; cannot send or delete'],
    tools: ['mail_query'],
  },
  {
    id: 'mail-draft', name: ['写邮件草稿', 'Write email drafts'], about: ['把写好的邮件存进邮箱的草稿箱（同时开启查看邮箱）；不会发送，由你自己检查后发出', 'Save emails into your mailbox Drafts folder (also turns on checking email). Never sends: you review and send them yourself'],
    tools: ['mail_draft'], requires: ['mail_query'],
  },
  {
    id: 'memory', name: ['DSH 记忆库', 'DSH memory'], about: ['读写 DSH 的记忆（她自己的记忆不受影响）', 'Read and write DSH memory (her own memory is separate)'],
    tools: ['memory_*'],
  },
  {
    id: 'planning', name: ['计划和定时', 'Plans and schedules'], about: ['待办、目标、定时任务', 'To-dos, goals, and scheduled tasks'],
    tools: ['todo_write', 'get_goal', 'create_goal', 'update_goal', 'schedule_*'],
  },
  {
    id: 'agents', name: ['子代理和团队', 'Subagents and teams'], about: ['把活分给别的代理', 'Hand work to other agents'], risky: true,
    tools: ['subagent', 'subagent_fork', 'send_message', 'wait_agent', 'list_agents', 'list_subagent_models', 'workflow', 'team_task_*'],
  },
]

const matches = (patterns: readonly string[], name: string): boolean =>
  patterns.some(p => p.endsWith('*') ? name.startsWith(p.slice(0, -1)) : p === name)

/** What the group means on this computer: only names that are available count. */
export function groupState(group: ToolGroup, available: readonly string[], selected: ReadonlySet<string>) {
  const own = available.filter(name => matches(group.tools, name))
  const all = available.filter(name => matches(group.tools, name) || matches(group.requires ?? [], name))
  const on = all.filter(name => selected.has(name)).length
  return {
    own,
    all,
    /** Nothing of the capability itself is installed. */
    empty: own.length === 0,
    checked: own.length > 0 && on === all.length,
    partial: on < all.length && own.some(name => selected.has(name)),
  }
}

/** The selection after ticking or unticking a group. */
export function toggleGroup(group: ToolGroup, available: readonly string[], selected: ReadonlySet<string>): Set<string> {
  const state = groupState(group, available, selected)
  const next = new Set(selected)
  if (state.checked) for (const name of state.own) next.delete(name)
  else for (const name of state.all) next.add(name)
  return next
}
