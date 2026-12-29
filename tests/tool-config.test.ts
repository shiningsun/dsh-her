import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cleanToolNames } from '../src/dsh/tool-config.ts'

test('tool names are trimmed, deduplicated, and accept DSH/MCP shapes', () => {
  assert.deepEqual(cleanToolNames([' web_fetch\nweb_search\nweb_fetch ', 'mcp__windows__Click', 'advanced_search']), ['web_fetch', 'web_search', 'mcp__windows__Click', 'advanced_search'])
  assert.deepEqual(cleanToolNames([]), [])
  assert.deepEqual(cleanToolNames(['\n', '  ']), [])
})

test('invalid tool names and shapes are rejected', () => {
  assert.throws(() => cleanToolNames('web_fetch'), /array/)
  assert.throws(() => cleanToolNames(['web_search;ops_bash']), /Invalid tool name/)
  assert.throws(() => cleanToolNames(['web search']), /Invalid tool name/)
  assert.throws(() => cleanToolNames(['web_fetch', 42]), /string/)
  assert.throws(() => cleanToolNames(Array.from({ length: 101 }, (_, i) => `tool_${i}`)), /Too many/)
})
