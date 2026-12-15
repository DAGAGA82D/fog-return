// Keep all scripts local so the game also works from a file: URL.
const fs = require('node:fs')
const read = file => fs.readFileSync(__dirname+'/'+file, 'utf8')
// The test harness and the offline build follow the same script order as the browser.
const template = read('index.html')
const script = /<script src="([^"]+)"><\/script>/g
const files = Array.from(template.matchAll(script), match=>match[1])
function bundle(){
  const html = template.replace(script,
    (_,file)=>'<script>'+read(file).replace(/<\/script/gi,'<\\/script')+'</script>')
  return html+'<!--'+read('THREE-LICENSE.txt')+'-->'
}
if(require.main===module)fs.writeFileSync(__dirname+'/霧隱.html',bundle())
module.exports={files,read,bundle}
