// Cache the persistent HUD nodes and only change what the player sees.
const hudSlots=toolsInfo.map((_,i)=>({
  slot:$('slot'+i),count:$('count'+i),timer:$('timer'+i)
}))
const mapPins=seals.map((_,i)=>$('mark'+i))
function setText(node,value){
  if(node.textContent!==value)node.textContent=value
}
let noticeTime=0
function note(text){
  $('notice').textContent=text
  noticeTime=2.45
}
function clearNotice(){
  noticeTime=0
  setText($('notice'),'')
}
function updatePack(){
  for(let i=0;i<hudSlots.length;i++){
    const {slot,count,timer}=hudSlots[i]
    const remaining=Math.ceil(effects[i])
    const opacity=bag[i]||remaining?'1':'0.58'
    if(slot.style.opacity!==opacity)slot.style.opacity=opacity
    setText(count,'×'+bag[i])
    setText(timer,remaining?remaining+'s':'')
  }
  if($('pack').hidden)$('pack').hidden=false
}
function mapState(){
  const sway=sin(step*.5),lift=sin(time*1.72)*.38+cos(step)*.28
  $('map').style.transform='translate('+sway*.44+'%,'+(-50+lift)+'%) skewX(-1.2deg) rotate('+(1.75+sway*.38)+'deg)'
  $('you').style.transform='translate('+playerPos.x+'px,'+playerPos.z+'px) rotate('+(-yaw)+'rad)'
  seals.forEach((a,i)=>{
    const marker=mapPins[i]
    const shown=a.visible&&effects[MIRROR]>0
    const opacity=shown?'1':'0'
    if(marker.style.opacity!==opacity)marker.style.opacity=opacity
    if(shown){
      const position='translate('+a.position.x+'px, '+a.position.z+'px)'
      if(marker.style.transform!==position)marker.style.transform=position
    }else if(marker.style.transform)marker.style.transform=''
  })
  const legend=effects[MIRROR]>0?'▲ 目前位置　◆ 剩餘封印　'+Math.ceil(effects[MIRROR])+' 秒':'▲ 目前位置'
  setText($('legend'),legend)
}

// Point at the door on the walkable side of the nearest cabinet.
function cabinetGuide(){
  let distance=Infinity,angle=0
  for(const spot of shelters){
    const x=spot.x+spot.nx*1.6-playerPos.x,z=spot.z+spot.nz*1.6-playerPos.z
    const d=x*x+z*z
    if(d>=distance)continue
    distance=d;angle=yaw-Math.atan2(-x,-z)
  }
  const arrow='↑↗→↘↓↙←↖'[(Math.round(angle*4/PI)+8)%8]
  return '木櫃　'+arrow+' '+Math.ceil(Math.sqrt(distance))+' 公尺'
}

function updateHud(near,item,threat,dt){
  if(noticeTime>0){
    noticeTime-=dt
    if(noticeTime<=0)clearNotice()
  }
  updateSurvivalHud()
  updatePack()
  const hud='封印　'+sealCount+' / 3'+(sealCount===3?'\n'+sealsDoneHint():'')
  setText($('hud'),effects[BELL]>0&&!cover.spot?hud+'\n'+cabinetGuide():hud)
  if(cover.spot){
    setText($('controls'),'F 離開木櫃　 空白鍵 屏息　 P 暫停')
    setText($('hint'),hiddenHint())
    return
  }
  setText($('controls'),(locked?'':'移動滑鼠環視，點一下鎖定視角　　 ')+'F 躲進木櫃　 M 地圖　 J 手記　 P 暫停')
  let prompt=near?'[ E ]　取回封印':''
  if(!prompt&&item?.visible){
    const info=toolsInfo[item.userData.kind]
    prompt='[ E ]　拾取'+info.name+'　·　'+info.effect
  }
  if(!cover.cooldown&&nearestShelter()){
    const hide='[ F ]　躲進木櫃'
    prompt+=(prompt?'　　 ':'')+hide
  }
  const site=storyProximity()
  if(site)prompt+=(prompt?'　　':'')+'[ Q ]　'+(site.key==='gate'?'選擇下山':'調查'+site.object)
  setText($('hint'),prompt&&threat?threat+'\n'+prompt:prompt||threat)
  if(!$('map').hidden)mapState()
}

const gauge=$('stamina'),fill=$('reserve'),gaugeLabel=$('breathing')
const checkMeter=$('inspection'),checkFill=$('checkFill')
function updateSurvivalHud(){
  const hidden=lungs.energy>=100&&!cover.spot&&!haunted()
  if(gauge.hidden!==hidden)gauge.hidden=hidden
  if(!hidden){
    const low=lungs.exhausted||lungs.energy<=endurance.restart
    const color=low?'#ff8673':cover.checking?'#b8e6ee':'#f1cf91'
    if(gauge.style.getPropertyValue?.('--flow')!==color)gauge.style.setProperty('--flow',color)
    setText(gaugeLabel,cover.checking&&keys.Space&&lungs.energy>0?'屏息':lungs.exhausted?'力竭':'體力')
    const scale='scaleX('+(Math.ceil(lungs.energy)/100)+')'
    if(fill.style.transform!==scale)fill.style.transform=scale
  }
  if(checkMeter.hidden!==!cover.checking)checkMeter.hidden=!cover.checking
  if(cover.checking){
    const scale='scaleX('+clamp(cover.elapsed/inspection.duration,0,1).toFixed(2)+')'
    if(checkFill.style.transform!==scale)checkFill.style.transform=scale
    const alert=keys.Space&&lungs.energy>0?'#b8e6ee':'#ff7865'
    if(checkMeter.style.getPropertyValue?.('--check')!==alert)checkMeter.style.setProperty('--check',alert)
  }
}
