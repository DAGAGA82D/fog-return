let audioContext,field
function sound(frequency,duration,volume,endFrequency=frequency){
  if(!audioContext?.createOscillator)return
  const oscillator=audioContext.createOscillator()
  const envelope=audioContext.createGain()
  const start=audioContext.currentTime,end=start+duration
  oscillator.connect(envelope)
  envelope.connect(audioContext.destination)
  oscillator.frequency.value=frequency
  oscillator.frequency.exponentialRampToValueAtTime(endFrequency,end)
  envelope.gain.value=.0001
  envelope.gain.exponentialRampToValueAtTime(volume,start+.025)
  envelope.gain.exponentialRampToValueAtTime(.0001,end)
  oscillator.start()
  oscillator.stop(end)
}

// Keep Web Audio's listener at the origin, looking down -Z. Rotate sources
// into camera space so a stationary sound stays put during a quick turn.
function earPosition(out,x,y,z){
  const dx=x-playerPos.x,dy=y-playerPos.y,dz=z-playerPos.z
  const depth=dx*sin(yaw)+dz*cos(yaw)
  return out.set(dx*cos(yaw)-dz*sin(yaw),dy*cos(pitch)+depth*sin(pitch),depth*cos(pitch)-dy*sin(pitch))
}
function footing(x,z){
  if(waterLine(z))return groundY(x,z)<0?'water':'wood'
  x=abs(x);z=abs(z)
  const vertical=x<1.62||abs(x-52)<1.62||abs(x-100)<1.62
  const across=z<1.62||abs(z-52)<1.62||abs(z-96)<1.62
  return (vertical&&z<=96||across&&x<=100)?'stone':'mud'
}

// Render short mono sound effects once. A filtered noise bed gives the soles,
// breath and splashes different textures even on the first offline launch.
function soundBank(ctx){
  const bank={},rate=24000
  let seed=231
  const noise=()=>((seed=seed*16807%2147483647)/1073741824)-1
  function sample(name,seconds,fn){
    const buf=ctx.createBuffer(1,Math.round(seconds*rate),rate)
    const data=buf.getChannelData(0)
    let low=0,mid=0
    for(let i=0;i<data.length;i++){
      const n=noise()
      low+=.047*(n-low);mid+=.42*(n-mid)
      data[i]=clamp(fn(i/rate,low,mid-low,n-mid)*Math.min(i/80,1,(data.length-i)/410),-1,1)
    }
    bank[name]=buf
  }
  const decay=(t,k)=>Math.exp(-t*k)
  const heel=t=>sin(TAU*(76*t+.9*(1-decay(t,46))))*decay(t,21)
  sample('wood',.36,(t,l,m)=>heel(t)*.49+(.65*sin(920*t)+.27*sin(1642*t)+m)*decay(t,22))
  sample('stone',.27,(t,l,m,h)=>.7*heel(t)+(m+.53*h+.41*sin(2280*t))*decay(t,48)+m*decay(abs(t-.103),58)*.61)
  sample('mud',.32,(t,l,m)=>.4*heel(t)+(3*l+.29*m)*(decay(t,16)+.38*decay(abs(t-.092),24)))
  sample('water',.48,(t,l,m,h)=>(l+.78*m+.24*h+.1*sin(1650*t+3100*t*t))*(decay(t,9)+.52*decay(abs(t-.13),14)))
  sample('breath',.64,(t,l,m)=>(l+.3*m)*sin(PI*t/.64)**2)
  sample('whisper',1.84,(t,l,m,h)=>{
    const syllable=.8*decay(abs(t-.37),6)+decay(abs(t-1.03),4)
    const voice=TAU*(248*t-18*t*t)+.28*sin(29*t)
    return syllable*((m+.29*h)*(.58+.33*sin(voice))+l+.102*sin(voice)+.048*sin(voice*3))
  })
  sample('chime',3,t=>(.52*sin(2046*t)+.28*sin(4176*t)+.14*sin(5611*t))*decay(t,1.38))
  sample('night',4,t=>sin(22410*t+.48*sin(70*t))*Math.max(0,sin(PI*t*8))**5*Math.max(0,sin(PI*t))**2)
  return bank
}
function createSoundField(ctx){
  const bank=soundBank(ctx),local=new T.Vector3(),voices=new Map()
  const night=ctx.createBufferSource(),hush=ctx.createGain()
  night.buffer=bank.night;night.loop=true;night.connect(hush);hush.connect(ctx.destination)
  hush.gain.value=0;night.start()
  function spatial(){
    const node=ctx.createPanner()
    node.panningModel='HRTF';node.refDistance=3;node.rolloffFactor=.85
    node.connect(ctx.destination)
    return node
  }
  const stalker=spatial(),haunt=spatial()
  function locate(node,x,y,z){
    earPosition(local,x,y,z)
    if(node.positionX){
      node.positionX.value=local.x;node.positionY.value=local.y;node.positionZ.value=local.z
    }else node.setPosition(local.x,local.y,local.z)
  }
  function play(name,level,rate=1,target=ctx.destination){
    if(voices.size>=10)return
    const source=ctx.createBufferSource(),gain=ctx.createGain()
    source.buffer=bank[name];source.playbackRate.value=rate
    gain.gain.value=level
    source.connect(gain);gain.connect(target)
    voices.set(source,target)
    source.onended=()=>{voices.delete(source);source.disconnect();gain.disconnect()}
    source.start()
  }
  function stop(target){
    for(const [source,out] of voices)if(!target||target===out){source.stop();voices.delete(source)}
  }
  let nextUpdate=0,quiet=true,pant=0
  function update(dt){
    pant=Math.max(0,pant-dt)
    nextUpdate-=dt
    if(nextUpdate>0)return
    nextUpdate=1/30
    const danger=ghost.visible&&ghostPos.distanceToSquared(playerPos)<16**2
    if(danger!==quiet){quiet=danger;hush.gain.setTargetAtTime(quiet?0:.013,ctx.currentTime,.32)}
    if(ghost.visible)locate(stalker,ghostPos.x,ghostPos.y+1.15,ghostPos.z)
    if(omen.kind)locate(haunt,omen.x,omen.y,omen.z)
  }
  return {
    update,
    gasp(){play('breath',.27,.82)},
    step(name,running){
      play(name,running?.28:.19,.94+Math.random()*.13)
      if(running&&!pant){play('breath',.115,.94);pant=1.15}
    },
    spirit(name,level,rate){play(name,level,rate,stalker)},
    event(name,level,rate){
      locate(haunt,omen.x,omen.y,omen.z)
      play(name,level,rate,haunt)
    },
    stopEvent(){stop(haunt)},
    silence(){
      stop();quiet=true;pant=nextUpdate=0
      hush.gain.setTargetAtTime(0,ctx.currentTime,.08)
    }
  }
}
function playerStep(running){
  field?.step(footing(playerPos.x,playerPos.z),running)
}
function ghostSounds(dt,d,visible,seen){
  beat-=dt;hunt.breath-=dt
  if(d<18&&beat<=0){
    beat=.32+d*.065
    sound(78,.33,.19*(1-d/20),32)
  }
  if(hunt.stride>=1.24){
    hunt.stride%=1.24
    if(d<29)field?.spirit(footing(ghostPos.x,ghostPos.z),visible?.52:.23,.67+Math.random()*.12)
  }
  if(hunt.breath<=0&&d<12&&!seen){
    hunt.breath=4+Math.random()*5
    field?.spirit('whisper',visible?.48:.2,.8+Math.random()*.16)
  }
}
