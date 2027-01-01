"""Browser physics + placement regressions, without drawing. python web/tests/desert-check.py site"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,sys
script="""window.checkRoad=()=>{
 jo(true,0);desert=true;
 const check=(v,msg)=>{if(!v)throw Error(msg)};
 const world={tiles:new Map(),root:new wn(),gate:{},wind:{},post:new Ci(),stone:scree(),mats:[K(0xffffff),K(0xffffff)]};
 world.mats[1].map=je(2,2,()=>{});
 const mats=desertAssets(world);
 for(let k=-2;k<5;k++)world.tiles.set(k,desertTile(world,k,mats));
 const c=new Ja(),p=Ri.pad(false);
 Object.assign(p,{gas:.91,brake:0,steer:0,hand:false});
 Object.assign(ve,{desertDensity:0,magic:false});
 const exits=[];
 for(let slot=0;slot<4;slot++){
   XT(c,slot,false);c.damage=0;
   const before=[c.x,c.s];
   for(let i=0;i<426;i++)c.step(1/120,p,ve,0,world);
   exits.push({before,x:c.x,s:c.s,hit:c.hitKind,damage:c.damage});
   check(c.damage===0 && c.s-before[1]>14,'exit '+JSON.stringify(exits));
 }
 c.reset(0);c.x=11;c.s=5;c.yaw=Math.PI;c.u=11;
 for(let i=0;i<48;i++)c.step(1/120,p,ve,0,world);
 check(c.hitKind==='wall','pump '+c.hitKind);
 c.reset(-14);c.x=17;c.yaw=0;c.u=11;c.damage=0;
 for(let i=0;i<60;i++)c.step(1/120,p,ve,0,world);
 check(c.hitKind==='wall'&&c.damage>0,'rear pump');
 let maxStep=0;
 for(const dir of [-1,1]){
   c.reset(dir<0?14:-22);c.x=dir<0?8.2:1.75;c.yaw=dir*.69;c.u=11;
   c.gear=2;c.omega.fill(11/Ws);c.damage=0;
   for(let j=0;j<93;j++){
     let h=c.h;c.step(1/120,p,ve,0,world);maxStep=Math.max(maxStep,Math.abs(c.h-h));
     check(!c.airborne&&!c.damage&&c.rough<.01,'driveway '+[c.s,c.x,c.rough]);
   }
   check(dir<0?c.x<4:c.x>6,'merge '+c.x);
 }
 check(maxStep<.012,'step at road '+maxStep);
 const density=[],models=new Set(),colors=new Set();
 let min=1e6,max=0;
 for(let d=0;d<4;d++){
   ve.desertDensity=d;c.reset(2000);c.clock=0;
   let count=0;
   desertTraffic(c,1000,()=>count++);
   density.push(count);
   for(let t=0;t<120;t+=.25){
     const last={};c.clock=t;
     desertTraffic(c,4000,other=>{
       const {s,dir,u,x,kind,tint}=other;
       check(Math.abs(x-we(s)-dir*1.85)<.1,'wrong lane');
       if(last[dir])min=Math.min(min,s-last[dir]);
       last[dir]=s;models.add(kind);colors.add(tint);max=Math.max(max,u*3.6);
     })
   }
 }
 check(min>25&&models.size===3&&colors.size===8&&density[0]===0&&density.every((x,i)=>!i||x>density[i-1]),'density');
 c.reset(150);c.x=-1.85;c.u=31;c.clock=0;c.damage=0;
 for(let i=0;i<470&&!c.damage;i++)c.step(1/120,p,ve,0,world);
 check(c.damage>0&&c.hitKind==='player','traffic '+c.hitKind+' '+c.damage);
 const trafficImpact=c.damage;
 // Isolate the empty-road run. A speed-triggered police car can intercept
 // the driver even with ambient traffic off. See police-check.py.
 const patrol=ve.police;ve.police=false;
 ve.desertDensity=0;c.reset(110);c.damage=0;
 for(let i=0;i<2400;i++)c.step(1/120,p,ve,0,world);
 ve.police=patrol;
 check(c.s>500&&c.damage===0&&Math.abs(c.x-1.86)<.1,'straight '+c.s+' '+c.damage);
 const straight=c.s,speed=c.u*3.6;
 ve.desertDensity=1;
 // Start in the passing lane at 180 km/h, 24 metres behind a real AI car.
 // Select a gap in oncoming traffic, then integrate steering, engine and contact normally.
 let gapTime;
 for(let i=0;i<100;i++){
   c.reset(270);c.clock=i;
   const near=[];desertTraffic(c,165,a=>near.push(a));
   const target=near.find(a=>a.dir===1&&Math.abs(a.s-270)<110);
   if(target&&!near.some(a=>a.dir<0&&a.s>target.s-36&&a.s<target.s+164)){
     c.reset(target.s-24);c.x=-1.85;c.u=50;c.gear=5;c.omega.fill(50/Ws);
     c.clock=gapTime=i;c.damage=0;
     for(let j=0;j<224;j++)c.step(1/120,p,ve,0,world);
     const behind=[];desertTraffic(c,100,a=>{if(a.dir===1&&a.s<c.s)behind.push(c.s-a.s)});
     check(behind.length===1&&behind[0]>9&&c.damage===0,'passing '+JSON.stringify([c.s,behind,c.damage]));
     break;
   }
 }
 check(gapTime!==undefined,'no passing gap');
 return {density,exits,min,max,colors:colors.size,trafficImpact,straight,speed,gapTime,maxStep}
};"""
html=(Path(sys.argv[1])/'index.html').read_text().replace('KC().catch(QS);',script)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
    page=browser.new_page()
    page.on('pageerror',lambda e: print(str(e)[:250]))
    page.context.set_offline(True)
    page.route('http://127.0.0.1:8137/*',lambda route:route.fulfill(body=html,content_type='text/html'))
    page.goto('http://127.0.0.1:8137/test')
    print(json.dumps(page.evaluate('checkRoad()')))
    browser.close()
