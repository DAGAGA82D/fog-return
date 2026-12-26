// Run both game test suites and check the standalone download.
const { execFileSync } = require('node:child_process')
const assert = require('node:assert/strict')
const { bundle } = require('./build.cjs')
execFileSync(process.execPath, ['--test', 'tests/fogRush.test.mjs', 'tests/fogSettings.test.mjs'],
  { cwd: __dirname, stdio: 'inherit' })
const html = bundle()
assert.doesNotMatch(html, /<script src=|ghost-robes\.png|new Audio\(['"]audio\//)
assert.match(html, /data:image\/png;base64,/)
assert.match(html, /"audio\/intro.mp3":"data:audio\/mpeg;base64,/)
assert.match(html, /"audio\/sfx\/whisper.mp3":"data:audio\/mpeg;base64,/)
assert.match(html, /new Audio\(offlineClips\[SFX\+name/)
console.log('Offline bundle checks passed')
