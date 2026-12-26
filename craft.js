// Shared mesh builders for turned stone, thread, cloth and sculpted surfaces.
const gauss=(x,y)=>Math.exp(-x*x-y*y)
let detailSeed=4397
const variation=()=> (detailSeed=detailSeed*16807%2147483647)/2147483647
const vec=(...p)=>new T.Vector3(...p)
const spin=(profile,segments=28)=>new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),segments)
function surface(cols,rows,sample,reverse=false){
  const points=[],uv=[],idx=[]
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const u=i/cols,v=j/rows
    const [x,y,z,s=u,t=v]=sample(u,v)
    points.push(x,y,z);uv.push(s,t)
    if(i&&j){
      const d=j*(cols+1)+i,b=d-cols-1,a=b-1,c=d-1
      if(reverse)idx.push(a,c,b,b,c,d)
      else idx.push(a,b,c,b,d,c)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(idx);geo.computeVertexNormals()
  return geo
}
function filament(points,width,segments=24,sides=6){
  const curve=new T.CatmullRomCurve3(points.map(p=>vec(...p)))
  curve.arcLengthDivisions=segments*2
  const frame=curve.computeFrenetFrames(segments,false)
  const path=curve.getSpacedPoints(segments)
  return surface(sides,segments,(u,v)=>{
    const j=Math.round(v*segments),r=typeof width==='function'?width(v):width
    const p=path[j].clone().addScaledVector(frame.normals[j],cos(TAU*u)*r)
    p.addScaledVector(frame.binormals[j],sin(TAU*u)*r)
    return p.toArray()
  })
}
// Bake fine static pieces into a single draw call per material.
function weld(parts){
  const out=new T.BufferGeometry(),index=[]
  for(const name of ['position','normal','uv']){
    const length=parts.reduce((n,geo)=>n+geo.attributes[name].array.length,0)
    const data=new Float32Array(length)
    let at=0
    for(const geo of parts){
      const array=geo.attributes[name].array
      if(name==='position'){
        const start=at/3
        if(geo.index)for(const i of geo.index.array)index.push(start+i)
        else for(let i=0;i<array.length/3;i++)index.push(start+i)
      }
      data.set(array,at)
      at+=array.length
    }
    out.setAttribute(name,new T.BufferAttribute(data,name==='uv'?2:3))
  }
  return out.setIndex(index)
}
function mount(parent,geometry,material,x=0,y=0,z=0){
  const mesh=new T.Mesh(geometry,material)
  mesh.position.set(x,y,z);parent.add(mesh)
  return mesh
}
function drawLine(ctx,points,color,width,closed=false){
  ctx.beginPath()
  points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y))
  if(closed)ctx.closePath()
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()
}
const metal=new T.MeshStandardMaterial({color:0xf4b555,metalness:.38,roughness:.29,emissive:0x704117})
const fineThread=new T.MeshStandardMaterial({color:0xb01313,roughness:.78,emissive:0x370909})
function brocade(index){
  const tex=canvasMap(768,(g,n)=>{
    const base=['#811418','#0a4244','#321d48'][index],bright='#ffdb88'
    g.fillStyle=base;g.fillRect(0,0,n,n)
    for(let y=0;y<850;y+=32)for(let x=-48;x<850;x+=96){
      for(let r=10;r<52;r+=10){
        g.beginPath()
        g.ellipse(x+(y%64?48:0),y,r,r*.65,0,PI,TAU)
        g.strokeStyle='#edb45c58';g.lineWidth=2.4;g.stroke()
      }
    }
    for(let j=0;j<n;j+=4){g.fillStyle='#16091c37';g.fillRect(0,j,n,1)}
    for(const margin of [38,52,73]){
      const m=margin,b=n-margin
      drawLine(g,[[m,110],[157,m*.68],[611,m*.68],[b,110],[b,b*.985],[m,b*.985]],bright,m===52?6:3,true)
    }
    g.fillStyle='#eed39a';g.fillRect(241,160,286,478)
    g.strokeStyle='#b48144';g.lineWidth=7;g.strokeRect(255,168,258,460)
    g.fillStyle='#371712';g.textAlign='center';g.textBaseline='middle'
    g.font='bold 191px "Kaiti TC", "Songti TC", serif'
    const name=['祓厄','鎮魂','封魔'][index]
    g.fillText(name[0],384,286);g.fillText(name[1],384,494)
    g.fillStyle='#b12719';g.fillRect(441,545,59,58)
    g.fillStyle='#ffe1ab';g.font='44px serif';g.fillText('印',470,576)
    for(const side of [-1,1])for(let j=0;j<5;j++){
      const x=384+side*218,y=210+90*j
      for(let i=0;i<6;i++){
        g.beginPath();g.ellipse(x+28*sin(i*PI/3),y+18*cos(i*PI/3),8,14,-i*PI/3,0,TAU)
        g.fillStyle=bright;g.fill()
      }
    }
  })
  tex.colorSpace=T.SRGBColorSpace
  return tex
}
function sealToken(_,i){
  const a=new T.Group()
  a.visible=false;S.add(a)
  const map=brocade(i)
  const textile=new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffda98,emissiveIntensity:.84,roughness:.72,bumpMap:map,bumpScale:.0013})
  const profile=[[-.17,-.266],[.17,-.266],[.17,.2],[.104,.266],[-.104,.266],[-.17,.2]]
  const shape=new T.Shape(profile.map(v=>new T.Vector2(...v)))
  const pouch=new T.ExtrudeGeometry(shape,{depth:.042,bevelEnabled:true,bevelThickness:.014,bevelSize:.013,bevelSegments:4}).translate(0,0,-.021)
  const {position,uv}=pouch.attributes
  for(let j=0;j<position.count;j++){
    const x=position.getX(j),y=position.getY(j)
    uv.setXY(j,x/.375+.5,y/.565+.5)
  }
  mount(a,pouch,textile)
  const cords=[],trim=[],fringe=[]
  for(const s of [-1,1]){
    const loop=[[0,.206,.052],[s*.082,.241,.055],[s*.106,.307,.046],[s*.037,.282,.051],[0,.21,.061],[s*.08,.164,.065],[s*.091,.102,.04]]
    cords.push(filament(loop,.010))
    trim.push(filament(loop.map(([x,y,z])=>[x,y,z+.009]),.0025))
    trim.push(filament([[s*.05,.267,0],[s*.041,.38,0],[0,.43,0]],.006))
    for(let j=0;j<14;j++){
      const x=s*(.002+j*.0023),z=sin(j*8)*.014
      fringe.push(filament([[x*.31,-.336,z*.5],[x*.76,-.40,z],[x,-.493+variation()*.018,z]],v=>.0029-.0017*v,7,4))
    }
  }
  mount(a,weld(cords),fineThread);mount(a,weld(trim),metal)
  const tassel=mount(a,weld(fringe).translate(0,.336,0),fineThread,0,-.336,0)
  a.userData.tassel=tassel
  mount(a,spin([[0,-.37],[.026,-.36],[.025,-.347],[.013,-.343],[.027,-.323],[.015,-.296],[.01,-.26],[0,-.26]]),metal)
  mount(a,new T.SphereGeometry(.023,18,12),metal,0,.212,.069)
  glow(0,0,-.066,0xffb844,2.38,.87,a)
  return a
}
// Turned stone profiles include the underside, bevels, drip edge and finial.
const towerBase=spin([[.001,0],[.5,0],[.5,.083],[.461,.128],[.397,.128],[.341,.193],[.351,.241],[.299,.282],[.225,.31],[.209,.384],[.168,.41],[.153,.67],[.179,.802],[.214,.831],[.193,.863],[.241,.901],[.359,.93],[.417,.975],[.43,1.021],[.39,1.068],[.32,1.091],[.001,1.091]],12)
const towerRoof=spin([[.001,1.659],[.33,1.66],[.358,1.704],[.411,1.704],[.414,1.744],[.608,1.775],[.646,1.84],[.603,1.833],[.496,1.838],[.334,1.886],[.242,1.933],[.178,2.034],[.198,2.061],[.17,2.09],[.111,2.092],[.088,2.13],[.132,2.17],[.116,2.23],[.06,2.272],[.001,2.361]],8)
const lattice=weld(Array.from({length:4},(_,i)=>{
  const parts=[]
  for(const a of [-1,1]){
    parts.push(cube.clone().scale(.045,.593,.05).translate(a*.255,1.378,.257))
    for(let j=0;j<2;j++)parts.push(cube.clone().scale(.167,.021,.022).rotateZ(a*(j?1:-1)*PI/4).translate(a*.061,1.246+j*.265,.26))
    parts.push(cube.clone().scale(.52,.026,.023).translate(0,1.378+a*.219,.258))
    parts.push(cube.clone().scale(.019,.42,.021).translate(a*.128,1.378,.258))
  }
  parts.push(new T.TorusGeometry(.108,.017,5,20).translate(0,1.378,.265))
  return weld(parts).rotateY(i*PI/2)
}))
const ridges=weld(Array.from({length:8},(_,i)=>filament([[0,2.036,.15],[0,1.941,.244],[0,1.879,.39],[0,1.843,.501],[0,1.855,.641]],v=>.032-.014*v,10,5).rotateY(i*PI/4)))
const lanternSkin=spin(Array.from({length:37},(_,i)=>{
  const t=i/36
  return [.169+.118*sin(t*PI)**.64+(i%2)*.009,(t-.5)*.7]
}),20)
const tasselShape=spin([[0,-.66],[.074,-.655],[.054,-.562],[.038,-.49],[.05,-.477],[.056,-.458],[.021,-.422],[.018,-.358]],12)
function paper(x,y,z,size=1){
  const s=size
  rod(x,y+.616*s,z,.021,.59*s,ink)
  put(lanternSkin,11,0xff5214,x,y,z,s,s,s)
  for(const i of [-1,1]){
    rod(x,y+i*.363*s,z,.382*s,.07*s,ink)
    rod(x,y+i*.339*s,z,.401*s,.018*s,gold,12)
    rod(x,y+i*.393*s,z,.322*s,.025*s,gold,12)
  }
  put(tasselShape,3,red,x,y,z,s,s,s)
  rod(x,y-.495*s,z,.103*s,.044*s,gold,12)
  glow(x,y,z,0xff531b,4.13*s,.82)
  illuminate(x,y,z,5.5*s)
}
function toro(x,z,s=1){
  block(x,z,.36*s)
  claim(x,z,.49*s)
  moonShade(x,z,.94*s,.43*s,3.1*s,.65)
  moonShade(x,z,1.83*s,1.22*s,.88*s,.8)
  const y=groundY(x,z)
  put(towerBase,7,granite,x,y,z,s,s,s)
  put(towerRoof,7,0x727871,x,y,z,s,s,s)
  put(ridges,7,0x677064,x,y,z,s,s,s)
  put(lattice,12,0x413524,x,y,z,s,s,s)
  box(x,y+1.385*s,z,.48*s,.566*s,.48*s,0xff7324,4)
  glow(x,y+1.36*s,z,0xff6c2a,4.04*s,.84)
  illuminate(x,y+1.38*s,z,6*s)
}
const rope=weld(Array.from({length:3},(_,i)=>{
  const path=[]
  for(let j=0;j<=244;j++){
    const a=j*PI/4+i*TAU/3, u=j/122-1
    const r=.023+.023*(1-u*u)
    path.push([2.15*u,3.029+.4*u*u+r*sin(a),r*cos(a)])
  }
  return filament(path,v=>.029+.017*sin(v*PI),340,6)
}))
const tassels=weld(Array.from({length:6},(_,i)=>{
  const x=(i-2.5)*.682,y=3+.4*(x/2.15)**2
  return spin([[.001,-.515],[.077,-.49],[.042,-.24],[.069,-.214],[.072,-.181],[.03,-.127],[.026,0]],10).translate(x,y,0)
}))
const paperFolds=weld(Array.from({length:5},(_,i)=>{
  const x=(i-2)*.682,y=3+.4*(x/2.15)**2
  return weld(Array.from({length:6},(_,j)=>cube.clone().scale(.147,.142,.008)
    .rotateZ(j%2?.63:-.61).translate(x+(j%2)*.047,y-.103*j-.08,.055+.014*j)))
}))
function rosette(petal,sides,segments){
  const parts=Array.from({length:10},(_,i)=>petal.clone().scale(.095,.235,.069)
    .translate(0,.146,0).rotateZ(i*PI/5))
  parts.push(new T.TorusGeometry(.275,.016,sides,segments),petal.clone().scale(.14,.14,.116))
  return weld(parts)
}
const brassRosette=rosette(ball,5,30)

// Keep the outline and original material when individual facets become tiny.
detailLevel(towerBase,16,spin([[0,0],[.49,0],[.49,.11],[.175,.39],[.175,.83],[.422,.965],[.396,1.09],[.01,1.09]],8),70)
detailLevel(towerRoof,16,spin([[.001,1.66],[.36,1.66],[.63,1.84],[.38,1.86],[.148,2.04],[.001,2.33]],8),70)
detailLevel(ball,10,new T.SphereGeometry(.5,8,5))
detailLevel(brassRosette,12,rosette(new T.SphereGeometry(.5,6,4),3,14),68)
detailLevel(rope,20,filament(Array.from({length:13},(_,i)=>{
  const u=i/6-1
  return [2.15*u,3.029+.4*u*u,0]
}),v=>.052+.038*sin(v*PI),20,6))
detailLevel(lanternSkin,15,spin(Array.from({length:9},(_,i)=>{
  const v=i/8
  return [.173+.118*sin(v*PI)**.64,(v-.5)*.7]
}),10))
detailLevel(lattice,16,weld(Array.from({length:4},(_,i)=>{
  const bars=[cube.clone().scale(.045,.593,.05).translate(.255,1.378,.257)]
  for(const side of [-1,1]){
    bars.push(cube.clone().scale(.52,.026,.023).translate(0,1.378+side*.219,.258))
  }
  bars.push(new T.TorusGeometry(.108,.017,3,8).translate(0,1.378,.265))
  return weld(bars).rotateY(i*PI/2)
})))
detailLevel(ridges,13,weld(Array.from({length:8},(_,i)=>
  filament([[0,2.036,.15],[0,1.879,.39],[0,1.855,.641]],.024,3,3).rotateY(i*PI/4)
)),46)
const column=new T.CylinderGeometry(.48,.5,1,32)
const gateCrest=canvasMap(512,(g,n)=>{
  g.fillStyle='#1a1715';g.fillRect(0,0,n,n)
  g.strokeStyle='#bf8a42';g.lineWidth=6
  g.strokeRect(16,12,480,488);g.lineWidth=2;g.strokeRect(26,19,460,474)
  g.font='bold 202px "Kaiti TC","Songti TC",serif';g.textAlign='center';g.fillStyle='#f7d386'
  g.save();g.translate(256,0);g.scale(1.47,1);g.fillText('霧',0,228);g.fillText('隱',0,441);g.restore()
})
common.crest={value:gateCrest}
function gateDetails(x,z,s,ornate){
  for(const i of [-1,1]){
    const X=x+i*2.14*s
    for(const y of [.82,3.681,4.35]){
      for(let j=0;j<12;j++){
        const a=j*TAU/12
        put(ball,12,gold,X+.302*s*sin(a),y*s,z+.302*s*cos(a),.044*s,.044*s,.044*s)
      }
    }
    for(const face of [-1,1]){
      const size=.535*s
      put(brassRosette,12,gold,X,3.68*s,z+.286*s*face,size,size,size)
      if(i===1)box(x,4.09*s,z+.324*s*face,.697*s,1.105*s,.083*s,ink)
      if(i===1)put(plane,13,0xffffff,x,4.09*s,z+.37*s*face,.657*s,1.036*s,1,0,face<0?PI:0)
    }
  }
  if(ornate){
    put(rope,3,0xc69a55,x,0,z,s,s,s)
    put(tassels,3,0xcf9d52,x,0,z,s,s,s)
    put(paperFolds,3,0xfff7e1,x,0,z,s,s,s)
  }
}
const candleHolder=spin([[.001,0],[.112,.001],[.113,.02],[.081,.039],[.056,.04],[.029,.073],[.032,.111],[.091,.135],[.106,.17],[.067,.155],[.001,.143]],18)
const flame=spin([[.001,0],[.021,.013],[.027,.039],[.022,.067],[.001,.146]],12)
const altarLedge=weld([[-.023,1.48,.034,1.067],[.009,1.42,.046,1.026],[-.079,1.319,.087,.928],[-.139,1.222,.067,.87]].map(([y,w,h,d])=>cube.clone().scale(w,h,d).translate(0,y,0)))
function shrine(x,z,lampAxis){
  if(lampAxis)for(const side of [-1,1]){
    if(lampAxis==='x')toro(x+side*1.65,z,1.12)
    else toro(x,z+side*1.85,1.12)
  }
  block(x,z,.54)
  box(x,.465,z,.956,.74,.784,0x351710)
  box(x,.131,z,1.34,.176,1.06,granite,7)
  box(x,.25,z,1.196,.092,.955,ink)
  put(altarLedge,3,red,x,.986,z,1,1,1)
  box(x,.94,z,1.45,.017,1.045,gold,12)
  box(x,.802,z,1.225,.041,.877,gold,12)
  box(x,1.03,z,.654,.03,.427,0x6a0c13)
  for(let f of [-1,1]){
    put(brassRosette,12,gold,x,.533,z+.406*f,.615,.615,.615)
    for(let k of [-1,1]){
      box(x+k*.494,.53,z+.353*f,.111,.56,.116,red,2)
      for(let h of [.318,.737])box(x+k*.494,h,z+.353*f,.126,.046,.133,gold,12)
      for(let h of [.336,.721])box(x+k*.297,h,z+.4*f,.354,.014,.011,gold,12)
      for(let j=0;j<3;j++)box(x+k*(.239+j*.074),.533,z+.394*f,.029,.284,.017,0xab562b,2)
    }
    const a=x+.551*f
    put(candleHolder,12,0xc7914f,a,1.02,z,1,1,1)
    rod(a,1.297,z,.088,.294,0xefe2b0)
    rod(a,1.459,z,.012,.056,ink)
    put(flame,14,0xffcc4e,a,1.456,z,1,1,1)
    glow(a,1.51,z,0xff8a24,.9,1)
    for(let j=0;j<6;j++)put(ball,3,0xe8d7a6,a+.041*sin(j),1.396,z+.041*cos(j),.018,.072+.09*sin(j)**2,.016)
  }
}

// Cast bronze bell with a flared lip, hollow interior, shoulder studs and studs around the striking boss.
const bellBody=spin([[.74,1.06],[1.004,.958],[1.183,.958],[1.184,1.067],[1.115,1.102],[1.048,1.217],[.959,1.52],[.911,2.79],[.888,2.915],[.837,3.049],[.743,3.146],[.52,3.25],[.28,3.29],[0,3.29]],54)
const bellStuds=weld(Array.from({length:78},(_,j)=>{
  const a=TAU*(j%26)/26
  return ball.clone().scale(.088,.088,.146).translate(0,2.494+.144*Math.floor(j/26),.923).rotateY(a)
}))
function castBell(x,y,z){
  put(bellBody,12,0x5c604c,x,y,z,1,1,1)
  put(bellStuds,12,0xb69455,x,y,z,1,1,1)
  for(const [h,w] of [[1.14,1.112],[1.223,1.085],[1.43,1.006],[2.299,.946],[2.37,.942],[2.92,.91]]){
    rod(x,y+h,z,w*2,.044,0xad894e,12,column)
  }
  for(let i=0;i<8;i++){
    const a=i*PI/4
    box(x+.947*sin(a),y+1.875,z+.947*cos(a),.044,.856,.033,0xd6a55d,12,0,a)
    if(i%2===0)put(brassRosette,12,0xbd8a42,x+.977*sin(a),y+1.876,z+.977*cos(a),1.04,1.04,1.04,0,a)
  }
  put(bellLoop,12,0xb69857,x,y+3.464,z,1,1,1)
  rod(x,y+3.76,z,.244,.547,ink,12)
  block(x,z,1.13)
}
const bellLoop=new T.TorusGeometry(.254,.072,8,28)
const foxChest=surface(34,35,(u,v)=>{
  const a=u*TAU,b=.25+.23*gauss((v-.22)*3.35,0)+.111*gauss((v-.68)*5,0)
  const ripple=.017*sin(a*16+v*4)*sin(v*PI)
  return [sin(a)*(b+ripple),.931+v*1.474,(b+ripple)*cos(a)-.15+.353*v*v]
})
const foxMuzzle=surface(36,27,(u,v)=>{
  const a=TAU*u, w=.408*(1-.84*v**.95)+.055*gauss((v-.27)*8,0)
  return [w*sin(a),2.484+.065*v-.762*w*cos(a),.118+v*.916]
})
const foxEar=surface(16,12,(u,v)=>{
  const a=TAU*u,h=(1.01-v)**.83
  return [sin(a)*.164*h,2.664+.635*v,.086+cos(a)*.141*h-.084*v]
})
const foxScarf=surface(42,9,(u,v)=>{
  const a=TAU*u,r=.405+.111*(1-v)+.012*cos(a*13)
  return [r*sin(a),1.873+.217*v-.258*Math.max(0,cos(a))**6*(1-v),.097+r*cos(a)]
})
const foxTail=filament([[.06,1.119,-.36],[.54,1.372,-.644],[.77,1.897,-.66],[.689,2.223,-.81],[.505,2.55,-.618],[.749,3.021,-.451]],v=>.008+.246*sin(v*PI)**.79,36,14)
const brow=filament([[-.086,2.596,.568],[-.221,2.689,.537],[-.391,2.718,.351]],v=>.006+.042*sin(v*PI),16,7)
function reflectedX(geo){
  const copy=geo.clone().scale(-1,1,1),idx=copy.index.array
  for(let i=0;i<idx.length;i+=3)[idx[i+1],idx[i+2]]=[idx[i+2],idx[i+1]]
  return copy
}
const rightBrow=reflectedX(brow),leftTail=reflectedX(foxTail)
function fox(x,z,side){
  block(x,z,.7)
  for(let j=0;j<4;j++)box(x,.125+j*.235,z,1.7-j*.19,.23,1.7-j*.19,granite,7)
  const c=0xbabbb4
  put(foxChest,7,c,x,0,z,1,1,1)
  put(foxMuzzle,7,c,x,0,z,1,1,1)
  put(ball,7,c,x,2.534,z+.087,.82,.786,.85)
  put(ball,7,ink,x,2.556,z+1.019,.174,.14,.149)
  put(side<0?leftTail:foxTail,7,c,x,0,z,1,1,1)
  put(foxScarf,3,red,x,0,z,1,1,1)
  put(brassRosette,12,gold,x,1.907,z+.582,.44,.44,.44)
  for(const i of [-1,1]){
    const a=x+i*.22
    put(foxEar,7,c,x+i*.212,0,z,1,1,1)
    put(foxEar,7,0x744c47,x+i*.212,.547,z+.062,.63,.801,.694)
    put(ball,7,ink,a,2.585,z+.526,.222,.092,.099,i*.34)
    put(ball,9,0xff6324,a,2.585,z+.557,.151,.041,.074,i*.34)
    put(i>0?rightBrow:brow,7,c,x,0,z,1,1,1)
    put(ball,7,c,x+i*.337,1.279,z-.123,.467,.711,.737)
    put(column,7,c,a,1.434,z+.342,.186,.881,.202,i*.019)
    put(ball,7,c,a,1.045,z+.431,.259,.208,.394)
    for(let j=-1;j<=1;j++)put(ball,7,c,a+.069*j,1.038,z+.596,.079,.105,.152)
  }
}
