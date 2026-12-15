resize()
const weather=createWeather()
const playerPos=C.position,ghostPos=ghost.position
let keys={},yaw=0,pitch=0,step=0
let sealCount=0,beat=0,time=0
// The title and round results start a new game. Only pause resumes a live one.
let mode='menu',locked=false
const gateView={x:0,y:movement.eyeHeight,z:START,pitch:.118,yaw:.16}
let menuView=gateView
function reset(){
  keys={}
  playerPos.set(0,movement.eyeHeight,START);yaw=pitch=sealCount=step=beat=0
  ghost.visible=false;ghostPos.set(0,0,-12)
  field?.silence()
  scare=0;clearBurst();resetHunt();resetOmens();resetSurvival()
  resetStory()
  placeSeals()
  scatterSupplies()
}
playerPos.set(0,movement.eyeHeight,START);ghost.visible=false;clearBurst()
function lockView(){
  try { R.domElement.requestPointerLock?.()?.catch(()=>{}) }
  catch { /* Drag and arrow controls stay active. */ }
}
// Starting a round must work even if the browser denies or ignores pointer lock.
$('go').onclick=()=>{
  if(mode==='menu')reset()
  mode='playing'
  $('shroud').hidden=!cover.spot
  $('pickup').hidden=pickupTime<=0
  keys={}
  $('menu').style.display='none'
  lockView()
  try {
    audioContext??=new AudioContext()
    audioContext.resume()?.catch(()=>{})
    if(!field&&audioContext.createPanner)field=createSoundField(audioContext)
    sound(160,2,.18,38)
  } catch { field=null }
}
function pause(){
  if(mode==='playing')stopGame('暫停','山裡的時間停住了。','繼續',false)
}
document.onpointerlockchange=()=>{
  const wasLocked=locked
  locked=document.pointerLockElement===R.domElement
  if(locked&&mode!=='playing')document.exitPointerLock()
  if(wasLocked&&!locked)pause()
}
function stopGame(title,msg,btn,done=true,view=gateView){
  mode=done?'menu':'paused'
  if(done)field?.silence()
  else audioContext?.suspend?.()?.catch(()=>{})
  $('inspection').hidden=$('stamina').hidden=$('shroud').hidden=true
  $('pickup').hidden=true
  $('pack').hidden=true
  clearNotice()
  if(done){
    resetSurvival()
    clearOmen()
    supplies.forEach(item=>item.visible=false)
    clearBurst()
    ghost.visible=false
    seals.forEach(a=>a.visible=false)
    for(const {mark} of letters)mark.visible=false
    menuView=view
    playerPos.set(view.x,view.y,view.z)
    redraw=true
  }
  $('map').hidden=true
  $('controls').textContent=''
  $('menu').style.display='flex'
  showRecord()
  $('title').textContent=title
  $('story').textContent=msg
  $('go').textContent=btn
  $('hud').textContent=$('hint').textContent=''
  $('veil').style.removeProperty('--danger')
  if(locked)document.exitPointerLock()
}
function turn(horizontal,vertical){
  yaw-=horizontal
  if(cover.spot){
    yaw=cover.spot.yaw+clamp(yaw-cover.spot.yaw,-.89,.89)
    pitch=clamp(pitch-vertical,-.43,.42)
    return
  }
  pitch=Math.max(-1.3,Math.min(1.3,pitch-vertical))
}
onmousemove=e=>{
  if(scare||mode!=='playing'||(!locked&&!(e.buttons&1)))return
  const speed=locked ? .0023 : .005
  turn(e.movementX*speed,e.movementY*speed)
}
onkeydown=e=>{
  if(mode==='reading')return folioKey(e)
  if(e.code==='Escape'||e.code==='KeyP')return pause()
  if(mode!=='playing'||scare)return
  if(e.code==='KeyJ'||e.code==='KeyQ'){
    if(e.repeat)return
    if(e.code==='KeyJ')return openFolio()
    if(cover.spot)return
    const site=storyProximity()
    if(site)openFolio(site)
    else note('附近沒有可調查的物件　按 J 查看手記')
    return
  }
  if(e.code==='Space')e.preventDefault?.()
  if(e.code==='KeyF'){
    if(!e.repeat)keys.hide=true
    return
  }
  if(cover.spot&&(e.code==='KeyM'||e.code==='KeyE'||/^(Digit|Numpad)[13]$/.test(e.code)))return
  if(e.code==='KeyM'&&!e.repeat){
    mapState()
    $('map').hidden=!$('map').hidden
  }
  else if(!e.repeat&&/^(Digit|Numpad)[123]$/.test(e.code))useSupply(Number(e.code.slice(-1))-1)
  else{
    keys[e.code]=true
    if(e.code==='KeyE'&&!e.repeat)keys.pickup=true
  }
}
onkeyup=e=>keys[e.code]=false
onblur=()=>{keys={}}

function movePlayer(dt){
  turn((!!keys.ArrowRight-!!keys.ArrowLeft)*dt*2.5,(!!keys.ArrowDown-!!keys.ArrowUp)*dt*1.6)
  if(cover.spot){
    const holding=keys.Space&&cover.checking&&lungs.energy>0&&effects[BELL]<=0
    breathe(dt,holding?endurance.hold:0)
    return
  }
  const f=(+!!keys.KeyW)-!!keys.KeyS,r=(+!!keys.KeyD)-!!keys.KeyA
  const wading=waterLine(playerPos.z)&&abs(playerPos.x)>2.32&&abs(abs(playerPos.x)-52)>1.88&&abs(abs(playerPos.x)-100)>1.88
  const running=!lungs.exhausted&&(keys.ShiftLeft||keys.ShiftRight)
  const speed=(running?movement.run:movement.walk)*(effects[WIND]>0?movement.boost:1)
  const s=speed*dt*(wading ? movement.wading:1)/Math.max(1,hypot(f,r))
  let x=playerPos.x+s*(r*cos(yaw)-f*sin(yaw)),z=playerPos.z-s*(f*cos(yaw)+r*sin(yaw))
  const oldX=playerPos.x,oldZ=playerPos.z
  if(free(x,playerPos.z))playerPos.x=x
  if(free(playerPos.x,z))playerPos.z=z
  const travel=hypot(playerPos.x-oldX,playerPos.z-oldZ)
  breathe(dt,running&&travel>.00001?endurance.drain:0,travel>.00001)
  let old=step;step+=travel*3.02
  if(Math.floor(old/PI)!=Math.floor(step/PI)){
    hearStep(running)
    playerStep(running)
  }
  const targetY=movement.eyeHeight+groundY(playerPos.x,playerPos.z)+(travel ? .033*sin(step):0)+.011*sin(time*2)
  playerPos.y+=(targetY-playerPos.y)*Math.min(1,dt*14)
}

function run(dt){
  if(scare){capture(dt);return}
  advanceEffects(dt)
  cover.cooldown=Math.max(0,cover.cooldown-dt)
  if(keys.hide){keys.hide=false;toggleCover()}
  movePlayer(dt)
  // Preserve a complete press/release between frames as one interaction.
  const interact=!cover.spot&&(keys.KeyE||keys.pickup)
  keys.pickup=false
  let item=nearestSupply()
  let near=!cover.spot&&seals.find(a=>a.visible&&a.position.distanceTo(playerPos)<2.35)
  if(near&&interact){
    collect(near)
    if(sealCount===3)effects[MIRROR]=0
    lastStoryX=Infinity
    if(sealCount===1&&!tale.bell)awaken()
    near=null
  }else if(item&&interact){
    takeSupply(item)
    item=null
  }
  updateBurst(dt)
  const threat=chase(dt)
  if(scare)return
  if(!cover.spot&&sealCount===3&&atGate()&&!storyStarted())return finishStory(0)
  if(!cover.spot)advanceOmen(dt)
  field?.update(dt)
  updateHud(near,item,threat,dt)
}
// Lower render resolution if the device cannot sustain interactive frame rates.
let last=performance.now(),sample=0,frames=0,nextMenuFrame=0
function frame(now){
  requestAnimationFrame(frame)
  if(mode==='menu'){
    if(!redraw&&now+.1<nextMenuFrame)return
    const interval=1000/30
    nextMenuFrame=(now-nextMenuFrame>interval||redraw?now:nextMenuFrame)+interval
  }
  const elapsed=(now-last)/1000,dt=clamp(elapsed,0,.064)
  last=now
  const paused=mode==='paused'||mode==='reading'
  if(paused&&!redraw)return
  if(!paused)time+=dt
  if(mode==='playing'&&elapsed<.3){
    sample+=elapsed;frames++
    if(sample>=3){
      if(frames/sample<32&&quality>.64){quality=Math.max(.64,quality-.14);resize()}
      frames=sample=0
    }
  }
  seals.forEach((a,i)=>{
    if(!a.visible)return
    a.rotation.y=Math.atan2(playerPos.x-a.position.x,playerPos.z-a.position.z)+.34*sin(time*1.15+i)
    a.rotation.z=.06*sin(time*1.8+i)
    a.userData.tassel.rotation.z=.14*sin(time*2.4+i)
    a.position.y=1.75+.068*sin(time*2)
  })
  if(mode==='playing')run(dt)
  const menu=mode==='menu'
  C.rotation.set(menu?menuView.pitch:pitch,menu?menuView.yaw+.017*sin(time*.29):yaw,0,'YXZ')
  weather(paused?0:dt,time,playerPos)
  drawWorld(time)
  redraw=false
}
requestAnimationFrame(frame)
