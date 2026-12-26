// A single depth-tested apparition, with a tattered hem and strands over the
// face. Reuse the same transparent quad for the entire round.
const specter=new T.Sprite(new T.SpriteMaterial({
  transparent:true,depthWrite:false
}))
apparition.portrait.then(image=>{
  specter.material.map=canvasMap(512,g=>{
    g.scale(2,2)
    const glow=g.createRadialGradient(126,107,10,126,107,119)
    glow.addColorStop(0,'rgba(198,248,255,.57)')
    glow.addColorStop(1,'rgba(118,184,203,0)')

    function stroke(color,width,...points){
      g.strokeStyle=color;g.lineWidth=width;g.beginPath()
      g.moveTo(points[0],points[1])
      for(let j=2;j<points.length;j+=2)g.lineTo(points[j],points[j+1])
      g.stroke()
    }
    g.lineCap='round'
    for(let i=-28;i<=28;i++){
      const h=231-18*abs(sin(i*13))-abs(i)*.6
      stroke(i%5?'#b4c5c6':'#77878a',2,128+i,68+abs(i)*.44,128+i*.71,124,126+i*1.36,h)
    }
    for(const s of [-1,1]){
      stroke('#919e9e',18,128+s*23,85,128+s*34,155)
      stroke('#dacfc1',3,128+s*34,152,128+s*34,166)
      stroke('#606564',5,128+s*16,73,128-s*7,114)
    }
    g.globalCompositeOperation='source-atop'
    g.globalAlpha=.62
    g.drawImage(image,389,278,246,1150,78,57,100,179)
    g.globalAlpha=1;g.globalCompositeOperation='source-over'
    for(let i=-17;i<=17;i++){
      stroke(i%2?'#16141952':'#46333251',.7,128+i,125,128+1.6*i,193+24*abs(sin(i*2)))
    }
    stroke('#431e26',11,109,119,146,121)
    g.fillStyle='#090d15';g.beginPath();g.ellipse(121,49,23,28,-.45,0,TAU);g.fill()
    g.save();g.translate(124,52);g.rotate(-.38)
    g.beginPath();g.ellipse(0,0,16,21,0,0,TAU);g.clip()
    g.drawImage(image,434,37,156,196,-17,-21,34,42);g.restore()
    for(let j=-21;j<=21;j++){
      if(j>-12&&j<11)continue
      const x=120+j
      stroke(j%3?'#11141b':'#222931',2,x,41,x+4,66,x+j*.46+6,87+27*abs(sin(j*17)))
    }
    for(let j=0;j<108;j++){
      const s=j%2?1:-1,x=120+s*(12+9*sin(j*5))
      stroke('#070a12ac',.65,x,35,x+s*6+5,70,x+12+s*14,97+41*sin(j*2))
    }
    g.globalCompositeOperation='destination-over'
    g.fillStyle=glow;g.fillRect(0,0,256,256)
  })
  specter.material.map.colorSpace=T.SRGBColorSpace
  specter.material.needsUpdate=true
})
specter.visible=false;specter.scale.setScalar(2.96);S.add(specter)

const omen={kind:'',last:'',wait:0,t:0,x:0,y:0,z:0,side:1,step:0}
const printNode=$('bloodPrint')
function clearOmen(){
  if(omen.kind)field?.stopEvent()
  omen.kind='';specter.visible=false
  common.eclipse.value.z=-1
  printNode.style.opacity='0'
}
function resetOmens(){
  clearOmen()
  omen.last='';omen.wait=9+Math.random()*8
}
function atAngle(angle,d,height){
  omen.x=playerPos.x-sin(angle)*d
  omen.z=playerPos.z-cos(angle)*d
  omen.y=groundY(omen.x,omen.z)+height
}
function overlapsPickup(item){
  if(!item.visible)return false
  const x=item.position.x-playerPos.x,z=item.position.z-playerPos.z
  const dx=omen.x-playerPos.x,dz=omen.z-playerPos.z
  const f=clamp((x*dx+z*dz)/(dx*dx+dz*dz),0,1)
  return (x-dx*f)**2+(z-dz*f)**2<1.2**2&&f>.06
}
function startOmen(kind){
  omen.side=Math.random()<.5?-1:1
  omen.step=omen.t=0
  if(kind==='figure'){
    if(!specter.material.map)return false
    const angles=[.31,.24,.15,.43,.54,.65,.09]
    for(let i=0;i<angles.length*2;i++){
      atAngle(yaw+omen.side*(i%2?1:-1)*angles[i>>1],14-(i>>1),.98)
      if(clearPath(playerPos.x,playerPos.z,omen.x,omen.z)&&
        !supplies.some(overlapsPickup)&&!seals.some(overlapsPickup))break
      if(i===angles.length*2-1)return false
    }
    specter.position.set(omen.x,omen.y,omen.z)
    specter.material.opacity=0;specter.visible=true
    field?.event('whisper',.81,.7)
  }else if(kind==='lights'){
    const lamp=nearestLights[0]
    if(!lamp||lamp.d>24**2)return false
    omen.x=lamp.x;omen.y=lamp.y;omen.z=lamp.z
    field?.event('chime',.41,.6)
  }else if(kind==='print'){
    atAngle(yaw+omen.side*2.14,1.3,1.65)
    field?.event('whisper',.23,.91)
  }else{
    atAngle(yaw+omen.side*2.22,8,.12)
    omen.angle=yaw+omen.side*2.22
  }
  omen.kind=omen.last=kind
  return true
}
function advanceOmen(dt){
  const unsafe=hunt.pursuing||pickupTime>0||ghost.visible&&ghostPos.distanceToSquared(playerPos)<14**2
  if(unsafe){
    if(omen.kind)clearOmen()
    omen.wait=Math.max(omen.wait,5)
    return
  }
  if(!omen.kind){
    if((omen.wait-=dt)>0)return
    const kinds=['figure','lights','steps']
    if(!$('map').hidden)kinds.push('print','print')
    const choices=kinds.filter(k=>k!==omen.last)
    const index=Math.floor(Math.random()*choices.length)
    for(let i=0;i<choices.length;i++)if(startOmen(choices[(index+i)%choices.length]))break
    omen.wait=18+Math.random()*19
    return
  }
  const t=omen.t+=dt
  if(omen.kind==='figure'){
    const dx=omen.x-playerPos.x,dz=omen.z-playerPos.z,d=hypot(dx,dz)
    const facing=-dx*sin(yaw)-dz*cos(yaw)
    if(d<6||facing<0||t>1.15&&facing>.984*d)omen.t=Math.max(t,3.9)
    specter.position.y=omen.y+.24+.047*sin(t*3)
    specter.material.opacity=.81*clamp(Math.min(t*1.8,(4.28-omen.t)*2.6),0,1)
    if(omen.t>=4.28)clearOmen()
  }else if(omen.kind==='lights'){
    // A dark front moves through the lanterns, then the flames return.
    common.eclipse.value.set(omen.x,omen.z,t*11)
    if(t>=4.8)clearOmen()
  }else if(omen.kind==='print'){
    printNode.style.opacity=String(.83*clamp(Math.min(t*2,(4-t)*.93),0,1))
    if(t>=4||$('map').hidden)clearOmen()
  }else{
    if(omen.step<6&&t>.48*omen.step){
      if(omen.step){
        omen.x+=sin(omen.angle)*1.24;omen.z+=cos(omen.angle)*1.24
        omen.y=groundY(omen.x,omen.z)+.12
      }
      field?.event(footing(omen.x,omen.z),.48,.76+omen.step*.018)
      omen.step++
    }
    if(t>2.9&&omen.step===6){
      omen.step++;omen.y+=1.45
      field?.event('whisper',.26,1.13)
    }
    if(t>=4.65)clearOmen()
  }
}
