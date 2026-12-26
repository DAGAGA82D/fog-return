// Diagnostics shown only with ?debug in the address, for players reporting slowdowns.
if(/[?&]debug\b/.test(location.search)){
  const panel=document.createElement('pre')
  panel.id='debug'
  document.body.append(panel)
  const gl=R.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
  const gpu=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):'（瀏覽器未提供）'
  const agent=(navigator.userAgent.match(/(Edg|Chrome|Firefox|Version)\/[\d.]+/g)||[]).pop()?.replace('Edg','Edge').replace('Version','Safari')||''
  const os=/Windows/.test(navigator.userAgent)?'Windows':/Mac OS/.test(navigator.userAgent)?'macOS':navigator.platform
  const gaps=[],stalls=[]
  let last=performance.now(),windowStart=last,frames=0,worst=0,fps=0,worstShown=0,programs=R.info.programs.length
  const pct=x=>Math.round(x*100)+'%'
  // Spread of ordinary frame intervals. Mixed refresh pacing shows up here even
  // when the average fps looks fine.
  function jitter(sorted){
    const normal=sorted.filter(g=>g<50)
    if(normal.length<2)return 0
    const mean=normal.reduce((a,b)=>a+b,0)/normal.length
    return Math.sqrt(normal.reduce((a,g)=>a+(g-mean)**2,0)/normal.length)
  }
  // Extensions such as dark-mode tools inject stylesheets or page-wide filters,
  // which force the browser to reprocess the whole 3D view every frame.
  function pageExtras(){
    const sheets=document.querySelectorAll('style,link[rel="stylesheet"]').length-1
    const filtered=[document.documentElement,document.body,R.domElement]
      .some(el=>{const st=getComputedStyle(el);return st.filter!=='none'||st.backdropFilter&&st.backdropFilter!=='none'||st.mixBlendMode!=='normal'})
    return sheets||filtered?'⚠ 偵測到外部注入樣式 '+sheets+' 個'+(filtered?'，畫面被套用濾鏡':''):'無'
  }
  function tick(now){
    requestAnimationFrame(tick)
    const gap=now-last;last=now
    const count=R.info.programs.length
    // Count stalls only after the title-screen shader warm-up has finished.
    if(gap>50&&prewarmed&&document.visibilityState==='visible')stalls.push({ms:Math.round(gap),shaders:count-programs,at:mode})
    if(stalls.length>5)stalls.shift()
    programs=count
    frames++;worst=Math.max(worst,gap)
    gaps.push(gap);if(gaps.length>120)gaps.shift()
    if(now-windowStart<1000)return
    fps=frames*1000/(now-windowStart);worstShown=worst
    frames=0;worst=0;windowStart=now
    const sorted=[...gaps].sort((a,b)=>a-b),median=sorted[sorted.length>>1]||0
    const canvas=R.domElement
    panel.textContent=[
      '顯示卡　'+gpu,
      '瀏覽器　'+agent+'　'+os+(softwareGL?'　⚠ 軟體繪圖':''),
      '幀率　　'+fps.toFixed(0)+' fps　最慢 '+worstShown.toFixed(0)+' ms　'+(mode==='menu'?'（標題畫面限 30 fps）':'約 '+Math.round(1000/median)+' Hz'),
      '畫質　　'+pct(quality)+'　距離 '+pct(reach)+'　倒影 '+(reflectOn?'開':'關'),
      '解析度　'+canvas.width+'×'+canvas.height+'　倍率 '+R.getPixelRatio().toFixed(2),
      '繪製　　'+R.info.render.calls+' 次　'+Math.round(R.info.render.triangles/1000)+'k 三角形',
      '著色器　'+count+' 個　預先編譯 '+(prewarmed?'完成':'進行中'),
      '螢幕　　'+(screen.isExtended===true?'多螢幕':screen.isExtended===false?'單螢幕':'螢幕數未知')+'　'+screen.width+'×'+screen.height+'　'+(document.fullscreenElement?'全螢幕':'視窗')+'　幀間隔抖動 ±'+jitter(sorted).toFixed(1)+' ms',
      '節能　　'+(mode==='playing'&&median>30&&median<36?'⚠ 幀率被限制在 30，可能開了瀏覽器的省電／效率模式':'無限制'),
      '外掛　　'+pageExtras(),
      '卡頓　　'+(stalls.length?stalls.map(s=>s.ms+'ms'+(s.shaders?'(+'+s.shaders+'著色器)':'')).join(' '):'無'),
    ].join('\n')
  }
  requestAnimationFrame(tick)
}
