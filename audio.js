let audioContext,field
// Every sound effect is an ElevenLabs recording in audio/sfx/. The page CSP
// blocks fetch, so each clip streams from a media element into Web Audio,
// which still handles volume and 3D placement.
const SFX='audio/sfx/'
function sfx(name,level=1,rate=1){field?.cue(name,level,rate)}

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

function createSoundField(ctx){
  const out=audioOut(ctx),local=new T.Vector3(),pools=new Map()
  // Each name keeps a small pool of elements so repeated steps neither refetch
  // nor cut each other off. An element can feed only one Web Audio source.
  function voice(name){
    if(!pools.has(name))pools.set(name,[])
    const pool=pools.get(name),idle=pool.find(v=>v.el.paused)
    if(idle)return idle
    const el=new Audio(SFX+name+'.mp3'),gain=ctx.createGain()
    el.preload='auto';el.preservesPitch=false
    ctx.createMediaElementSource(el).connect(gain)
    const v={el,gain,target:null}
    el.onended=()=>{gain.disconnect();v.target=null}
    pool.push(v)
    return v
  }
  const playing=()=>{let n=0;for(const pool of pools.values())for(const v of pool)if(!v.el.paused)n++;return n}
  // Warm the cache so the first footstep or cue does not wait for the network.
  for(const name of ['wood','stone','mud','water','breath','paper','whisper','heartbeat','heartbeat-fear','heartbeat-panic','scare','knock'])voice(name)
  const pulse=ctx.createGain(),air=voice('panic-air')
  pulse.connect(out);air.el.loop=true
  const night=voice('night'),hush=ctx.createGain()
  night.el.loop=true;night.gain.connect(hush);hush.connect(out)
  hush.gain.value=0;night.el.play()?.catch(()=>{})
  function spatial(){
    const node=ctx.createPanner()
    node.panningModel='HRTF';node.refDistance=3;node.rolloffFactor=.85
    node.connect(out)
    return node
  }
  const stalker=spatial(),haunt=spatial()
  function locate(node,x,y,z){
    earPosition(local,x,y,z)
    if(node.positionX){
      node.positionX.value=local.x;node.positionY.value=local.y;node.positionZ.value=local.z
    }else node.setPosition(local.x,local.y,local.z)
  }
  function play(name,level,rate=1,target=out){
    if(playing()>=12)return
    const v=voice(name)
    v.gain.disconnect();v.gain.gain.value=level;v.gain.connect(target);v.target=target
    v.el.playbackRate=rate;v.el.currentTime=0
    v.el.play()?.catch(()=>{})
  }
  function stop(target){
    for(const pool of pools.values())for(const v of pool){
      if(v===night||v.el.paused||target&&v.target!==target)continue
      v.el.pause();v.el.onended()
    }
  }
  let nextUpdate=0,quiet=true,pant=0
  function update(dt){
    pant=Math.max(0,pant-dt)
    nextUpdate-=dt
    if(nextUpdate>0)return
    nextUpdate=1/30
    const danger=ghost.visible&&ghostPos.distanceToSquared(playerPos)<16**2
    if(danger!==quiet){quiet=danger;hush.gain.setTargetAtTime(quiet?0:.3,ctx.currentTime,.32)}
    if(ghost.visible)locate(stalker,ghostPos.x,ghostPos.y+1.15,ghostPos.z)
    if(omen.kind)locate(haunt,omen.x,omen.y,omen.z)
  }
  return {
    update,
    gasp(){play('breath',.42,.9)},
    cue(name,level,rate){play(name,level,rate)},
    step(name,running){
      play(name,running?.42:.3,.94+Math.random()*.13)
      if(running&&!pant){play('breath',.22,1.02);pant=1.15}
    },
    spirit(name,level,rate){play(name,level,rate,stalker)},
    event(name,level,rate){
      locate(haunt,omen.x,omen.y,omen.z)
      play(name,level,rate,haunt)
    },
    stopEvent(){stop(haunt)},
    heartbeat(name,level,rate){play(name,level,rate,pulse)},
    panicBreath(d){
      // Leave a fade-out zone so crossing the boundary won't restart each breath.
      if(d>=panicRange+1){
        if(!air.el.paused){air.el.pause();air.el.onended()}
        return
      }
      if(air.el.paused){
        if(d>panicRange)return
        air.gain.gain.cancelScheduledValues(ctx.currentTime)
        play('panic-air',0,1,pulse)
      }
      const level=Math.min(.36,(panicRange+1-d)*.1)
      air.gain.gain.setTargetAtTime(level,ctx.currentTime,.08)
    },
    stopHeartbeat(){stop(pulse)},
    silence(){
      stop();quiet=true;pant=nextUpdate=0
      hush.gain.setTargetAtTime(0,ctx.currentTime,.08)
    }
  }
}
// Short cues for menus, pages, puzzles and refused actions.
const cues={
  open(){sfx('paper',.5,1.05)},
  close(){sfx('paper',.36,.82)},
  mapOpen(){sfx('paper',.46,.92)},
  mapClose(){sfx('paper',.34,.76)},
  pause(){sfx('pause',.32)},
  resume(){sfx('resume',.32)},
  choose(){sfx('choose',.42)},
  back(){sfx('back',.3)},
  wrong(){sfx('wrong',.45)},
  reset(){sfx('reset',.34)},
  hint(){sfx('hint',.34)},
  hold(){sfx('breath',.34,1.25)},
  release(){sfx('breath',.28,.8)},
  deny(){sfx('deny',.36)}
}
function cue(kind){cues[kind]?.()}
function playerStep(running){
  field?.step(footing(playerPos.x,playerPos.z),running)
}
function ghostSounds(dt,d,visible){
  hunt.breath-=dt
  if(hunt.pursuing){
    // Integrate cycles rather than resetting a timer whenever speed changes.
    const proximity=1/(1+d/10)
    field?.panicBreath(d)
    beat+=dt*heartbeatBpm(d)/60
    if(beat>=1){
      beat-=1
      // Keep both hits within the shortest interval for each recording.
      const rate=d<=panicRange?1.4:1+.32*proximity
      field?.heartbeat(heartbeatClip(d),.42+.43*proximity,rate)
    }
  }
  if(hunt.stride>=1.24){
    hunt.stride%=1.24
    if(d<29)field?.spirit(footing(ghostPos.x,ghostPos.z),visible?.52:.23,.67+Math.random()*.12)
  }
  if(hunt.breath<=0&&d<12){
    hunt.breath=4+Math.random()*5
    field?.spirit('whisper',visible?.48:.2,.8+Math.random()*.16)
  }
}
