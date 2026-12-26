// World coordinates in metres. North is -Z.
const X_LIMIT=120, Z_LIMIT=117, START=63, EXIT=57
const pools=[
  [[-23,55,'西祈願架'],[23,55,'東祈願架'],[-3,41,'朱橋西燈'],[3,41,'朱橋東燈'],[3,83,'南參道']],
  [[-56.4,-3,'西塔墓園','x'],[56.4,-3,'暮鐘堂','x'],[3,-56.5,'月讀本殿','z'],[-30,-49,'紅楓石庭'],[30,-49,'竹林古井']],
  [[-104,0,'燈籠宿場'],[104,0,'白狐稻荷社'],[3,-100,'千年神木'],[-72,99,'西供養堂'],[72,99,'東供養堂'],[-76,-99,'荒塚'],[76,-99,'風鈴迴廊']]
]
let sites=[]
const cells=new Map(), tiles=[]
const cellId=(x,z)=>Math.floor(x/5)*100+Math.floor(z/5)
const groups=new Map(), transform=new T.Object3D()
const detailBatches=new Map()
const cube=new T.BoxGeometry(),plane=new T.PlaneGeometry(),post=new T.CylinderGeometry(.48,.5,1,12)
const branch=new T.CylinderGeometry(.23,.53,1,6),roof=new T.CylinderGeometry(.21,.707,1,4,1,false,Math.PI/4)
const ball=new T.SphereGeometry(.5,16,12),stoneGeo=new T.DodecahedronGeometry(.55,1)
const crown=new T.PlaneGeometry().translate(0,.5,0)
const cap=new T.CylinderGeometry(.20,.57,1,8),grassBlade=new T.PlaneGeometry(1,1,1,2)
const {sin,cos,PI,abs,hypot}=Math, TAU=2*PI
const red=0xbe3218,ink=0x1c2022,oak=0x45291c,granite=0x656663,gold=0xdb9841
// Half the three-slab paving width, plus a small allowance for tilted edges.
const pavingEdge=1.62,sideBridgeEdge=2.02
function touchesRoad(x,z,r){
  const a=abs(x),b=abs(z),gap=pavingEdge+r
  return b<110+r&&(a<gap||abs(a-52)<gap||abs(a-100)<gap)||
    a<101+r&&(b<gap||abs(b-52)<gap||abs(b-96)<gap)
}
const waterLine=z=>z>22&&z<34
// Stepped stone bases under the halls. Walkers climb the visible tiers.
const platforms=[]
function platformY(x,z){
  let y=0
  for(const [px,pz] of platforms){
    const dx=abs(x-px),dz=abs(z-pz)
    if(dx>=5||dz>=4)continue
    for(let i=3;i>=0;i--)if(dx<5-.29*i&&dz<4-.225*i){y=Math.max(y,.205+.18*i);break}
  }
  return y
}
// Footprints of built objects. Random trees and rocks move off the map
// rather than grow through a lantern, gate pillar or grave.
const structures=[]
function claim(x,z,r){structures.push([x,z,r])}
function crowded(x,z,r){
  return structures.some(([u,v,s])=>(x-u)**2+(z-v)**2<(r+s)**2)
}
function groundY(x,z){
  if(!waterLine(z))return platformY(x,z)
  if(abs(abs(x)-52)<sideBridgeEdge||abs(abs(x)-100)<sideBridgeEdge)return .07
  if(abs(x)<=2.32)return .16+.64*sin((z-22)*PI/12)
  return -.24
}
function block(x,z,r){
  const radius=r+.24
  for(let i=Math.floor((x-radius)/5);i<=Math.floor((x+radius)/5);i++)
    for(let j=Math.floor((z-radius)/5);j<=Math.floor((z+radius)/5);j++){
      const key=i*100+j
      if(!cells.has(key))cells.set(key,[])
      cells.get(key).push([x,z,radius**2])
    }
  shadow(x,z,r*2.3+.55)
}
function free(x,z){
  if(abs(x)>X_LIMIT||abs(z)>Z_LIMIT)return false
  for(const [cx,cz,r] of cells.get(cellId(x,z))||[])if((x-cx)**2+(z-cz)**2<r)return false
  return true
}
function put(geo,k,color,x,y,z,w,h,d,rz=0,ry=0,rx=0){
  const dry=geo===leafGeo||k===0||k===1||k===8||k===6
  const chunk=k===0||k===8||k===10?'':Math.floor(x/32)+','+Math.floor(z/32)
  const key=geo.id+':'+dry+':'+chunk
  if(!groups.has(key))groups.set(key,{geo,dry,chunk,two:k===5||k===6,items:[]})
  transform.position.set(x,y,z)
  transform.scale.set(w,h,d)
  transform.rotation.set(rx,ry,rz,'YXZ')
  transform.updateMatrix()
  const col=new T.Color(2*k+(color>>16)/255,((color>>8)&255)/255,(color&255)/255)
  groups.get(key).items.push([transform.matrix.clone(),col])
}
function box(x,y,z,w,h,d,c,k=3,rz=0,ry=0,rx=0){put(cube,k,c,x,y,z,w,h,d,rz,ry,rx)}
function rod(x,y,z,r,h,c,k=2,geo=post){put(geo,k,c,x,y,z,r,h,r)}

// Repeated ornaments use one near and one distant batch per shape. Keep their
// source transforms so switching detail never changes placement or collision.
function detailLevel(geometry,nearDistance,simple,farDistance=92){
  geometry.computeBoundingSphere()
  simple.computeBoundingSphere()
  const bounds=geometry.boundingSphere.clone().union(simple.boundingSphere)
  detailBatches.set(geometry,{geometry,simple,bounds,nearSq:nearDistance**2,farSq:farDistance**2,items:[]})
}
function detailMesh(geometry,capacity){
  const mesh=new T.InstancedMesh(geometry,matter,capacity)
  mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3)
  mesh.instanceColor.setUsage(T.DynamicDrawUsage)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.count=0
  mesh.matrixAutoUpdate=false
  // Visibility is checked per instance against both cameras in updateDetails.
  mesh.frustumCulled=false
  S.add(mesh)
  return mesh
}
function commitDetail(mesh){
  mesh.visible=mesh.count>0
  if(!mesh.visible)return
  for(const buffer of [mesh.instanceMatrix,mesh.instanceColor]){
    buffer.clearUpdateRanges()
    buffer.addUpdateRange(0,mesh.count*buffer.itemSize)
    buffer.needsUpdate=true
  }
}
const detailEye=new T.Vector3(Infinity,Infinity,Infinity),detailAim=new T.Quaternion()
const mainFrustum=new T.Frustum(),mirrorFrustum=new T.Frustum()
const detailMatrix=new T.Matrix4(),detailSphere=new T.Sphere()
function updateDetails(){
  // Allow small head movement between rebuilds. Expand each sphere by more
  // than the maximum translation and angular displacement during that time.
  if(!redraw&&detailEye.distanceToSquared(C.position)<.75**2&&
    abs(detailAim.dot(C.quaternion))>Math.cos(.05))return
  detailEye.copy(C.position)
  detailAim.copy(C.quaternion)
  mainFrustum.setFromProjectionMatrix(detailMatrix.multiplyMatrices(C.projectionMatrix,C.matrixWorldInverse))
  mirrorFrustum.setFromProjectionMatrix(detailMatrix.multiplyMatrices(reflected.projectionMatrix,reflected.matrixWorldInverse))
  for(const batch of detailBatches.values()){
    const {near,far,items,nearSq,farSq}=batch
    near.count=far.count=0
    for(let j=0;j<items.length;j++){
      const {matrix,color,bounds}=items[j]
      const d=bounds.center.distanceToSquared(detailEye)
      if(d>farSq*reach*reach)continue
      detailSphere.copy(bounds)
      detailSphere.radius+=1.6+.14*Math.sqrt(d)
      if(!mainFrustum.intersectsSphere(detailSphere)&&!mirrorFrustum.intersectsSphere(detailSphere))continue
      const target=d<nearSq?near:far
      target.setMatrixAt(target.count,matrix)
      target.setColorAt(target.count,color)
      target.count++
    }
    commitDetail(near)
    commitDetail(far)
  }
}
// Swap whole static cells outside the close range. Instance buffers stay put.
const distantShape=new Map([
  [branch,new T.CylinderGeometry(.23,.53,1,4,1,true)],
  [post,new T.CylinderGeometry(.48,.5,1,6)],
  [stoneGeo,new T.DodecahedronGeometry(.55,0)]
])
function finish(){
  for(const {geo,dry,chunk,two,items} of groups.values()){
    const batch=detailBatches.get(geo)
    if(batch){
      for(const [matrix,color] of items){
        batch.items.push({matrix,color,bounds:batch.bounds.clone().applyMatrix4(matrix)})
      }
      continue
    }
    const mesh=new T.InstancedMesh(geo,two?leaves:matter,items.length)
    items.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)})
    mesh.computeBoundingSphere()
    mesh.matrixAutoUpdate=false
    if(chunk){
      const range=geo===leafGeo?26:geo===grassBlade?40:82
      mesh.userData.range=range
      if(distantShape.has(geo)){
        mesh.computeBoundingBox()
        mesh.userData.full=geo;mesh.userData.simple=distantShape.get(geo)
      }
      tiles.push(mesh)
    }
    S.add(mesh)
    if(dry)mesh.layers.set(MAIN_VIEW_ONLY)
  }
  for(const batch of detailBatches.values()){
    batch.near=detailMesh(batch.geometry,batch.items.length)
    batch.far=detailMesh(batch.simple,batch.items.length)
  }
  groups.clear()
  shade.needsUpdate=true
}
function cullTiles(){
  updateDetails()
  for(const mesh of tiles){
    const b=mesh.boundingSphere
    mesh.visible=b.center.distanceToSquared(C.position)<(b.radius+mesh.userData.range*reach)**2
    const lod=mesh.userData
    if(mesh.visible&&lod.simple){
      const distance=mesh.boundingBox.distanceToPoint(C.position)
      mesh.geometry=distance>(mesh.geometry===lod.full?25:22)?lod.simple:lod.full
    }
  }
}
function canvasMap(size,draw){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  draw(canvas.getContext('2d'),size)
  const tex=new T.CanvasTexture(canvas)
  tex.anisotropy=4
  return tex
}
const halo=canvasMap(128,(ctx,w)=>{
  const g=ctx.createRadialGradient(64,64,0,64,64,64)
  for(const [r,a] of [[0,1],[.1,.67],[.28,.27],[.58,.074],[1,0]])g.addColorStop(r,'rgba(255,255,255,'+a+')')
  ctx.fillStyle=g;ctx.fillRect(0,0,w,w)
})
const flares=[]
function glow(x,y,z,color,size,strength=.7,parent=S){
  if(parent===S){
    flares.push({x,y,z,color,size,strength})
    return
  }
  const a=new T.Sprite(new T.SpriteMaterial({map:halo,color,opacity:strength,depthWrite:false,transparent:true,blending:T.AdditiveBlending}))
  a.position.set(x,y,z);a.scale.setScalar(size)
  parent.add(a)

  return a
}
function gate(x,z,s,ornate=false){
  const pillar=2.14*s
  moonShade(x,z,4.8*s,7.5*s,1.07*s,.89)
  moonShade(x,z,3.68*s,5.9*s,.5*s,.82)
  for(const i of [-1,1]){
    const a=x+i*pillar
    block(a,z,.32*s)
    claim(a,z,.45*s)
    moonShade(a,z,2.29*s,.55*s,7.2*s,.8)
    rod(a,2.32*s,z,.52*s,4.64*s,red,2,column)
    rod(a,.39*s,z,.59*s,.82*s,ink)
    rod(a,.13*s,z,.86*s,.27*s,granite,7)
    for(const h of [.78,.87,3.44,3.91,4.36])rod(a,h*s,z,.593*s,.045*s,gold)
    rod(a,4.42*s,z,.78*s,.15*s,ink)
    if(ornate){
      // On narrow gates, hang the lanterns on the outer ends of the beam.
      const offset=(1.61-.25)*s>pavingEdge+.06?1.61:2.72
      paper(x+i*offset*s,2.85*s,z+.21*s,s*.86)
      box(a,2.15*s,z+.275*s,.145*s,.61*s,.016*s,0xd7b473,3,i*.15)
      for(let j=-3;j<=3;j++)box(a,2.15*s+j*.06*s,z+.289*s,.072*s,.024*s,.02*s,ink,3,j*.38)
    }
  }
  box(x,3.68*s,z,5.9*s,.29*s,.31*s,red)
  box(x,3.84*s,z,6*s,.047*s,.35*s,ink)
  for(let j=-7;j<=7;j++){
    const h=.29*(j/7)**4,angle=.034*j**3/49*1.5
    for(const [v,w,c] of [[4.61,.23,red],[4.77,.067,gold],[4.91,.25,ink]]){
      box(x+j*.48*s,(v+h)*s,z,.502*s,w*s,(v===4.91?.89:.61)*s,c,3,angle)
    }
  }
  box(x,4.09*s,z+.22*s,.73*s,1.14*s,.17*s,gold)
  box(x,4.09*s,z+.26*s,.66*s,1.06*s,.17*s,ink)
  gateDetails(x,z,s,ornate)
}
function road(x,z,across=false){
  for(let j=-1;j<=1;j++){
    const a=x+(across?0:j*1.08),b=z+(across?j*1.08:0)
    const h=.050+rand()*.018
    box(a,h-.10,b,across?.973:1.055,.20,across?1.055:.973,[0x626366,0x636363,0x54575b,0x6a6964][rand()*4|0],1,0,(rand()-.5)*.026)
  }
}
function bridge(){
  for(let i=0;i<48;i++){
    const z=22.125+i*.25,y=groundY(0,z)
    box(0,y-.075,z,4.7,.24,.246,0x633b2b,3,0,0,-.167*cos((z-22)*PI/12))
    for(const side of [-1,1]){
      for(const h of [.21,.74,1.03])box(side*2.17,y+h,z,.15,.115,.27,red,3,0,0,-.167*cos((z-22)*PI/12))
      if(i%4===0)block(2.17*side,z,.12)
      if(i%4===0||i===47){
        box(side*2.17,y+.55,z,.215,1.4,.215,red,2)
        bridgeHardware(side*2.17,y,z)
      }
    }
  }
  for(const z of [22,34])for(const i of [-1,1])toro(2.74*i,z,.92)
}
function building(x,z,levels,bell=false){
  platforms.push([x,z])
  for(let i=0;i<4;i++)box(x,.11+i*.18,z,10-i*.58,.19,8-i*.45,granite,7)
  for(let level=0;level<levels;level++){
    let y=.78+level*4.12, s=1-level*.094
    moonShade(x,z,y+4.5,13.3*s,9.42*s,.9)
    for(let i of [-1,1])for(let j of [-1,1]){
      let px=x+i*3.52*s,pz=z+j*2.46*s
      rod(px,y+1.93,pz,.48,3.96,red)
      if(!level)block(px,pz,.28)
      for(let b=0;b<4;b++)box(px,y+3.2+b*.19,pz,.7+b*.38,.17,.68+b*.36,b%2?red:oak)
      if(j>0)paper(px,y+2.19,pz+.57,.95*s)
    }
    if(!bell){
      box(x,y+1.8,z,6.6*s,3.6,4.38*s,oak)
      for(let i=-3;i<=3;i++){
        let a=x+i*.91*s
        box(a,y+1.8,z+2.22*s,.84*s,2.45,.075,0xdf5919,4)
        for(let b=-2;b<=2;b++)box(a+b*.19*s,y+1.8,z+2.3*s,.047,2.49,.075,ink)
        for(let b=-3;b<=3;b++)box(a,y+1.8+b*.365,z+2.31*s,.88*s,.05,.04,ink)
      }
      if(!level)for(let a=-3;a<=3;a++)for(let b=-2;b<=2;b++)block(x+a,z+b,.53)
      illuminate(x,y+1.5,z+2.85,12)
    }else{
      castBell(x,y,z)
    }
    for(let j=-14;j<=14;j++){
      const h=.62*(j/14)**4,ang=.18*(j/14)**3
      box(x+j*.465*s,y+3.99+h,z,.49*s,.29,9.45*s,ink,3,ang)
      box(x+j*.465*s,y+3.8+h,z,.49*s,.095,9.25*s,red,3,ang)
      for(let dir of [-1,1]){
        box(x+j*.41*s,y+4.85+h*.68,z+dir*2.21*s,.44*s,.22,4.99*s,0x27292a,3,ang,0,dir*.39)
        box(x+j*.41*s,y+4.98+h*.68,z+dir*2.21*s,.076,.095,4.96*s,0x48494a,3,ang,0,dir*.39)
      }
    }
    box(x,y+5.89,z,12*s,.32,.4,ink)
  }
  if(levels>1){
    const top=2.5+levels*4.12
    rod(x,top+2,z,.19,4,gold)
    for(let i=0;i<8;i++)rod(x,top+i*.35,z,1.28-i*.11,.16,0xa5783a,2,cap)
  }
}
function grave(x,z){
  block(x,z,.44)
  claim(x,z,.62)
  moonShade(x,z,.86,.58,2.92,.73)
  for(let j=0;j<3;j++)box(x,.13+j*.19,z,1.14-j*.22,.206,.96-j*.15,granite,7)
  const lean=(rand()-.5)*.12
  box(x,1.11,z,.50,1.27,.39,0x797b75,18,lean)
  box(x-.637*sin(lean),1.11+.637*cos(lean),z,.464,.049,.356,0x747574,7,lean)
  box(x,.601,z,.689,.094,.57,0x565859,7)
}
// One hand-shaped branching spray is reused at many angles and scales.
common.foliage.value=canvasMap(512,ctx=>{
  function twig(x,y,angle,len,level){
    let a=x+len*sin(angle),b=y-len*cos(angle)
    ctx.strokeStyle='#423d35';ctx.lineWidth=level**1.32
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.stroke()
    if(level>0){
      for(let i=-1;i<=1;i++)twig(a,b,angle+.63*i+rand()*.42-.21,len*(.6+rand()*.19),level-1)
    }else{
      for(let j=0;j<17;j++){
        let px=a+rand()*62-31,py=b+rand()*62-31,rot=rand()*TAU,r=7+rand()*14
        let c=95+rand()*160|0
        ctx.fillStyle='rgb('+c+','+c+','+c+')'
        ctx.beginPath();ctx.moveTo(px,py)
        for(let k=-4;k<=4;k++){
          const radius=k%2===0?r*(1-abs(k)*.14):r*.31
          ctx.lineTo(px+sin(rot+k*.42)*radius,py-cos(rot+k*.42)*radius)
        }
        ctx.fill()
      }
    }
  }
  twig(256,513,0,132,4)
})
function limb(x,y,z,a,b,c,w){
  const len=hypot(a-x,b-y,c-z)
  put(branch,2,0x271f19,(a+x)*.5,(b+y)*.5,(c+z)*.5,w,len,w,-Math.acos((b-y)/len),Math.atan2(z-c,a-x))
}
function tree(x,z,w,maple=false){
  if(abs(x)<95&&abs(z)<94&&reserved(x,z)||crowded(x,z,w*.75))x=Math.sign(x||1)*142
  const h=maple?7+rand()*3:11+rand()*12
  const color=maple?[0xb51e09,0xff4e06,0xae1409,0xde3011]:[0x11251f,0x192e26,0x263528]
  // The trunk flares to about .58 w at the ground.
  block(x,z,w*.58)
  shadow(x,z,4*w,.48)
  moonShade(x,z,h*.43,w*.69,h*1.37,.68)
  for(let j=0;j<4;j++)moonShade(x+1.66*cos(j*2.4),z+1.66*sin(j*2.4),h*.78,2.6,2.8,.4)
  const ox=rand()-.5,oz=rand()-.5
  limb(x,-.52,z,x+ox,h-.4,z+oz,w*1.11)
  if(w>.83)for(let i=0;i<6;i++)limb(x,1.18,z,x+cos(i)*w*1.3,-.19,z+sin(i)*w*1.3,w*.46)
  for(let i=0;i<5;i++)put(crown,5,color[i%color.length],x+ox,h-1.35,z+oz,4.34,3.9,1,.11,i*1.25,.66)
  for(let j=0;j<(maple?11:5);j++){
    let dir=j*2.4+rand(),l=maple?1.7+rand()*2.7:1.2+rand()*2.2
    let a=x+sin(dir)*l,b=(maple?3.8:4)+j*(h-3)/ (maple?12:6)+rand(),c=z+cos(dir)*l
    limb(x+ox*b/h,b-1.5,z+oz*b/h,a,b,c,w*.26)
    for(let q=0;q<(maple?6:2);q++){
      let d=dir+(q%3-1)*.96+(q>2?1.35:0)
      put(crown,5,color[rand()*color.length|0],a,b+rand()*.08,c,3.3+rand()*2.4,2.61+rand()*1.65,1,rand()-.5,d,rand()*1.25+.38)
    }
  }
}
const rockPose=new T.Object3D(),rockPoint=new T.Vector3()
function rockReach(w,h,d,rz,ry,rx){
  rockPose.scale.set(w,h,d);rockPose.rotation.set(rx,ry,rz,'YXZ');rockPose.updateMatrix()
  const points=stoneGeo.attributes.position,lift=h*.21-.12
  let radius=0,height=0
  for(let i=0;i<points.count;i++){
    rockPoint.fromBufferAttribute(points,i).applyMatrix4(rockPose.matrix)
    const y=rockPoint.y+lift
    height=Math.max(height,y)
    if(y>.05&&y<2.2)radius=Math.max(radius,hypot(rockPoint.x,rockPoint.z))
  }
  return {radius,height}
}
function rock(x,z,w,h){
  // Reserve a full paving width for both approaches to each bridge.
  if(abs(abs(x)-52)<3.5)x+=Math.sign(x)*7
  if(abs(abs(z)-52)<3.5)z-=Math.sign(z)*7
  if(reserved(x,z)||crowded(x,z,w*.5))x=Math.sign(x||1)*142
  const d=w*(.67+rand()*.51),rz=rand()*.7,ry=rand()*PI,rx=rand()*.42
  // Collide with the stone's real outline. Tilted boulders reach well past
  // their nominal width, and only pebbles under knee height can be crossed.
  const top=rockReach(w,h,d,rz,ry,rx)
  if(touchesRoad(x,z,top.radius+.24))return
  put(stoneGeo,7,0x545653,x,h*.21-.12,z,w,h,d,rz,ry,rx)
  if(top.height>.3)block(x,z,Math.max(.1,top.radius-.12))
  else shadow(x,z,w,.36)
}
function tuft(x,z,s){
  for(let j=0;j<7;j++){
    let a=rand()*TAU,h=(.45+rand()*.64)*s
    put(grassBlade,6,j%2?0x778144:0x42522c,x+sin(a)*.14,h*.32,z+cos(a)*.14,.035+s*.068,h,1,rand()-.5,a,rand()*.92)
  }
}
function fallenLeaf(){
  const shape=new T.Shape()
  shape.moveTo(0,-.5)
  for(let i=-5;i<=5;i++){
    const r=i%2 ? .58-abs(i)*.038 : .18
    shape.lineTo(sin(i*.413)*r,cos(i*.413)*r)
  }
  shape.lineTo(0,-.5)
  return new T.ShapeGeometry(shape).rotateX(-PI/2)
}
const leafGeo=fallenLeaf()
function scatter(){
  // Leaves, needles and creek stones are kept clear of the major paths.
  const positions=grassBlade.attributes.position
  for(let i=0;i<positions.count;i++){
    const y=positions.getY(i)+.5
    positions.setX(i,positions.getX(i)*(1.-y*y))
    positions.setZ(i,.34*y*y)
  }
  grassBlade.computeVertexNormals()
  for(let i=0;i<2600;i++){
    let x=rand()*180-90,z=rand()*180-90
    if(abs(x)<4.9||abs(abs(x)-52)<3.8||abs(z)<4||abs(abs(z)-52)<3.8||waterLine(z))continue
    if((abs(x)<10&&z<-50)||(abs(x)>42&&abs(z)<12))continue
    if(abs(x)<11&&z>42)continue
    if(x>16&&x<45&&z<-8&&z>-42){
      for(let j=0;j<3;j++){
        let a=x+rand()*2,b=z+rand()*2,h=7+rand()*7
        rod(a,h*.5,b,.16,h,0x414d22)
        for(let k=1;k<9;k++)rod(a,k*1.15,b,.19,.065,0x1e2613)
        block(a,b,.06)
      }
    }else if(i<1770)tree(x,z,.33+rand()*.97,i%9===0||(x<-15&&z<0&&i%4===0))
    else rock(x,z,1+rand()*3,rand()*2.6)
  }
  for(let i of [-1,1]){
    for(const z of [64,59,54.8,48,43,38]){
      tree(i*(5.05+rand()*1.6),z,1.18+rand()*.52,z===54.8||z===43||z===59)
    }
    for(let j=0;j<30;j++)rock(i*(3.6+rand()*5),37+rand()*31,.59+rand()*2.4,.44+rand()*1.3)
    for(let j=0;j<70;j++)rock(i*(4+rand()*68),j%2?22-rand()*2:34+rand()*2,1+rand()*3,.6+rand()*2)
  }
  for(let i=0;i<3400;i++){
    let x=rand()*126-63,z=rand()*136-68
    if(i<1900){
      x=(i%2?1:-1)*(1.68+rand()*3.4)
      if(i%3===0)[x,z]=[z,x]
    }
    if(abs(x)<1.63||abs(z)<1.62||waterLine(z))continue
    tuft(x,z,.14+rand()*.65)
  }
  for(let i=0;i<5100;i++){
    let x=(rand()-.5)*10,z=rand()*130-65
    if(i%3===0)[x,z]=[z,x]
    if(waterLine(z)||abs(x)<.88&&rand()>.22)continue
    const w=rand()*.138+.034
    put(leafGeo,7,[0xb9410c,0xcd260a,0xb1661a,0x4a321c][i%4],x,(abs(x)<1.62||abs(z)<1.62 ? .075:.018)+rand()*.008,z,w*1.32,1,w*1.21,.045,TAU*rand())
  }
  for(let i=0;i<220;i++){
    let angle=rand()*TAU
    const height=16+sin(angle*13)*7+sin(angle*21)*5+rand()*8
    put(stoneGeo,10,0x142936,sin(angle)*163,-4,cos(angle)*163,17+rand()*29,height*2,32,rand()-.5,angle)
  }
}
function landscape(){
  for(const [z,d] of [[-71,186],[99,130]])box(0,-.17,z,330,.34,d,0x35372a,0)
  box(0,-.124,28,330,.17,12.1,0x163538,8)
  // End the central approach at the temple steps.
  for(let i=-69;i<=69;i++){
    if(i>=-60&&!waterLine(i))road(0,i)
    for(let a of [-52,52]){
      if(abs(i)<53){
        if(abs(i)>2)road(i,a,true)
        if(abs(i)>2&&abs(i)<51&&!waterLine(i))road(a,i)
        if(a<0&&abs(i)>2)road(i,0,true)
      }
    }
  }
  for(let a of [-100,-52,52,100]){
    for(let i=22;i<=34;i++)box(a,.03,i,sideBridgeEdge*2,.16,.972,oak,3)
    for(let i of [-1,1]){
      box(a+i*sideBridgeEdge,.73,28,.18,.15,13,red)
      for(let b=22;b<=34;b+=2){
        box(a+i*sideBridgeEdge,.42,b,.22,.96,.22,oak,2)
        rod(a+i*sideBridgeEdge,.91,b,.25,.12,gold)
        block(a+i*sideBridgeEdge,b,.12)
      }
    }
  }
  bridge()
  gate(0,EXIT,1.52,true)
  gate(0,38,1.08,true)
  gate(0,14,1.2,true)
  for(let i=0;i<10;i++)gate(0,-9-i*3.5,1.13,i%3===0)
  gate(0,-47,1.59,true)
  for(let i of [-1,1]){
    for(let z of [59.5,54.6,46,36,18,8,-5,-28.25,-44,-49])toro(i*2.48,z,z===59.5?1.06:.88)
    for(let j=7;j<=49;j+=7){
      toro(i*j,j%2?2.43:-2.43,.95)
      toro(i*54.48,-j,.88)
      toro(i*49.48,j,.85)
      toro(i*j,-54.46,.95)
      toro(i*j,54.52,.81)
    }
  }
  building(-60,-8.6,5)
  building(60,-8.6,1,true)
  building(0,-64,1)
  for(let i=-2;i<=2;i++)for(let j=0;j<5;j++){
    grave(-44+i*1.88,4+j*2.3)
    grave(-60+i*1.81,4+j*2.12)
  }
  scatter()
}
