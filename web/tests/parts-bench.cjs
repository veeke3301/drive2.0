// From repository root, supply the path to the previous web/main.html.
// Synthetic CPU test only. Columns are [elapsed ms for 20,000 pairs, checksum].
const fs=require('fs')
let world={tiles:new Map(),moving:new Set()}
for(let i=-9;i<10;i++)world.tiles.set(i,{userData:{parts:Array.from({length:12},(_,k)=>({m:{},obj:{kind:k?'post':'lamp',s:i*48,x:i},yaw:1,y:0}))}})
const tests=[process.argv[2],'web/main.html'].map(path=>{
const s=fs.readFileSync(path,'utf8')
const tick=new Function(s.slice(s.indexOf('  function wT(n, e)'),s.indexOf('  function og(n, e,'))+'return wT')()
const j=s.indexOf('      let h = f.material.uniforms;',s.indexOf('this.drift += s * l.wind'))
const start=Math.max(s.lastIndexOf('      let c = [];',j),s.lastIndexOf('      const c = this.nearestLamps',j))
const light=new Function('e','t','r',s.slice(start,j)+'return c[0].x').bind({flares:Array(6)})
return ()=>{let sum=0;let start=performance.now();for(let n=0;n<20000;n++){tick(world,1/120);sum+=light({world},{s:n%410},0)}return [performance.now()-start,sum]}})
for(let i=0;i<6;i++)console.log(tests.map(t=>t()))
