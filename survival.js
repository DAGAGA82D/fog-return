const lungs={energy:100,delay:0,exhausted:false,pant:0}
const cover={spot:null,exit:new T.Vector3(),cooldown:0,checking:false,noise:0,elapsed:0,noticed:false,safe:false}
function resetSurvival(){
  lungs.energy=100;lungs.delay=lungs.pant=0;lungs.exhausted=false
  cover.spot=null;cover.cooldown=cover.noise=cover.elapsed=0
  cover.checking=cover.safe=cover.noticed=false
  $('inspection').hidden=$('stamina').hidden=$('shroud').hidden=true
}
function breathe(dt,cost,moving=false){
  if(cost>0){
    lungs.energy=Math.max(0,lungs.energy-cost*dt)
    lungs.delay=endurance.delay
    if(!lungs.energy)lungs.exhausted=true
  }else if(lungs.delay>0)lungs.delay=Math.max(0,lungs.delay-dt)
  else if(!cover.checking){
    lungs.energy=Math.min(100,lungs.energy+dt*(moving?endurance.walk:endurance.rest))
    if(lungs.energy>=endurance.restart)lungs.exhausted=false
  }
  lungs.pant-=dt
  if(lungs.exhausted&&lungs.pant<=0&&!cover.spot){
    field?.gasp()
    lungs.pant=.84
  }
}

function toggleCover(){
  if(cover.spot){
    playerPos.copy(cover.exit)
    cover.spot=null;cover.cooldown=1.25
    cover.checking=cover.noticed=false
    $('inspection').hidden=$('shroud').hidden=true
    clearNotice()
    sound(105,.19,.055,55)
    return
  }
  const spot=nearestShelter()
  if(!spot||cover.cooldown>0)return
  const d2=(ghostPos.x-playerPos.x)**2+(ghostPos.z-playerPos.z)**2
  const noticed=ghost.visible&&effects[BELL]<=0&&d2<inspection.range**2&&
    clearPath(ghostPos.x,ghostPos.z,playerPos.x,playerPos.z)
  if(noticed&&d2<pursuit.captureDistance**2)return note('她已經伸手了，快回頭！')
  cover.spot=spot;cover.exit.copy(playerPos)
  cover.noticed=noticed;cover.checking=cover.safe=false
  cover.noise=cover.elapsed=0
  hunt.contact=0
  if(noticed){detour.clear();remember('search')}
  clearNotice();clearOmen()
  $('map').hidden=true;$('shroud').hidden=false
  playerPos.set(spot.x,1.225,spot.z)
  yaw=spot.yaw;pitch=0
  sound(128,.29,.086,44)
}
function leaveSearch(){
  cover.safe=true;cover.checking=cover.noticed=false
  hunt.state='patrol';hunt.age=6;hunt.contact=0
  detour.clear()
  // Move along an open stretch of the road, away from the cabinet.
  const s=cover.spot
  for(const sign of [1,-1]){
    const x=cover.exit.x+sign*s.nz*8,z=cover.exit.z-sign*s.nx*8
    if(!clearPath(ghostPos.x,ghostPos.z,x,z))continue
    hunt.x=x;hunt.z=z
    return
  }
  hunt.x=cover.exit.x;hunt.z=cover.exit.z
}
function inspectCover(dt){
  if(!cover.spot||cover.safe||!ghost.visible)return false
  if(effects[BELL]>0){
    if(cover.checking||cover.noticed)leaveSearch()
    return false
  }
  if(!cover.checking){
    const dx=ghostPos.x-cover.exit.x,dz=ghostPos.z-cover.exit.z
    const near=dx*dx+dz*dz<(cover.noticed?1.15:1.7)**2
    if(!near||!clearPath(ghostPos.x,ghostPos.z,cover.exit.x,cover.exit.z))return false
    cover.checking=true
    hunt.state='inspect'
    sound(109,.43,.14,48)
    field?.spirit('wood',.32,.54)
  }
  const before=cover.elapsed
  cover.elapsed+=dt
  if(before<.74&&cover.elapsed>=.74)field?.spirit('wood',.21,.7)
  if(before<1.21&&cover.elapsed>=1.21)field?.spirit('whisper',.3,1.24)
  if(!keys.Space||lungs.energy<=0)cover.noise+=dt
  if(cover.noise>=inspection.noiseLimit){
    // Return to the free entrance before the close-up so the cabinet
    // never clips through the attack camera.
    toggleCover()
    yaw=Math.atan2(playerPos.x-ghostPos.x,playerPos.z-ghostPos.z)
    startCapture()
  }else if(cover.elapsed>=inspection.duration)leaveSearch()
  return true
}
function hiddenHint(){
  if(effects[BELL]>0)return '鎮魂鈴仍在響　[ F ] 離開'
  if(cover.checking){
    if(!lungs.energy)return '體力耗盡！　[ F ] 逃離　或　[ 2 ] 鎮魂鈴'
    return keys.Space?'繼續屏息，等她離開…':'她在櫃外！　按住空白鍵屏息'
  }
  if(!ghost.visible)return '外面很安靜　[ F ] 離開木櫃'
  if(cover.safe)return '她還沒走遠，再等等　[ F ] 離開'
  if(cover.noticed)return '她看見你了，準備按住空白鍵屏息　[ F ] 離開'
  return '她還在找你　[ F ] 離開木櫃'
}
