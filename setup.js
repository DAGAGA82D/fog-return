const T=THREE,S=new T.Scene,C=new T.PerspectiveCamera(66,1,.045,350),R=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
const $=x=>document.getElementById(x)
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n))
const pick=list=>list[Math.floor(Math.random()*list.length)]
let seed=83,rand=()=> (seed=seed*16807%2147483647)/2147483647
document.body.prepend(R.domElement)
// The scene root stays at the origin. drawWorld updates its children once
// before both cameras render, including when a mirror frame is reused.
S.matrixAutoUpdate=false
S.matrixWorldAutoUpdate=false
S.background=new T.Color(0x395665)
S.fog=new T.FogExp2(0x263f52,.027)
S.add(C,new T.HemisphereLight(0xbbe2ff,0x362218,1.6))
const rim=new T.DirectionalLight(0xafdfff,1.3)
rim.position.set(6,10,-7)
S.add(rim)
let quality=1,redraw=true
// Lower tiers also shorten the draw distance and refresh the water reflection less often.
// Weak GPUs are limited by triangles, so resolution alone barely helps.
const minQuality=.4
let reach=1,reflectStep=1/30,reflectOn=true,reflectFollow=true
function setQuality(q){
  quality=clamp(q,minQuality,1)
  reach=quality>=.86?1:quality>=.64?.8:.62
  reflectStep=quality>=.86?1/30:1/20
  // The reflection pass draws the scene a second time. Middle tiers keep its
  // schedule while the view moves. The lowest tier leaves the water unmirrored.
  reflectFollow=quality>=.86
  reflectOn=quality>=.64
  resize()
}
// Browsers without hardware acceleration render WebGL on the CPU and stay below a few fps.
const softwareGL=(()=>{
  try{
    const gl=R.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
    return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):'')
  }catch{return false}
})()
function resize(){
  redraw=true
  const aspect=innerWidth/innerHeight
  R.setPixelRatio(Math.min(devicePixelRatio,1.5,Math.sqrt(2600000/(innerWidth*innerHeight)))*quality)
  R.setSize(innerWidth,innerHeight)
  C.aspect=aspect
  C.updateProjectionMatrix()
  mirror.setSize(Math.ceil(480*aspect*quality),Math.ceil(480*quality))
}
onresize=resize
R.domElement.addEventListener?.('webglcontextrestored',()=>{redraw=true})
