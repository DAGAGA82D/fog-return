// Run with node start.test.cjs. No browser or GPU needed.
const assert = require('node:assert/strict')
const build = require('./build.cjs')
const vm = require('node:vm')
const THREE = require('./three.js')
const canvas = {}
const ui = {}
let textWrites=0
function testElement(){
  let content=''
  return {
    style: {setProperty(){}, removeProperty(){}},
    get textContent(){return content},
    set textContent(value){content=value;textWrites++}
  }
}
const document = {
  body: {prepend() {}},
  getElementById: id => ui[id] ??= testElement(),
  createElement: () => ({getContext: () => ({clip(){},rotate(){},drawImage(){},fillRect(){},strokeRect(){},ellipse(){},arc(){},fillText(){},closePath(){},save(){},restore(){},translate(){},scale(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},fill(){}, createRadialGradient: () => ({addColorStop(){}})})}),
  exitPointerLock() { this.pointerLockElement = null; this.onpointerlockchange() }
}
document.getElementById("menu").style.display = "flex"
document.getElementById("map").hidden=true
let frame, camera, mainPasses=0, reflections=0
const game = vm.createContext({
  THREE: {...THREE, WebGLRenderer: class {
    domElement = canvas
    setSize() {}
    setPixelRatio() {}
    setRenderTarget(target) { this.target=target }
    render(scene, view) {
      if(scene.matrixWorldAutoUpdate)scene.updateMatrixWorld()
      if(this.target) reflections++
      else { mainPasses++;camera=view }
    }
  }},
  document, performance, innerWidth: 960, innerHeight: 640, devicePixelRatio: 1,
  requestAnimationFrame: fn => frame = fn,
  AudioContext: class { resume() {} }
})
assert.equal(build.files[0],'three.js')
for(const filename of build.files.slice(1)){
  vm.runInContext(build.read(filename),game,{filename})
}
vm.runInContext('sound=()=>{}',game)
let now = performance.now()
const tick = () => frame(now += 40)
const press = code => {game.onkeydown({code}); tick(); game.onkeyup({code})}

// A browser may never send pointerlockchange after a denied request.
canvas.requestPointerLock = () => {}
for(let i=0;i<120;i++)frame(now+=1000/60)
assert(mainPasses>=59&&mainPasses<=61,'menu should render at about 30 Hz')
assert.equal(vm.runInContext('quality',game),1,'menu frame cap must not lower gameplay quality')
ui.go.onclick()
tick()
assert.equal(ui.menu.style.display, 'none', 'Start must not wait for pointer lock')
assert.match(ui.hud.textContent, /0\s*\/\s*3/)
const read=source=>vm.runInContext(source,game)
textWrites=mainPasses=reflections=0
for(let j=0;j<60;j++)tick()
assert.deepEqual([mainPasses,reflections],[60,60])
assert.equal(textWrites,0,'unchanged HUD should not repaint text')
press('KeyP')
mainPasses=reflections=0
for(let j=0;j<60;j++)tick()
assert.deepEqual([mainPasses,reflections],[0,0],'paused scene should not keep drawing')
game.onresize()
tick();tick()
assert.deepEqual([mainPasses,reflections],[1,1],'resize while paused must refresh exactly once')
ui.go.onclick()
tick()
assert.deepEqual([mainPasses,reflections],[2,2],'both views must resume')
console.log('60 idle frames, pause, redraw on resize and resume passed')
const z = camera.position.z
press('KeyW')
assert(camera.position.z < z)
const moved = camera.position.z
press('ArrowRight')
assert(camera.rotation.y < 0)
const turned = camera.rotation.y
game.onmousemove({buttons:0, movementX:100, movementY:0})
tick()
assert.equal(camera.rotation.y,turned)
game.onmousemove({buttons:1, movementX:100, movementY:0})
tick()
assert(camera.rotation.y < turned)
for(const request of [undefined, () => Promise.reject(Error('denied')), () => {throw Error('denied')}]) {
  press('Escape')
  assert.equal(ui.menu.style.display,'flex')
  canvas.requestPointerLock = request
  ui.go.onclick()
  tick()
  assert.equal(ui.menu.style.display,'none')
  assert.equal(camera.position.z,moved)
}
document.pointerLockElement = canvas
document.onpointerlockchange()
const before = camera.rotation.y
game.onmousemove({buttons:0, movementX:100, movementY:0})
tick()
assert(camera.rotation.y < before)
document.exitPointerLock()
assert.equal(ui.menu.style.display,'flex')
console.log('Start, movement, fallback camera, pause, resume and pointer lock passed')

// Walk the central cross and the north loop using only movement and interaction keys.
canvas.requestPointerLock=undefined
ui.go.onclick()
press('KeyM')
assert.equal(ui.map.hidden,false)
press('KeyM')
assert.equal(ui.map.hidden,true)
function walk(key, axis, goal) {
  game.onkeydown({code:'ShiftLeft'})
  game.onkeydown({code:key})
  for(let i=0; i<600 && Math.abs(camera.position[axis]-goal)>.18; i++) {
    tick()
    assert.equal(ui.menu.style.display,'none','Unexpected stop on '+key+' toward '+goal+' at '+camera.position.toArray())
  }
  game.onkeyup({code:key})
  game.onkeyup({code:'ShiftLeft'})
  assert(Math.abs(camera.position[axis]-goal)<.2,'Path blocked at '+camera.position.toArray())
}
read('const normalRandom=Math.random')
const layout=()=>JSON.parse(read('JSON.stringify(seals.map(a=>[a.position.x,a.position.z]))'))
const current=layout()
press('KeyP')
ui.go.onclick()
assert.deepEqual(layout(),current,'resume rerolled the objectives')
read('reset()')
const next=layout()
assert(next.every(([x,z],i)=>x!==current[i][0]||z!==current[i][1]),'each new game should relocate each seal')
const open=read('free')
const candidates=new Set()
for(let i=0;i<100;i++){
  read('reset()')
  const points=layout()
  assert.equal(new Set(points.map(String)).size,3)
  assert(points.some(([x,z])=>Math.max(Math.abs(x),Math.abs(z))>=96))
  for(const point of points)candidates.add(point.toString())
}
assert.equal(candidates.size,17)
// Flood the terrain from spawn using a conservative half-metre grid.
const reachable=new Set(),queue=[[0,126]]
const index=(x,z)=>(x+300)*600+z
for(let j=0;j<queue.length;j++){
  const [x,z]=queue[j]
  for(const [a,b] of [[x-1,z],[x+1,z],[x,z-1],[x,z+1]]){
    const id=index(a,b)
    if(reachable.has(id)||!open(a/2,b/2)||!open((x+a)/4,(z+b)/4))continue
    reachable.add(id)
    queue.push([a,b])
  }
}
for(const point of candidates){
  const [x,z]=point.split(',').map(Number)
  assert([[2,0],[-2,0],[0,2],[0,-2]].some(([a,b])=>reachable.has(index(2*x+a,2*z+b))),point+' unreachable')
}
console.log('100 randomized rounds and all 17 altar approaches passed')
for(const x of [-100,-52,52,100]){
  for(let j=-960;j<=960;j+=3){
    const z=j/10
    if(Math.abs(z)>1)assert(open(x,z),'blocked vertical road '+x+','+z)
  }
}
for(const z of [-96,-52,52,96]){
  for(let i=-1000;i<=1000;i+=3)assert(open(i/10,z),'blocked horizontal road '+i/10+','+z)
}
console.log('Inner and outer roads and all bridges clear')
// Fix random draws in this test only and walk an actual winning route.
read('Math.random=()=>.999;reset();Math.random=()=>0;reset()')
assert.deepEqual(layout(),[[-23,55],[-52,0],[-104,0]])
walk('KeyW','z',52)
walk('KeyA','x',-23)
walk('KeyS','z',53.6)
press('KeyE')
assert.match(ui.hud.textContent,/1\s*\/\s*3/)
assert.equal(ui.pickup.hidden,false)
press('KeyM')
assert.equal(ui.mark0.style.opacity,'0')
press('KeyM')
walk('KeyW','z',52)
walk('KeyA','x',-52)
assert.equal(ui.pickup.hidden,true)
walk('KeyW','z',1.02)
press('KeyE')
assert.match(ui.hud.textContent,/2\s*\/\s*3/)
walk('KeyA','x',-102.5)
press('KeyE')
assert.match(ui.hud.textContent,/3\s*\/\s*3/)
walk('KeyD','x',-100)
walk('KeyS','z',52)
walk('KeyD','x',0)
walk('KeyS','z',54)
game.onkeydown({code:'KeyS'})
for(let i=0;i<20&&ui.menu.style.display==='none';i++)tick()
assert.equal(ui.title.textContent,'生還')
ui.go.onclick()
tick()
assert.match(ui.hud.textContent,/0\s*\/\s*3/)
console.log('Seal effects, collection, escape and restart passed')
read('Math.random=()=>.999;reset();Math.random=()=>0;reset()')
walk('KeyW','z',52)
walk('KeyA','x',-23)
walk('KeyS','z',53.6)
press('KeyE')
// Keep facing away from the pursuer.
for(let i=0;i<450&&ui.menu.style.display==='none';i++)tick()
assert.equal(ui.title.textContent,'失魂')
console.log('Pursuit and capture passed')
assert.equal(read('ghost.visible'),false,'The capture pose must not obstruct the result screen')
ui.go.onclick()
tick()
assert.match(ui.hud.textContent,/0\s*\/\s*3/)
assert.equal(ui.pickup.hidden,true)
console.log('Capture cleanup and replay passed')

// Ordinary map and HUD must not leak the goal when the mirror is inactive.
press('KeyM')
assert.equal(ui.map.hidden,false)
for(let i=0;i<3;i++)assert.equal(ui['mark'+i].style.opacity,'0','seal visible without mirror')
assert.doesNotMatch(ui.hud.textContent,/[↖↗↘↙↑↓←→]|\d+ m/)
press('KeyM')
const dropsNow=()=>JSON.parse(read('JSON.stringify(supplies.map(d=>[d.position.x,d.position.z]))'))
read('Math.random=()=>.25;reset()')
const firstItems=dropsNow()
assert(firstItems.some(([x,z])=>z<0),'initial supplies must also be able to spawn ahead of the player')
press('KeyP');ui.go.onclick()
assert.deepEqual(dropsNow(),firstItems)
read('Math.random=()=>.9;reset()')
assert.notDeepEqual(dropsNow(),firstItems)
function grab(type){
  const a=read('supplies.find(d=>d.visible&&d.userData.kind==='+type+')')
  assert(open(a.position.x,a.position.z))
  const old=dropsNow(),amount=read('bag['+type+']')
  camera.position.copy(a.position)
  press('KeyE')
  assert.equal(read('bag['+type+']'),amount+1)
  assert.equal(ui['count'+type].textContent,'×'+(amount+1),'pickup should update HUD in the same frame')
  assert(!ui.hint.textContent.includes('拾取'),'stale pickup prompt')
  const after=dropsNow()
  assert.equal(read('supplies.filter(a=>a.visible).length'),5,'five active supplies after pickup')
  assert.equal(after.filter(a=>old.some(b=>String(a)===String(b))).length,4,'only replace the collected supply')
}
grab(0)
press('Digit1')
assert.equal(ui.map.hidden,false)
for(let i=0;i<3;i++)assert.equal(ui['mark'+i].style.opacity,'1')
const life=read('effects[0]')
press('KeyP')
for(let i=0;i<13;i++)tick()
assert.equal(read('effects[0]'),life)
ui.go.onclick()
press('KeyM')
for(let i=0;i<1150;i++)tick()
assert.equal(ui.mark0.style.opacity,'0')
assert.equal(read('bag[0]'),0)
grab(2)
const beforeRun=camera.position.z
press('Digit3')
press('KeyW')
assert(beforeRun-camera.position.z>.19)
grab(1)
press('Digit2')
assert.equal(read('bag[1]'),1,'bell should not be wasted before the chase')
read('sealCount=1;ghostPos.set(playerPos.x,0,playerPos.z+5)')
press('Digit2')
const zFrozen=read('ghostPos.z')
for(let i=0;i<70;i++)tick()
assert.equal(read('ghostPos.z'),zFrozen)
for(let i=0;i<136;i++)tick()
assert(read('ghostPos.z')<zFrozen)
read('reset()')
assert(read('bag.every(q=>!q)&&effects.every(q=>!q)'))
console.log('Hidden targets, random supplies, mirror, sprint, freeze and reset passed')

// An active tool can be used again. The new charge replaces the remainder.
for(const [i,seconds] of [45,8,14].entries()){
  read('reset();sealCount=1;ghostPos.set(0,0,45);bag['+i+']=2')
  press('Digit'+(i+1))
  for(let j=0;j<28;j++)tick()
  press('Digit'+(i+1))
  assert.equal(read('bag['+i+']'),0)
  assert(Math.abs(read('effects['+i+']')-(seconds-.04))<1e-5,'timer should restart at its original length')
  if(i===2){
    const z=camera.position.z
    press('KeyW')
    assert(Math.abs(z-camera.position.z-3.82*1.5*.04)<1e-5,'sprint strength must not stack')
  }
}
read('reset();sealCount=1;ghostPos.set(playerPos.x,0,playerPos.z+10)')
const chaseStart=read('ghostPos.z')
for(let i=0;i<25;i++)tick()
assert(Math.abs(chaseStart-read('ghostPos.z')-2.61*1.08)<1e-5,'first-seal pursuit speed')
read('yaw=PI')
const watched=read('ghostPos.z')
tick()
assert.equal(read('ghostPos.z'),watched,'looking back must still stop pursuit')
console.log('All three timer refreshes, sprint multiplier, chase speed and gaze passed')

read('Math.random=normalRandom;reset()')
for(let j=0;j<120;j++){
  if(j%12===0)read('reset()')
  const live=read('supplies.filter(a=>a.visible)')
  assert.equal(live.length,5)
  assert.equal(new Set(live.map(a=>a.userData.kind)).size,3)
  const item=live[j%5]
  camera.position.copy(item.position)
  const before=dropsNow()
  read('yaw='+j+'*2.4;pitch='+((j%3)-1)*1.3)
  press('KeyE')
  const points=dropsNow()
  assert.equal(points.length,5)
  assert.equal(new Set(points.map(String)).size,5)
  const newPoints=points.filter(a=>!before.some(b=>String(a)===String(b)))
  assert.equal(newPoints.length,1)
  const [x,z]=newPoints[0]
  assert(open(x,z)&&reachable.has(index(Math.round(2*x),Math.round(2*z))),'inaccessible supply')
  const drop=read('supplies.find(a=>a.position.x==='+x+'&&a.position.z==='+z+')')
  assert(camera.position.distanceTo(drop.position)>20,'replacement too close')
  camera.updateMatrixWorld()
  const frustum=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  if(frustum.intersectsSphere(new THREE.Sphere(drop.position,1.5))){
    let drawn=false
    drop.traverseVisible(obj=>{if(obj.isMesh||obj.isSprite)drawn=true})
    assert(!drawn,'a new item or its glow appeared on screen')
  }
  tick()
  assert.deepEqual(dropsNow(),points,'supplies drifted without pickup')
}
console.log('Five available items, reachable respawns and off-screen spawning passed')

read('reset()')
ui.map.hidden=true
press('KeyM')
const held=ui.map.style.transform
const here=ui.you.style.transform
press('KeyW')
assert.notEqual(ui.you.style.transform,here,'player arrow did not follow the route')
assert.notEqual(ui.map.style.transform,held,'hand-held map should sway with the player')
press('KeyP')
assert(ui.map.hidden,'pause must put the map away')
console.log('Hand-held map movement, tracking and pause passed')

// Compare shader inputs with a full distance sort at junctions, on a bridge
// and near the boundary. The nearest six must still flicker while stationary.
const scene=read('S'),reflection=read('reflected')
const rain=scene.children.find(a=>a.isLineSegments)
assert(rain.layers.test(camera.layers)&&!rain.layers.test(reflection.layers),'rain leaked into reflection')
assert(scene.children.some(a=>a.isInstancedMesh&&a.visible&&a.layers.test(reflection.layers)),'no reflected scenery')
const lamps=read('lights')
const slots=read('common.lights.value')
for(const [x,z] of [[0,63],[52,0],[-100,28],[45,-96],[109,-17],[0,0]]){
  camera.position.set(x,1.7,z)
  read('updateLights(1)')
  const d2=l=>(l.x-x)**2+(l.z-z)**2
  const nearest=Array.from(lamps,d2).sort((a,b)=>a-b).slice(0,6)
  assert.deepEqual(Array.from(slots,d2),nearest)
  const brightness=slots[0].w
  read('updateLights(2)')
  assert.notEqual(slots[0].w,brightness)
}
console.log('Rain reflection mask and nearest flickering lights passed')

// The on-screen pickup message outlives the particles it describes.
ui.go.onclick()
read('reset();collect(seals[0])')
for(let i=0;i<38;i++)tick()
assert(!read('burst.visible')&&!ui.pickup.hidden)
const particleVersion=read('sparks.instanceMatrix.version')
for(let i=0;i<10;i++)tick()
assert.equal(read('sparks.instanceMatrix.version'),particleVersion,'hidden particles still updated')
for(let i=0;i<10;i++)tick()
assert(ui.pickup.hidden)
console.log('Expired particles stop updating while the pickup label fades passed')

// Count geometry as submitted for both views, with identical cameras and drops.
function sceneBudget(view){
  scene.updateMatrixWorld()
  view.updateMatrixWorld()
  const frustum=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse))
  let triangles=0,calls=0
  scene.traverseVisible(object=>{
    if(!object.layers.test(view.layers))return
    if(!object.isMesh&&!object.isSprite&&!object.isLineSegments)return
    if(object.frustumCulled&&!(object.isSprite?frustum.intersectsSprite(object):frustum.intersectsObject(object)))return
    calls++
    const geometry=object.geometry
    if(object.isMesh)triangles+=(geometry.index?.count||geometry.attributes.position.count)/3*(object.isInstancedMesh?object.count:1)
    if(object.isSprite)triangles+=2
  })
  return {triangles,calls}
}
read("Math.random=()=>.42;reset();C.rotation.set(0,0,0,'YXZ');drawWorld(time)")
const main=sceneBudget(camera),mirrorView=sceneBudget(reflection)
console.log('Spawn budget',main,mirrorView)
assert(main.triangles+mirrorView.triangles<1800000,'excessive geometry at the gate')
assert(main.calls+mirrorView.calls<500,'excessive scene submissions')
const rainVersion=rain.geometry.attributes.position.version
mainPasses=reflections=0
for(let i=0;i<60;i++)frame(now+=1000/60)
assert.equal(mainPasses,60)
assert(reflections>=24&&reflections<=31,'standing still should reuse reflection frames')
assert.equal(rain.geometry.attributes.position.version,rainVersion,'rain should not stream vertex data every frame')
const count=reflections
read('yaw+=.2')
frame(now+=8)
assert.equal(reflections,count+1,'turning must refresh the reflection')
console.log('Background geometry, rain buffer and reflection budgets passed')

// The outer road faces away from most buildings. A single large batch must
// not submit the ornaments on the other side of the village.
read("playerPos.set(100,1.7,7);C.rotation.set(0,-1.18,0,'YXZ');drawWorld(time+.1)")
const edgeMain=sceneBudget(camera),edgeMirror=sceneBudget(reflection)
console.log('Outer road budget',edgeMain,edgeMirror)
assert(edgeMain.triangles+edgeMirror.triangles<800000,'off-screen ornaments on the outer road')
read("playerPos.set(0,1.7,55);C.rotation.set(0,0,0,'YXZ');drawWorld(time+.2)")
const fullRope=read('rope')
assert(scene.children.some(mesh=>mesh.geometry===fullRope&&mesh.visible&&mesh.count>0),'near gate lost its full braided rope')

// Even when the mirror refreshes, moving objects need only one transform.
const moving=read('ghost')
const update=moving.updateMatrix
let transforms=0
moving.updateMatrix=function(){transforms++;return update.call(this)}
moving.position.set(16,2,-32)
read('drawWorld(time+.5)')
assert.equal(transforms,1,'duplicate scene transform pass')
assert.deepEqual(new THREE.Vector3().setFromMatrixPosition(moving.matrixWorld).toArray(),[16,2,-32])
console.log('Menu cap, nearby fine detail and single scene update passed')

// Isolate the gate pillar from the rest of the village. A glance through it
// must neither freeze her nor allow her to pass through it.
read('reset();sealCount=1;ghost.visible=true;playerPos.set(2.14*1.52,1.7,53);ghostPos.set(2.14*1.52,0,49)')
assert.notEqual(read('chase(.04)'),'她停下了。')
read('yaw=PI')
for(let i=0;i<120&&!read('scare');i++){
  read('chase(.04)')
  assert(read('free(ghostPos.x,ghostPos.z)'),'ghost entered the gate pillar')
}
assert(read('scare>0'),'lost the player around the pillar')
read('reset();sealCount=1;ghostPos.set(0,0,62)')
for(let i=0;i<35;i++)read('chase(.04)')
assert.equal(read('scare'),0,'watched ghost attacked')
read('yaw=PI;chase(.04)')
assert.equal(read('scare'),0,'no reaction time')
for(let i=0;i<10&&!read('scare');i++)read('chase(.04)')
assert(read('scare>0'))
read('reset();sealCount=1;ghostPos.set(2.14*1.52,0,45);playerPos.set(2.14*1.52,1.7,58);hearStep(false)')
assert.equal(read('hunt.state'),'dormant')
read('hearStep(true)')
assert.equal(read('hunt.state'),'search')
read('playerPos.z+=2;chase(.04)')
assert.equal(read('hunt.z'),58,'tracked a silent player through cover')
console.log('Sight, obstacle detour, hearing, search and close gaze passed')

assert.deepEqual(Array.from(read('[[0,28],[8,28],[0,63],[12,63]].map(([x,z])=>footing(x,z))')),['wood','water','stone','mud'])
read('reset();yaw=PI/2')
const ear=read('earPosition(new T.Vector3(),-5,1.7,66)')
assert(Math.abs(ear.x+3)<.001&&Math.abs(ear.z+5)<.001,'sound field should rotate with camera')
read('reset();omen.wait=0;advanceOmen(.04)')
const first=read('omen.kind')
assert(first)
for(let i=0;i<150;i++)read('advanceOmen(.04)')
assert.equal(read('omen.kind'),'')
assert(read('omen.wait>0'))
read('omen.wait=0;advanceOmen(.04)')
assert(read('omen.kind')&&read('omen.kind')!==first)
read('reset();sealCount=1;ghost.visible=true;ghostPos.set(0,0,58);omen.wait=0;advanceOmen(.04)')
assert.equal(read('omen.kind'),'','omens must yield to real danger')
read("reset();$('map').hidden=false;startOmen('print');advanceOmen(.8)")
assert(+ui.bloodPrint.style.opacity>.2)
read('reset()')
assert.equal(+ui.bloodPrint.style.opacity,0)
assert.equal(read('common.eclipse.value.z'),-1)
console.log('Footing, rotated sound, omen cooldown, danger exclusion and cleanup passed')

// Approach all 17 altars from 32 directions. Stand still and look away so
// a watch freeze cannot hide a spawn trapped among trunks.
read('Math.random=normalRandom;reset()')
const routes=read(`(()=>{
  let cases=0,blocked=0,stuck=0
  for(const [x,z] of pools.flat())for(let i=0;i<32;i++){
    yaw=i*PI/16
    playerPos.set(x+sin(yaw)*1.48,1.7,z+cos(yaw)*1.48)
    if(!free(playerPos.x,playerPos.z))continue
    cases++;scare=0;sealCount=1
    awaken()
    for(let frame=0;frame<325&&!scare&&ghost.visible;frame++){
      const oldX=ghostPos.x,oldZ=ghostPos.z
      chase(.04)
      if(!free(ghostPos.x,ghostPos.z)||!clearPath(oldX,oldZ,ghostPos.x,ghostPos.z))blocked++
      if(hunt.state==='watched')yaw+=PI
    }
    if(!scare)stuck++
  }
  return {cases,blocked,stuck}
})()`)
assert(routes.cases>500)
assert.equal(routes.blocked,0)
assert.equal(routes.stuck,0,'inaccessible ambush positions')
console.log(routes.cases,'altar pursuit routes passed')

read('Math.random=()=>.999;reset();playerPos.set(0,1.7,63);updateLights(1);startOmen("lights");advanceOmen(1)')
assert(read('lampFactor(omen.x,omen.z)<.1&&lampFactor(omen.x+25,omen.z)===1'))
read('clearOmen();startOmen("figure");advanceOmen(.8)')
assert(read('specter.visible&&specter.material.opacity>.6'))
assert(read('supplies.every(item=>{const a=item.position.x-playerPos.x,b=item.position.z-playerPos.z;return abs(a*(omen.z-playerPos.z)-b*(omen.x-playerPos.x))>1.2*hypot(omen.x-playerPos.x,omen.z-playerPos.z)||b>0||abs(b)>abs(omen.z-playerPos.z)})'),'apparition hidden by starting mirror')
read('sealCount=1;ghost.visible=true;ghostPos.set(0,0,60);advanceOmen(.04)')
assert(!read('specter.visible'))
read('reset();sealCount=1;ghostPos.set(0,0,106);remember("search");hunt.age=11.99;chase(.04)')
assert.equal(read('hunt.state'),'absent')
read('for(let i=0;i<103;i++)chase(.04)')
assert(read('ghost.visible&&ghostPos.z>playerPos.z&&free(ghostPos.x,ghostPos.z)'))
console.log('Lamp wave, apparition, danger cleanup and off-camera re-entry passed')

// Audio nodes are shared across events. Simulate slow onended callbacks to
// make sure short samples can't accumulate when the game is under load.
let panners=0,samples=0,sources=0,stops=0
const fakeNode=()=>({connect(){},disconnect(){}})
const mix=read('createSoundField')({
  currentTime:0,
  createBuffer(channels,length,rate){
    samples++
    assert.equal(channels,1)
    return {getChannelData:()=>new Float32Array(length)}
  },
  createPanner(){panners++;return {...fakeNode(),setPosition(){}}},
  createBufferSource(){
    sources++
    return {...fakeNode(),playbackRate:{},start(){},stop(){stops++}}
  },
  createGain(){return {...fakeNode(),gain:{setTargetAtTime(){}}}},
  destination:{}
})
for(let i=0;i<60;i++){
  mix.event('chime',.25,1)
  mix.spirit('whisper',.3,.8)
  mix.update(.016)
}
assert.equal(panners,2)
assert.equal(samples,8)
assert.equal(sources,11,'one ambience loop and at most ten transient samples')
mix.silence()
assert.equal(stops,10)
console.log('Cached sounds, two spatial channels and transient voice limit passed')

// A quick tap can begin and end between two animation frames.
read('reset();playerPos.copy(supplies[0].position)')
game.onkeydown({code:'KeyE'})
game.onkeyup({code:'KeyE'})
tick()
assert.equal(read('bag[MIRROR]'),1,'quick interaction tap was lost')
camera.position.copy(read('supplies[1].position'))
tick()
assert.equal(read('bag.reduce((n,x)=>n+x,0)'),1,'tap must only run once')
console.log('Short pickup tap and release passed')

// Rendering regressions. Count actual visible geometry, independent of GPU.
read('reset();ghost.visible=true;ghostPos.set(0,0,59);pose(0,4,true,false,.016,0)')
function spiritTriangles(){
  let n=0
  moving.traverseVisible(mesh=>{
    if(mesh.isMesh)n+=(mesh.geometry.index?.count||mesh.geometry.attributes.position.count)/3
  })
  return n
}
const portraitCost=spiritTriangles()
read('pose(.2,18,false,false,.016,.04)')
const distantCost=spiritTriangles()
assert(distantCost<portraitCost*.35,'distant spirit still draws portrait geometry')
read('pose(.25,4,true,false,.016,0)')
assert.equal(spiritTriangles(),portraitCost)
assert(portraitCost>200000,'portrait should retain sculpted features')
console.log('Spirit triangles at 4 m and 18 m',portraitCost,distantCost)
read('resetHunt();ghost.visible=true;for(let j=0;j<40;j++)pose(j/60,4,false,false,1/60,.055)')
const beforeWatch=read('head.rotation.z')
read('pose(40/60,4,true,false,1/60,0)')
assert(Math.abs(read('head.rotation.z')-beforeWatch)<.14,'instant head snap on gaze')
read('for(let j=41;j<110;j++)pose(j/60,4,true,false,1/60,0)')
assert(read('head.rotation.z')>beforeWatch+.16)
assert(read('wrists.length===2&&Math.abs(wrists[0].rotation.x-wrists[1].rotation.x)>.01'))
read('pose(2,0,true,true,.016,0);ghost.updateMatrixWorld()')
assert(read('wrists.every(w=>w.matrixWorld.elements.every(Number.isFinite))'))
read('reset();drawWorld(0)')
assert.equal(read('common.spirit.value.w'),0,'new round retained spirit shadow')
assert(read('shade.image.data.length===1024*1024*2'),'share ambient and moonlight shadow atlas')
assert(read('shade.image.data[2*(Math.round(512+4*(51+1.52*4.8/.638))*1024+512)+1]<210'),'gate beam should cast a moon shadow')
assert(read('detailBatches.has(lilyCrown)&&detailBatches.get(lilyCrown).items.length>=60'))
console.log('Gaze transition, wrist rig, shadow cleanup, moon occlusion and flowers passed')
const glowBatch=scene.children.find(o=>o.name==='lantern-halos')
const fogBatch=scene.children.find(o=>o.name==='drifting-mist')
assert(glowBatch?.isInstancedMesh&&glowBatch.count>200&&fogBatch?.count===56)
assert(!fogBatch.layers.test(reflection.layers))
const uploads=[glowBatch.instanceMatrix.version,fogBatch.instanceMatrix.version]
read('weather(.04,10,playerPos);weather(.04,11,playerPos)')
assert.deepEqual([glowBatch.instanceMatrix.version,fogBatch.instanceMatrix.version],uploads)
assert(read('common.epitaph.value.isTexture'))
console.log('Static atmospheric buffers, reflection mask and grave carving passed')

// Pose blending uses elapsed seconds, and bent sleeves need new shading normals.
const phaseCheck=hz=>read(`(()=>{
  resetMotion()
  for(let i=0;i<${hz};i++)pose(i/${hz},4,false,false,1/${hz},3/${hz})
  return [motion.phase,motion.speed,motion.reach]
})()`)
const lowRate=phaseCheck(30),highRate=phaseCheck(144)
for(let i=0;i<lowRate.length;i++)assert(Math.abs(lowRate[i]-highRate[i])<.001)
assert(read('elbows.flat().every(part=>part.geometry.morphAttributes.normal?.length===1)'))
read('reset();sealCount=1;ghost.visible=true;scare=.001;capture(.05)')
// The root is at her feet. Measure the face-to-camera distance.
const faceDistance=()=>read('head.getWorldPosition(new T.Vector3()).distanceTo(playerPos)')
const windup=faceDistance()
read('capture(.31)')
assert(faceDistance()<windup-.6)
assert(faceDistance()>.52)
console.log('Animation timing, sleeve lighting and attack staging passed')

// Sprint costs time only when movement succeeds. Exhaustion must never
// block walking, and recovery has to work if Shift is still held.
read('reset();mode="playing";keys.ShiftLeft=true;movePlayer(.04)')
assert.equal(read('lungs.energy'),100)
read('keys.KeyW=true;for(let i=0;i<50;i++)movePlayer(.04)')
const used=read('lungs.energy')
assert(used>60&&used<75)
press('KeyP')
for(let i=0;i<30;i++)tick()
assert.equal(read('lungs.energy'),used)
ui.go.onclick()
read('keys.KeyW=keys.ShiftLeft=true;for(let i=0;i<200&&!lungs.exhausted;i++)movePlayer(.04)')
assert.equal(read('lungs.energy'),0)
const windedZ=camera.position.z
tick()
assert(Math.abs(windedZ-camera.position.z-3.82*.04)<.001)
assert(!ui.stamina.hidden)
read('keys={};for(let i=0;i<200;i++)movePlayer(.04)')
assert.equal(read('lungs.energy'),100)
assert(!read('lungs.exhausted'))
read('reset();playerPos.z=-Z_LIMIT;keys.KeyW=keys.ShiftLeft=true;movePlayer(.04)')
assert.equal(read('lungs.energy'),100)
console.log('Stamina drain, walking, pause, recovery and blocked movement passed')

const screened=read('shelters')
assert(screened.length>=24)
for(const {x,z,nx,nz} of screened){
  const a=x+nx*2.6,b=z+nz*2.6
  assert(open(a,b)&&reachable.has(index(Math.round(2*a),Math.round(2*b))),'blocked entrance '+[x,z])
  assert(!open(x,z),'walls should block ordinary movement')
  camera.position.set(a,1.7,b)
  assert(read('nearestShelter()'),'missing shelter prompt at '+[x,z])
}
read('reset()')
press('KeyF')
assert(!read('cover.spot'))
const lodge=screened[0]
function approach(){
  read('reset()')
  camera.position.set(lodge.x+lodge.nx*2.6,1.7,lodge.z+lodge.nz*2.6)
  tick()
  assert.match(ui.hint.textContent,/躲/)
}
approach()
const outside=camera.position.clone()
press('KeyM');press('KeyF')
assert(read('cover.spot')&&ui.map.hidden)
const still=camera.position.clone()
press('KeyW');press('KeyM');press('KeyE')
assert(ui.map.hidden&&camera.position.distanceTo(still)<.03)
press('KeyP')
assert(read('cover.spot'))
ui.go.onclick()
press('KeyF')
assert(!read('cover.spot'))
assert(camera.position.distanceTo(outside)<.08)
console.log(screened.length,'reachable shelters, pausing inside and safe exit passed')

// The road is open along the entrance. Watching from inside the cabinet
// must not freeze the search. Breathing during a check can give you away.
function seenEntering(){
  approach()
  read('sealCount=1;ghost.visible=true;ghostPos.copy(playerPos);ghostPos.z-=5;remember("chase")')
  press('KeyF')
  assert(read('cover.noticed'))
  for(let i=0;i<120&&!read('cover.checking');i++)tick()
  assert(read('cover.checking&&cover.spot'))
}
seenEntering()
for(let i=0;i<40&&!read('scare');i++)tick()
assert(read('scare>0&&!cover.spot'),'unprotected player escaped inspection')
seenEntering()
game.onkeydown({code:'Space'})
for(let i=0;i<72;i++)tick()
game.onkeyup({code:'Space'})
assert(read('!scare&&!cover.checking&&cover.safe&&cover.spot'))
assert(read('lungs.energy<65&&lungs.energy>45'))
for(let i=0;i<350;i++)tick()
assert(read('hunt.state==="absent"&&!ghost.visible&&cover.spot'))
press('KeyF')
assert(!read('cover.spot'))
seenEntering()
read('bag[BELL]=1')
press('Digit2')
assert(read('effects[BELL]>7&&!cover.checking'))
for(let i=0;i<60;i++)tick()
assert(read('cover.spot&&!scare'))
read('reset()')
assert(read('!cover.spot&&!cover.checking&&lungs.energy===100'))
console.log('Cabinet inspection, detection, holding breath, retreat and bell passed')

seenEntering()
const progress=read('cover.elapsed')
press('KeyP')
for(let i=0;i<40;i++)tick()
assert.equal(read('cover.elapsed'),progress)
assert(ui.inspection.hidden)
ui.go.onclick()
tick()
assert(!ui.inspection.hidden)
for(let i=0;i<36&&!read('scare');i++)tick()
assert(ui.inspection.hidden&&ui.shroud.hidden,'capture must clear the search overlay')

approach()
read('sealCount=1;ghost.visible=true;ghostPos.set(0,0,15);remember("search");hunt.x=0;hunt.z=13')
press('KeyF')
assert(read('cover.spot&&!cover.noticed'))
for(let i=0;i<330;i++)tick()
assert(read('cover.spot&&!scare&&!ghost.visible'),'unseen hiding should break pursuit')
console.log('Paused search, capture overlay and unseen concealment passed')

// Story interactions use a separate key. No accidental tool use, dropped
// progress or pursuit ticks while reading, even after pointer lock is lost.
read('reset();mode="playing";bag[0]=1;effects[WIND]=11')
document.pointerLockElement=canvas
document.onpointerlockchange()
press('KeyJ')
assert.equal(read('mode'),'reading')
assert(!ui.folio.hidden)
assert.equal(document.pointerLockElement,null)
mainPasses=reflections=0
const bookClock=read('time')
for(let i=0;i<90;i++)tick()
assert.equal(read('time'),bookClock)
assert.equal(read('effects[WIND]'),11)
assert.equal(mainPasses+reflections,0)
press('Escape')
assert.equal(read('mode'),'playing')
function examine(x,z){
  camera.position.set(x,1.7,z)
  assert(open(x,z),'blocked story approach '+x+','+z)
  press('KeyQ')
  assert.equal(read('mode'),'reading')
}
// Map labels, shrine steps and the actual bell should all be usable.
for(const [x,z,key] of [[60,-5,'bell'],[52,-7,'bell'],[-52,-7,'grave'],[-44,9,'grave'],[4,-60,'temple'],[32,-50,'well']]){
  camera.position.set(x,1.7,z)
  assert.equal(read('storyProximity()?.key'),key,'investigate '+key+' at '+x+','+z)
}
camera.position.set(0,1.7,32)
tick()
press('KeyP')
ui.go.onclick()
tick()
assert(read('letters[0].mark.visible'),'an unread clue survives pause at rest')
read("updateHud(null,null,'回頭看她！',0)")
assert.match(ui.hint.textContent,/回頭看她！/)
assert.match(ui.hint.textContent,/水燈/)
assert.equal(read('new Set(Array.from({length:512},(_,i)=>litBoard(i))).size'),512)
assert(read('lightPatterns.every(m=>litBoard(m)!==511)'))
examine(52,2)
press('Digit1')
assert(!read('tale.bell'))
assert.equal(read('bag[MIRROR]'),1)
press('Escape')
examine(0,32)
assert(read('tale.bridge'))
const lanterns=Array.from(read('tale.order'))
assert.equal(new Set(lanterns).size,3)
press('KeyQ')
examine(52,2)
for(let i=0;i<4;i++)press('Digit1')
assert(!read('tale.bell'))
assert.equal(read('tale.notes.length'),0)
for(const n of [lanterns[2],lanterns[1],lanterns[0],lanterns[1]])press('Digit'+(n+1))
assert(read('tale.bell&&!tale.name'))
assert.equal(read('bag[MIRROR]'),1)
press('Escape')
assert(read('ghost.visible&&!sealCount'),'ringing the bell should awaken a seal-free pursuit')
read('bag[BELL]=1')
press('Digit2')
assert(read('effects[BELL]>7'))
examine(30,-47)
const initialBoard=read('tale.board')
press('Digit5')
assert.notEqual(read('tale.board'),initialBoard)
press('Escape')
examine(30,-47)
assert.equal(read('tale.board'),initialBoard^read('crosses[4]'))
press('KeyR')
assert.equal(read('tale.board'),initialBoard)
press('KeyH')
assert(read('tale.hint>=0'))
for(let i=0;i<9&&!read('tale.name');i++){
  press('KeyH')
  press('Digit'+(read('tale.hint')+1))
}
assert(read('tale.name&&!ghost.visible'))
press('Escape')
examine(0,-54)
press('Digit2')
assert.equal(read('tale.choice'),null,'final rite needs the witness and all seals')
press('Digit1')
assert.equal(read('tale.choice'),1)
press('Escape')
assert.equal(read('mode'),'playing','the player can leave before committing')
examine(-52,2)
assert(read('tale.witness'))
press('Escape')
read('sealCount=3')
camera.position.set(0,1.7,57)
tick()
assert.equal(read('mode'),'playing','a story run must not end by crossing the gate')
examine(0,-54)
press('Digit2');press('Enter')
assert.equal(read('mode'),'menu')
assert.equal(ui.title.textContent,'渡歸')
assert(read('waterLine(playerPos.z)'))
ui.go.onclick()
assert(read('playerPos.z===START'))
assert(read('!tale.bridge&&!tale.bell&&!tale.name&&!tale.witness&&!sealCount'))
read('tale.name=tale.bell=tale.bridge=true')
examine(0,-54)
press('Digit1');press('Enter')
assert.equal(ui.title.textContent,'代守')
assert(read('playerPos.x>45'))
ui.go.onclick()
read('tale.bridge=true;sealCount=3')
examine(0,57)
press('Digit1');press('Enter')
assert.equal(ui.title.textContent,'生還')
assert(read('endingsSeen===7'))
console.log('Paused journal, both riddles, optional testimony and three endings passed')
