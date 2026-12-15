// Detail placement uses its own random stream. Scenery never changes which
// routes, trees or pickups the simulation generates.
let gardenSeed=1787
const garden=()=> (gardenSeed=gardenSeed*16807%2147483647)/2147483647
const lilyCrown=weld(Array.from({length:3},(_,bud)=>{
  const florets=[]
  for(let i=0;i<6;i++){
    const a=i*PI/3+.35*bud
    const petal=filament([[0,0,0],[.018,.045,0],[.046,.073,0],[.071,.071,.006],[.079,.039,.01],[.066,.033,.01]],
      f=>.002+.007*sin(PI*f),7,4).scale(1,1,1.55)
    const thread=filament([[0,.02,0],[.046,.038,0],[.099,.077,0],[.106,.12,0]],.00185,5,3)
    florets.push(petal.rotateY(a),thread.rotateY(a+.19))
  }
  return weld(florets).rotateZ(-.62).translate(.037,0,0).rotateY(bud*TAU/3)
}))
const lilyStem=weld([new T.CylinderGeometry(.005,.009,.58,5,1,true).translate(0,-.29,0),
  ...Array.from({length:3},(_,i)=>filament([[0,0,0],[.02,.024,0],[.042,.038,0]],.005,3,3)
    .translate(0,-.036,0).rotateY(i*TAU/3))])
detailLevel(lilyCrown,8,weld(Array.from({length:4},(_,i)=>new T.OctahedronGeometry(.06)
  .scale(1.2,.84,.8).translate(.067,.049,0).rotateY(i*PI/2))),24)
detailLevel(lilyStem,8,new T.CylinderGeometry(.006,.01,.58,3,1,true).translate(0,-.29,0),24)

function flowers(x,z,count){
  for(let j=0;j<count;j++){
    const a=garden()*TAU,r=.53*Math.sqrt(garden()),s=.57+.58*garden()
    const u=x+sin(a)*r,v=z+cos(a)*r
    if(!free(u,v)||waterLine(v))continue
    const y=.56*s
    put(lilyStem,2,0x505834,u,y,v,s,s,s,0,a)
    put(lilyCrown,16,j%3?0xde190f:0xff4316,u,y,v,s,s,s,0,a)
  }
}

// Turned, patinated bronze giboshi with a ridge above the vermilion railing.
const bridgeCap=spin([[.001,0],[.173,0],[.173,.032],[.15,.046],[.148,.081],[.133,.101],
  [.098,.108],[.093,.14],[.127,.159],[.142,.209],[.139,.254],[.116,.309],[.062,.359],[.016,.421],[.001,.464]],20)
const bridgeBands=weld([.031,.101,.141,.21].map((y,i)=>new T.TorusGeometry([.172,.133,.101,.143][i],.007,5,20)
  .rotateX(PI/2).translate(0,y,0)))
const bridgePlate=weld([cube.clone().scale(.012,.176,.239),
  ...[-1,1].map(i=>new T.CylinderGeometry(.022,.024,.026,8).rotateZ(PI/2).translate(0,0,.068*i))])
function bridgeHardware(x,y,z){
  put(bridgeCap,12,0x5e6048,x,y+1.206,z,1,1,1)
  put(bridgeBands,12,0xbe843c,x,y+1.206,z,1,1,1)
  for(const h of [.21,.74,1.03])put(bridgePlate,12,0x76532d,x-Math.sign(x)*.111,y+h,z,1,1,1)
  box(x,y+.114,z,.265,.148,.265,0x292425,12)
  box(x,y+1.176,z,.258,.053,.258,0x292425,12)
  box(x,y+1.152,z,.267,.016,.267,0xba8743,12)
}
// Paper river lanterns share a pivot so the frame and paper bob together.
const floatFrame=weld([
  cube.clone().scale(.59,.073,.59).translate(0,.008,0),
  cube.clone().scale(.473,.03,.473).translate(0,.61,0),
  ...[-1,1].flatMap(i=>[-1,1].map(j=>cube.clone().scale(.022,.562,.022).translate(i*.213,.323,j*.213)))
])
const floatPaper=cube.clone().scale(.421,.56,.421).translate(0,.324,0)
function memorialLights(){
  for(const side of [-1,1]){
    for(let i=0;i<33;i++){
      const x=side*(3.72+3.38*i+garden()*1.32)
      if(abs(abs(x)-52)<3||abs(abs(x)-100)<3)continue
      const z=23.5+garden()*9,a=garden()*PI,s=.68+.43*garden()
      put(floatFrame,17,0x471e12,x,-.028,z,s,s,s,0,a)
      put(floatPaper,15,0xff9e47,x,-.028,z,s,s,s,0,a)
      glow(x,.28*s,z,0xff7033,2.75*s,.66)
    }
  }
}
function gardenDetails(){
  for(const side of [-1,1]){
    for(const z of [61,59.4,56,52,48,44,37,35,20,15,4,-8,-19,-40,-48,-53,79,82])
      flowers(side*(2.15+garden()*.72),z,6)
    for(const x of [9,18,27,41,56,67,83,94])flowers(x*side,54.2,5)
    for(let j=0;j<7;j++)flowers(-52+side*(5+garden()*6),2+j*1.7,7)
  }
  for(const [x,z] of pools.flat())for(const side of [-1,1])flowers(x+side*1.44,z+.32,6)
  for(let i=0;i<82;i++){
    const x=(i%2?1:-1)*(.46+1.56*Math.sqrt(garden())),z=22.22+garden()*11.56
    const w=.056+.139*garden()
    put(leafGeo,7,i%3?0xad3015:0x994214,x,groundY(0,z)+.055,z,w,1,w,0,TAU*garden(),-.168*cos((z-22)*PI/12))
  }
  memorialLights()
}

// Four stone inscriptions share a single atlas. Carve only the front face.
common.epitaph={value:canvasMap(1024,(ctx,n)=>{
  ctx.fillStyle='#000';ctx.fillRect(0,0,n,n)
  ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.font='bold 154px "Kaiti TC","STKaiti","Songti TC",serif'
  const texts=['無縁之墓','幽谷供養','諸行無常','永夜長眠']
  texts.forEach((word,i)=>{
    const x=128+256*i
    for(let j=0;j<4;j++)ctx.fillText(word[j],x,292+j*169)
    for(let j=0;j<8;j++){
      ctx.beginPath()
      ctx.ellipse(x+30*sin(j*PI/4),125+30*cos(j*PI/4),12,29,-j*PI/4,0,TAU)
      ctx.fill()
    }
  })
})}
