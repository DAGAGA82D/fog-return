// Allocate weather geometry once. Only dynamic buffers change during play.
function createWeather(){
  const rainPoints=new Float32Array(1400*6)
  const rainTail=new Float32Array(rainPoints.length/3)
  for(let i=0;i<rainPoints.length;i+=6){
    const x=rand()*28-14,z=rand()*28-14,y=rand()*17
    rainPoints.set([x,y,z,x+.021,y,z],i)
    rainTail[i/3+1]=.155
  }
  const drops=new T.BufferGeometry()
  drops.setAttribute('position',new T.BufferAttribute(rainPoints,3))
  drops.setAttribute('rainTail',new T.BufferAttribute(rainTail,1))
  const rainMaterial=new T.LineBasicMaterial({color:0xc3deff,opacity:.16,transparent:true,depthWrite:false})
  const rainOffset={value:0}
  // Wrap the two endpoints together, then shorten the tail. This keeps the
  // original line material's fog and avoids uploading 2,800 vertices per frame.
  rainMaterial.onBeforeCompile=shader=>{
    shader.uniforms.rainOffset=rainOffset
    shader.vertexShader='uniform float rainOffset; attribute float rainTail;\n'+
      shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        transformed.y=mod(position.y-rainOffset,17.)-rainTail;
      `)
  }
  const rain=new T.LineSegments(drops,rainMaterial)
  rain.frustumCulled=false
  S.add(rain);rain.layers.set(MAIN_VIEW_ONLY)
  const motes=new T.InstancedMesh(leafGeo,new T.MeshBasicMaterial({color:0xd63a0e,side:T.DoubleSide}),145)
  motes.frustumCulled=false
  motes.instanceMatrix.setUsage(T.DynamicDrawUsage)
  S.add(motes)
  const vapor=canvasMap(256,(ctx,w)=>{
    for(let j=0;j<55;j++){
      const x=49+rand()*158,y=58+rand()*140,r=22+rand()*26
      const h=ctx.createRadialGradient(x,y,0,x,y,r)
      h.addColorStop(0,'rgba(206,233,255,.28)');h.addColorStop(1,'rgba(206,233,255,0)')
      ctx.fillStyle=h;ctx.fillRect(0,0,w,w)
    }
  })
  const mist=airLayer('drifting-mist',vapor,56,true)
  for(let i=0;i<56;i++){
    transform.matrix.makeScale(22+rand()*15,2+rand()*3,1)
    transform.matrix.setPosition(i,0,0)
    mist.setMatrixAt(i,transform.matrix)
    mist.setColorAt(i,new T.Color(0xd9efff))
  }
  const lights=airLayer('lantern-halos',halo,flares.length,false)
  flares.forEach(({x,y,z,size,strength,color},i)=>{
    transform.matrix.makeScale(size,size,strength)
    transform.matrix.setPosition(x,y,z)
    lights.setMatrixAt(i,transform.matrix)
    lights.setColorAt(i,new T.Color(color))
  })
  const wrap=v=>v-32*Math.floor((v+16)/32)
  return function weather(dt,t,player){
    rainOffset.value=(rainOffset.value+dt*9)%17
    rain.position.set(player.x,-1,player.z)
    for(let i=0;i<motes.count;i++){
      const a=i*19.761
      transform.position.set(player.x+wrap(a*6.1-player.x+sin(t+a)),10-(t*.65+i*.452)%10,player.z+wrap(a*1.84-player.z+sin(t*.78+i)))
      transform.rotation.set(a+t*2,t+i,sin(t+i))
      transform.scale.set(.098,1,.095)
      transform.updateMatrix()
      motes.setMatrixAt(i,transform.matrix)
    }
    motes.instanceMatrix.needsUpdate=true
  }
}

// Camera-facing quads with immutable instance data. Fog and lamp glow need
// different blend modes, so submit one batch for each instead of each sprite.
function airLayer(name,map,count,mist){
  const material=new T.ShaderMaterial({
    uniforms:{sheet:{value:map},clockTime:common.clockTime,eclipse:common.eclipse},
    transparent:true,depthWrite:false,blending:mist?T.NormalBlending:T.AdditiveBlending,
    vertexShader:`
      uniform float clockTime;
      uniform vec3 eclipse;
      varying vec2 st;
      varying vec4 tint;
      void main(){
        st=uv;
        vec3 center=instanceMatrix[3].xyz;
        vec2 size=vec2(instanceMatrix[0].x,instanceMatrix[1].y);
        float strength=instanceMatrix[2].z;
        ${mist?`
          float i=center.x,a=6.2831853*i/11.+clockTime*.016;
          float radius=9.+i*.73;
          center=vec3(cameraPosition.x+cos(a)*radius,size.y*.38+.25*sin(i),cameraPosition.z+sin(a)*radius);
          strength=.146+.082*sin(a*4.+clockTime*.31);
        `:`
          float dist=length(center-cameraPosition);
          if(dist>43.){gl_Position=vec4(2.,2.,2.,1.);return;}
          strength*=1.-smoothstep(36.,43.,dist);
          if(eclipse.z>=0.){
            float wave=eclipse.z-distance(center.xz,eclipse.xy);
            strength*=1.-.93*clamp(min(wave*.5,(20.-wave)*.2),0.,1.);
          }
        `}
        tint=vec4(instanceColor,strength);
        vec4 p=viewMatrix*vec4(center,1.);
        p.xy+=position.xy*size;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform sampler2D sheet;
      varying vec2 st;
      varying vec4 tint;
      void main(){
        gl_FragColor=texture2D(sheet,st)*tint;
        #include <colorspace_fragment>
      }`
  })
  const batch=new T.InstancedMesh(plane,material,count)
  batch.name=name;batch.frustumCulled=false;batch.matrixAutoUpdate=false
  batch.renderOrder=mist?1:2
  if(mist)batch.layers.set(MAIN_VIEW_ONLY)
  S.add(batch)
  return batch
}
