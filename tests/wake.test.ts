import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cleanWake, DEFAULT_WAKE, matchWake } from '../src/core/wake.ts'

test('what follows the wake word is what was said to her', () => {
  assert.equal(matchWake('Hi, Jinni. What time is it?', DEFAULT_WAKE), 'What time is it?')
  assert.equal(matchWake('hi ginny open the door', DEFAULT_WAKE), 'open the door')
  assert.equal(matchWake('Hi Jinni.', DEFAULT_WAKE), '')
  assert.equal(matchWake('Hi Jini, hello', DEFAULT_WAKE), 'hello')
})

test('anything else is not for her', () => {
  for (const text of ['What time is it?', 'I said hi Jinni to them', 'Hi Jimmy, come here', 'Hi there', 'Hi', '']) {
    assert.equal(matchWake(text, DEFAULT_WAKE), undefined, text)
  }
})

test('a wake word without spaces works too', () => {
  assert.equal(matchWake('嗨小禾，今天怎么样', { phrase: '嗨小禾', also: [] }), '今天怎么样')
})

test('saved settings are cleaned', () => {
  assert.deepEqual(cleanWake(undefined), DEFAULT_WAKE)
  assert.deepEqual(cleanWake({ enabled: true, phrase: ' ! ', also: ['x', 'Yo Jinni'], followUpSeconds: 9999 }), { enabled: true, phrase: 'Hi Jinni', also: ['Yo Jinni'], followUpSeconds: 600 })
})
