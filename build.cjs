// Bundle the same ordered scripts and local media as the hosted game.
const fs = require('node:fs')
const path = require('node:path')
const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8')
const data = (file, type) => 'data:' + type + ';base64,' +
  fs.readFileSync(path.join(__dirname, file)).toString('base64')

function bundle() {
  const clips = {}
  for (const dir of ['audio', 'audio/sfx']) {
    for (const name of fs.readdirSync(path.join(__dirname, dir)).sort()) {
      if (!name.endsWith('.mp3')) continue
      const file = dir + '/' + name
      clips[file] = data(file, 'audio/mpeg')
    }
  }
  const portrait = data('ghost-robes.png', 'image/png')
  const html = read('index.html').replace('href="ghost-robes.png"', () => 'href="' + portrait + '"')
  const scripts = []
  const page = html.replace(/<script src="([^"]+)" defer><\/script>/g, (_, file) => {
    let source = read(file)
    if (file === 'ghost.js') source = source.replace("'ghost-robes.png'", () => JSON.stringify(portrait))
    if (file === 'audio.js' || file === 'voice.js') {
      source = source.replace(/new Audio\(([^)]+)\)/g, 'new Audio(offlineClips[$1])')
    }
    scripts.push('<script>' + source.replace(/<\/script/gi, '<\\/script') + '</script>')
    return ''
  })
  if (!scripts.length || !page.includes('</body>')) throw Error('Missing game scripts or body')
  // Deferred scripts must run after the page controls have been parsed.
  scripts.unshift('<script>const offlineClips=' + JSON.stringify(clips) + '</script>')
  return page.replace('</body>', () => scripts.join('\n') + '\n</body>') +
    '<!--' + read('THREE-LICENSE.txt') + '-->'
}

if (require.main === module) fs.writeFileSync(path.join(__dirname, '霧隱.html'), bundle())
module.exports = { bundle }
