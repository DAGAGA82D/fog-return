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

const hunt={state:'dormant',x:0,z:0,age:0,contact:0,stride:0,breath:0}
function resetHunt(){
  detour.clear();resetMotion()
  hunt.state='dormant'
  hunt.age=hunt.contact=hunt.stride=hunt.breath=0
}
function remember(state){
  hunt.x=playerPos.x;hunt.z=playerPos.z;hunt.age=0;hunt.state=state
}
function awaken(){
  // Prefer a clear approach. Keep a few alternatives for enclosed shrines,
  // testing their actual routes only if every direct approach is blocked.
  const alternatives=[]
  resetHunt()
  function appear(x,z){
    remember('search')
    ghostPos.set(x,groundY(x,z),z);ghost.visible=true
  }
  for(let r=pursuit.spawnDistance;r>=9;r-=3)for(let i=0;i<29;i++){
    const angle=yaw+(i%2?1:-1)*Math.ceil(i/2)*.11
    const x=playerPos.x+sin(angle)*r,z=playerPos.z+cos(angle)*r
    if(!free(x,z))continue
    if(clearPath(x,z,playerPos.x,playerPos.z))return appear(x,z)
    if(i%4===0)alternatives.push([x,z])
  }
  for(const [x,z] of alternatives){
    if(detour.plan(x,z,playerPos.x,playerPos.z))return appear(x,z)
  }
  hunt.state='absent';hunt.age=0;ghost.visible=false
}
function hearStep(running){
  if(!haunted()||effects[BELL]>0||hunt.state==='absent')return
  const range=running?24:8
  if((playerPos.x-ghostPos.x)**2+(playerPos.z-ghostPos.z)**2<=range*range)remember('search')
}
function investigate(dt,d,visible){
  hunt.age+=dt
  if(visible&&d<30)remember(d<14?'chase':'stalk')
  else if(hunt.state==='chase'||hunt.state==='stalk')hunt.state='search'
  if(hunt.age>12){
    ghost.visible=false;hunt.state='absent';hunt.age=hunt.contact=0
    return 0
  }
  if(hunt.state==='search'&&hypot(ghostPos.x-hunt.x,ghostPos.z-hunt.z)<.4){
    hunt.state='patrol'
    const angle=Math.random()*TAU
    for(let i=0;i<8;i++){
      const x=ghostPos.x+sin(angle+i)*7,z=ghostPos.z+cos(angle+i)*7
      if(free(x,z)){hunt.x=x;hunt.z=z;break}
    }
  }
  if(visible&&d<.75)return 0
  const speed=hunt.state==='patrol'?1.25:hunt.state==='stalk'?pursuitSpeed(d,Math.max(1,sealCount))*.85:pursuitSpeed(d,Math.max(1,sealCount))
  return detour.move(hunt.x,hunt.z,speed,dt)
}
function chase(dt){
  if(!haunted())return ''
  const inspecting=inspectCover(dt)
  if(scare)return ''
  if(effects[BELL]>0){
    hunt.contact=0
    $('veil').style.removeProperty('--danger')
    return '鈴聲未歇，她無法靠近。'
  }
  if(hunt.state==='absent'){
    if(!cover.spot&&(hunt.age+=dt)>4)awaken()
    return ''
  }
  if(hunt.state==='dormant'){remember('search');ghost.visible=true}
  const dx=ghostPos.x-playerPos.x,dz=ghostPos.z-playerPos.z,d=hypot(dx,dz)
  const visible=!cover.spot&&clearPath(ghostPos.x,ghostPos.z,playerPos.x,playerPos.z)
  const seen=visible&&(-dx*sin(yaw)-dz*cos(yaw))>d*pursuit.stopDot&&abs(pitch)<pursuit.stopPitch
  const fromX=ghostPos.x,fromZ=ghostPos.z
  let travel=0
  if(inspecting)ghost.rotation.set(0,Math.atan2(-dx,-dz),0)
  else if(seen)remember('watched')
  else{
    if(hunt.state==='watched')hunt.state='search'
    travel=investigate(dt,d,visible)
    hunt.stride+=travel
  }
  if(!ghost.visible){$('veil').style.removeProperty('--danger');return ''}
  // When she loses the player, turn with the route rather than staring
  // through cover. Interpolate the shortest arc across the angle boundary.
  if(visible)ghost.rotation.set(0,Math.atan2(-dx,-dz),0)
  else if(travel>0){
    const heading=Math.atan2(ghostPos.x-fromX,ghostPos.z-fromZ)-ghost.rotation.y
    ghost.rotation.y+=Math.atan2(sin(heading),cos(heading))*(1-Math.exp(-dt*9))
  }
  ghostPos.y=groundY(ghostPos.x,ghostPos.z)+.018*sin(time*2)
  pose(time,d,seen,false,dt,travel)
  ghostSounds(dt,d,visible,seen)
  if(d<9)$('veil').style.setProperty('--danger','rgba(170,0,0,'+((1-d/9)*(visible?1:.35))+')')
  else $('veil').style.removeProperty('--danger')
  hunt.contact=!seen&&visible&&d<pursuit.captureDistance?hunt.contact+dt:0
  if(hunt.contact>=.24){
    startCapture()
  }
  if(d>=13)return ''
  if(seen)return '她停下了。'
  return visible?'她在靠近。回頭看她！':'她在附近搜尋。放輕腳步。'
}

function startCapture(){
  $('stamina').hidden=true
  sound(684,.84,.122,54);sound(89,.98,.165,33)
  scare=.001
  clearNotice()
  $('pack').hidden=true
  clearBurst()
  clearOmen()
  $('map').hidden=true
  $('hud').textContent=$('controls').textContent=$('hint').textContent=''
}
