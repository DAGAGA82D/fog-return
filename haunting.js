// Local facial coordinates: +Z is forward, +Y is the crown.
// Use the same mouth contour for the recess, lip ridges, stains and teeth.
const ghost=new T.Group(),head=new T.Group(),arms=[],strands=[]
// Pivot the upper body at the sash, without moving the collision origin.
const spine=new T.Group(),torso=new T.Group(),wrists=[],elbows=[],curls=[]
S.add(ghost);ghost.add(spine);spine.add(torso);torso.add(head)
spine.position.y=1.29;torso.position.y=-1.29
const portraitParts=[]
function closeDetail(mesh){portraitParts.push(mesh);return mesh}
// Sculpt deformation targets once. WebGL interpolates the vertex positions.
function flex(mesh,deform){
  const geo=mesh.geometry,rest=geo.attributes.position,target=rest.clone()
  for(let i=0;i<rest.count;i++){
    const p=deform(rest.getX(i),rest.getY(i),rest.getZ(i))
    target.setXYZ(i,p[0],p[1],p[2])
  }
  geo.morphAttributes.position=[target]
  // Reuse topology to bake the normals of the bent pose once, not per frame.
  const bent=new T.BufferGeometry()
  bent.setIndex(geo.index);bent.setAttribute('position',target)
  bent.computeVertexNormals()
  geo.morphAttributes.normal=[bent.attributes.normal]
  mesh.updateMorphTargets()
  return mesh
}
head.position.set(0,1.91,.17)
function grin(x){
  const t=x/.612
  const top=-.332+.148*t*t+.016*sin(t*7)-.024*gauss(t*7,0)
  const gap=.357*Math.max(0,1-t*t)**1.36
  return [top,top-gap]
}
function relief(x,y){
  const a=abs(x),[top,bot]=grin(x)
  const hollow=clamp(Math.min(top-y,y-bot)/.073,0,1)
  const g=(px,py,w,h)=>gauss((a-px)/w,(y-py)/h)
  const lips=(gauss((y-top)/.034,0)+gauss((y-bot)/.036,0))*clamp((.63-a)/.116,0,1)
  return .088*g(.384,.23+.074*a,.29,.089)  // superciliary arch
    -.239*g(.396,.056,.246,.148)         // orbit
    +.053*g(.383,-.065,.245,.036)
    +.119*g(.55,-.102,.23,.13)-.094*g(.58,-.29,.132,.18)
    +.125*g(0,.045,.091,.281)+.164*g(0,-.155,.111,.093)
    +.084*g(.105,-.173,.053,.056)-.064*g(.079,-.199,.039,.026)
    +.029*g(.045,-.264,.024,.063)
    +.039*lips-.34*hollow*hollow*(3-2*hollow)
    +.082*g(0,-.787,.277,.116)
}
const jaw=y=>1-.23*clamp((-y-.15)/.66,0,1)
function front(x,y){
  return .062+.219*(Math.sqrt(Math.max(0,1-(x/jaw(y))**2-y*y))+relief(x,y))
}
function faceSurface(u,v){
  const a=TAU*(u-.5),y=sin((v-.5)*PI),r=cos((v-.5)*PI)
  const x=sin(a)*r*jaw(y)
  const z=.219*(cos(a)*r+relief(x,y)*clamp(cos(a)*3,0,1))
  return [.227*x,.308*y,.062+z,x*.5+.5,y*.5+.5]
}
const skull=surface(206,164,faceSurface),farSkull=surface(48,36,faceSurface)
function faceMap(){
  const tex=canvasMap(1024,(g,n)=>{
    g.fillStyle='#b9b9ad';g.fillRect(0,0,n,n)
    g.save();g.translate(512,512);g.scale(512,-512)
    const stain=(x,y,w,h,c)=>{
      g.save();g.translate(x,y);g.scale(w,h)
      const fade=g.createRadialGradient(0,0,0,0,0,1)
      fade.addColorStop(0,c);fade.addColorStop(.4,c);fade.addColorStop(1,'#190f1500')
      g.fillStyle=fade;g.fillRect(-1,-1,2,2);g.restore()
    }
    stain(0,.22,.88,1.14,'#e7e4d5')
    for(let i=0;i<3800;i++){
      const x=variation()*2-1,y=variation()*2-1
      stain(x,y,.004+variation()*.049,.009+variation()*.046,i%4?'#3b2c3011':'#e7dfbf24')
    }
    function fissure(x,y,dx,dy,l,w){
      for(let j=l;j>0;j--){
        const a=x+dx+(variation()-.5)*.042,b=y+dy+(variation()-.5)*.042
        drawLine(g,[[x+.003,y],[a+.003,b]],'#fffbe353',w*.66)
        drawLine(g,[[x,y],[a,b]],'#27171d9e',w*(j/l+.14))
        if(l>9&&j%8===0)fissure(a,b,dy*.82,dx*.68,7,w*.59)
        x=a;y=b
      }
    }
    for(let j=0;j<27;j++)fissure(variation()*1.78-.89,variation()*1.7-.77,variation()*.041-.019,-.018,9+Math.floor(variation()*17),.0033)
    fissure(-.184,.81,.005,-.024,29,.008)
    for(const s of [-1,1]){
      stain(s*.601,-.254,.25,.217,'#54455480')
      stain(s*.374,.046,.368,.265,'#312632')
      stain(s*.411,.037,.262,.143,'#06040a')
      stain(s*.086,-.196,.048,.024,'#130f13')
      for(let j=0;j<20;j++){
        const a=s*(.253+variation()*.311)
        let x=a,y=.039
        const max=6+variation()*21
        for(let k=0;k<max;k++){
          const xx=x+variation()*.017-.006, yy=y-.022*variation()
          drawLine(g,[[x,y],[xx,yy]],j%4?'#1a0c1369':'#600f10bf',(.002+variation()*.019)*(1-k/max))
          x=xx;y=yy
        }
      }
      for(let i=0;i<63;i++){
        const x=.12+variation()*.525,y=.195+sin((x-.1)*4)*.086+.041*variation()
        drawLine(g,[[s*x,y],[s*(x+.079),y+.007]],'#1f0f1790',.004)
      }
      fissure(.594*s,-.187,s*.013,.01,14,.012)
    }
    for(let i=-320;i<=320;i++){
      const x=i/512,[a,b]=grin(x),m=variation()*.041
      drawLine(g,[[x,a+.038+m],[x,b-.045-m]],'#56152364',.006)
      drawLine(g,[[x,a+.027],[x,b-.027]],'#330914',.005)
      drawLine(g,[[x,a],[x,b]],'#070309',.004)
    }
    g.restore()
    for(let j=0;j<61000;j++){
      g.fillStyle=j%2?'#200c1720':'#fffce032'
      g.fillRect(variation()*1024,variation()*1024,1.54,1.43)
    }
  })
  tex.colorSpace=T.SRGBColorSpace
  return tex
}
const porcelain=faceMap()
const skin=new T.MeshStandardMaterial({map:porcelain,bumpMap:porcelain,bumpScale:.0011,roughness:.58})
const mask=mount(head,skull,skin)
const ebony=new T.MeshStandardMaterial({color:0x06050a,roughness:.13})
const hairMat=new T.MeshStandardMaterial({color:0x09080b,roughness:.48,side:T.DoubleSide})
const hairFine=new T.MeshStandardMaterial({color:0x181219,roughness:.39,side:T.DoubleSide})
const eyes=[],lids=[],ivory=[]
for(const side of [-1,1]){
  const eye=new T.Group()
  head.add(eye);eyes.push(eye)
  eye.position.set(.089*side,.016,.227)
  eye.rotation.y=.12*side
  const orb=mount(eye,new T.SphereGeometry(.052,32,22),ebony)
  orb.scale.set(1.05,.70,.59)
  mount(eye,new T.SphereGeometry(.015,24,18),new T.MeshStandardMaterial({color:0x7a1d0a,roughness:.22,emissive:0x682619}),0,0,.028).scale.z=.42
  mount(eye,new T.SphereGeometry(.0089,20,16),new T.MeshBasicMaterial({color:0xfbefc4}),0,0,.033).scale.z=.44
  mount(eye,new T.SphereGeometry(.003,12,9),ebony,0,0,.036)
  mount(eye,new T.SphereGeometry(.0026,10,8),new T.MeshBasicMaterial({color:0xffffff}),-.013,.013,.029)
  for(let k of [-1,1]){
    const path=[]
    for(let i=-16;i<=16;i++){
      const t=i/16,x=.089+.061*t,y=.016+(k>0?.027:-.022)*(1-t*t)+t*.009
      path.push([side*x,y,.242+.016*(1-t*t)-t*.013])
    }
    lids.push(filament(path,v=>.0024+.003*sin(v*PI),32,7))
  }
}
closeDetail(mount(head,weld(lids),new T.MeshStandardMaterial({color:0x251721,roughness:.29})))
for(const upper of [true,false]){
  for(let j=-8;j<=8;j++){
    const x=j*.057+(upper?0:.012),[a,b]=grin(x)
    const y=upper?a:b,h=(.021+.013*variation())*(1-.61*abs(x)/.47)
    const tooth=spin([[.00001,0],[.0039,.0002],[.005,.005],[.0053,h*.68],[.003,h],[.0001,h+.001]],10)
    const tilt=(variation()-.5)*.28
    tooth.scale(1.06,1,.58).rotateZ(tilt).rotateX(upper?PI:0)
    tooth.translate(x*.227,y*.308+(upper?.003:-.003),front(x,y)-.006)
    ivory.push(tooth)
  }
}
closeDetail(mount(head,weld(ivory),new T.MeshStandardMaterial({color:0xb7a38a,roughness:.62})))
// A very soft reflected lantern light brings out the ridges in the mask.
const bounce=new T.PointLight(0xffdac1,.15,1.2)
ghost.add(bounce);bounce.position.set(-.193,1.76,.76)

// Tapered locks share a moving root. Wisps and main locks bend at different rates.
const hairCap=surface(64,28,(u,v)=>{
  const a=(u-.5)*TAU,h=.33-(1-v)*(.138+.792*clamp((abs(a)-.872)*2.85,0,1)+.018*sin(8*a))
  const r=Math.sqrt(Math.max(.002,1-(Math.max(h,0)/.332)**2))
  return [.248*sin(a)*r,h,.041+.239*cos(a)*r]
})
mount(head,hairCap,hairMat)
for(const side of [-1,1]){
  for(let group=0;group<6;group++){
    const parts=[]
    for(let j=0;j<32;j++){
      const r=variation(),a=.94+variation()*2.08
      const x=side*(.226+.05*r)*sin(a),z=.047+(.233+.041*r)*cos(a)
      const len=.646+variation()*.92, w=group<3?.007+variation()*.009:.0017+variation()*.003
      const points=[
        [side*.01,.311,-.006],[x*.5,.268+r*.039,z*.53+.027],
        [x*.925,.136+r*.034,z*.953+.027],[x,.02,z],
        [x*1.024,-.178,z+.023],[x*1.26,-len*.38,z+.032],
        [x*1.43+.032*sin(j),-len*.65,z+.112],[x*1.47,-len*.86,z+.148],
        [x*1.56+.04*cos(j),-len,z+.17+.064*r]
      ]
      parts.push(filament(points,v=>w*(1.02-.99*v**2.4),34,5))
    }
    const lock=mount(head,weld(parts),group%3?hairMat:hairFine)
    strands.push(lock)
    if(group!==1)closeDetail(lock)
  }
  const stray=[]
  for(let j=0;j<38;j++){
    const x=side*(.009+variation()*.16)
    const h=.215+variation()*.31
    const points=[[.012*side,.304,.079],[x*.53,.263,.194],[x*.85,.195,.251],[x*1.21,.068,.299],[x*1.42,-.08,.321],[x*1.68,-h,.32]]
    stray.push(filament(points,v=>(.00062+.0011*(j%7===1))*(1-.94*v*v),27,4))
  }
  closeDetail(mount(head,weld(stray),hairMat))
}
// Gather the fabric at the obi, then fan out the pleats towards the ragged hem.
const cloth=canvasMap(1024,(g,n)=>{
  g.fillStyle='#c3c1b2';g.fillRect(0,0,n,n)
  for(let j=0;j<9500;j++){
    g.fillStyle=j%4?'#271e2215':'#fffcee49'
    g.fillRect(variation()*n,variation()*n,1+variation()*4,variation()*86)
  }
  for(let j=0;j<250;j++){
    const x=variation()*n,y=variation()*n
    for(let k=0;k<5;k++){
      const a=TAU*k/5
      g.beginPath();g.ellipse(x+12*sin(a),y+12*cos(a),6,11,-a,0,TAU)
      g.fillStyle=j%4?'#97877869':'#79342d69';g.fill()
    }
  }
  for(let j=0;j<920;j++){
    g.fillStyle=j%3?'#1a111444':'#57151a66'
    g.fillRect(n*variation(),n,variation()*9,-(variation()**4)*364)
  }
})
cloth.colorSpace=T.SRGBColorSpace
const clothMat=new T.MeshStandardMaterial({map:cloth,bumpMap:cloth,bumpScale:.0022,side:T.DoubleSide,roughness:.95})
const waist=surface(106,38,(u,v)=>{
  const a=u*TAU,f=1-v
  const gathering=.18+.345*f*f+.075*gauss(0,(v-.91)*10)
  const flutes=1+.08*sin(a*17+v*7)+.047*cos(a*31-v*2)+.057*sin(a*9-v*3)
  const r=gathering*flutes
  return [sin(a)*r, .067+1.625*v+f**7*(.117*sin(23*a)+.046*cos(39*a)), r*.812*cos(a)-f**3*.417]
})
const drape=flex(mount(ghost,waist,clothMat),(x,y,z)=>{
  const f=clamp(1-y/1.27,0,1)**2
  return [x+.078*f*sin(8*z+3*y),y+.067*f,z-f*(.32+.07*cos(8*x))]
})
const vintage=new T.MeshStandardMaterial({color:0x541220,roughness:.69})
mount(torso,new T.SphereGeometry(1,36,20),clothMat,0,1.62,0).scale.set(.327,.147,.206)
mount(torso,spin([[.132,1.59],[.098,1.69],[.085,1.85],[.116,1.95]]),new T.MeshStandardMaterial({color:0x989188}))
mount(ghost,spin([[.25,1.195],[.249,1.222],[.232,1.321],[.245,1.409]],48),vintage).scale.z=.87
const tie=[]
for(let j=0;j<3;j++){
  const path=[]
  for(let k=0;k<=92;k++){
    const a=k*TAU/92
    path.push([.246*sin(a),1.292+.009*cos(j*TAU/3+16*a),.215*cos(a)])
  }
  tie.push(filament(path,.006,165,5))
}
mount(ghost,weld(tie),metal)
for(let s of [-1,1]){
  const edge=[[s*.113,1.766,.046],[s*.149,1.701,.138],[s*.116,1.62,.207],[-s*.072,1.391,.193]]
  mount(torso,filament(edge,.039,18,8),clothMat)
  mount(torso,filament(edge.map(([x,y,z])=>[x-s*.019,y,z+.028]),.011),vintage)
  const arm=new T.Group()
  arm.position.set(s*.262,1.641,0);torso.add(arm);arms.push(arm)
  const sleeve=surface(50,24,(u,v)=>{
    const a=u*TAU, f=1-v, r=.117+.062*f+.017*sin(a*11+v*3)
    return [r*sin(a),.096-.774*f-f**3*.313*(1-cos(a))*.5,r*cos(a)-.116*f*f]
  })
  const wrist=new T.Group()
  wrists.push(wrist);arm.add(wrist)
  function bend(x,y,z){
    const angle=-.64*clamp((-.32-y)/.22,0,1)
    return [x,(y+.42)*cos(angle)-z*sin(angle)-.42,(y+.42)*sin(angle)+z*cos(angle)]
  }
  const forearm=spin([[.037,-.855],[.048,-.774],[.065,-.564],[.07,-.417],[.07,-.317]],16)
  const pallor=new T.MeshStandardMaterial({color:0x837979,roughness:.76})
  elbows.push([flex(mount(arm,sleeve,clothMat),bend),flex(mount(arm,forearm,pallor),bend)])
  const fingers=[],nails=[]
  fingers.push(new T.SphereGeometry(.5,20,16).scale(.136,.202,.076).translate(0,-.839,0))
  for(let i=0;i<5;i++){
    const x=s*(i-1.5)*.033,h=[.189,.215,.204,.167,.125][i],thumb=i===4
    const a=thumb?-s*.043:x,b=thumb?-s*.111:x*1.34,y=thumb?-.821:-.91
    const joints=[[a,y,0],[b,y-h*.38,.018],[b*1.11,y-h*.76,.065],[b*1.06,y-h,.13]]
    fingers.push(filament(joints,v=>.0165-.007*v,15,8))
    joints.slice(1,3).forEach(p=>fingers.push(new T.SphereGeometry(.015,8,7).translate(...p)))
    nails.push(filament([joints[3],[b,y-h-.008,.152],[b*.94,y-h+.009,.189]],v=>.009*(1.002-v),8,6))
  }
  function curl(x,y,z){
    const f=clamp((-.105-y)*5,0,1)
    return [x*(1-.15*f),y+f*f*.084,z+.116*f*f]
  }
  curls.push([flex(mount(wrist,weld(fingers).translate(0,.78,0),pallor),curl),
    flex(mount(wrist,weld(nails).translate(0,.78,0),ebony),curl)])
}
let scare=0
const motion={phase:0,speed:0,watch:0,reach:0,hair:0,tilt:0,far:false}
function resetMotion(){
  motion.phase=motion.speed=motion.watch=motion.reach=motion.hair=motion.tilt=0
}
// Let the nearest warm light rake across her face without a second point
// light. Work in the yaw frame of the existing lantern bounce.
const maskCool=new T.Color(0xb7d6fa),maskWarm=new T.Color(0xff9d62)
function maskLight(dt,caught){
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
  bounce.intensity+=((caught?.27:.137+.18*warmth)-bounce.intensity)*f
}
function pose(t,d,seen,caught=false,dt=1/60,travel=0){
  maskLight(dt,caught)
  // Hysteresis prevents switching hair and face meshes back and forth.
  const m=motion,far=!caught&&d>(m.far?9:11)
  if(far!==m.far){
    mask.geometry=far?farSkull:skull
    for(const part of portraitParts)part.visible=!far
    m.far=far
  }
  const blend=1-Math.exp(-dt*9),attack=caught?clamp(scare/.29,0,1):0
  m.speed+=(clamp(travel/Math.max(dt,.001)/3.3,0,1.3)-m.speed)*blend
  m.watch+=((seen&&!caught?1:0)-m.watch)*blend
  m.reach+=((caught?.83:clamp((7.8-d)/5.8,0,1))-m.reach)*(caught?1-Math.exp(-dt*18):blend)
  m.phase+=travel*PI/1.24
  const gait=sin(m.phase)*m.speed,breath=sin(t*1.97+.37*sin(t*.6))
  const seeking=hunt.state==='patrol'||hunt.state==='search'
  const twitch=Math.max(0,sin(t*3.33+1.85*sin(t*.81)))**28
  // Lean closer to the gap, then withdraw. This shifts the upper body
  // only, leaving the AI and collision position on the road.
  const scrutiny=cover.checking?sin(PI*clamp(cover.elapsed/inspection.duration,0,1)):0
  const recoil=m.watch*(1-m.watch)*4
  const lunge=caught?sin(PI*attack):0
  spine.rotation.set(.113*m.speed-.086*recoil+.087*lunge+.014*breath+.37*scrutiny,
    .128*gait+.13*seeking*sin(t*1.4),-.059*gait-.052*m.watch)
  spine.position.y=1.29+.014*breath+.029*m.speed*cos(m.phase*2)-.023*recoil-.128*scrutiny
  drape.morphTargetInfluences[0]=clamp(m.speed*.82+.075*(1+breath),0,1)
  drape.rotation.y=.05*sin(t*2.31)-.106*gait
  m.tilt+=((caught?.127:-.184+.61*m.watch+.082*gait)-m.tilt)*(1-Math.exp(-dt*16))
  head.rotation.z=m.tilt+.53*scrutiny+.127*twitch+.033*sin(t*3.2)
  head.rotation.x=.27*(1-m.reach)-.152*m.speed+.093*breath-.197*recoil-.13*lunge
  head.rotation.y=.19*scrutiny*sin(cover.elapsed*3)+.063*sin(t*2.5)+.083*twitch-.108*gait+(seeking?.31*sin(t*1.69):0)
  head.position.x=.027*cos(t*2.36)*(1-m.reach)+.036*gait
  m.hair+=(head.rotation.z-m.hair)*(1-Math.exp(-dt*5))
  for(let i=0;i<2;i++){
    const side=i?1:-1,arm=arms[i],hand=wrists[i]
    const reach=m.reach,lag=side*sin(t*2.47+.51)
    const fold=clamp(.28+.19*lag+.31*m.watch+.16*gait*side-.24*reach,0,1)
    arm.rotation.x=-.12+scrutiny*(.24+.17*side)-reach*1.46-side*gait*.36-.13*lag-.2*lunge
    arm.rotation.z=side*(.21+.07*breath-.09*reach+.45*attack+.088*recoil)
    arm.rotation.y=side*(.07+.17*reach+.09*lag)
    for(const segment of elbows[i])segment.morphTargetInfluences[0]=fold
    // Match the interpolated elbow target at the wrist seam.
    hand.position.set(0,-.78+.36*(1-cos(.64))*fold,.36*sin(.64)*fold)
    hand.rotation.set(-.64*fold+.24*lag-.13*reach,side*(.22+.15*breath),side*.17*reach)
    for(const mesh of curls[i])mesh.morphTargetInfluences[0]=clamp(.34+.26*lag+.38*attack+.17*twitch,0,1)
    eyes[i].rotation.set(-head.rotation.x*.64,side*.11-head.rotation.y*.83,0)
  }
  for(let i=0;i<strands.length;i++){
    const lock=strands[i]
    if(!lock.visible)continue
    lock.rotation.x=.049*sin(t*2.29+i*.31)+.2*m.speed-.14*recoil
    lock.rotation.z=.042*sin(t*2+i*.2)-.52*m.hair-.08*gait
  }
}
function capture(dt){
  scare+=dt
  // Draw back for a fraction of a second, strike, then settle just outside
  // the lens. The capture window and game-over timer are unchanged.
  const u=clamp((scare-.075)/.225,0,1)
  const strike=u*u*(3-2*u),settle=clamp((scare-.30)/.32,0,1)
  const distance=1.69+.1*sin(PI*clamp(scare/.1,0,1))-.89*strike+.074*settle
  const jolt=.036*sin(settle*PI*4)*(1-settle)
  pitch=0
  ghostPos.set(playerPos.x-sin(yaw)*distance,playerPos.y-1.91+jolt+.009*sin(scare*32),playerPos.z-cos(yaw)*distance)
  ghost.rotation.set(0,yaw,0)
  pose(time,0,true,true,dt)
  $('veil').style.setProperty('--danger','rgba(107,0,0,.81)')
  if(scare>1.07){
    scare=0
    stopGame('失魂','你聽見的最後一聲腳步，是自己的。','重新入山')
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
  $('receipt').textContent=sealCount===3?storyStarted()?'三印歸位　按 J 查看抉擇':'三印歸位　逃回山門':'封印入手　'+sealCount+' / 3'
  $('origin').textContent=sites[seals.indexOf(a)][2]
  sound(523,1.75,.104)
  sound(784,2.01,.08)
  sound(1046,1.44,.044)
  sound(116,.83,.12,42)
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
