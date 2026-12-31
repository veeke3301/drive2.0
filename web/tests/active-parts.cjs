// Exercise the shipped functions directly, with deterministic motion and lamp fixtures.
const fs=require('node:fs'), assert=require('node:assert/strict')
const src=fs.readFileSync(__dirname+'/../main.html','utf8')
function section(start,end){
 const i=src.indexOf(start),j=src.indexOf(end,i+1)
 assert(i>=0&&j>i)
 return src.slice(i,j)
}
const tick=new Function('cb','_T','Ce',section('  function pT(','  function bT(')+section('  function wT(','  function Ar(')+'return {wT,og}')(
 (part,origin)=>{assert.equal(origin,96);part.calls++},{lamp:[0,0,5,.3]},true)
const part={key:'2|one',obj:{kind:'lamp'},origin:96,m:{},calls:0}
const world={tiles:new Map([[2,{userData:{parts:[part]}}]]),broken:new Map()}
tick.og(world,{key:part.key,rate:2,rest:1.55})
assert(world.activeParts.has(part))
for(let i=0;i<600;i++)tick.wT(world,1/120)
assert.equal(world.activeParts.size,0)
assert(part.calls>1&&part.calls<600)
assert.equal(part.m.angle,1.55)
const lamps=new Function('e','t','r',section('      const c = this.nearestLamps','      let h = f.material.uniforms;')+'return c')
const ctx={flares:Array(6)}
let n=0
for(let i=0;i<1000;i++){
 const parts=Array.from({length:i%80},(_,k)=>({obj:{x:k,s:((k*17)%29)-14,kind:k%7?'lamp':'rail',broken:k%9===1},yaw:0,y:1}))
 const e={world:{tiles:new Map([[0,{userData:{parts}}]])}}
 for(const s of [-10,0,3.5,17]){
   const ref=parts.filter(p=>p.obj.kind==='lamp'&&!p.obj.broken).sort((a,b)=>Math.abs(a.obj.s-s)-Math.abs(b.obj.s-s)).slice(0,6)
   assert.deepEqual(lamps.call(ctx,e,{s},30).map(a=>a.x),ref.map(p=>p.obj.x+.85))
   n++
   if(ref.length)ref[0].obj.broken=true
 }
}
console.log(n,'lamp checks passed, active part settled')
