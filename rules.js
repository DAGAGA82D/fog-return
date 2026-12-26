// Game balance. Distances in metres, time in seconds.
const movement={walk:3.82,run:6.9,wading:.68,boostedRun:8.55,eyeHeight:1.7}
const pursuit={
  multiplier:1.135,base:2.07,perSeal:.54,catchUpDistance:18,catchUpRate:.068,
  spawnMin:10,spawnMax:17,firstDelay:[1.5,5],returnDelay:[4,10],wellDelay:[10,16],
  flashDistance:3,flashChance:.1,captureDistance:1.22,gazeRange:22,playerGaze:Math.cos(Math.PI/12),ghostGaze:Math.cos(Math.PI/5)
}
const rush={min:7,max:14,warning:.95,duration:1.2,speed:8.4,cooldown:9}
const panicRange=5
function heartbeatClip(distance){
  return distance<=panicRange?'heartbeat-panic':distance<=12?'heartbeat-fear':'heartbeat'
}
function heartbeatBpm(distance){
  return 108+84/(1+distance/10)
}
function pursuitSpeed(distance,collected){
  const catchUp=Math.max(0,distance-pursuit.catchUpDistance)*pursuit.catchUpRate
  return Math.min(rush.speed,pursuit.multiplier*(pursuit.base+collected*pursuit.perSeal+catchUp))
}
const supplyRules={spacing:24,range:64,pickupDistance:2.25}
const MIRROR=0,BELL=1,WIND=2
function playerSpeed(running,bell,wind){
  if(running)return bell||wind?movement.boostedRun:movement.run
  return movement.walk*(wind?1.5:1)
}
const toolsInfo=[
  {name:'尋印鏡',effect:'在地圖標出剩餘封印',duration:45,color:0x71dcff,sound:'mirror'},
  {name:'加速鈴',effect:'按住 Shift 加速跑，指引最近的木櫃',duration:8,color:0xffbc54,sound:'handbell'},
  {name:'疾風露',effect:'提高步行與跑步速度，加速不疊加',duration:14,color:0x6effb1,sound:'wind'}
]
const endurance={drain:16,walk:13,rest:21,delay:.85,restart:35,hold:18}
const inspection={range:14,hearing:4,duration:2.6}
