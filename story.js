// The only persistent state is a three-bit endings record. File URLs and
// private windows can deny storage. In that case the record lasts this session.
const endings=[
  {title:'生還',action:'帶著三枚封印下山',cost:'把她留在山裡，獨自離開。',
    line:'天亮時，你在門外找到一雙濕透的布鞋。\n鞋裡摺著一封信。拆開來，還是昨夜那一句。\n「明天，來朱橋接我。」'},
  {title:'代守',action:'把自己的名字寫進簿裡',cost:'姊姊可以下山，你要留下來替她守夜。',
    view:{x:58.8,y:1.8,z:1.8,pitch:.13,yaw:.27},
    line:'澪穿上十二年前那雙布鞋，走過山門。\n你想喊她回頭，喉嚨裡卻只剩一聲鐘響。\n新一頁的第一行，墨跡還沒乾。'},
  {title:'渡歸',action:'以三印解契，燒掉守山簿',cost:'用證詞揭開當年的謊言，不再留下下一位守山人。',
    view:{x:-10,y:1.15,z:33.3,pitch:-.08,yaw:-.71},
    line:'你念出澪的名字。三枚封印依次裂開，灰燼落進溪裡。\n姊姊把最後一盞水燈推向你。「這次，換我送你回家。」\n天光漫過朱橋。山裡再也沒有人點名。'}
]
let endingsSeen=0
try{endingsSeen=Number(localStorage.getItem('fog.endings.1'))&7}catch{}
const endingCount=()=>endings.filter((_,i)=>endingsSeen&(1<<i)).length
function showRecord(){
  const count=endingCount()
  setText($('chapters'),count?'已見結局　'+count+' / 3':'')
}
showRecord()
const glyphs=['月','楓','鷺']
const lanternOrders=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]]
// Bit i is the state of light i. Generate from an illuminated board so
// every layout is solvable, even if the player leaves in the middle.
const crosses=Array.from({length:9},(_,i)=>{
  let mask=1<<i
  if(i%3)mask|=1<<(i-1)
  if(i%3<2)mask|=1<<(i+1)
  if(i>=3)mask|=1<<(i-3)
  if(i<6)mask|=1<<(i+3)
  return mask
})
const lightPatterns=[0b010100001,0b001110100,0b100010011,0b000011101,0b101100010,0b110001001]
function litBoard(moves){
  let board=511
  for(let i=0;i<9;i++)if(moves&(1<<i))board^=crosses[i]
  return board
}
const tale={}
function resetStory(){
  const order=lanternOrders[Math.floor(Math.random()*lanternOrders.length)]
  const start=lightPatterns[Math.floor(Math.random()*lightPatterns.length)]
  Object.assign(tale,{bridge:false,bell:false,name:false,witness:false,order,start,
    board:litBoard(start),moves:start,notes:[],hint:-1,choice:null,message:'',page:'',relock:false})
  $('folio').hidden=true
  lastStoryX=Infinity
}
function haunted(){return sealCount>0||tale.bell}
function storyStarted(){return tale.bridge||tale.witness}
function canRelease(){return tale.name&&tale.witness&&sealCount===3}
function atGate(){return abs(playerPos.z-EXIT)<2.6&&abs(playerPos.x)<3.5}
function storyGoal(){
  if(!tale.bridge)return '往北走到朱橋，調查橋上的水燈。'
  if(!tale.bell)return '去東邊的暮鐘堂，敲出姊姊的暗號。'
  if(!tale.name)return '到東北方的竹林古井，點亮井底九盞燈。'
  if(canRelease())return '帶上證詞和三枚封印，到月讀本殿決定澪的去留。'
  if(!tale.witness)return '去月讀本殿替她守夜，或先到西塔墓園找失落的證詞。'
  return '到月讀本殿替她守夜。若能集齊三枚封印，或許另有出路。'
}
const haunts=[
  {key:'bridge',place:'朱橋',object:'水燈',near:(x,z)=>abs(x)<2.48&&abs(z-28)<6.6},
  {key:'bell',place:'暮鐘堂',object:'鐘紋',near:(x,z)=>abs(x-52)<4.5&&abs(z+2)<6.5||
    abs(x-60)<6&&abs(z+8.6)<6},
  {key:'well',place:'竹林古井',object:'井底燈陣',near:(x,z)=>(x-30)**2+(z+47)**2<5.5**2},
  {key:'grave',place:'西塔墓園',object:'無名碑',near:(x,z)=>abs(x+52)<6&&abs(z+2)<7||
    abs(x+52)<13&&z>=2&&z<15},
  {key:'temple',place:'月讀本殿',object:'守山簿',near:(x,z)=>abs(x)<5.5&&abs(z+57)<6},
  {key:'gate',place:'山門',object:'下山',near:()=>sealCount===3&&atGate()}
]
// Small, depth-tested folded letters mark story props without revealing
// the random seals. All instances share a single hand-drawn texture.
const paperTrail=canvasMap(128,g=>{
  g.fillStyle='#ead3a0';g.fillRect(12,31,104,68)
  g.strokeStyle='#927351';g.lineWidth=2;g.strokeRect(15,34,98,62)
  drawLine(g,[[14,34],[64,73],[114,34]],'#80603b',2)
  drawLine(g,[[15,96],[49,63]],'#af9267',2);drawLine(g,[[79,63],[113,96]],'#af9267',2)
  g.fillStyle='#942214';g.beginPath();g.arc(64,70,13,0,TAU);g.fill()
  g.fillStyle='#ffe7a5';g.font='18px serif';g.textAlign='center';g.fillText('返',64,76)
})
paperTrail.colorSpace=T.SRGBColorSpace
const letters=[]
for(const [x,y,z,key] of [[-1.72,1.78,32,'bridge'],[52,1.45,-2.35,'bell'],[30,1.45,-43.01,'name'],[-50,1.45,2.4,'witness'],[0,1.44,-58,'temple']]){
  const mark=new T.Sprite(new T.SpriteMaterial({map:paperTrail,depthWrite:false}))
  mark.position.set(x,y,z);mark.scale.setScalar(.56)
  mark.layers.set(MAIN_VIEW_ONLY);mark.visible=false
  letters.push({mark,key});S.add(mark)
}
let lastStoryX=Infinity,lastStoryZ,nearStory=null
function storyProximity(){
  const x=playerPos.x,z=playerPos.z
  if(lastStoryX===x&&lastStoryZ===z)return nearStory
  lastStoryX=x;lastStoryZ=z;nearStory=null
  for(const site of haunts){
    if(site.near(x,z)){nearStory=site;break}
  }
  for(const {mark,key} of letters){
    mark.visible=!tale[key]&&(key!=='temple'||tale.name)&&mark.position.distanceToSquared(playerPos)<24**2
  }
  return nearStory
}
function openFolio(site){
  if(mode!=='playing'||scare)return
  tale.page=site?.key||'journal'
  if(tale.page==='bridge')tale.bridge=true
  if(tale.page==='grave')tale.witness=true
  tale.hint=-1;tale.choice=null;tale.message=''
  tale.relock=locked
  keys={};mode='reading'
  if(locked)document.exitPointerLock()
  field?.silence()
  $('map').hidden=true
  $('folio').hidden=false
  renderFolio()
}
function closeFolio(){
  $('folio').hidden=true
  tale.page='';tale.choice=null;lastStoryX=Infinity
  keys={};mode='playing'
  last=performance.now()
  if(tale.relock)lockView()
}
function finishStory(index){
  const result=endings[index]
  endingsSeen|=1<<index
  try{localStorage.setItem('fog.endings.1',String(endingsSeen))}catch{}
  $('folio').hidden=true
  sound([440,174,523][index],3,.12)
  if(index===2){sound(659,3,.07);sound(784,3,.06)}
  stopGame(result.title,result.line,'再次入山',true,result.view)
}
function ringNote(i){
  if(i<0||i>2||!tale.bridge||tale.bell)return
  const pitch=[392,523,659][i]
  sound(pitch,1.4,.12);sound(pitch*2.01,.83,.045)
  tale.notes.push(i)
  if(tale.notes.length<4)return
  const [w,c,e]=tale.order
  if(tale.notes.join('')!==[e,c,w,c].join('')){
    tale.notes.length=0
    tale.message='鐘聲被霧吞了。從東邊那盞開始，敲完三盞再回到中間。'
    return
  }
  tale.bell=true
  clearOmen()
  if(!sealCount)awaken()
  sound(131,2,.1)
}
function touchLight(i){
  if(i<0||i>8||!tale.bell||tale.name)return
  tale.hint=-1;tale.moves^=1<<i;tale.board^=crosses[i]
  sound(tale.board&(1<<i)?587:294,.4,.07)
  if(tale.board!==511)return
  tale.name=true
  ghost.visible=false
  resetHunt();hunt.state='absent';hunt.age=-6
  $('veil').style.removeProperty('--danger')
  sound(523,2,.11);sound(784,2,.07)
}
function folioAction(action){
  if(mode!=='reading')return
  if(action==='close'){closeFolio();return}
  const page=tale.page
  tale.message=''
  if(tale.choice!==null){
    if(action==='confirm'){finishStory(tale.choice);return}
    if(action==='back')tale.choice=null
  }else if(page==='bell'&&tale.bridge&&!tale.bell){
    if(action==='reset')tale.notes.length=0
    else if(action==='help')tale.message='右邊第一聲，中間第二聲，左邊第三聲。第四聲再敲中間。'
    else if(typeof action==='number')ringNote(action)
  }else if(page==='well'&&tale.bell&&!tale.name){
    if(action==='reset'){tale.moves=tale.start;tale.board=litBoard(tale.start);tale.hint=-1}
    else if(action==='help'){
      tale.hint=Math.log2(tale.moves&-tale.moves)
      tale.message='試試第 '+(tale.hint+1)+' 盞。'
    }else if(typeof action==='number')touchLight(action)
  }else if(page==='gate'&&action===0&&sealCount===3)tale.choice=0
  else if(page==='temple'&&tale.name){
    if(action===0)tale.choice=1
    if(action===1&&canRelease())tale.choice=2
  }
  renderFolio()
}
function folioKey(e){
  if(e.repeat)return
  const code=e.code
  if(code==='Escape'||code==='KeyJ'||code==='KeyQ')return closeFolio()
  if(/^(Digit|Numpad)[1-9]$/.test(code))folioAction(Number(code.slice(-1))-1)
  if(code==='KeyR'||code==='Backspace'){e.preventDefault?.();folioAction('reset')}
  if(code==='KeyH')folioAction('help')
  if((code==='Enter'||code==='NumpadEnter')&&tale.choice!==null){
    if(e.target?.closest?.('button'))return
    e.preventDefault?.();folioAction('confirm')
  }
}
$('folio').onclick=e=>{
  const button=e.target.closest('button[data-act]')
  if(!button)return
  const action=button.dataset.act
  folioAction(/^\d+$/.test(action)?Number(action):action)
}
