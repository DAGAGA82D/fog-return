// Recorded narration and the night score. Media elements stream from audio/
// only after the player enters the mountain. The page CSP blocks fetch, so the
// files cannot be decoded through Web Audio.
const recorded={heard:new Set(),line:null,lineName:null,score:null}
const SCORE_LEVEL=.32,DUCKED_LEVEL=.1,LINE_LEVEL=.95
function scoreLevel(){
  if(recorded.score)recorded.score.volume=(recorded.line&&!recorded.line.ended?DUCKED_LEVEL:SCORE_LEVEL)*musicGain()
}
function stopLine(){
  recorded.line?.pause()
  recorded.line=null
  recorded.lineName=null
  scoreLevel()
}
function speak(name){
  recorded.line?.pause()
  const line=new Audio('audio/'+name+'.mp3')
  line.volume=LINE_LEVEL*voiceGain()
  line.onended=()=>{if(recorded.line===line)stopLine()}
  recorded.lineName=name
  recorded.line=line
  line.play()?.catch(()=>{})
  scoreLevel()
}
// Story lines play once per round. Reopening a page stays silent.
function speakOnce(name){
  if(recorded.heard.has(name))return
  recorded.heard.add(name)
  speak(name)
}
function startScore(){
  if(!recorded.score){
    recorded.score=new Audio('audio/night.mp3')
    recorded.score.loop=true
  }
  scoreLevel()
  recorded.score.play()?.catch(()=>{})
}
function pauseRecorded(){
  recorded.line?.pause()
  recorded.score?.pause()
}
function resumeRecorded(){
  if(recorded.line&&!recorded.line.ended)recorded.line.play()?.catch(()=>{})
  startScore()
}
// A finished round stops the music. An ending line may still be speaking.
function endRecorded(keepLine){
  recorded.score?.pause()
  if(recorded.score)recorded.score.currentTime=0
  if(!keepLine)stopLine()
}
function newRound(){
  endRecorded(false)
  recorded.heard.clear()
  speakOnce('intro')
  startScore()
}
