import assert from 'node:assert/strict'
import { test } from 'node:test'
import { groupState, TOOL_GROUPS, toggleGroup } from '../src/core/tool-groups.ts'

const group = (id: string) => TOOL_GROUPS.find(g => g.id === id)!
const available = ['read', 'ops_result', 'ops_remove', 'ops_bash', 'mcp__windows__Click', 'weather']

test('ticking a capability adds its available tools and what they need', () => {
  const next = toggleGroup(group('edit'), available, new Set(['weather']))
  assert.deepEqual([...next].sort(), ['ops_remove', 'ops_result', 'read', 'weather'])
  assert.equal(groupState(group('edit'), available, next).checked, true)
  assert.equal(groupState(group('read'), available, next).checked, true)
})

test('unticking removes the capability but leaves what it needed', () => {
  const next = toggleGroup(group('edit'), available, new Set(['read', 'ops_result', 'ops_remove']))
  assert.deepEqual([...next].sort(), ['ops_result', 'read'])
  const state = groupState(group('edit'), available, next)
  assert.equal(state.checked, false)
  assert.equal(state.partial, false)
})

test('part of a capability shows as partial, and a missing one as empty', () => {
  assert.equal(groupState(group('shell'), available, new Set(['ops_bash'])).partial, true)
  assert.equal(groupState(group('browser'), available, new Set()).empty, true)
  assert.deepEqual(groupState(group('computer'), available, new Set()).own, ['mcp__windows__Click'])
})

test('no tool is the own tool of two capabilities', () => {
  const names = TOOL_GROUPS.flatMap(g => g.tools)
  assert.equal(new Set(names).size, names.length)
})
