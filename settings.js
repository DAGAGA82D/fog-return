// Player preferences: aim sensitivity, the centre crosshair and volume levels.
// They are kept in localStorage so a reload or a new round keeps them.
const settings={aim:1,crosshair:true,master:.8,effects:1,music:1,voice:1}
const sliders={aim:[.3,2.5,.05],master:[0,1,.05],effects:[0,1,.05],music:[0,1,.05],voice:[0,1,.05]}
// Keep only valid stored values. A wrong type would otherwise break the
// volume nodes and the view, and stay broken until storage is cleared.
function loadSettings(saved){
  if(!saved||typeof saved!=='object')return
  for(const [key,[min,max]] of Object.entries(sliders)){
    const value=saved[key]
    if(typeof value==='number'&&Number.isFinite(value))settings[key]=Math.min(max,Math.max(min,value))
  }
  if(typeof saved.crosshair==='boolean')settings.crosshair=saved.crosshair
}
try { loadSettings(JSON.parse(localStorage.getItem('fog-settings'))) }
catch { /* Private mode or unreadable data falls back to the defaults. */ }
function saveSettings(){
  try { localStorage.setItem('fog-settings',JSON.stringify(settings)) }
  catch { /* Settings still apply for this visit. */ }
}

// Every Web Audio sound goes through one gain node per context, so the
// effects volume changes take effect immediately, including looping beds.
const buses=new WeakMap()
function audioOut(ctx){
  let bus=buses.get(ctx)
  if(!bus){
    bus=ctx.createGain()
    bus.connect(ctx.destination)
    buses.set(ctx,bus)
  }
  bus.gain.value=settings.master*settings.effects
  return bus
}
// Narration and the score are media elements outside Web Audio.
const musicGain=()=>settings.master*settings.music
const voiceGain=()=>settings.master*settings.voice

function applySettings(){
  if(typeof audioContext!=='undefined'&&audioContext)audioOut(audioContext)
  if(typeof recorded!=='undefined'){
    scoreLevel()
    if(recorded.line)recorded.line.volume=LINE_LEVEL*voiceGain()
  }
  aimMark()
}
// The crosshair shows only while the player is in control of the view.
let aimShown=null
function aimMark(){
  const show=settings.crosshair&&typeof mode!=='undefined'&&mode==='playing'&&!scare
  if(show!==aimShown){aimShown=show;$('crosshair').hidden=!show}
}

const percent=v=>Math.round(v*100)+'%'
const sliderLabel=key=>key==='aim'?settings[key].toFixed(2)+'×':percent(settings[key])
for(const [key,[min,max,step]] of Object.entries(sliders)){
  const input=$('set-'+key),out=$('val-'+key)
  Object.assign(input,{min,max,step,value:settings[key]})
  out.textContent=sliderLabel(key)
  input.oninput=()=>{
    settings[key]=Number(input.value)
    out.textContent=sliderLabel(key)
    applySettings();saveSettings()
  }
}
$('set-crosshair').checked=settings.crosshair
$('set-crosshair').onchange=e=>{settings.crosshair=e.target.checked;applySettings();saveSettings()}
// Sliders should not leak arrow and letter keys into the game controls.
$('settings').onkeydown=e=>e.stopPropagation()
