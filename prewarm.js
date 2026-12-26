// Compile every shader variant and upload every texture while the title screen is up.
// Windows browsers translate WebGL shaders to Direct3D, so without this the first
// appearance of the ghost, an omen or an item can stall that frame.
let prewarmed=false
function withEverything(draw){
  const hidden=[],culled=[]
  S.traverse(o=>{
    if(!o.visible){hidden.push(o);o.visible=true}
    if(o.frustumCulled){culled.push(o);o.frustumCulled=false}
  })
  try{return draw()}
  finally{
    hidden.forEach(o=>o.visible=false)
    culled.forEach(o=>o.frustumCulled=true)
    R.setRenderTarget(null)
  }
}
function prewarm(){
  // The water reflection renders to a target with a different output color space,
  // and the ghost carries a point light, so lit materials have a variant with and
  // without it. Compile all four combinations before the ghost first appears.
  const jobs=[]
  for(const ghostLight of [true,false])withEverything(()=>{
    bounce.visible=ghostLight
    try{
      for(const target of [mirror,null]){
        R.setRenderTarget(target)
        jobs.push(R.compileAsync?R.compileAsync(S,C):R.compile(S,C))
      }
    }finally{bounce.visible=true}
  })
  Promise.all(jobs).catch(()=>{}).then(()=>{
    // One tiny draw uploads the remaining textures once the shaders are ready.
    const tiny=new T.WebGLRenderTarget(4,4)
    withEverything(()=>{R.setRenderTarget(tiny);R.render(S,C)})
    tiny.dispose()
    prewarmed=true
    redraw=true
  })
}
requestAnimationFrame(()=>setTimeout(prewarm,60))
