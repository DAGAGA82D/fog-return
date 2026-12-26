// Keep junctions, altar approaches and the clearings around the buildings open.
function reserved(x,z){
  const a=abs(x),b=abs(z)
  if(abs(a-100)<4||abs(b-96)<4||abs(a-52)<3.6&&b>50||a<4.5&&z>66)return true
  if(a>69&&(abs(b-52)<4||b<5)||a>86&&b<18)return true
  if(abs(x+89)<10&&abs(z+16)<5)return true
  if(z<-91&&a<14||b>87&&a>63&&a<89)return true
  return pools.some(pool=>pool.some(([u,v])=>abs(x-u)<3.6&&abs(z-v)<4.5))
}
function wishRack(x,z){
  for(let i of [-1,1]){
    rod(x+i*2.64,1.46,z,.17,2.98,oak)
    block(x+i*2.64,z,.14)
    paper(x+i*2.62,1.91,z+.43,.81)
    box(x,2.93,z+i*.41,6.62,.15,1.03,ink,3,0,0,i*.52)
    box(x,2.75,z+i*.78,6.72,.09,.12,red)
  }
  for(let row=0;row<3;row++){
    const y=2.33-row*.59
    box(x,y,z,5.27,.077,.08,oak)
    for(let j=-5;j<=5;j++){
      const a=x+j*.431
      if(rand()<.1)continue
      const tilt=(rand()-.5)*.46
      rod(a,y-.086,z,.013,.17,red)
      box(a,y-.293,z,.36,.27,.061,rand()<.5?0xca9d64:0xab7238,3,tilt)
      for(let k=-1;k<=1;k++)box(a+k*.072,y-.293,z,.019,.156,.075,red,3,tilt)
    }
  }
}
function well(x,z){
  for(let j=0;j<3;j++)for(let k=0;k<16;k++){
    const a=(k+.5*(j%2))*PI/8
    box(x+sin(a)*1.35,.16+j*.315,z+cos(a)*1.35,.526,.306,.37,granite,7,0,a)
  }
  for(const i of [-1,1]){
    box(x+i*1.36,1.5,z,.17,3,.19,oak,2)
    box(x,2.96,z+i*.51,4.56,.17,1.26,ink,3,0,0,i*.48)
    paper(x+1.59*i,1.98,z+.59,.82)
  }
  box(x,2.54,z,3.38,.14,.17,oak)
  rod(x,1.86,z,.035,1.4,0xa5834e)
  rod(x,1.04,z,.41,.39,oak)
  block(x,z,1.5)
}
function sacredTree(){
  tree(0,-108,5.97,true)
  for(let j=0;j<60;j++){
    const a=j*TAU/60,x=3.35*sin(a),z=-108+3.35*cos(a),y=3.65+.29*cos(6*a)
    put(ball,3,0xe4b46f,x,y,z,.55,.22,.29,0,a)
    if(j%3===0)for(let k=0;k<4;k++){
      box(x,y-.23-k*.19,z,.195,.265,.055,0xfff7d8,3,k%2?.38:-.44,a)
    }
    if(j%10===0)paper(x*1.1,2.51,z+.3*cos(a),1.32)
  }
  for(const side of [-1,1])for(let j=0;j<7;j++){
    const x=side*(5.5+j*.82)
    box(x,1.62,-104,.1,3.32,.11,ink)
    box(x,2.69,-104,.6,1.23,.04,red)
    box(x,2.83,-103.96,.27,.27,.03,gold,3,PI/4)
    block(x,-104,.15)
  }
}
function arcade(x,z,wind=false){
  for(let j=-2;j<=2;j++){
    const a=x+j*4
    for(const side of [-1,1]){
      box(a,1.81,z+side*2,.24,3.72,.24,red,2)
      rod(a,.36,z+side*2,.33,.71,ink)
      block(a,z+side*2,.19)
    }
    box(a,3.53,z,.23,.26,5.36,oak)
    if(j===2)continue
    for(const side of [-1,1]){
      box(a+2,4.01,z+side*1.22,4.01,.22,2.82,ink,3,0,0,side*.4)
      for(let i=0;i<6;i++){
        const b=a+.35+i*.65,c=z+side*1.72
        if(wind){
          const y=2.39+rand()*.61
          rod(b,(3.72+y)/2,c,.014,3.72-y,oak)
          rod(b,y,c,.245,.24,0x9cbec1,2,cap)
          box(b,y-.35,c,.096,.45,.014,i%2?red:0xf4e8d1,3,.13*sin(b))
        }else paper(b,2.84,c,.77)
      }
    }
  }
}
function wayside(x,z){
  block(x,z,.34)
  rod(x,.19,z,.83,.38,granite,7)
  rod(x,.7,z,.63,.84,granite,7)
  rod(x,1.31,z,.59,.64,0x898880,7,ball)
  rod(x,1.046,z,.64,.14,red)
  box(x,.867,z+.308,.32,.34,.036,red,3,PI/4)
  for(let i of [-1,1])box(x+i*.117,1.334,z+.273,.09,.017,.016,ink)
}
function outerRoads(){
  for(let i=-100;i<=100;i++){
    for(const side of [-1,1]){
      road(i,96*side,true)
      if(abs(i)>52){
        road(i,52*side,true)
        if(abs(i)<99&&side===1)road(i,0,true)
      }
      if(abs(i)<95&&abs(abs(i)-52)>1&&abs(i)>1&&!waterLine(i))road(100*side,i)
      if(abs(i)>52&&abs(i)<95)road(52*side,i)
    }
    if(i>69&&i<95)road(0,i)
  }
  for(let i=-7;i<=14;i++)if(abs(i)>1)road(0,-96+i)
  for(let side of [-1,1]){
    for(let j=-90;j<=90;j+=9){
      // The fox shrine's gate tunnel runs from z 9 to 20 on the east side.
      if(abs(j)>5&&abs(abs(j)-52)>4&&!waterLine(j)&&!(side>0&&j>0&&j<24))toro(side*102.7,j,.86)
      if(abs(j)>6&&abs(abs(j)-52)>4)toro(j,side*93.44,.82)
    }
    for(let j=60;j<95;j+=8){
      for(const k of [-1,1]){
        toro(side*j,k*54.5,.88)
        toro(side*54.48,k*j,.83)
      }
      toro(side*j,2.46,.91)
    }
    for(let i=0;i<5;i++){
      wayside(side*(66+i*2.72),103)
      paper(side*(66+i*2.72),2.51,103,.68)
    }
    box(side*71.44,3.12,103,13.08,.088,.09,oak)
    for(let j of [65,78]){rod(side*j,1.56,103,.15,3.2,red);block(side*j,103,.1)}
    building(side*72,109,1)
    wishRack(side*23,57.28)
    // Leave the gates at z 76 and 90 and the south altar at z 83 clear.
    for(const j of [71,79,87])toro(side*2.43,j,.82)
  }
  for(const [x,z,s] of valleyGates)gate(x,z,s,true)
}
function valley(){
  outerRoads()
  well(30,-44)
  well(-110,5)
  wishRack(-30,-45)
  wishRack(6,85)
  for(let j=-2;j<=2;j++){
    wayside(-30+j*1.62,-46)
    for(let i=0;i<4;i++)grave(-76+j*2.7,-102-i*2.2)
  }
  sacredTree()
  arcade(76,-104,true)
  arcade(-89,-16)
  for(let j=0;j<3;j++)building(-112,-6-j*14,j===1?2:1)
  for(const x of [104,112]){
    fox(x-1.3,-5,-1)
    fox(x+1.7,-5,1)
  }
  building(108,-13,1)
  for(let j=0;j<7;j++)gate(100,9+j*1.88,1.04,j%3===0)
  for(let j=0;j<3300;j++){
    const x=rand()*274-137,z=rand()*274-137
    if(abs(x)<88&&abs(z)<88||reserved(x,z)||waterLine(z))continue
    if(abs(x)>92&&abs(z)<37||abs(z)>92&&abs(x)<15)continue
    if(j%4===0)rock(x,z,1+rand()*3.1,.58+rand()*2.45)
    else tree(x,z,.45+rand()*.96,j%13===0)
  }
  for(let i=0;i<2500;i++){
    const x=rand()*235-117,z=rand()*228-114
    if(abs(x)<66&&abs(z)<66||waterLine(z))continue
    if(abs(abs(x)-100)<1.8||abs(abs(x)-52)<1.8||abs(abs(z)-96)<1.8||abs(abs(z)-52)<1.8||abs(z)<2||abs(x)<2)continue
    tuft(x,z,.34+rand()*.52)
  }
}
// These gates go up after the forest is scattered. Claim their pillars first.
const valleyGates=[[-100,47,1.3],[100,47,1.3],[-52,-77,1.18],[52,-77,1.18],[0,76,1.1],[0,90,1.26]]
for(const [x,z,s] of valleyGates)for(const i of [-1,1])claim(x+i*2.14*s,z,.45*s)
landscape()
valley()
for(const pool of pools)for(const [x,z,,lampAxis] of pool)shrine(x,z,lampAxis)
buildShelters()
gardenDetails()
const seals=pools.map(sealToken)
function placeSeals(){
  sites=pools.map((pool,i)=>{
    const choices=pool.filter(site=>site!==sites[i])
    const site=pick(choices)
    seals[i].position.set(site[0],1.68,site[1])
    seals[i].visible=true
    return site
  })
}
finish()
