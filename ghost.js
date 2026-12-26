// Rest pose coordinates follow the 1024 × 1536 portrait. Convert to metres,
// facing +Z. Keep the AI origin separate from all skeletal movement.
function makeGhost(){
  const root=new T.Group(),bones=[],joints={},anchors=[]
  function joint(name,parent,x,z,y=0){
    const b=new T.Bone(),p=new T.Vector3(x/800,(1520-z)/800,-y/800)
    b.name=name;b.position.copy(p)
    if(parent)b.position.sub(anchors[joints[parent]])
    const base=parent?bones[joints[parent]]:root
    base.add(b)
    joints[name]=bones.length;bones.push(b);anchors.push(p)
    return name
  }
  joint('Hips',null,0,630)
  joint('Spine','Hips',0,528)
  joint('Head','Spine',0,229)
  joint('Skirt','Hips',0,677)
  joint('Hem','Skirt',0,1060)
  joint('Hair','Head',0,184,72)
  joint('Ends','Hair',0,580,147)
  for(const s of [-1,1]){
    joint('Arm'+s,'Spine',s*111,305)
    joint('Elbow'+s,'Arm'+s,s*193,493)
    joint('Hand'+s,'Elbow'+s,s*332,683,-62)
    joint('Fringe'+s,'Head',s*98,208,-63)
    for(let j=0;j<5;j++)joint('Digit'+j+'_'+s,'Hand'+s,s*(383-j*12),j===4?721:751,-80)
  }
  let loaded
  const portrait=new Promise(resolve=>{loaded=resolve})
  const map=new T.TextureLoader().load('ghost-robes.png',texture=>{
    loaded(texture.image);redraw=true
  })
  map.colorSpace=T.SRGBColorSpace
  const materials=[
    new T.MeshStandardMaterial({map,roughness:.73}),
    new T.MeshStandardMaterial({color:0x100e16,roughness:.56}),
    new T.MeshStandardMaterial({color:0x31222a,roughness:.32}),
    new T.MeshStandardMaterial({color:0xb68749,metalness:.54,roughness:.42})
  ]
  const smooth=(v,a,b)=>T.MathUtils.smoothstep(v,a,b)
  function geometry(far){
    const pos=[],uv=[],weights=[],ids=[],faces=materials.map(()=>[])
    // Adjacent segments share a smooth band of skin weights around each joint.
    function bind(a,b=a,w=0){
      ids.push(joints[a],joints[b],0,0);weights.push(1-w,w,0,0)
    }
    function skin(kind,s,z,digit){
      if(kind==='face')return bind('Head')
      if(kind==='neck')return bind('Head','Spine',smooth(z,196,268))
      if(kind==='sleeve'||kind==='palm'){
        if(z<580||kind==='sleeve')return bind('Arm'+s,'Elbow'+s,smooth(z,395,555))
        return bind('Elbow'+s,'Hand'+s,smooth(z,628,704))
      }
      if(kind==='finger'||kind==='nail')return bind('Hand'+s,'Digit'+digit+'_'+s,smooth(z,digit===4?709:737,digit===4?742:765))
      if(kind==='front')return bind('Head','Fringe'+s,smooth(z,165,287))
      if(kind==='hair')return z<420?bind('Head','Hair',smooth(z,120,345)):bind('Hair','Ends',smooth(z,426,730))
      if(z<610)return bind('Spine','Hips',smooth(z,452,610))
      if(z<875)return bind('Hips','Skirt',smooth(z,616,795))
      bind('Skirt','Hem',smooth(z,884,1180))
    }
    // Each section is [height from crown, horizontal centre, depth, width radius, depth radius].
    function loft(kind,rows,n,steps,material=0,s=1,digit=0){
      if(far){n=Math.max(5,Math.round(n*.45));steps=1}
      const first=pos.length/3,index=faces[material],last=rows.length-1
      const tri=(a,b,c)=>s>0?index.push(a,b,c):index.push(a,c,b)
      for(let i=0;i<=steps*last;i++){
        const j=Math.min(last-1,Math.floor(i/steps)),t=i/steps-j
        const [z,x,y,r,d]=rows[j].map((v,k)=>curve(
          rows[Math.max(0,j-1)][k],v,rows[j+1][k],rows[Math.min(j+2,last)][k],t))
        for(let k=0;k<n;k++){
          const a=k*2*PI/n,h=sin(a),c=cos(a),arc=2*Math.asin(h)/PI
          let X=x+r*h,Y=y-d*c,Z=z,u=X,w=z
          if(kind==='face'){
            const g=(x0,z0,width,height)=>Math.exp(-(((abs(X-512)-x0)/width)**2+((z-z0)/height)**2))
            Y+=Math.max(0,c)**3*(11*g(32,132,18,10)-21*g(0,157,12,13)-11*g(0,141,9,24)-6*g(0,189,37,9)-7*g(35,115,22,9)-8*g(38,161,18,16))
            if(c<0){u=495+23*h;w=45+z*.13}
          }else if(kind==='robe'){
            const m=smooth(z,590,1310),fl=m*(11*sin(19*a+.8*sin(z*.009))+5*sin(31*a))
            X+=fl*h;Y-=fl*c;Z+=smooth(z,1430,1500)*(11*sin(19*a)+5*cos(9*a))
            u=512+(r-6)*(z>600?.84*(.28*h+.72*arc):.97*h);w=Math.min(1486,z)
          }else if(kind==='hair'){
            const flow=a+.036*sin(.012*z+3*a)
            Y+=smooth(z,32,200)*(6*sin(flow*27)+3*cos(flow*13))
            Z+=smooth(z,950,1160)*(54*sin(17*a)+37*sin(9*a))
          }else if(kind==='sleeve'){
            const fold=sin(9*a+z*.01)*smooth(z,310,600)*5
            X+=fold*h;Y-=fold*c
            u=x+.72*r*arc+9;w=z
          }else if(kind==='finger'){u=155+7*h;w=705+(z-710)*.3}
          else if(kind==='palm')u=x+.62*r*h
          else if(kind==='neck'){u=512+36*h;w=225+(z-164)*.34}
          pos.push(s*(512-X)/800,(1520-Z)/800,-Y/800)
          uv.push(u/1024,1-w/1536);skin(kind,s,z,digit)
          const p=first+i*n+k,q=first+i*n+(k+1)%n
          if(i){tri(p-n,q-n,q);tri(p-n,q,p)}
        }
      }
      const end=first+last*steps*n
      for(let k=1;k<n-1;k++){tri(first,first+k+1,first+k);tri(end,end+k,end+k+1)}
    }
    function curve(a,b,c,d,t){
      return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
    }
    function centre(kind,rows,n,steps,mat=0){
      loft(kind,rows.map(([z,y,r,d])=>[z,512,y,r,d]),n,steps,mat)
    }
    centre('face',[[25,0,15,22],[50,0,66,72],[93,0,82,85],[130,0,78,87],[163,-5,71,84],[190,-14,55,78],[212,-25,34,61],[225,-46,15,32],[228,-52,5,9]],72,5)
    centre('neck',[[164,0,47,47],[258,0,45,50],[308,0,82,64]],24,3)
    centre('robe',[[253,0,49,49],[269,0,109,69],[289,0,136,79],[328,0,133,94],[380,-3,117,113],[434,0,99,90],[445,0,101,92],[515,0,96,87],[590,0,104,97],[601,0,101,96],[652,0,127,112],[797,0,149,135],[1007,0,165,158],[1190,0,176,169],[1333,0,192,182],[1445,0,216,195],[1497,0,265,232]],96,3)
    centre('hair',[[13,4,15,11],[22,5,61,54],[48,11,91,89],[87,19,104,97],[115,40,110,75],[180,66,116,66],[268,93,128,57],[400,123,148,57],[615,151,173,54],[850,186,182,45],[1020,200,174,29],[1120,213,139,9]],80,4,1)
    if(!far)for(const z of [489,518,549]){
      centre('cord',[[z-3,0,96,88],[z,0,100,91],[z+3,0,96,88]],36,2,3)
    }
    for(const s of [-1,1]){
      loft('sleeve',[[271,414,0,17,19],[288,396,0,36,44],[329,380,0,44,60],[400,359,0,55,74],[477,332,0,71,85],[552,298,0,85,96],[609,265,0,86,98],[635,260,4,79,91],[686,273,28,64,68],[746,279,48,48,44],[817,286,53,29,25],[892,290,60,3,4]],36,3,0,s)
      loft('palm',[[580,239,-23,29,31],[631,209,-49,25,25],[686,180,-63,22,26],[712,165,-66,25,23],[737,151,-74,28,18],[755,149,-80,24,12],[761,149,-81,19,7]],24,3,0,s)
      for(let j=0;j<5;j++){
        const x=128+13*j,z=[807,831,839,822,786][j],t=j===4
        const tip=x+(j-1)*4
        loft('finger',[[t?705:738,t?173:x+5,-75,9,10],[t?730:759,x,-82,7,9],[z-27,tip,-89-j,6.7,7],[z-10,tip+1,-99-j,5.5,6],[z,tip+2,-109-j,3,3]],10,3,0,s,j)
        if(!far)loft('nail',[[z-15,tip,-101-j,4,2],[z-4,tip+2,-112-j,3,2],[z+7,tip+3,-121-j,.4,.5]],7,2,2,s,j)
      }
      // Interleaved tapered locks keep the silhouette uneven from behind.
      if(!far)for(let j=0;j<17;j++){
        const f=j/17,off=sin(j*7.4+s)
        loft('hair',[[80,512-82*f,80,8,8],[214,512-112*f,128-42*f*f,12,13],[400,512-143*f+off*8,178-45*f*f,10,11],[620,512-165*f,205-43*f*f,10,12],[850,510-182*f+off*15,230-39*f*f,8,11],[1020,514-187*f,229-38*f*f,6,8],[1160+103*off,511-188*f+off*23,223-36*f*f,1,2]],7,3,1,s)
      }
      for(let j=0;j<12;j+=far?3:1){
        const off=sin(j*4.1+s),x=441-3.85*j+off*6,r=j%3===0?7:2.3
        loft('front',[[34,468,0,6,12],[74,456-j*2.9,-56,8,15],[128,448-j*3.1+off*4,-61+off*5,7,17],[206,x+12,-68+off*10,6,16],[299,x,-94+off*8,r,13],[380,x+9+10*off,-115+j*2,r*.84,9],[475,x+13+14*sin(j),-109+j*2,r*.6,6],[560+j*30+60*off,x+19-j*3+off*13,-113,1,1]],8,3,1,s)
      }
      if(!far)for(let j=0;j<19;j++){
        const f=j/18,o=sin(j*13.6+s),tip=275+340*f+63*o
        loft('front',[[15,511-20*f,0,2,7],[29,492-37*f,-52+21*f,4,8],
          [58,475-56*f,-89+44*f,5,7],[111,453-52*f+o*4,-89+53*f,4,7],
          [174,443-40*f+o*9,-80+31*f,3,6],[249,428-37*f+o*12,-87+f*23,2,4],
          [Math.max(273,tip),449-68*f+o*16,-128+12*o,.35,.6]],5,3,1,s)
      }
      if(!far)for(let j=0;j<6;j++){
        const x=484-7*j
        loft('front',[[34,485,-54,3,4],[67,x+9,-85,3,4],[101,x,-99,1.7,2],[153,x-12,-97,1.1,1],[228+25*j,x-26,-86,.3,.3]],5,4,1,s)
      }
    }
    const g=new T.BufferGeometry(),idx=[]
    for(const [i,group] of faces.entries()){
      if(group.length)g.addGroup(idx.length,group.length,i)
      for(const v of group)idx.push(v)
    }
    g.setIndex(idx)
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4))
    g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
    g.computeVertexNormals()
    return g
  }
  const near=geometry(false),far=geometry(true)
  const body=new T.SkinnedMesh(near,materials)
  const pupils=new T.MeshBasicMaterial({color:0xffe6bd})
  for(const side of [-1,1]){
    const spark=new T.Mesh(new T.SphereGeometry(.0021,8,6),pupils)
    spark.position.set(side*.039,.121,.094)
    bones[joints.Head].add(spark)
  }
  root.add(body);root.updateMatrixWorld(true)
  body.bind(new T.Skeleton(bones))
  body.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),1.7)
  return {root,body,near,far,portrait,bone:Object.fromEntries(bones.map(b=>[b.name,b]))}
}
