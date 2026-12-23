// Metres, positive station points down world -Z. Pure sampling allows streaming both ways.
export const clamp=(v,l=0,h=1)=>Math.max(l,Math.min(v,h))
export const mix=(a,b,t)=>a+(b-a)*t
export function hash(n) {
  let k=Math.imul(n^(n>>>16),0x7feb352d)
  k=Math.imul(k^(k>>>15),0x846ca68b)
  return ((k^(k>>>16))>>>0)/4294967296
}
export function random(seed){return ()=>hash(++seed)}
export function noise(x,seed=0) {
  const i=Math.floor(x), t=x-i
  return mix(hash(i+seed),hash(i+1+seed),t*t*(3-2*t))
}
export function center(s){
  const p=s-18
  return 22*Math.sin(p/46)+8*Math.sin(p/26+1.6)+35*noise(p/130,85)-18
}
export const heading=s=>Math.atan((center(s+.5)-center(s-.5)))
export const grade=s=>3.6*Math.sin(s/90)+1.4*Math.cos(s/45)+7*noise(s/105,45)
export const camber=(s,x)=>x*Math.sin(s/58)*.021-.009*x*x
export function ground(s,x){
  const a=Math.abs(x)
  const offset=a-4.3
  const shoulder=clamp(offset/5)
  const groove=Math.exp(-((Math.abs(a-1.95)-.79)**2)/.068)
  const relief=offset*(.13+.20*Math.sin(.046*s+Math.sign(x)*2.1)+.09*Math.cos(x))+.52*Math.sin(x*1.12+s*.43)+.4*Math.sin(s*.81)
  return grade(s)+camber(s,clamp(x,-4,4))+(relief*shoulder)
    +(.012*Math.sin(5.2*s+x)+.016*Math.sin(2*s-x*2)-.054*groove)*(.3+.7*noise(s/9,158))
}
export const roadType=s=>[0,0,1,0,2,1,0][((Math.floor((s+80)/240)%7)+7)%7]
export function water(s,x){
  return clamp(1-Math.hypot((s-12-29*Math.round((s-12)/29))/3.3,(x-2.6*Math.sin(Math.round((s-12)/29)*8+2))/1.3))
}
export function surface(s,x,wet,speed) {
  const a=Math.abs(x),type=roadType(s)
  const dry=a>4.5?.43:a>3.7?.54:[.86,1.04,.63][type]
  const aquaplane=water(s,x)*clamp((Math.abs(speed)-16)/15)*wet
  return dry*(1-wet*(type===1?.21:.27))*(1-.69*aquaplane)
}
export const FINISH=2500
export const formatTime=t=>{
  const ms=Math.floor(t*1000)
  return Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0')
}
