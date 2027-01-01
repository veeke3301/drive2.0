// node web/tests/net-motion.cjs [path to previous main.html for comparison]
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const env={R:(v,a=0,b=1)=>Math.max(a,Math.min(v,b)),He:(a,b,t)=>a+(b-a)*t,Za:(a,b)=>Math.hypot(a.x-b.x,a.s-b.s)};
vm.runInNewContext(fs.readFileSync(__dirname+'/../net-motion.js','utf8'),env);
const frame=(s,u=55)=>({x:0,s,h:0,yaw:0,pitch:0,roll:0,flip:0,lift:0,u,v:0,steer:0,rev:5300,skid:0,snowDepth:0,spin:100,warp:1,active:true,axles:[0,0,0,0]});
function run(net,legacy=false){
  const messages=[],car={samples:[]},steps=[];
  for(let n=0;n<360;n++){
    if(n%31===12||n>=120&&n<125)continue;
    const t=n*.05,latency=.045+(n%37<5?.155:0)+.033*Math.sin(n*2.7);
    messages.push({arrival:t+latency,t});
  }
  let prev;
  if(!legacy)messages.sort((a,b)=>a.arrival-b.arrival);
  for(let n=0;n<1080;n++){
    const now=n/60;
    while(messages.length&&messages[0].arrival<=now){
      const {t}=messages.shift();
      net.uw(car,frame(t*55),now,t+3800);
    }
    if(!car.frame)continue;
    const f=net.QT(legacy?car.samples:car,now);
    if(n>50)steps.push(f.s-prev);
    car.visual=f;prev=f.s;
  }
  const max=Math.max(...steps),min=Math.min(...steps),rms=Math.sqrt(steps.reduce((s,n)=>s+(n-55/60)**2,0)/steps.length);
  console.log(legacy?'baseline':'new',{min,max,rms,queue:car.samples.length});
  return {max,min,rms,car};
}
const {max,min,rms,car}=run(env);
assert(max<2.8&&min>-.01&&rms<.28&&car.samples.length<=22);
if(process.argv[2]){
  const old={...env},html=fs.readFileSync(process.argv[2],'utf8');
  vm.runInNewContext(html.slice(html.indexOf('function uw(n, e, t)'),html.indexOf('function XT(n, e, t, i)')),old);
  const base=run(old,true);
  assert(rms<base.rms*.5);
}
assert.equal(env.uw(car,frame(1),19,3800),false);
assert(!env.QT(car,18.43).active);
assert(!env.QT(car,20));
const p={samples:[]};
env.uw(p,{...frame(0),yaw:3.13},0,7);
env.uw(p,{...frame(3),yaw:-3.13},.05,7.05);
assert(Math.abs(env.netPose(p.samples,7.025).yaw)>3.13);
env.uw(p,{...frame(1500),warp:2},.10,7.1);
assert.equal(env.QT(p,.10).s,1500);
assert.equal(p.samples.length,1);
console.log('Reordering, stale timeout, wrap and respawn OK');
// Startup: one frame queued behind a full second of map creation, then
// the following second of traffic arrives in one burst.
const boot={samples:[]};
env.uw(boot,frame(0),11,0);
for(let n=1;n<=20;n++)env.uw(boot,frame(55*n/20),11,n/20);
boot.visual=env.QT(boot,11);
assert(boot.visual.s>40 && boot.cursor>.77);
for(let n=21;n<=40;n++)env.uw(boot,frame(55*n/20),10+n/20,n/20);
boot.visual=env.QT(boot,12);
assert(boot.visual.s>96 && boot.cursor>1.77);
console.log('Map startup and suspended renderer OK');
