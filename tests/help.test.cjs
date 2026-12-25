const { test } = require('node:test')
const assert = require('node:assert/strict')
const compile = require('./load-module.cjs')

const { matchGuides, HELP_EN, categories } = compile('src/lib/help-copy.ts')
const guides = [
  { title: 'Set up the app', summary: '', keywords: 'pay fees, install' },
  { title: 'Pay school fees', summary: 'Use UPI', keywords: 'money' },
]

test('guide search needs every word and puts title matches first', () => {
  assert.equal(matchGuides(guides, '').length, 2)
  assert.deepEqual(matchGuides(guides, 'pay fees').map(g => g.title), ['Pay school fees', 'Set up the app'])
  assert.deepEqual(matchGuides(guides, 'pay zebra'), [])
})

test('every ticket topic has a name', () => {
  for (const c of categories) assert.ok(HELP_EN.category[c], c)
})
