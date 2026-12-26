// A shrine cabinet is built from shared parts, just like the lanterns.
// The gap in the woodwork is the actual view from the hiding camera.
const shelters=[],shelterCells=new Map()
const cabinetBox=(x,y,z,w,h,d)=>cube.clone().scale(w,h,d).translate(x,y,z)
const cabinetWood=weld([
  cabinetBox(0,.12,0,1.56,.24,1.26),
  cabinetBox(0,1.26,-.53,1.4,2.08,.093),
  cabinetBox(0,2.31,0,1.86,.14,1.56),
  cabinetBox(0,2.46,0,1.56,.17,1.34),
  cabinetBox(0,2.585,0,1.24,.11,1.05),
  ...[-1,1].flatMap(s=>[
    cabinetBox(s*.664,1.25,0,.086,2,.99),
    cabinetBox(s*.317,.568,.539,.621,.773,.066),
    cabinetBox(s*.317,1.88,.539,.621,.74,.066),
    ...[.19,.39,.576].map(u=>cabinetBox(s*u,1.235,.543,.032,.60,.054))
  ])
])
const cabinetRed=weld([
  ...[-1,1].flatMap(s=>[
    cabinetBox(s*.683,1.22,.531,.122,2.05,.14),
    cabinetBox(s*.493,1.907,.579,.132,.54,.028)
  ]),
  ...[.26,.939,1.536,2.21].map(h=>cabinetBox(0,h,.58,1.48,.087,.099)),
  cabinetBox(0,2.37,0,1.88,.036,1.57)
])
const cabinetTrim=weld([
  ...[-1,1].flatMap(s=>[
    cabinetBox(s*.678,1.23,.616,.014,1.95,.023),
    new T.TorusGeometry(.071,.014,5,14).translate(s*.115,.796,.61),
    cabinetBox(s*.11,.883,.599,.046,.048,.06)
  ]),
  ...[.31,1.58,2.16].map(h=>cabinetBox(0,h,.618,1.26,.019,.042))
])
const cabinetSign=weld([cabinetBox(0,1.874,.597,.437,.508,.052),
  ...[-1,1].map(s=>cabinetBox(s*.724,1.81,0,.058,.574,.501))])
common.hideMark={value:canvasMap(256,(g,n)=>{
  g.fillStyle='#501312';g.fillRect(0,0,n,n)
  g.strokeStyle='#e6bb74';g.lineWidth=5;g.strokeRect(6,6,244,244)
  g.lineWidth=2;g.strokeRect(16,16,224,224)
  g.font='bold 177px "Kaiti TC","STKaiti","Songti TC",serif'
  g.fillStyle='#ffe4a8';g.textAlign='center';g.textBaseline='middle';g.fillText('隱',128,131)
})}
detailLevel(cabinetWood,17,cabinetBox(0,1.2,0,1.38,2.38,1.11),65)
detailLevel(cabinetRed,17,weld([cabinetBox(0,2.32,0,1.86,.15,1.51),cabinetBox(0,1.82,.56,1.42,.73,.04)]),65)
detailLevel(cabinetTrim,12,cabinetBox(0,2.16,.618,1.26,.019,.042),26)
detailLevel(cabinetSign,19,cabinetSign,54)

function buildShelters(){
  function place(u,v,horizontal,side){
    // Try the opposite verge or slide a few metres if a lantern, tree,
    // bridge, altar or building occupies the first choice.
    for(const offset of [0,2,-2,4,-4])for(const s of [side,-side]){
      const a=u+(horizontal?offset:0),b=v+(horizontal?0:offset)
      const nx=horizontal?0:s,nz=horizontal?s:0,x=a-2.78*nx,z=b-2.78*nz
      if(waterLine(z)||waterLine(b)||!free(a,b))continue
      // Sliding along one road must not put the cabinet on a crossing.
      if(touchesRoad(x,z,1.04))continue
      let clear=true
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
        if(!free(x+i*.94,z+j*.94))clear=false
      }
      if(!clear||pools.some(pool=>pool.some(([h,k])=>(h-x)**2+(k-z)**2<16)))continue
      const angle=Math.atan2(nx,nz),spot={x,z,nx,nz,yaw:angle+PI}
      shelters.push(spot)
      block(x,z,.79)
      moonShade(x,z,1.25,1.55,4.7,.79)
      for(const [shape,type,color] of [[cabinetWood,2,0x452b23],[cabinetRed,3,0xa52116],
        [cabinetTrim,12,0xc99956],[cabinetSign,19,0xffffff]]){
        put(shape,type,color,x,0,z,1,1,1,0,angle)
      }
      // Index all cells touched by the interaction radius once.
      for(let i=Math.floor((x-3)/5);i<=Math.floor((x+3)/5);i++)
        for(let j=Math.floor((z-3)/5);j<=Math.floor((z+3)/5);j++){
          const id=i*100+j
          if(!shelterCells.has(id))shelterCells.set(id,[])
          shelterCells.get(id).push(spot)
        }
      return
    }
  }
  for(const z of [43,11,-16,-43,-89,86])place(0,z,false,1)
  for(const side of [-1,1]){
    for(const x of [52,100])for(const z of [-83,-61,-25,10,40,76])place(side*x,z,false,side)
    for(const z of [0,52,-52,96,-96])for(const x of (abs(z)===96?[26,74]:[18,39,76]))place(side*x,z,true,z>0?-1:1)
  }
}
function nearestShelter(){
  const local=shelterCells.get(cellId(playerPos.x,playerPos.z))
  if(!local)return null
  for(const spot of local){
    const dx=playerPos.x-spot.x,dz=playerPos.z-spot.z
    if(dx*spot.nx+dz*spot.nz<.85||dx*dx+dz*dz>9)continue
    if(clearPath(playerPos.x,playerPos.z,spot.x+spot.nx*1.18,spot.z+spot.nz*1.18))return spot
  }
  return null
}
