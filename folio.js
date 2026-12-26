// Only repaint the paper on opening it or making a move. No text or
// puzzle geometry is generated during the world render loop.
function folioButton(action,label,style=''){
  return '<button type="button" data-act="'+action+'" class="'+style+'">'+label+'</button>'
}
function lampStrip(){
  return '<div class="strip"><span>西</span>'+tale.order.map(i=>
    '<b>'+glyphs[i]+'</b>').join('')+'<span>東</span></div>'
}
function choiceLine(i,ending){
  return folioButton(i,'<kbd>'+(i+1)+'</kbd> '+endings[ending].action,'vow')
}
function renderFolio(){
  const page=tale.page,site=haunts.find(a=>a.key===page)
  let title,body='',instruction='',panel='',chapter=site?.place||'霧隱山'
  const route=storyGoal()
  if(tale.choice!==null){
    const end=endings[tale.choice]
    title='落筆無悔'
    body=end.action+'。<br>'+end.cost
    instruction='這會結束本次旅程。'
    panel=folioButton('confirm','確定落筆　↵','vow')+folioButton('back','再想一想')
  }else if(page==='journal'){
    title='返山手記'
    body='十二年前那一夜，姊姊把我藏進木櫃，要我聽到四聲鐘響再出來。鐘只響了三聲，之後她就失蹤了。'
    const clues=[
      tale.bridge?'朱橋　水燈花紋由西到東是'+tale.order.map(i=>glyphs[i]).join('、')+'。從最東邊那口鐘往西各敲一聲，第四聲敲中間。':'朱橋　姊姊的來信裡，夾著一片濕透的燈紙。',
      tale.bell?'暮鐘堂　鐘裡掉出字條：「水底有名，九燈同明。」點亮古井的九盞燈，就能找到她的名字。':'暮鐘堂　在十字路口往東走。',
      tale.name?'竹林古井　姊姊叫澪。有人把她的名字從守山簿上刮掉了。':'竹林古井　有人從守山簿撕走了一頁。',
      tale.witness?'西塔墓園　拿到村長的證詞：念出她的名字，再用三枚封印燒掉守山簿，就能解除契約。':'西塔墓園　無名碑背面藏著東西。'
    ]
    panel='<ul class="clues">'+clues.map((line,i)=>'<li class="'+([tale.bridge,tale.bell,tale.name,tale.witness][i]?'found':'')+'">'+line+'</li>').join('')+'</ul>'
    instruction=route+'<br>'+(sealCount===3?'三枚封印已經集齊，也可以回山門獨自下山。':'也可以集齊三枚封印，從山門獨自下山。')+
      '<br>和她對上眼，她就會一直追你。心跳越快，她就越近。被抓到就會失魂，只有躲進木櫃才安全。按 2 使用加速鈴，依箭頭按住 Shift 跑向木櫃。靠近櫃門按 F 躲藏。搜查時按住空白鍵屏息可以讓她更快離開。'
  }else if(page==='bridge'){
    title='漂回來的信'
    body='一盞水燈逆著水流漂到你腳邊，燈裡塞著一封信，是姊姊的字：<br>「還記得我們的暗號嗎？去暮鐘堂，照水燈上的花紋，從東往西把三口鐘各敲一次，第四聲敲中間那口。那一晚少的就是第四聲。」'
    panel=lampStrip()
    instruction='水燈花紋的順序已經抄進手記。'+(tale.bell?route:'過橋後走到十字路口，向東去暮鐘堂。')
  }else if(page==='bell'){
    title=tale.bell?'第四聲鐘':'暮鐘回音'
    if(tale.bell){
      body='第四聲響完，鐘裡傳來指甲刮銅壁的聲音，是姊姊：<br>「那天我有敲第四下，是有人從外面按住了鐘。」<br>一張字條從鐘裡掉了出來。'
      panel='<blockquote>水底有名，九燈同明。</blockquote>'
      instruction=tale.name?route:'鐘聲喚醒了她，別和她對上眼。去竹林古井找她的名字。'
    }else if(!tale.bridge){
      body='銅鐘上鑄著月、楓、鷺三道紋。木槌上繫著一小截燈芯，還在滴水。'
      instruction='先到朱橋調查水燈，找出四聲鐘的順序。'
    }else{
      body='姊姊的暗號　從東往西各敲一次，再敲中間。'
      panel=lampStrip()+'<div class="tones">'+glyphs.map((g,i)=>folioButton(i,'<kbd>'+(i+1)+'</kbd> '+g+'鐘')).join('')+'</div><div class="sequence">'+
        Array.from({length:4},(_,i)=>glyphs[tale.notes[i]]||'○').join('　')+'</div>'
      instruction='點選銅鐘或按 1、2、3。敲對第四聲會喚醒她，別和她對上眼。'
    }
  }else if(page==='well'){
    title=tale.name?'水底的名字':'井底九燈'
    if(tale.name){
      body='九盞燈全亮後，井水映出姊姊的臉。十二年了，她還穿著那晚的衣服。<br>她把一塊名牌放進你手裡，上面是守山簿上被刮掉的那個名字。'
      panel='<blockquote>「我叫澪。別讓他們把你的名字寫進守山簿。」</blockquote>'
      instruction='井燈無法阻止她追來。'+route
    }else if(!tale.bell){
      body='井繩上鎖著一把銅鎖，井底傳來三聲悶響。要先去暮鐘堂敲出第四聲，才能打開。'
      instruction=route
    }else{
      body='點亮九盞燈。按下一盞，會連同上下左右一起切換明暗。'
      panel='<div class="lightboard">'+crosses.map((_,i)=>{
        const lit=tale.board&(1<<i)
        return folioButton(i,'<span>'+(i+1)+'</span><i></i><span class="sr">'+(lit?'亮':'暗')+'</span>',(lit?'lit ':'')+(i===tale.hint?'suggested':''))
      }).join('')+'</div>'
      instruction='點選井燈或按對應數字。離開後會保留盤面。'
    }
  }else if(page==='grave'){
    title='碑後的證詞'
    body='「那天晚上，是我按住了鐘。村裡的人說，山上要留一個活人守山，霧才不會下來。我們把那晚敲鐘的女孩推進井裡，從守山簿上劃掉她的名字。<br>可是霧還是下來了。這件事，我一直不敢告訴任何人。」'
    panel='<blockquote>村長親筆　「念出她的名字，再用三枚封印燒掉守山簿，契約就會解除。」</blockquote>'
    instruction='證詞已收進手記。'+route
  }else if(page==='temple'){
    title='守山簿'
    if(!tale.name){
      body='守山簿每一頁都寫著一個守山人的名字，旁邊按著暗紅色的手印。最後一頁被撕掉了。'
      instruction=route
    }else{
      body='筆已經蘸好墨。在簿上寫下誰的名字，誰就要留在山上守山。門外，澪一遍又一遍敲著那四聲暗號。'
      panel=choiceLine(0,1)+(canRelease()?choiceLine(1,2):'<blockquote>要解除契約，還缺'+[!tale.witness?'西塔墓園的證詞':'',sealCount<3?'封印 '+sealCount+' / 3':''].filter(Boolean).join('、')+'。</blockquote>')
      instruction='可以先離開，準備好再回來。'
    }
  }else if(page==='gate'){
    title='霧外的路'
    body='三枚封印在手裡發燙。走出山門就能回家，背後卻傳來姊姊的聲音：<br>「你也要走了嗎？」'
    panel=choiceLine(0,0)
    instruction='如果想查清楚姊姊的事，先關掉這頁。'+route
  }
  const puzzle=(page==='bell'&&tale.bridge&&!tale.bell)||(page==='well'&&tale.bell&&!tale.name)
  setText($('folioPlace'),chapter)
  setText($('folioTitle'),title)
  $('folioBody').innerHTML=body
  $('folioPlay').innerHTML=panel
  $('folioNext').innerHTML=tale.message||instruction
  $('folioTools').hidden=!puzzle
  $('folioRecord').textContent='結局　'+endingCount()+' / 3　'+endings.map((e,i)=>endingsSeen&(1<<i)?e.title:'未見').join(' ・ ')
}
