import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { buildSystemPrompt } from '../src/core/prompt.ts'
import { Config } from '../src/dsh/config.ts'
import { globalToolPolicy, HerSession, type ScopedContext } from '../src/dsh/her-session.ts'

test('companion global tool allowlist defaults to closed', () => {
  const config = Config({})
  assert.deepEqual(config.tools.allow, [])
  const policy = globalToolPolicy(['web_search', 'web_fetch', 'ops_bash', 'run_code'], config.tools.allow)
  assert.deepEqual(policy.allow, [])
  assert.deepEqual(policy.deny, ['web_search', 'web_fetch', 'ops_bash'])
})

test('only available, explicitly named global tools are allowed', () => {
  const policy = globalToolPolicy(
    ['web_search', 'web_fetch', 'ops_bash', 'ops_grep', 'run_code', 'web_search'],
    ['web_fetch', 'web_search', 'not_installed'],
  )
  assert.deepEqual(policy.allow, ['web_search', 'web_fetch'])
  assert.deepEqual(policy.deny, ['ops_bash', 'ops_grep'])
})

test('companion session mounts a preset before applying its tool allowlist', async () => {
  const calls: string[] = []
  const prompts: string[] = []
  let mountedContext: ScopedContext | undefined
  let mountedPreset: string | undefined
  let executionGuard: ((execution: { name: string }) => string | undefined) | undefined
  const session = new HerSession({
    cid: 'sample',
    character: () => ({ name: 'Xiaohe', persona: 'You are a companion.', callYou: '', pronoun: '他' }),
    performance: () => '',
    playAction: async () => ({ ok: true }),
    extraTools: () => [],
    allowedTools: () => ['web_fetch', 'web_search'],
    web: () => ({
      search: async () => ({ sources: [{ url: 'https://example.com', title: 'Example Domain' }], truncated: false }),
      fetch: async () => ({ url: 'https://example.com', statusCode: 200, body: { kind: 'text', text: 'Example Domain' }, truncated: false }),
    }),
    aboutYou: () => '',
    memory: {} as never,
    dir: '/tmp/unused',
    route: undefined,
    services: () => undefined,
    logger: { info: () => {}, warn: () => {} },
    events: { start: () => {}, sentence: () => {}, end: () => {} },
  })
  const ctx: ScopedContext = {
    get: () => ({ mount: async (context: ScopedContext, id?: string) => { mountedContext = context; mountedPreset = id; calls.push('mount') } }),
    tools: {
      schemas: () => [{ name: 'ops_bash' }, { name: 'run_code' }],
      restrict: ({ deny = [] }) => { calls.push(`deny:${deny.join(',')}`); return () => {} },
      guard: guard => { executionGuard = guard; return () => {} },
      register: definition => { calls.push(`register:${(definition as { name: string }).name}`); return () => {} },
    },
    systemPrompt: {
      section: definition => { prompts.push(typeof definition.text === 'function' ? definition.text() : definition.text); return undefined },
      suppressRuntimeContext: () => undefined,
    },
    on: () => () => {},
  }
  await (session as unknown as { composeScope(context: ScopedContext): Promise<void> }).composeScope(ctx)
  assert.equal(calls[0], 'mount')
  assert.equal(mountedContext, ctx)
  assert.equal(mountedPreset, 'standard')
  assert.ok(calls.includes('deny:ops_bash'))
  assert.ok(!calls.some(call => call.startsWith('deny:') && call !== 'deny:ops_bash'))
  assert.ok(calls.includes('register:remember') && calls.includes('register:play_action'))
  assert.ok(calls.includes('register:web_search') && calls.includes('register:web_fetch'))
  assert.ok(prompts.some(text => text.includes('web_fetch') && text.includes('web_search')))
  assert.ok(executionGuard !== undefined)
  assert.ok(executionGuard!({ name: 'ops_bash' })?.includes('白名单'))
  assert.equal(executionGuard!({ name: 'web_search' }), undefined)
  assert.equal(executionGuard!({ name: 'remember' }), undefined)
  assert.equal(executionGuard!({ name: 'run_code' }), undefined)
  assert.deepEqual(session.availableToolNames(), ['ops_bash'])
})

test('tools registered in her agent scope can be listed and allowed', async () => {
  let executionGuard: ((execution: { name: string }) => string | undefined) | undefined
  const session = new HerSession({
    cid: 'sample',
    character: () => ({ name: 'Xiaohe', persona: 'You are a companion.', callYou: '', pronoun: '他' }),
    performance: () => '',
    playAction: async () => ({ ok: true }),
    allowedTools: () => ['ops_bash'],
    aboutYou: () => '',
    memory: {} as never,
    dir: '/tmp/unused',
    route: undefined,
    services: () => undefined,
    logger: { info: () => {}, warn: () => {} },
    events: { start: () => {}, sentence: () => {}, end: () => {} },
  })
  const agent = {}
  let prompt: (() => string) | undefined
  const ctx: ScopedContext = {
    tools: {
      // ops_bash is visible only through the agent's scope, as with dsh-ops.
      schemas: scope => scope === agent ? [{ name: 'weather' }, { name: 'ops_bash' }, { name: 'remember' }] : [{ name: 'weather' }],
      restrict: () => () => {},
      guard: guard => { executionGuard = guard; return () => {} },
      register: () => () => {},
    },
    systemPrompt: { section: definition => { prompt = definition.text as () => string; return undefined } },
    on: () => () => {},
  }
  const internals = session as unknown as { composeScope(context: ScopedContext): Promise<void>; handle: unknown }
  await internals.composeScope(ctx)
  internals.handle = { agent }
  assert.deepEqual(session.availableToolNames(), ['weather', 'ops_bash'])
  assert.deepEqual(session.effectiveToolNames(), ['ops_bash'])
  assert.equal(executionGuard!({ name: 'ops_bash' }), undefined)
  assert.ok(executionGuard!({ name: 'weather' })?.includes('白名单'))
  assert.ok(prompt!().includes('ops_bash'))
})

test('the prompt matches the closed and web-enabled capability sets', () => {
  const base = { name: 'Xiaohe', persona: 'You are a companion.' }
  const closed = buildSystemPrompt(base)
  assert.ok(closed.includes('不能操作电脑、读写文件、上网或运行命令'))

  const opened = buildSystemPrompt({ ...base, tools: ['web_fetch', 'web_search'] })
  assert.ok(opened.includes('web_fetch、web_search'))
  assert.ok(opened.includes('不要再说自己不能上网'))
  assert.ok(!opened.includes('不能操作电脑、读写文件、上网或运行命令'))
  assert.ok(opened.includes('不要假装成功'))
})

test('session waits for the host loader before creating its agent', async () => {
  const calls: string[] = []
  let createdMeta: { agentPreset?: string } | undefined
  const dir = mkdtempSync(join(tmpdir(), 'her-tools-loader-'))
  const session = new HerSession({
    cid: 'sample',
    character: () => ({ name: 'Xiaohe', persona: 'You are a companion.', callYou: '', pronoun: '他' }),
    performance: () => '',
    playAction: async () => ({ ok: true }),
    extraTools: () => [],
    allowedTools: () => [],
    aboutYou: () => '',
    memory: {} as never,
    dir,
    route: undefined,
    services: () => ({
      loader: { await: async () => { calls.push('loader') } },
      agentPresets: { select: async (_agent: unknown, id: string) => { calls.push(`select:${id}`); return id } },
      agents: {
        create: async (options: unknown) => {
          calls.push('create')
          createdMeta = (options as { meta?: { agentPreset?: string } }).meta
          return {
            agent: {
              session: { id: 'test-session' },
              followup: () => {},
              inject: () => {},
              cancel: () => {},
              whenIdle: async () => {},
            },
            dispose: async () => {},
          }
        },
        resume: async () => { throw new Error('not used') },
      },
      workspaceRegistry: {
        create: async () => ({ id: 'workspace', attachSession: async () => {} }),
        list: () => [],
      },
      sessionTitle: { rename: () => {} },
    }),
    logger: { info: () => {}, warn: () => {} },
    events: { start: () => {}, sentence: () => {}, end: () => {} },
  })
  await session.ensure()
  assert.deepEqual(calls, ['loader', 'create', 'select:standard'])
  assert.equal(createdMeta?.agentPreset, 'standard')
})
