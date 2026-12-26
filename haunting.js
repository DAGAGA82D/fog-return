const apparition=makeGhost(),ghost=apparition.root
S.add(ghost)
const bounce=new T.PointLight(0xffdac1,.15,1.2)
apparition.root.add(bounce);bounce.position.set(-.193,1.76,.55)
let scare=0
const motion={phase:0,speed:0,windup:0,reach:0,hair:0,tilt:0,far:false}
function resetMotion(){
  motion.phase=motion.speed=motion.windup=motion.reach=motion.hair=motion.tilt=0
}
// Let the nearest warm light rake across her face without a second point
// light. Work in the yaw frame of the existing lantern bounce.
const maskCool=new T.Color(0xb7d6fa),maskWarm=new T.Color(0xff9d62)
function maskLight(dt){
  let warmth=0,side=0
  for(const light of common.lights.value){
    const x=light.x-ghostPos.x,z=light.z-ghostPos.z
    const weight=light.w/(4+x*x+z*z)
    warmth+=weight
    side+=weight*clamp((x*cos(ghost.rotation.y)-z*sin(ghost.rotation.y))*.56,-1,1)
  }
  const f=1-Math.exp(-dt*7)
  warmth=clamp(warmth,0,1)
  bounce.color.copy(maskCool).lerp(maskWarm,warmth)
  bounce.position.x+=(-.16+clamp(side,-.42,.42)-bounce.position.x)*f
  bounce.intensity+=((.23+.18*warmth)-bounce.intensity)*f
}
function pose(t,d,dt=1/60,travel=0){
  maskLight(dt)
  // Hysteresis prevents switching hair and face meshes back and forth.
  const m=motion,far=d>(m.far?9:11)
  if(far!==m.far){
    apparition.body.geometry=far?apparition.far:apparition.near
    m.far=far
  }
  const blend=1-Math.exp(-dt*9)
  m.speed+=(clamp(travel/Math.max(dt,.001)/3.3,0,1.3)-m.speed)*blend
  m.windup+=((surge.warning>0?1:0)-m.windup)*blend
  m.reach+=(clamp((7.8-d)/5.8,0,1)-m.reach)*blend
  m.phase+=travel*PI/1.24
  const gait=sin(m.phase)*m.speed,breath=sin(t*1.97+.37*sin(t*.6))
  const seeking=hunt.state==='patrol'||hunt.state==='search'
  const twitch=Math.max(0,sin(t*3.33+1.85*sin(t*.81)))**28
  // Lean closer to the gap, then withdraw. This shifts the upper body
  // only, leaving the AI and collision position on the road.
  const scrutiny=cover.checking?sin(PI*clamp(cover.elapsed/inspection.duration,0,1)):0
  const recoil=m.windup*(1-m.windup)*4
  const b=apparition.bone,spine=b.Spine,head=b.Head
  b.Hips.position.y=(1520-630)/800+.009*breath+.014*m.speed*cos(m.phase*2)-.018*recoil
  spine.rotation.set(.14*m.speed-.086*recoil+.014*breath+.39*scrutiny,
    .11*gait+.12*seeking*sin(t*1.4),-.05*gait-.046*m.windup)
  spine.position.y=(630-528)/800-.105*scrutiny
  b.Skirt.rotation.set(.075*m.speed,.048*sin(t*2.31)-.09*gait,.033*gait)
  b.Hem.rotation.set(.035*m.speed+.026*breath,.046*sin(t*2.31-.7),.027*sin(m.phase-.6)*m.speed)
  m.tilt+=((-.184+.56*m.windup+.082*gait)-m.tilt)*(1-Math.exp(-dt*16))
  head.rotation.z=m.tilt+.39*scrutiny+.095*twitch+.028*sin(t*3.2)
  head.rotation.x=.15*(1-m.reach)-.132*m.speed+.044*breath-.14*recoil-.17*scrutiny
  head.rotation.y=.19*scrutiny*sin(cover.elapsed*3)+.063*sin(t*2.5)+.083*twitch-.108*gait+(seeking?.31*sin(t*1.69):0)
  m.hair+=(head.rotation.z-m.hair)*(1-Math.exp(-dt*5))
  // Long hair lags the head turn and trails behind the shoulders.
  b.Hair.rotation.set(-head.rotation.x+.11*m.speed,-head.rotation.y*.83,-m.hair*.91)
  b.Ends.rotation.set(.043*sin(t*2.1)+.08*m.speed,.083*gait,.064*sin(t*2.4)-.12*gait)
  for(const side of [-1,1]){
    const lag=side*sin(t*2.47+.51),reach=m.reach
    b['Fringe'+side].rotation.set(-head.rotation.x-.065+.036*lag,-head.rotation.y*.7,-m.hair*.82+.053*lag)
    b['Arm'+side].rotation.set(-.06-reach*1.05-side*gait*.31-.09*lag,
      -side*(.08+.15*reach),side*(-.27+.04*breath+.17*reach))
    b['Elbow'+side].rotation.set(-.17-.11*lag-.19*m.windup-.32*reach-.13*side*gait,0,-side*.06)
    b['Hand'+side].rotation.set(.15*lag-.2*reach,side*(.22+.15*breath),side*.09*reach)
    for(let j=0;j<5;j++){
      const curl=.12+.17*reach+.095*sin(t*2.5+j*.7+side)+.13*twitch
      b['Digit'+j+'_'+side].rotation.set(curl,0,side*(2-j)*(.026+.036*reach))
    }
  }
}
// One still per encounter. Wall time keeps the flash short even on slow GPUs.
let faceTimer
function hideFace(){
  clearTimeout(faceTimer)
  $('faceFlash').hidden=true
}
function flashFace(){
  $('faceFlash').hidden=false
  faceTimer=setTimeout(hideFace,300)
  sfx('scare',.95)
}
// Face the actual point of contact. Keep the camera on the player's side of
// walls and move the apparition down the already clear line between them.
let grasp=null
function beginGrasp(){
  const dx=playerPos.x-ghostPos.x,dz=playerPos.z-ghostPos.z
  const distance=hypot(dx,dz)
  const facing=distance>.01?Math.atan2(dx,dz):yaw
  grasp={
    facing,turn:Math.atan2(sin(facing-yaw),cos(facing-yaw)),
    yaw,pitch,eye:playerPos.y,ground:ghostPos.y,distance:Math.max(.42,distance),
    roll:0,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches
  }
  clearDanger()
  endRecorded(false)
  $('pickup').hidden=true
  $('lastSight').hidden=false
  sfx('breath',.42,.78)
}
function capture(dt){
  if(!grasp)beginGrasp()
  const g=grasp,previous=scare
  scare+=dt
  const t=scare
  const ease=(a,b)=>T.MathUtils.smoothstep(t,a,b)
  const fade=$('lastSight')
  if(!g.reduced){
    const turn=ease(0,.36),tilt=ease(.4,.52),grab=ease(.79,1.04),fall=ease(1.29,1.97)
    const impact=sin(PI*ease(.99,1.21))
    const distance=g.distance+(.65-g.distance)*turn-.335*grab+.36*fall
    g.roll=1.13*ease(1.32,1.96)
    yaw=g.yaw+g.turn*turn+.028*impact-.16*fall
    // Track her eyes as the camera falls, then lose focus at the edge of the frame.
    pitch=g.pitch*(1-turn)+turn*Math.atan2(.035+.037*impact+1.02*fall,distance)
    playerPos.y=g.eye-.05*impact-1.21*fall
    ghostPos.set(playerPos.x-sin(g.facing)*distance,g.ground+(g.eye-movement.eyeHeight-g.ground)*turn,
      playerPos.z-cos(g.facing)*distance)
    ghost.rotation.set(0,g.facing,0)
    pose(time,distance,dt)
    const b=apparition.bone
    b.Head.rotation.set(.16-.21*grab+.45*fall,.08*sin(t*5),-.31+.54*tilt-.32*grab)
    b.Hair.rotation.z=.24-.43*ease(.51,.77)
    for(const side of [-1,1]){
      const reach=ease(.46+side*.06,.91+side*.06)
      b['Arm'+side].rotation.set(-.64-1.05*reach+.7*fall,-side*.38,-side*.18)
      b['Elbow'+side].rotation.x=-.22-.29*reach
      b['Hand'+side].rotation.y=side*(.1+.64*grab)
      for(let i=0;i<5;i++)b['Digit'+i+'_'+side].rotation.x=.08+.94*grab
    }
    bounce.color.copy(maskCool)
    bounce.intensity=.25+.19*grab
    fade.style.setProperty('--blind',ease(1.48,2.08))
  }else{
    fade.style.setProperty('--blind',ease(0,1.12))
  }
  if(previous<.42&&t>=.42)sfx('whisper',.48,.8)
  if(previous<1&&t>=1)sfx('knock',.65,.72)
  if(t>=(g.reduced?1.3:2.24)){
    fade.hidden=true
    grasp=null
    scare=0
    stopGame('失魂','她抓住了你。\n守山簿上多了你的名字。','重新入山')
  }
}

// Burst at the actual altar, with a separate HUD seal for off-axis pickups.
const burst=new T.Group()
S.add(burst)
const sparks=new T.InstancedMesh(new T.OctahedronGeometry(.5),new T.MeshBasicMaterial({
  color:0xffcf6b,transparent:true,depthWrite:false,blending:T.AdditiveBlending
}),126)
sparks.frustumCulled=false
sparks.instanceMatrix.setUsage(T.DynamicDrawUsage)
burst.add(sparks)
const flash=glow(0,0,0,0xffbd46,5,1,burst)
const rings=[0,1,2].map(i=>{
  const m=new T.Mesh(new T.RingGeometry(.99,1,86),new T.MeshBasicMaterial({
    color:0xffd684,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending
  }))
  if(i)m.rotation.x=PI*.5
  burst.add(m);return m
})
let pickupTime=0
function clearBurst(){
  pickupTime=0
  burst.visible=false
  $('pickup').hidden=true
  $('veil').style.removeProperty('--sigil')
}
function collect(a){
  a.visible=false
  sealCount++
  burst.position.copy(a.position)
  burst.visible=true
  pickupTime=2.2
  $('pickup').hidden=false
  $('receipt').textContent=sealCount===3?'三印歸位　'+sealsDoneHint():'封印入手　'+sealCount+' / 3'
  $('origin').textContent=sites[seals.indexOf(a)][2]
  sfx('seal',.6)
}
function updateBurst(dt){
  if(pickupTime<=0)return
  pickupTime-=dt
  if(pickupTime<=0){clearBurst();return}
  const t=2.2-pickupTime,f=clamp(t/1.36,0,1)
  $('pickup').style.opacity=Math.min(1,t*7,pickupTime*2.7)
  $('pickup').style.transform='translate(-50%,'+(-t*9)+'px)'
  if(!burst.visible)return
  burst.visible=f<1
  if(!burst.visible){
    $('veil').style.removeProperty('--sigil')
    return
  }
  flash.material.opacity=1.45*(1-f)**4
  sparks.material.opacity=(1-f)**1.25
  for(let i=0;i<sparks.count;i++){
    const angle=2.4*i+f*1.73,r=(1-(1-f)**3)*(.39+1.47*(i%19)/19)
    transform.position.set(sin(angle)*r,f*(2.7*sin(i*29)+1.15)-f*f,cos(angle)*r)
    transform.rotation.set(i+t*5,i,angle)
    transform.scale.set(.031,.09+.09*cos(i),.023)
    transform.updateMatrix()
    sparks.setMatrixAt(i,transform.matrix)
  }
  sparks.instanceMatrix.needsUpdate=true
  rings[0].lookAt(playerPos)
  rings.forEach((ring,i)=>{
    const r=clamp((f-i*.1)*1.79,0,1)
    ring.position.y=i?-1.51:0
    ring.scale.setScalar(.05+(i?3.21:1.05)*Math.sqrt(r))
    ring.material.opacity=r>0?1-r:0
  })
  $('veil').style.setProperty('--sigil','rgba(255,177,64,'+(.53*(1-f)**4)+')')
}
