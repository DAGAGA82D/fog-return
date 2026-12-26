import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'

const source = readFileSync(new URL('../settings.js', import.meta.url), 'utf8')

function load(stored, { throws = false } = {}) {
  const nodes = new Map()
  const world = {
    localStorage: {
      getItem() { if (throws) throw new Error('denied'); return stored },
      setItem() { if (throws) throw new Error('denied') },
    },
    $: id => {
      if (!nodes.has(id)) nodes.set(id, { style: {}, textContent: '', hidden: false })
      return nodes.get(id)
    },
  }
  const settings = runInNewContext(source + ';settings', world)
  return { settings: { ...settings }, nodes }
}

const defaults = { aim: 1, crosshair: true, master: .8, effects: 1, music: 1, voice: 1 }

test('valid stored settings are restored', () => {
  const saved = { aim: 1.5, crosshair: false, master: .4, effects: .2, music: 0, voice: .9 }
  assert.deepEqual(load(JSON.stringify(saved)).settings, saved)
})

test('wrong types fall back to the defaults without breaking the menu', () => {
  const { settings, nodes } = load('{"master":"x","aim":null,"crosshair":"no","music":1e999}')
  assert.deepEqual(settings, defaults)
  assert.equal(nodes.get('val-aim').textContent, '1.00×')
  assert.equal(nodes.get('val-master').textContent, '80%')
})

test('out-of-range numbers are clamped to the slider limits', () => {
  const { settings } = load('{"aim":9,"master":-1,"voice":2}')
  assert.equal(settings.aim, 2.5)
  assert.equal(settings.master, 0)
  assert.equal(settings.voice, 1)
})

test('unreadable or denied storage keeps the defaults', () => {
  for (const stored of [null, 'not json', '"text"', '[1,2]', '42']) {
    assert.deepEqual(load(stored).settings, defaults, String(stored))
  }
  assert.deepEqual(load(null, { throws: true }).settings, defaults)
})
