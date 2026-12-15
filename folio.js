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
    body='十二年前，姊姊把我塞進一只木櫃，叫我聽見四聲鐘才出來。那一夜，鐘只響了三聲。'
    const clues=[
      tale.bridge?'朱橋　西 → 東　'+tale.order.map(i=>glyphs[i]).join('、')+'。反向敲三聲，再敲中間。':'朱橋　姊姊的來信裡，夾著一片濕透的燈紙。',
      tale.bell?'暮鐘堂　鐘裡的字條寫著「水底有名，九燈同明」。':'暮鐘堂　東側的岔路通往鐘堂。',
      tale.name?'竹林古井　她叫澪。守山簿上還留著一個空位。':'竹林古井　有人從守山簿撕走了一頁。',
      tale.witness?'西塔墓園　已取得村長的證詞。三印可以解契。':'西塔墓園　無名碑的背面，似乎藏著東西。'
    ]
    panel='<ul class="clues">'+clues.map((line,i)=>'<li class="'+([tale.bridge,tale.bell,tale.name,tale.witness][i]?'found':'')+'">'+line+'</li>').join('')+'</ul>'
    instruction=route+'<br>'+(sealCount===3?'三印已齊，也可以回山門獨自離開。':'也可以集齊三印，從山門獨自離開。')
  }else if(page==='bridge'){
    title='漂回來的信'
    body='水燈逆流停在腳邊。信紙上是姊姊的字。<br>「還記得我們的暗號嗎？去暮鐘堂，從東往西，把三盞燈各敲一遍。再回到中間，補上那晚少的最後一聲。」'
    panel=lampStrip()
    instruction='水燈的排列已抄入手記。'+(tale.bell?route:'過橋後走到十字路口，向東去暮鐘堂。')
  }else if(page==='bell'){
    title=tale.bell?'第四聲鐘':'暮鐘回音'
    if(tale.bell){
      body='鐘聲落下，銅壁裡傳來指甲輕刮的聲音。<br>「我有敲第四下。有人從外面按住了鐘。」<br>一張小紙條從鐘腹掉下來。'
      panel='<blockquote>水底有名，九燈同明。</blockquote>'
      instruction=tale.name?route:'她聽見了。離開後小心身後，去竹林古井找她的名字。'
    }else if(!tale.bridge){
      body='銅鐘上鑄著月、楓、鷺三道紋。木槌上繫著一小截燈芯，還在滴水。'
      instruction='先到朱橋調查水燈，找出四聲鐘的順序。'
    }else{
      body='姊姊的暗號　從東往西各敲一次，再敲中間。'
      panel=lampStrip()+'<div class="tones">'+glyphs.map((g,i)=>folioButton(i,'<kbd>'+(i+1)+'</kbd> '+g+'鐘')).join('')+'</div><div class="sequence">'+
        Array.from({length:4},(_,i)=>glyphs[tale.notes[i]]||'○').join('　')+'</div>'
      instruction='點選銅鐘或按 1、2、3。第四聲會驚動她。'
    }
  }else if(page==='well'){
    title=tale.name?'水底的名字':'井底九燈'
    if(tale.name){
      body='水面映出我的臉，接著是姊姊的。十二年了，她還穿著那晚的衣服。<br>她把一塊名牌放進我掌心。守山簿上被刮去的那個字，終於回來了。'
      panel='<blockquote>「我叫澪。別讓他們寫上你的名字。」</blockquote>'
      instruction='她暫時退回霧裡。'+route
    }else if(!tale.bell){
      body='井繩上繫著一把銅鎖。井裡傳來三聲悶響，像有人在等你補上第四聲。'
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
    body='「那晚我按住了鐘。村裡的人說，得留一個活人守山，霧才不會下來。我們把那孩子推進井裡，劃掉她的名字。<br>後來霧還是下來了。我不敢告訴任何人。」'
    panel='<blockquote>村長親筆　「念出她的名，以三印焚簿，便可解契。」</blockquote>'
    instruction='證詞已收進手記。'+route
  }else if(page==='temple'){
    title='守山簿'
    if(!tale.name){
      body='每一頁都寫著一個名字，旁邊是一枚暗紅的手印。最後一頁被撕走了，只留下潮濕的紙邊。'
      instruction=route
    }else{
      body='筆尖已經蘸好了墨。門外，澪一遍遍敲著那四聲暗號。'
      panel=choiceLine(0,1)+(canRelease()?choiceLine(1,2):'<blockquote>解契還缺'+[!tale.witness?'西塔墓園的證詞':'',sealCount<3?'封印 '+sealCount+' / 3':''].filter(Boolean).join('、')+'。</blockquote>')
      instruction='可以先離開，準備好再回來。'
    }
  }else if(page==='gate'){
    title='霧外的路'
    body='三枚封印在掌心發燙。山門外是回家的路，背後傳來一個熟悉的聲音。<br>「你也要走了嗎？」'
    panel=choiceLine(0,0)
    instruction='想留下查明真相，可以先離開這頁。'+route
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
