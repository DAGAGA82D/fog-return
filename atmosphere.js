// Repeating noise atlas, generated once. Channels store cloud, rock, grain and vein detail.
function noiseAtlas() {
  const size=512, data=new Uint8Array(size*size*4)
  const smooth=t=>t*t*(3-2*t)
  for(let period=4;period<=size;period*=2){
    const grid=Float32Array.from({length:period**2},()=>rand()-.5)
    const mask=period-1, unit=period/size
    for(let j=0;j<size;j++){
      const y=j*unit|0, b=smooth(j*unit-y), row=y*period, next=((y+1)&mask)*period
      for(let i=0;i<size;i++){
        const x=i*unit|0, right=(x+1)&mask, a=smooth(i*unit-x)
        const t=(grid[row+x]*(1-a)+grid[row+right]*a)*(1-b)+(grid[next+x]*(1-a)+grid[next+right]*a)*b
        const k=(j*size+i)*4
        if(period===4)data.fill(128,k,k+4)
        data[k]=clamp(data[k]+t*158*Math.pow(4/period,.76),0,255)
        if(period>=16)data[k+1]=clamp(data[k+1]+t*133*Math.pow(16/period,.47),0,255)
        if(period>=128)data[k+2]=clamp(data[k+2]+t*124,0,255)
        data[k+3]=clamp(data[k+3]+(Math.abs(t)-.17)*90,0,255)
      }
    }
  }
  const tex=new T.DataTexture(data,size,size)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.generateMipmaps=true
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.magFilter=T.LinearFilter
  tex.needsUpdate=true
  return tex
}
const mirror=new T.WebGLRenderTarget(640,360), reflected=new T.PerspectiveCamera()
const aoPixels=new Uint8Array(1024*1024*2).fill(255)
const shade=new T.DataTexture(aoPixels,1024,1024,T.RGFormat)
shade.minFilter=shade.magFilter=T.LinearFilter
function shadow(x,z,r,amount=.82){
  const cx=512+x*4,cy=512+z*4,sz=r*4
  for(let j=Math.max(0,Math.floor(cy-sz));j<=Math.min(1023,cy+sz);j++)
    for(let i=Math.max(0,Math.floor(cx-sz));i<=Math.min(1023,cx+sz);i++){
      let h=((i-cx)**2+(j-cy)**2)/(sz*sz)
      if(h<1)aoPixels[(1024*j+i)*2]*=1-amount*(1-h)**3
    }
}
// Bake projected silhouettes in the second channel of the contact map.
// The moon is fixed. No depth pass, extra sampler or per-frame shadow draws.
function moonShade(x,z,height,width,depth,opacity){
  const cx=512+4*(x+height*.034/.638),cy=512+4*(z+height/.638)
  const w=width*2,h=depth*2,blur=1+height*.19
  const left=Math.max(0,Math.floor(cx-w-blur)),right=Math.min(1023,Math.ceil(cx+w+blur))
  const top=Math.max(0,Math.floor(cy-h-blur)),bottom=Math.min(1023,Math.ceil(cy+h+blur))
  for(let j=top;j<=bottom;j++){
    const v=clamp((h+blur-Math.abs(j-cy))/blur,0,1)
    for(let i=left;i<=right;i++){
      const u=clamp((w+blur-Math.abs(i-cx))/blur,0,1)*v
      const k=(1024*j+i)*2+1
      aoPixels[k]=Math.min(aoPixels[k],255*(1-opacity*u*u*(3-2*u)))
    }
  }
}
const common={
  spirit:{value:new T.Vector4(0,0,0,0)},
  eclipse:{value:new T.Vector3(0,0,-1)},
  atlas:{value:noiseAtlas()}, shadeMap:{value:shade}, clockTime:{value:0},
  lights:{value:Array.from({length:6},()=>new T.Vector4(0,0,0,0))},
  beam:{value:new T.Vector3()}, moonDir:{value:new T.Vector3(-.034,.638,-1).normalize()},
  reflection:{value:null}, projection:{value:new T.Matrix4()}, eye:{value:new T.Vector3()},
  foliage:{value:null}
}
const sky=new T.Mesh(new T.BoxGeometry(2,2,2),new T.ShaderMaterial({
  uniforms:common,side:T.BackSide,depthWrite:false,
  vertexShader:`
    varying vec3 v;
    void main(){v=position; gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;}`,
  fragmentShader:`
    uniform sampler2D atlas;
    uniform float clockTime;
    uniform vec3 moonDir;
    varying vec3 v;
    void main(){
      vec3 d=normalize(v);float h=max(d.y,.005);
      float a=length(d-moonDir);
      vec2 uv=d.xz/(h+.18)*.14 + clockTime*vec2(.001,0.);
      vec4 n=texture2D(atlas,uv);
      float cloud=smoothstep(.25,.86,n.r+.33*n.g-.1);
      vec3 color=mix(vec3(.29,.415,.5),vec3(.032,.065,.108),smoothstep(.02,.76,h));
      color+=vec3(.43,.66,.81)*(.53*exp(-a*3.5)+.68*exp(-a*13.));
      color+=vec3(.84,.86,.79)*(1.-smoothstep(.049,.051,a))*(.85+texture2D(atlas,d.xy*4.).r*.27);
      color*=1.-cloud*.48;
      color+=.09*cloud*vec3(.38,.7,.84);
      gl_FragColor=vec4(color,1.);
    }`
}))
sky.frustumCulled=false
sky.renderOrder=2
S.add(sky)
const surfaceVertex=`
varying vec3 wp,wn,tint;
varying vec2 st;
varying float type;
uniform float clockTime;
void main(){
  vec3 col=instanceColor;
  type=floor(col.r*.5);
  tint=col-vec3(2.*type,0.,0.);
  vec4 pt=instanceMatrix*vec4(position,1.);
  mat3 m=mat3(instanceMatrix);
  wn=normalize(m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));
  st=uv;
  if(type==5.||type==6.){
    pt.x+=sin(pt.z*1.6+clockTime*1.65+pt.x)*uv.y*.083;
    pt.z+=cos(pt.y+clockTime+pt.x)*uv.y*.048;
  }
  if(type==15.||type==17.){
    float phase=instanceMatrix[3].x*2.2+clockTime*1.38;
    pt.y+=.022*sin(phase)+position.x*.046*cos(phase);
    pt.x+=.087*sin(phase*.73);
  }
  if(type==16.)pt.x+=.012*sin(clockTime*2.1+instanceMatrix[3].z);
  if(type==14.){
    pt.x+=.019*sin(clockTime*7.+pt.z)*uv.y*uv.y;
    pt.y+=.016*sin(clockTime*11.+pt.x)*uv.y;
  }
  wp=pt.xyz;
  gl_Position=projectionMatrix*viewMatrix*pt;
}`
const surfaceFragment=`
varying vec3 wp,wn,tint;
varying vec2 st;
varying float type;
uniform sampler2D atlas,shadeMap,reflection,foliage,crest,epitaph,hideMark;
uniform vec4 lights[6],spirit;
uniform vec3 beam,moonDir,eye,eclipse;
uniform mat4 projection;
uniform float clockTime;
void main(){
  float k=floor(type+.5);
  vec3 n=normalize(wn),V=normalize(cameraPosition-wp);
  float dist=length(cameraPosition-wp);
  vec3 base=tint;
  if(k==5.){
    vec4 leaf=texture2D(foliage,st);
    if(leaf.a<.40) discard;
    base*=leaf.r*1.45;
  }
  if(k==6.)base*=.24+st.y;
  vec3 w=abs(n);
  vec2 q=w.y>.68?wp.xz:vec2(w.x>w.z?wp.z:wp.x,wp.y);
  vec4 coarse=texture2D(atlas,q*.147);
  vec4 detail=texture2D(atlas,q*.67+coarse.rr*.032);
  float wet=0.;
  float ripple=0.;
  float height=0.;
  if(k==1.||k==0.||k==7.||k==18.){
    // Earth, broken granite and lichen.
    float moss=smoothstep(.36,.76,coarse.g*.76+detail.r*.53+detail.b*.19-.17);
    base*=.37+.70*detail.g+.36*coarse.r+.35*(detail.b-.5);
    base=mix(base,vec3(.16,.211,.093)*(.42+detail.a),moss*(k==0.?.91:.51));
    float cracks=smoothstep(.72,.94,detail.a+coarse.a*.28);
    base*=1.-cracks*.48;
    wet=smoothstep(.31,.6,coarse.r*.67+detail.r*.22+coarse.g*.15);
    height=(detail.g*.038+detail.b*.008+coarse.g*.088-cracks*.016)*(1.-wet*.85);
    if(k==1.) {
      float edge=min(min(st.x,1.-st.x),min(st.y,1.-st.y));
      base*=.55+.45*smoothstep(0.,.036,edge+detail.g*.016);
      height+=.014*smoothstep(0.,.035,edge);
    }
    if(k==7.||k==18.)wet*=.25;
    if(k==18.&&n.z>.98){
      float band=mod(floor(wp.z*.48)+floor(wp.x*.48+.5),4.);
      float cut=texture2D(epitaph,vec2((st.x+band)*.25,st.y)).r;
      base*=1.-cut*(.93-.24*detail.r);
      height-=cut*.018;
    }
  } else if(k==2.||k==3.){
    vec2 wood=(k==2.?q:q.yx)*vec2(1.68,.065);
    vec4 fibres=texture2D(atlas,wood+coarse.g*.024);
    base*=.58+fibres.g*.61+detail.a*.26+(coarse.g-.5)*.37;
    height=fibres.g*.012+detail.g*.008;
    // Rain-blackened grain and chipped lacquer near the foot of each column.
    float wear=smoothstep(.63,.87,detail.a*.56+fibres.g*.47+.21*(1.-smoothstep(.0,1.5,wp.y)));
    base=mix(base,vec3(.196,.122,.083)*(.48+coarse.g),wear*.8);
    base*=.73+.27*smoothstep(.0,1.14,wp.y);
    wet=.19+.27*smoothstep(.38,.78,coarse.g);
  } else if(k==8.) {
    vec4 rip=texture2D(atlas,q*vec2(.09,.42)+clockTime*vec2(.035,.005));
    height=.034*rip.g+.018*texture2D(atlas,q*.32-clockTime*.012).g;
    wet=1.;
  }
  if((k==8.||k==1.)&&dist<16.&&n.y>.7){
    // One expanding drop per small world-space tile. Fade before subpixel.
    vec2 cell=wp.xz*2.15;
    vec2 id=floor(cell);
    float hash=fract(52.982*fract(dot(id,vec2(.06711,.005837))));
    float phase=fract(clockTime*.65+hash*21.);
    float radius=length(fract(cell)-.26-.48*fract(vec2(7.3,13.7)*hash));
    float ring=(radius-phase*.32)*46.;
    ripple=max(0.,1.-abs(ring))*(1.-phase)*(1.-smoothstep(5.,16.,dist))*wet;
    height+=ripple*.0024;
  }
  if(k==12.){
    base*=.68+.36*detail.r+.22*coarse.a;
    height=detail.b*.002;
  }
  if(k==13.)base=texture2D(crest,st).rgb;
  vec3 dx=dFdx(wp),dy=dFdy(wp);
  vec3 s=cross(dy,n),t=cross(n,dx);
  float det=dot(dx,s);
  vec3 grad=dFdx(height)*s+dFdy(height)*t;
  vec3 N=normalize(max(abs(det),.0000001)*n-sign(det)*grad);
  vec2 shade=texture2D(shadeMap,(wp.xz*4.+512.5)/1024.).rg;
  float ao=mix(shade.r,1.,smoothstep(.1,2.3,wp.y));
  float moon=mix(shade.g,1.,smoothstep(.15,3.7,wp.y));
  float contact=1.;
  if(spirit.w>0.&&wp.y<spirit.y+1.){
    vec2 delta=wp.xz-spirit.xz;
    float foot=max(0.,1.-dot(delta,delta)*1.42);
    vec2 castUV=(delta-vec2(.04,1.24))*vec2(2.13,.63);
    contact-=.73*foot*foot+.25*max(0.,1.-dot(castUV,castUV));
  }
  float sky=.38+.52*max(0.,N.y)+.4*max(0.,dot(N,moonDir));
  if(k==5.||k==6.)sky=.88;
  vec3 rgb=base*vec3(.42,.62,.80)*(.45+sky*.67)*(.21+.79*ao);
  rgb*=mix(vec3(.43,.48,.56),vec3(.98,1.02,1.10),moon);
  vec3 L=eye-wp;
  float range=length(L);
  float lamp=smoothstep(.80,.995,dot(normalize(-L),beam))*1.16/(1.+.045*range*range);
  rgb+=base*vec3(1.,.90,.72)*lamp*(.23+.77*max(0.,dot(N,normalize(L))))*(.3+.7*ao);
  float sheen=wet*max(n.y,0.);
  if(sheen>.01&&wp.y<.19){
    vec4 tc=projection*vec4(wp.x,.04,wp.z,1.);
    vec2 ruv=tc.xy/tc.w*.5+.5+N.xz*vec2(.038,.085);
    float fresnel=pow(1.-clamp(dot(V,n),0.,1.),2.);
    vec3 refl=texture2D(reflection,clamp(ruv,vec2(.002),vec2(.998))).rgb;
    rgb=mix(rgb,refl,sheen*(k==8.?.86:.18+.62*fresnel)*smoothstep(0.,.06,ruv.y));
    rgb+=vec3(.52,.73,.86)*ripple*.58;
  }
  vec3 hot=vec3(1.,.32,.105);
  for(int i=0;i<6;i++){
    vec3 D=lights[i].xyz-wp;
    float d2=dot(D,D);
    if(d2*.009>=1.)continue;
    float b=lights[i].w*max(0.,1.-d2*.009)/(.66+d2);
    vec3 dir=normalize(D);
    float lambert=max(dot(N,dir),0.);
    float spec=pow(max(0.,dot(normalize(V+dir),N)),22.+wet*88.);
    rgb+=hot*b*(base*(lambert+.15)+spec*(.055+wet*1.35));
  }
  float silver=clamp(dot(reflect(-V,N),moonDir),0.,1.);
  rgb+=vec3(.49,.78,1.)*moon*(.045+wet*.68)*pow(silver,36.);
  rgb*=contact;
  if(k==4.){
    float ribs=.87+.13*cos(st.y*150.);
    float paper=.94+.16*detail.g;
    rgb=base*ribs*1.35*(.76+.38*pow(max(0.,dot(n,V)),2.))*paper;
    rgb+=vec3(.22,.18,.07)*pow(max(0.,dot(n,V)),5.);
  }
  if(k==12.)rgb+=base*(.37*pow(1.-abs(dot(N,V)),3.)+.5*pow(max(dot(reflect(-V,N),moonDir),0.),17.));
  if(k==13.)rgb+=base*.26;
  if(k==11.){
    float y=st.y;
    float fiber=.96+.066*detail.b;
    float ribs=.92+.08*cos(y*113.);
    rgb=base*fiber*ribs*(.85+.72*sin(3.14159*y));
    rgb.g+=.22*pow(sin(3.14159*y),3.);
    if(abs(y-.5)>.386)rgb*=.34;
    vec2 q=vec2(fract(2.*st.x+.5)-.5,(y-.51)*.62);
    float a=atan(q.y,q.x);
    float r=length(q);
    if(abs(r-.117)<.007||r<.02||(r<.063+.036*cos(5.*a)&&r>.028))rgb*=.135;
  }
  if(k==14.)rgb=mix(vec3(1.,1.,.81),vec3(1.,.31,.02),st.y);
  if(eclipse.z>=0.&&(k==4.||k==11.||k==14.)){
    float wave=eclipse.z-distance(wp.xz,eclipse.xy);
    rgb*=1.-.93*clamp(min(wave*.5,(20.-wave)*.2),0.,1.);
  }
  if(k==15.){
    vec2 p=(st-.5)*vec2(1.,1.33);
    float r=length(p),a=atan(p.y,p.x);
    float seal=1.-smoothstep(.009,.021,abs(r-.236));
    seal+=1.-smoothstep(.0,.017,r-.125-.053*cos(a*5.));
    rgb=mix(vec3(1.,.35,.068),vec3(1.22,.916,.54),1.-smoothstep(.0,.68,r));
    rgb*=1.-.48*seal+.12*(detail.b-.5);
  }
  if(k==16.)rgb=rgb*1.16+base*(.21+.17*pow(1.-abs(dot(N,V)),2.));
  if(k==19.)rgb=texture2D(hideMark,st).rgb*vec3(1.1,1.,.89);
  if(k==9.)rgb=base;
  float haze=texture2D(atlas,wp.xz*.014+clockTime*.002).r;
  float low=1.-smoothstep(.15,5.,wp.y+haze*1.5);
  float facing=pow(max(0.,dot(-V,moonDir)),6.);
  vec3 fog=mix(vec3(.093,.162,.203),vec3(.313,.459,.54),facing);
  fog+=low*.085+smoothstep(24.,100.,dist)*.057;
  float depth=dist*(.016+low*.016*haze);
  float f=1.-exp(-depth*pow(smoothstep(0.,22.,dist),.55));
  if(k==4.||k==9.)f*=.78;
  rgb=mix(rgb,fog,clamp(f,0.,.98));
  // Bands of moonlight in the mist between the cedars.
  vec3 samplePoint=mix(cameraPosition,wp,.55);
  vec2 shaft=samplePoint.xz-samplePoint.y*moonDir.xz/moonDir.y;
  float gap=smoothstep(.50,.78,texture2D(atlas,shaft*.032+clockTime*.0008).r);
  rgb+=vec3(.106,.19,.26)*gap*facing*smoothstep(4.,27.,dist);
  if(k==10.)rgb=mix(vec3(.143,.224,.27),vec3(.028,.068,.096),smoothstep(.01,.37,-V.y));
  rgb=max(vec3(0.),rgb*(1.08-.09*min(rgb,vec3(1.)))-.006);
  // A gentle toe in the shadows keeps cold timber distinct from warm paper.
  rgb*=.83+.22*smoothstep(vec3(.018),vec3(.34),rgb);
  gl_FragColor=vec4(rgb,1.);
}`
const matter=new T.ShaderMaterial({uniforms:common,vertexShader:surfaceVertex,fragmentShader:surfaceFragment})
const leaves=matter.clone()
leaves.uniforms=common
leaves.side=T.DoubleSide
const lights=[]
const nearestLights=[]
let lightX,lightZ
function illuminate(x,y,z,power){
  lights.push({x,y,z,power,d:0})
  lightX=undefined
}
// Lanterns are stationary. Only the nearest six feed the shader, even as the
// player turns, the camera bobs and the flames flicker.
function selectLights(x,z){
  if(x===lightX&&z===lightZ)return
  lightX=x;lightZ=z
  const count=common.lights.value.length
  nearestLights.length=0
  for(const light of lights){
    light.d=(light.x-x)**2+(light.z-z)**2
    if(nearestLights.length===count&&light.d>=nearestLights[count-1].d)continue
    let i=Math.min(nearestLights.length,count-1)
    while(i>0&&nearestLights[i-1].d>light.d){
      nearestLights[i]=nearestLights[i-1]
      i--
    }
    nearestLights[i]=light
  }
}
function lampFactor(x,z){
  const e=common.eclipse.value
  if(e.z<0)return 1
  const wave=e.z-hypot(x-e.x,z-e.y)
  return 1-.93*clamp(Math.min(wave*.5,(20-wave)*.2),0,1)
}
function updateLights(t){
  selectLights(C.position.x,C.position.z)
  const slots=common.lights.value
  for(let i=0;i<slots.length;i++){
    const l=nearestLights[i],v=slots[i]
    if(!l){v.set(0,0,0,0);continue}
    v.set(l.x,l.y,l.z,l.power*.82*lampFactor(l.x,l.z)*(1+.045*Math.sin(t*6+l.z)+.025*Math.sin(t*12+l.x)))
  }
  common.spirit.value.set(ghostPos.x,ghostPos.y,ghostPos.z,ghost.visible&&!scare?1:0)
  common.clockTime.value=t
  common.eye.value.copy(C.position)
  C.getWorldDirection(common.beam.value)
  if(cover.spot)common.beam.value.set(0,0,0)
}
// Reflect sky, architecture and forest in a reduced-resolution second view.
const MAIN_VIEW_ONLY=1
C.layers.enable(MAIN_VIEW_ONLY)
let nextReflection=0
function refreshReflection(t){
  // Reuse the texture together with the projection that generated it.
  // Fast motion, a catch or a changed render target must refresh immediately.
  const viewMoved=(C.position.x-reflected.position.x)**2+(C.position.z-reflected.position.z)**2>.19**2
    ||abs(C.position.y+reflected.position.y-.08)>.065
    ||abs(C.rotation.x+reflected.rotation.x)>.012||abs(C.rotation.y-reflected.rotation.y)>.012
  if(!reflectOn)return false
  const force=redraw||(viewMoved&&reflectFollow)||scare>0||pickupTime>0
  if(!force&&t+.0001<nextReflection)return false
  const step=reflectStep
  nextReflection=force||t-nextReflection>step?t+step:nextReflection+step
  return true
}
function drawWorld(t){
  S.updateMatrixWorld()
  updateLights(t)
  const reflect=R.setRenderTarget&&refreshReflection(t)
  if(!reflectOn)common.reflection.value=null
  if(reflect){
    reflected.copy(C,false)
    reflected.layers.disable(MAIN_VIEW_ONLY)
    reflected.position.y=.08-C.position.y
    reflected.rotation.set(-C.rotation.x,C.rotation.y,0,'YXZ')
    reflected.updateMatrixWorld()
    common.projection.value.multiplyMatrices(reflected.projectionMatrix,reflected.matrixWorldInverse)
  }
  cullTiles()
  if(reflect){
    common.reflection.value=null
    R.setRenderTarget(mirror)
    R.render(S,reflected)
    R.setRenderTarget(null)
    common.reflection.value=mirror.texture
  }
  R.render(S,C)
}
