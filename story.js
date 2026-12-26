// The only persistent state is a three-bit endings record. File URLs and
// private windows can deny storage. In that case the record lasts this session.
const endings=[
  {title:'生還',action:'帶著三枚封印下山',cost:'把澪留在山裡，獨自離開。',
    line:'你帶著三枚封印逃出山門。\n天亮時，門外有一雙濕透的布鞋，鞋裡又是那封信：「明天，來朱橋接我。」\n澪還困在山裡。沒有人去接她，她就會一直寫信來。'},
  {title:'代守',action:'把自己的名字寫進守山簿',cost:'澪可以下山，你要留下來守山。',
    view:{x:58.8,y:1.8,z:1.8,pitch:.13,yaw:.27},
    line:'你在守山簿上寫下自己的名字，澪因此可以下山。\n她穿上十二年前那雙布鞋走出山門。你想叫住她，張口卻只有鐘聲。\n現在換你守山了。'},
  {title:'渡歸',action:'用三枚封印燒掉守山簿，解除契約',cost:'用村長的證詞揭穿當年的謊言，以後不必再有人守山。',
    view:{x:-10,y:1.15,z:33.3,pitch:-.08,yaw:-.71},
    line:'你念出澪的名字，用三枚封印燒掉守山簿。契約解除了，以後不用再有人守山。\n澪十二年前就死在井裡。她寫信要你來，是要有人查出真相，叫出她的名字。\n她把最後一盞水燈推向你：「這次，換我送你回家。」'}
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
  const order=pick(lanternOrders)
  const start=pick(lightPatterns)
  Object.assign(tale,{bridge:false,bell:false,name:false,witness:false,order,start,
    board:litBoard(start),moves:start,notes:[],hint:-1,choice:null,message:'',page:''})
  $('folio').hidden=true
  lastStoryX=Infinity
}
function haunted(){return sealCount>0||tale.bell}
function storyStarted(){return tale.bridge||tale.witness}
function canRelease(){return tale.name&&tale.witness&&sealCount===3}
// What three seals lead to. Only the name opens the choices in the temple.
function sealsDoneHint(){
  if(!storyStarted())return '返回山門'
  return tale.name?'到本殿或山門按 Q 抉擇':'到山門按 Q 下山'
}
function atGate(){return abs(playerPos.z-EXIT)<2.6&&abs(playerPos.x)<3.5}
function storyGoal(){
  if(!tale.bridge)return '往北走到朱橋，調查橋上的水燈。'
  if(!tale.bell)return '去東邊的暮鐘堂，敲出姊姊的暗號。'
  if(!tale.name)return '到東北方的竹林古井，點亮井底九盞燈。'
  if(canRelease())return '證詞和三枚封印都齊了。到月讀本殿做決定：燒掉守山簿解除契約，或寫下自己的名字換澪下山。'
  if(!tale.witness)return '可以到月讀本殿寫下自己的名字換澪下山，或先去西塔墓園找村長留下的證詞。'
  return '可以到月讀本殿寫下自己的名字換澪下山。集齊三枚封印的話，還能燒掉守山簿解除契約。'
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
  if(tale.page==='bridge'||tale.page==='grave')speakOnce(tale.page)
  cue('open')
  tale.hint=-1;tale.choice=null;tale.message=''
  keys={};mode='reading'
  if(locked)document.exitPointerLock()
  field?.silence()
  $('map').hidden=true
  $('folio').hidden=false
  renderFolio()
}
function closeFolio(){
  if(recorded.lineName===tale.page)stopLine()
  $('folio').hidden=true
  cue('close')
  tale.page='';tale.choice=null;lastStoryX=Infinity
  keys={};mode='playing'
  last=performance.now()
  lockPointer()
}
function finishStory(index){
  const result=endings[index]
  endingsSeen|=1<<index
  try{localStorage.setItem('fog.endings.1',String(endingsSeen))}catch{}
  $('folio').hidden=true
  index===2?sfx('resolve',.6):sfx('toll',.6,index?.8:1)
  stopGame(result.title,result.line,'再次入山',true,result.view)
  speak('end'+index)
}
function ringNote(i){
  if(i<0||i>2||!tale.bridge||tale.bell)return
  // One bronze bell recording, pitched up a fourth and a sixth for the other two.
  sfx('bronze',.55,[1,1.335,1.68][i])
  tale.notes.push(i)
  if(tale.notes.length<4)return
  const [w,c,e]=tale.order
  if(tale.notes.join('')!==[e,c,w,c].join('')){
    tale.notes.length=0
    cue('wrong')
    tale.message='順序錯了，重新敲。從最東邊那口鐘開始往西敲，第四聲敲中間。'
    return
  }
  tale.bell=true
  clearOmen()
  sfx('toll',.55)
  speakOnce('bell')
}
function touchLight(i){
  if(i<0||i>8||!tale.bell||tale.name)return
  tale.hint=-1;tale.moves^=1<<i;tale.board^=crosses[i]
  sfx('lamp',.4,tale.board&(1<<i)?1:.75)
  if(tale.board!==511)return
  tale.name=true
  if(!ghost.visible)scheduleHaunt(pursuit.wellDelay)
  clearDanger()
  sfx('resolve',.55)
  speakOnce('well')
}
function folioAction(action){
  if(mode!=='reading')return
  if(action==='close'){closeFolio();return}
  const page=tale.page,choice=tale.choice
  tale.message=''
  if(tale.choice!==null){
    if(action==='confirm'){finishStory(tale.choice);return}
    if(action==='back')tale.choice=null
  }else if(page==='bell'&&tale.bridge&&!tale.bell){
    if(action==='reset'){tale.notes.length=0;cue('reset')}
    else if(action==='help'){cue('hint');tale.message='右邊第一聲，中間第二聲，左邊第三聲。第四聲再敲中間。'}
    else if(typeof action==='number')ringNote(action)
  }else if(page==='well'&&tale.bell&&!tale.name){
    if(action==='reset'){tale.moves=tale.start;tale.board=litBoard(tale.start);tale.hint=-1;cue('reset')}
    else if(action==='help'){
      cue('hint')
      tale.hint=Math.log2(tale.moves&-tale.moves)
      tale.message='試試第 '+(tale.hint+1)+' 盞。'
    }else if(typeof action==='number')touchLight(action)
  }else if(page==='gate'&&action===0&&sealCount===3)tale.choice=0
  else if(page==='temple'&&tale.name){
    if(action===0)tale.choice=1
    if(action===1&&canRelease())tale.choice=2
    else if(action===1)cue('deny')
  }
  if(choice===null&&tale.choice!==null)cue('choose')
  else if(choice!==null&&tale.choice===null)cue('back')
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
