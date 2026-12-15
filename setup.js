const T=THREE,S=new T.Scene,C=new T.PerspectiveCamera(66,1,.045,350),R=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
const $=x=>document.getElementById(x)
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n))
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
