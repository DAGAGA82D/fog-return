const bag=toolsInfo.map(()=>0),effects=toolsInfo.map(()=>0),supplies=[]
function modelOf(kind){
  const body=new T.Group()
  const color=toolsInfo[kind].color
  const enamel=new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.36,roughness:.2,metalness:.12})
  const cord=(pts,r=.009)=>mount(body,filament(pts,r),fineThread)
  if(kind===0){
    mount(body,new T.SphereGeometry(.188,36,16),enamel,0,.085,0).scale.z=.152
    for(const [r,w] of [[.195,.019],[.167,.005],[.126,.0025]])mount(body,new T.TorusGeometry(r,w,8,48),metal,0,.085,.017)
    const studs=[]
    for(let j=0;j<24;j++){
      const a=TAU*j/24
      studs.push(new T.SphereGeometry(j%3?.007:.012,8,6).translate(.196*sin(a),.085+.196*cos(a),.034))
    }
    mount(body,weld(studs),metal)
    mount(body,brassRosette,metal,0,.085,.031).scale.setScalar(.32)
    mount(body,spin([[.001,-.369],[.038,-.357],[.026,-.318],[.022,-.194],[.054,-.154],[.041,-.112],[.023,-.089]]),metal)
    mount(body,new T.CylinderGeometry(.026,.027,.119,12),fineThread,0,-.249,0)
  }else if(kind===1){
    mount(body,spin([[.001,-.106],[.14,-.106],[.191,-.12],[.198,-.094],[.164,-.05],[.135,.037],[.125,.139],[.095,.184],[.043,.202],[.001,.201]]),metal)
    for(const [h,r] of [[-.092,.192],[.035,.137],[.135,.126]])mount(body,new T.TorusGeometry(r,.009,8,32),fineThread,0,h,0).rotation.x=PI/2
    cord([[-.047,.202,0],[-.06,.276,0],[0,.326,0],[.06,.276,0],[.047,.202,0]],.015)
    mount(body,new T.SphereGeometry(.048,14,12),enamel,0,-.123,0)
    mount(body,brassRosette,metal,0,.077,.134).scale.setScalar(.158)
    mount(body,tasselShape,fineThread,0,.087,0).scale.setScalar(.679)
  }else{
    mount(body,spin([[.001,-.249],[.114,-.249],[.13,-.223],[.158,-.146],[.159,-.086],[.13,-.022],[.083,.032],[.104,.096],[.087,.149],[.044,.188],[.048,.248],[.001,.248]],36),enamel)
    for(const [h,r] of [[-.23,.13],[.03,.086],[.233,.053]])mount(body,new T.TorusGeometry(r,.013,8,32),metal,0,h,0).rotation.x=PI/2
    for(const s of [-1,1])cord([[0,.038,.086],[.082*s,.078,.10],[.146*s,.048,.05],[.018*s,.021,.099],[s*.094,-.064,.153]])
    mount(body,new T.CylinderGeometry(.036,.029,.075,14),fineThread,0,.274,0)
    mount(body,brassRosette,metal,0,-.109,.162).scale.setScalar(.265)
  }
  glow(0,0,-.07,color,1.93,.87,body)
  body.userData.kind=kind
  return body
}
const supplySites=[
  [[.6,47],[-.8,37],[-11,52],[11,52],[0,68],[0,89],[-32,52],[32,52]],
  [[0,6],[0,-22],[0,-41],[-17,0],[17,0],[0,16],[-13,-52],[13,-52]],
  ...[-1,1].map(s=>[[s*52,38],[s*52,14],[s*52,-22],[s*52,-41],[s*73,0],[s*52,65],[s*52,-68],[s*68,-52]]),
  ...[-1,1].map(s=>[[s*100,-75],[s*100,-23],[s*100,18],[s*100,63],[s*86,96],[s*27,96],[s*32,-96],[s*84,-96],[s*69,52]])
].flat().filter(([x,z])=>free(x,z))
// Only five slots live in the world. Two models of each kind leave one in
// reserve, keeping all three tools obtainable without allocating on pickup.
const supplyModels=toolsInfo.flatMap((_,i)=>{
  const model=modelOf(i)
  const copies=Math.ceil(supplyRules.count/toolsInfo.length)
  return Array.from({length:copies},(_,j)=>j?model.clone():model)
})
const chooseSupply=options=>options[Math.floor(Math.random()*options.length)]
for(let j=0;j<supplyRules.count;j++){
  const a=new T.Group()
  a.visible=false
  S.add(a);supplies.push(a)
}
function supplyPoint(starting){
  const open=supplySites.filter(([a,b])=>
    (a-playerPos.x)**2+(b-playerPos.z)**2>=supplyRules.spacing**2&&
    supplies.every(other=>!other.visible||(a-other.position.x)**2+(b-other.position.z)**2>=supplyRules.spacing**2))
  if(starting)return chooseSupply(open)
  // Use this frame's yaw before the camera turns, also keeping reflections
  // out of view. Near the map edge we can spawn beyond draw range instead.
  const behind=open.filter(([a,b])=>(a-playerPos.x)*sin(yaw)+(b-playerPos.z)*cos(yaw)>10)
  return chooseSupply(behind.length?behind:open.filter(([a,b])=>(a-playerPos.x)**2+(b-playerPos.z)**2>(supplyRules.range+16)**2))
}
function placeSupply(item,starting=false){
  item.clear()
  const entry=starting&&item===supplies[0]
  const [x,z]=entry?[(Math.random()-.5)*2,54+Math.random()*4]:supplyPoint(starting)
  const model=entry?supplyModels[0]:chooseSupply(supplyModels.filter(m=>!m.parent))
  item.userData.kind=model.userData.kind
  item.add(model)
  item.position.set(x,1.27,z)
  item.visible=true
  model.visible=item.position.distanceToSquared(playerPos)<supplyRules.range**2
}
function scatterSupplies(){
  bag.fill(0);effects.fill(0)
  clearNotice()
  for(const item of supplies){item.visible=false;item.clear()}
  for(const item of supplies)placeSupply(item,true)
}
function useSupply(i){
  const info=toolsInfo[i]
  if(!bag[i])return note('尚未拾取'+info.name)
  if(i===BELL&&!haunted())return note('女鬼尚未現身，先留著鎮魂鈴')
  if(i===MIRROR&&sealCount===3)return note('已集齊三枚封印，返回山門')
  const refresh=effects[i]>0
  bag[i]--
  effects[i]=info.duration
  if(i===MIRROR){mapState();$('map').hidden=false}
  if(refresh)note(info.name+'　效果時間已重設為 '+info.duration+' 秒')
  else note(i===MIRROR?'尋印鏡已開啟　金色菱形為剩餘封印':info.name+'　'+info.effect+'　'+info.duration+' 秒')
  sound([649,987,349][i],1.68,.074,[987,987,698][i])
  if(i===BELL)sound(1479,2.4,.04)
}
function takeSupply(item){
  const i=item.userData.kind, info=toolsInfo[i]
  item.visible=false
  bag[i]++
  placeSupply(item)
  sound(586,.55,.068,880)
  note('拾得'+info.name+'　按 '+(i+1)+' '+info.effect)
}
function nearestSupply(){
  let near
  for(const item of supplies){
    if(!item.visible)continue
    const a=item.position
    const model=item.children[0]
    model.visible=a.distanceToSquared(playerPos)<supplyRules.range**2
    if(!model.visible)continue
    item.rotation.y=Math.atan2(playerPos.x-a.x,playerPos.z-a.z)+.42*sin(time*1.42+a.x)
    item.rotation.z=.088*cos(time*2+a.z)
    a.y=1.27+.088*sin(time*2.1+a.x)
    if(a.distanceToSquared(playerPos)<supplyRules.pickupDistance**2)near=item
  }
  return near
}

// Effect time only advances on active gameplay ticks.
function advanceEffects(dt){
  for(let i=0;i<effects.length;i++)effects[i]=Math.max(0,effects[i]-dt)
}
