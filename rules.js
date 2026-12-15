// Game balance. Distances in metres, time in seconds.
const movement={walk:3.82,run:6.9,wading:.68,boost:1.5,eyeHeight:1.7}
const pursuit={
  multiplier:1.08,base:2.07,perSeal:.54,catchUpDistance:18,catchUpRate:.068,
  spawnDistance:15,captureDistance:1.22,stopDot:.81,stopPitch:.66
}
function pursuitSpeed(distance,collected){
  const catchUp=Math.max(0,distance-pursuit.catchUpDistance)*pursuit.catchUpRate
  return pursuit.multiplier*(pursuit.base+collected*pursuit.perSeal+catchUp)
}
const supplyRules={count:5,spacing:24,range:64,pickupDistance:2.25}
const MIRROR=0,BELL=1,WIND=2
const toolsInfo=[
  {name:'尋印鏡',effect:'在地圖標出剩餘封印',duration:45,color:0x71dcff},
  {name:'鎮魂鈴',effect:'定住女鬼並阻止襲擊',duration:8,color:0xffbc54},
  {name:'疾風露',effect:'移動速度提升 '+Math.round((movement.boost-1)*100)+'%',duration:14,color:0x6effb1}
]
const endurance={drain:16,walk:13,rest:21,delay:.85,restart:35,hold:18}
const inspection={range:14,duration:2.6,noiseLimit:1.32}
