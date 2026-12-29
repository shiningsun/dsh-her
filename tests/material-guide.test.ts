import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { adapt, DEFAULT_WHO, fillPrompt, GUIDE, GUIDE_GROUPS, GUIDE_STYLES, guideMarkdown, MUST, promptFor, WHO } from '../src/core/material-guide.ts'
import { cleanVeil, DEFAULT_VEIL } from '../src/dsh/web-body.ts'
import { guideFor } from '../src/pack/design-map.ts'

test('real whale keeps an idle anchor and has separate away actions for both figures', () => {
  const copy = (id: string, who = DEFAULT_WHO.real) => promptFor(GUIDE.find(i => i.id === id)!, who, false, 'real')
  assert.match(copy('avatar-still'), /hands hang naturally, with a faint closed-mouth smile/)
  assert.match(copy('avatar-hello'), /wrists touch/)
  assert.match(copy('base-faces'), /not to be redrawn anywhere else/)
  assert.match(copy('desktop-night'), /seated pose on the right/)
  assert.match(copy('desktop-play'), /seaside bookshop/)
  assert.match(copy('pet-move'), /pearl at its end/)
  assert.match(copy('pet-sleep'), /knees hugged/)
  assert.match(copy(guideFor('avatar', 'm-away')[0]!), /bubble/)
  assert.match(copy(guideFor('pet', 'm-away')[0]!), /bookmark/)
  assert.doesNotMatch(copy('avatar-hello', '银发的狐狸少女'), /whale[- ]tail|whale emblem|seashell belt clasp/)
  assert.doesNotMatch(copy('skin-bg'), /whale emblem|seashell belt clasp/)
})

test('the document in docs/ is the one the guide writes (run scripts/make-material-doc.mjs after changing the guide)', () => {
  // A Windows checkout may have turned the line ends into CRLF.
  assert.equal(readFileSync(new URL('../docs/素材规格与提示词.md', import.meta.url), 'utf8').replace(/\r\n/g, '\n'), guideMarkdown())
})

test('every material says its size, its rules and a prompt; every group has some', () => {
  assert.equal(new Set(GUIDE.map(item => item.id)).size, GUIDE.length)
  for (const item of GUIDE) {
    assert.ok(item.size !== '' && item.format !== '' && item.where !== '' && item.how !== '' && item.upload !== '', item.id)
    assert.ok(item.rules.length > 0, item.id)
    assert.ok(item.prompt.length > 40, item.id)
    // A clip says how long, and that nothing is written on it.
    if (item.tool === '图生视频') {
      assert.ok(item.length !== undefined, item.id)
      assert.ok(item.prompt.includes('Fixed camera'), item.id)
    }
    assert.ok(item.prompt.includes('No text, subtitles, watermarks, or logos'), item.id)
  }
  for (const group of GUIDE_GROUPS) assert.ok(GUIDE.some(item => item.group === group.id), group.id)
  // The three-view is made from the portrait; what follows is made from the three-view.
  assert.ok(GUIDE.find(i => i.id === 'base-sheet')!.how.includes('Character Design Portrait'))
  for (const id of ['avatar-still', 'desktop-still', 'pet-still']) assert.ok(GUIDE.find(i => i.id === id)!.how.includes('Three-View Turnaround'), id)
})

test("your character's description goes into the prompts that describe her", () => {
  const portrait = GUIDE.find(i => i.id === 'base-portrait')!
  assert.ok(portrait.prompt.includes(WHO))
  assert.ok(fillPrompt(portrait.prompt, 'silver-haired fox girl').includes('silver-haired fox girl'))
  assert.ok(!fillPrompt(portrait.prompt, 'silver-haired fox girl').includes(WHO))
  // Nothing typed: ours.
  assert.ok(fillPrompt(portrait.prompt, '  ').includes(DEFAULT_WHO.anime))
  assert.ok(fillPrompt(portrait.prompt, '  ', 'real').includes(DEFAULT_WHO.real))
  assert.ok(guideMarkdown('silver-haired fox girl').includes('silver-haired fox girl'))
})

test('the veil over a background stays within what a page can show', () => {
  assert.deepEqual(cleanVeil({}), DEFAULT_VEIL)
  assert.deepEqual(cleanVeil({ dim: 200, blur: -3 }), { dim: 95, blur: 0 })
  assert.deepEqual(cleanVeil({ dim: 12.4, blur: 8 }), { dim: 12, blur: 8 })
  assert.deepEqual(cleanVeil({ dim: 'x', blur: Number.NaN }), DEFAULT_VEIL)
})

test('every prompt to copy says what it is for and its size, a clip how long; nothing says only "the same as above"', () => {
  for (const item of GUIDE) {
    assert.ok(!item.size.startsWith('Same as above'), item.id)
    const prompt = promptFor(item, DEFAULT_WHO.anime)
    assert.ok(prompt.startsWith('This is one of the Whale Girl character assets designed for deepseek-harness. Requirements:'), item.id)
    assert.ok(prompt.includes(item.size), item.id)
    if (item.length !== undefined) assert.ok(prompt.includes(item.length), item.id)
  }
  const pet = GUIDE.find(i => i.id === 'pet-still')!
  assert.ok(!promptFor(pet, DEFAULT_WHO.anime, false).startsWith('This is'))
  assert.ok(promptFor(GUIDE.find(i => i.id === 'base-portrait')!, 'silver-haired fox girl').startsWith('This is one of the character assets designed for deepseek-harness'))
})

test('six templates; the Whale Girls keep the three things, the girlfriend and boyfriend have no tail; no marker left', () => {
  assert.deepEqual(GUIDE_STYLES, ['anime', 'real', 'chibi', 'pixel', 'gf', 'bf'])
  for (const style of GUIDE_STYLES) {
    const whale = ['anime', 'real', 'chibi', 'pixel'].includes(style)
    for (const item of GUIDE) {
      const prompt = promptFor(item, DEFAULT_WHO[style], true, style)
      assert.ok(!/\{[^}]{1,4}\}|〔|〕/.test(prompt), `${style} ${item.id}`)
      assert.equal(prompt.includes(MUST), whale && item.noHer !== true, `${style} ${item.id}`)
      if (!whale) assert.ok(!/\b(?:tail|whale)\b/i.test(prompt), `${style} ${item.id}`)
      if (style === 'bf') assert.ok(!/\b(?:she|her|hers|herself)\b/i.test(prompt), item.id)
    }
  }
  // Every template has its own opening.
  const intro = GUIDE.find(i => i.id === 'intro')!
  assert.equal(new Set(GUIDE_STYLES.map(st => fillPrompt(intro.prompt, '', st))).size, 6)
  assert.ok(promptFor(GUIDE.find(i => i.id === 'base-portrait')!, DEFAULT_WHO.gf, true, 'gf').startsWith('This is one of the photorealistic girlfriend character assets designed for deepseek-harness'))
  assert.ok(adapt('She〔 and her tail〕', 'bf') === 'He' && adapt('She〔 and her tail〕', 'anime') === 'She and her tail')
  // No maid outfit in ours.
  for (const style of GUIDE_STYLES) assert.ok(!/maid outfit|apron|lace headdress|Mary Janes/i.test(DEFAULT_WHO[style]), style)
  // The four whale-girl descriptions name the three, in their own words.
  for (const who of [DEFAULT_WHO.anime, DEFAULT_WHO.real, DEFAULT_WHO.chibi, DEFAULT_WHO.pixel]) {
    assert.ok(who.includes('whale-tail hair accessory') && who.includes('DeepSeek') && /(?:whale tail|whale-tail prop)[^.]*(?:behind her waist|behind her)/.test(who))
  }
  const real = promptFor(GUIDE.find(i => i.id === 'base-portrait')!, DEFAULT_WHO.real, false, 'real')
  assert.ok(real.startsWith('Photorealistic live-action photography, a commercial-quality cosplay character design sheet showing a tall, slender adult Asian female cosplayer portraying a blue Whale Girl'))
  assert.ok(real.includes('photorealistic person') && real.includes('nine-head-tall') && !real.includes('anime-style'))
  // The small her on the chat box is chibi and stands; she walks, flips and rolls.
  for (const id of ['avatar-walk', 'avatar-flip', 'avatar-roll']) assert.ok(GUIDE.some(i => i.id === id), id)
  assert.match(promptFor(GUIDE.find(i => i.id === 'avatar-still')!, DEFAULT_WHO.anime), /a chibi character[\s\S]*standing/)
  // Pixel art: every prompt of the pixel Whale Girl says so, and a clip keeps its grid.
  for (const item of GUIDE.filter(i => i.prompt.includes('{画风}'))) assert.ok(promptFor(item, DEFAULT_WHO.pixel, true, 'pixel').toLowerCase().includes('pixel'), item.id)
  assert.match(promptFor(GUIDE.find(i => i.id === 'pet-idle')!, DEFAULT_WHO.pixel, true, 'pixel'), /pixel size constant throughout/)
  // Someone's own character: no lines of ours added.
  assert.ok(!promptFor(GUIDE.find(i => i.id === 'base-sheet')!, 'silver-haired fox girl').includes(MUST))
})
