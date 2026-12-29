import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as En from '../src/core/material-guide.ts'
import * as Zh from '../src/core/material-guide-zh.ts'

test('Chinese and English material guides contain the same assets and groups', () => {
  assert.deepEqual(En.GUIDE.map(item => item.id), Zh.GUIDE.map(item => item.id))
  assert.deepEqual(En.GUIDE_GROUPS.map(group => group.id), Zh.GUIDE_GROUPS.map(group => group.id))
  assert.deepEqual(En.GUIDE_STYLES, Zh.GUIDE_STYLES)
})

test('material guide catalogs render their own language', () => {
  assert.match(Zh.GUIDE_GROUPS[0]!.title, /一、/)
  assert.match(En.GUIDE_GROUPS[0]!.title, /^1\. Base Character/)
  assert.ok(Zh.guideMarkdown().startsWith('# 素材规格与提示词'))
  assert.ok(En.guideMarkdown().startsWith('# Asset Specifications and Prompts'))
  assert.ok(Zh.promptFor(Zh.GUIDE[0]!, Zh.DEFAULT_WHO.anime).includes('这是为deepseek-harness'))
  assert.ok(En.promptFor(En.GUIDE[0]!, En.DEFAULT_WHO.anime).includes('This is one of the'))
})
