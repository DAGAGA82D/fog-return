// Traverse only the 5 m cells touched by this segment. Collision cylinders
// are indexed in every cell they overlap, including across cell boundaries.
function clearPath(x,z,a,b){
  if(abs(a)>X_LIMIT||abs(b)>Z_LIMIT)return false
  const dx=a-x,dz=b-z,length2=dx*dx+dz*dz
  let i=Math.floor(x/5),j=Math.floor(z/5)
  const endI=Math.floor(a/5),endJ=Math.floor(b/5)
  const sx=Math.sign(dx),sz=Math.sign(dz)
  let tx=dx?((i+(dx>0))*5-x)/dx:Infinity,tz=dz?((j+(dz>0))*5-z)/dz:Infinity
  for(;;){
    const obstacles=cells.get(i*100+j)
    if(obstacles)for(const c of obstacles){
      const u=c[0]-x,v=c[1]-z
      const f=length2?clamp((u*dx+v*dz)/length2,0,1):0
      if((u-f*dx)**2+(v-f*dz)**2<c[2])return false
    }
    if(i===endI&&j===endJ)return true
    if(j===endJ||i!==endI&&tx<tz){i+=sx;tx+=5/abs(dx)}
    else{j+=sz;tz+=5/abs(dz)}
  }
}

// A bounded local flood finds a corner from which the target can be reached.
// Retain the route until the target changes. No scene raycasts or grid rebuilds.
const detour=(()=>{
  const width=X_LIMIT*2+1,size=width*(2*Z_LIMIT+1)
  const parent=new Int32Array(size),queue=new Int32Array(1604)
  const offsets=[1,-1,width,-width]
  const px=i=>i%width-X_LIMIT,pz=i=>Math.floor(i/width)-Z_LIMIT
  const route=[]
  let goalX,goalZ,delay=0
  function plan(x,z,a,b){
    route.length=0;goalX=a;goalZ=b;delay=.45
    let count=0,best=-1,score=Infinity,connected=false
    for(let i=Math.floor(x);i<=Math.ceil(x);i++)for(let j=Math.floor(z);j<=Math.ceil(z);j++){
      if(!clearPath(x,z,i,j))continue
      const start=(j+Z_LIMIT)*width+i+X_LIMIT
      queue[count++]=start;parent[start]=-1
    }
    for(let k=0;k<count&&k<400;k++){
      const id=queue[k],u=px(id),v=pz(id),d=(u-a)**2+(v-b)**2
      if(d<score){score=d;best=id}
      if(clearPath(u,v,a,b)){best=id;connected=true;break}
      for(const delta of offsets){
        const n=id+delta
        if(n<0||n>=size||parent[n]||abs(px(n)-u)>1||!clearPath(u,v,px(n),pz(n)))continue
        parent[n]=id+1;queue[count++]=n
      }
    }
    while(best>=0){route.push(best);best=parent[best]-1}
    for(let i=0;i<count;i++)parent[queue[i]]=0
    return connected
  }
  function move(a,b,speed,dt){
    const x=ghostPos.x,z=ghostPos.z
    delay-=dt
    if(!clearPath(x,z,a,b)){
      if(delay<=0&&(!route.length||(goalX-a)**2+(goalZ-b)**2>2.25))plan(x,z,a,b)
      while(route.length>1&&clearPath(x,z,px(route.at(-2)),pz(route.at(-2))))route.pop()
      if(!route.length)return 0
      const point=route.at(-1)
      a=px(point);b=pz(point)
      if((a-x)**2+(b-z)**2<=(speed*dt)**2)route.pop()
    }else route.length=0
    const d=hypot(a-x,b-z)
    if(!d)return 0
    const length=Math.min(speed*dt,d)
    ghostPos.x+=(a-x)*length/d;ghostPos.z+=(b-z)*length/d
    return length
  }
  return {move,plan,clear(){route.length=delay=0}}
})()

const hunt={flashRolled:false,state:'dormant',pursuing:false,wait:0,x:0,z:0,age:0,stride:0,breath:0}
const surge={warning:0,sprint:0,cooldown:0}
function cancelRush(){
  surge.warning=surge.sprint=0
}
function updateRush(dt,d,visible){
  surge.cooldown=Math.max(0,surge.cooldown-dt)
  if(!visible)return cancelRush()
  if(surge.sprint){
    surge.sprint=Math.max(0,surge.sprint-dt)
  }else if(surge.warning){
    surge.warning=Math.max(0,surge.warning-dt)
    if(!surge.warning){
      surge.sprint=rush.duration
      field?.spirit('breath',.74,1.25)
    }
  }else if(!surge.cooldown&&d>=rush.min&&d<=rush.max){
    surge.warning=rush.warning
    surge.cooldown=rush.cooldown+Math.random()*5
    field?.spirit('whisper',.86,.68)
    hunt.breath=4
  }
}
function resetHunt(){
  cancelRush()
  surge.cooldown=0
  detour.clear();resetMotion()
  hunt.flashRolled=false
  hunt.state='dormant'
  hunt.pursuing=false
  hunt.wait=hunt.age=hunt.stride=hunt.breath=0
}
function remember(state){
  hunt.x=playerPos.x;hunt.z=playerPos.z;hunt.age=0;hunt.state=state
}
function scheduleHaunt([min,max]=pursuit.returnDelay){
  resetHunt()
  ghost.visible=false
  hunt.state='absent'
  hunt.wait=min+Math.random()*(max-min)
}
function awaken(){
  // Sample the full circle, then sweep by the golden angle so a blocked
  // first choice still gives both sides of a narrow path a chance.
  const start=yaw+Math.random()*TAU,alternatives=[]
  function appear(x,z){
    clearOmen()
    omen.wait=Math.max(omen.wait,5)
    hunt.state='roam'
    hunt.x=x;hunt.z=z
    ghostPos.set(x,groundY(x,z),z)
    ghost.rotation.set(0,Math.atan2(playerPos.x-x,playerPos.z-z),0)
    ghost.visible=true
    pose(time,hypot(playerPos.x-x,playerPos.z-z))
  }
  for(let i=0;i<48;i++){
    const angle=start+i*PI*(3-Math.sqrt(5))
    const r=pursuit.spawnMin+Math.random()*(pursuit.spawnMax-pursuit.spawnMin)
    const x=playerPos.x+sin(angle)*r,z=playerPos.z+cos(angle)*r
    if(!free(x,z))continue
    if(clearPath(x,z,playerPos.x,playerPos.z))return appear(x,z)
    if(alternatives.length<8)alternatives.push([x,z])
  }
  for(const [x,z] of alternatives){
    if(detour.plan(x,z,playerPos.x,playerPos.z))return appear(x,z)
  }
  scheduleHaunt()
}
const ghostSeesPlayer=()=>clearPath(ghostPos.x,ghostPos.z,playerPos.x,playerPos.z)
// The red edge on screen grows as she closes in. Every reset clears it here.
function clearDanger(){$('veil').style.removeProperty('--danger')}
// Walls block contact. Neither looking at her nor ringing the bell does.
function caughtOutside(){
  return ghost.visible&&!cover.spot&&
    (ghostPos.x-playerPos.x)**2+(ghostPos.z-playerPos.z)**2<=pursuit.captureDistance**2&&
    ghostSeesPlayer()
}
// Player forward is -Z, the model faces +Z. Test both sight cones and
// the height of her eyes, so turning away or staring at the ground works
// before contact. Once locked on, looking away cannot end the pursuit.
function meetsGaze(dx,dz,d){
  if(!d||d>pursuit.gazeRange)return false
  const dy=ghostPos.y+1.735-playerPos.y
  const facing=(-dx*sin(yaw)-dz*cos(yaw))*cos(pitch)+dy*sin(pitch)
  const direction=ghost.rotation.y+apparition.bone.Head.rotation.y
  return facing>=hypot(d,dy)*pursuit.playerGaze&&
    -dx*sin(direction)-dz*cos(direction)>=d*pursuit.ghostGaze
}
function investigate(dt,d,visible){
  // Breaking line of sight interrupts a sprint, but not the hunt.
  if(hunt.pursuing)remember(visible?(d<14?'chase':'stalk'):'search')
  else if((hunt.age+=dt)>12){
    scheduleHaunt()
    return 0
  }
  if(hunt.state==='roam'){
    if(hypot(ghostPos.x-hunt.x,ghostPos.z-hunt.z)<.4){
      if(visible&&d<6)return 0
      const angle=Math.random()*TAU
      for(let i=0;i<8;i++){
        const x=ghostPos.x+sin(angle+i)*4,z=ghostPos.z+cos(angle+i)*4
        if(hypot(playerPos.x-x,playerPos.z-z)>5&&clearPath(ghostPos.x,ghostPos.z,x,z)){
          hunt.x=x;hunt.z=z;break
        }
      }
    }
    return detour.move(hunt.x,hunt.z,.75,dt)
  }
  if(hunt.state==='search'&&hypot(ghostPos.x-hunt.x,ghostPos.z-hunt.z)<.4){
    hunt.state='patrol'
    const angle=Math.random()*TAU
    for(let i=0;i<8;i++){
      const x=ghostPos.x+sin(angle+i)*7,z=ghostPos.z+cos(angle+i)*7
      if(free(x,z)){hunt.x=x;hunt.z=z;break}
    }
  }
  if(surge.sprint)return detour.move(hunt.x,hunt.z,rush.speed,dt)
  // She chases at least at the one-seal pace, a little slower while stalking from afar.
  const chaseSpeed=pursuitSpeed(d,Math.max(1,sealCount))
  const speed=hunt.state==='patrol'?1.25:hunt.state==='stalk'?chaseSpeed*.85:chaseSpeed
  return detour.move(hunt.x,hunt.z,speed,dt)
}
function chase(dt){
  if(!haunted())return ''
  const inspecting=inspectCover(dt)
  if(scare)return ''
  if(hunt.state==='dormant')scheduleHaunt(pursuit.firstDelay)
  if(hunt.state==='absent'){
    if(!cover.spot&&(hunt.wait-=dt)<=0)awaken()
    return ''
  }
  const dx=ghostPos.x-playerPos.x,dz=ghostPos.z-playerPos.z,d=hypot(dx,dz)
  const visible=!cover.spot&&ghostSeesPlayer()
  if(caughtOutside()){startCapture();return ''}
  if(!hunt.pursuing&&visible&&meetsGaze(dx,dz,d)){
    hunt.pursuing=true
    beat=1
    clearOmen()
    note('你和她對上眼了！快躲進木櫃！')
  }
  updateRush(dt,d,visible&&hunt.pursuing)
  const fromX=ghostPos.x,fromZ=ghostPos.z
  const travel=inspecting?0:investigate(dt,d,visible)
  hunt.stride+=travel
  if(caughtOutside()){startCapture();return ''}
  if(!ghost.visible){clearDanger();return ''}
  // When she loses the player, turn with the route rather than staring
  // through cover. Interpolate the shortest arc across the angle boundary.
  if(visible||inspecting)ghost.rotation.set(0,Math.atan2(-dx,-dz),0)
  else if(travel>0){
    const heading=Math.atan2(ghostPos.x-fromX,ghostPos.z-fromZ)-ghost.rotation.y
    ghost.rotation.y+=Math.atan2(sin(heading),cos(heading))*(1-Math.exp(-dt*9))
  }
  ghostPos.y=groundY(ghostPos.x,ghostPos.z)+.018*sin(time*2)
  if(!hunt.flashRolled&&!cover.spot&&hypot(ghostPos.x-playerPos.x,ghostPos.z-playerPos.z)<=pursuit.flashDistance&&
     ghostSeesPlayer())tryFaceFlash()
  pose(time,d,dt,travel)
  ghostSounds(dt,d,visible)
  if(d<9)$('veil').style.setProperty('--danger','rgba(170,0,0,'+((1-d/9)*(visible?1:.35))+')')
  else clearDanger()
  if(!hunt.pursuing)return visible&&d<14?'別和她對上眼。':''
  if(surge.warning)return '她要撲過來了！快找木櫃！'
  if(surge.sprint)return '她衝過來了！靠近木櫃按 F 躲藏！'
  if(d>=13)return '她還在追你，找木櫃躲起來。'
  return visible?'她在靠近，快躲進木櫃！':'她還在追你，快找木櫃！'
}

function tryFaceFlash(){
  // A miss also consumes this encounter's roll, including on contact.
  if(hunt.flashRolled)return
  hunt.flashRolled=true
  if(Math.random()<pursuit.flashChance)flashFace()
}
function startCapture(){
  cancelRush()
  hunt.pursuing=false
  field?.stopHeartbeat()
  $('stamina').hidden=true
  tryFaceFlash()
  scare=.001
  clearNotice()
  $('pack').hidden=true
  clearBurst()
  clearOmen()
  $('map').hidden=true
  $('hud').textContent=$('controls').textContent=$('hint').textContent=''
}
