"""Browser physics + placement regressions, without drawing. python web/tests/highway-check.py site"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,sys
script="""window.checkRoad=()=>{
 jo(true,0);desert=true;
 const check=(v,msg)=>{if(!v)throw Error(msg)};
 const hits=[],drifts=[],turns=[],passes=[],world={tiles:new Map()};
 // Isolate steering on an empty road, including the oncoming lane.
 // The old fixed 600 ms weave preset is retained in Classic. New
 // contact-based lane changes have their own unassisted tests in physics.py.
 Object.assign(ve,{aidMode:2,legacyAids:true,physicsMode:4,desertDensity:0,magic:false,police:false});
 const p=Ri.pad(false);
 Object.assign(p,{gas:0,brake:0,steer:0,hand:false});
 for(const model of ["BMW","Chaser","Subaru"]){
   ve.chaser=model==="Chaser";ve.volvex=model==="Subaru";
   const make=()=>{
     const c=de=new Ja(200);
     Object.assign(c,{x:0,yaw:0,chaser:model==="Chaser",volvex:model==="Subaru"});
     return c;
   };
   for(const [name,u,v,speed] of [["pass",46,2,12],["side",0,15,0],["hard",0,32,0],["skim",65,.28,0]]){
     const c=make();
     c.u=u;c.v=v;
     rs(c,tn(1.74,200,Math.PI,.88,2.34,speed?"traffic":"wall"),speed);
     const hit=c.hitStrength||0;
     for(let j=0;j<320;j++)cT(c,1/120);
     hits.push({model,name,hit,flip:c.overturned});
   }
   for(const angle of [80,89.9,90,90.1,100]){
     for(const mode of [0,1]){
       const c=make(); ve.weave=mode;
       c.yaw=angle*Math.PI/180;
       c.v=-25*Math.sin(c.yaw);c.u=25*Math.cos(c.yaw);c.park=false;
       p.hand=true;
       for(let j=0;j<12;j++)c.step(1/120,p,ve,0,world);
       drifts.push([model,angle,mode,Math.hypot(c.u,c.v)]);
     }
   }
   p.hand=false;
   for(const u of [10,33,60]){
     const c=make();ve.weave=1;c.u=u;c.omega.fill(u/Ws);c.gear=u<20?2:5;c.park=false;
     let peak=0;
     for(let j=0;j<420;j++){
       p.steer=j<70?.6:j<140?-.6:0;c.step(1/120,p,ve,0,world);
       peak=Math.max(peak,Math.abs(c.w));
     }
     turns.push([model,u,c.x,c.yaw,c.w,peak,c.u]);
   }
   // Opposing lane centres are +/-1.85 m on the straight. Use only button
   // inputs, including a real countersteer and time with neither button down.
   for(const kmh of [150,180,200,220,250,275,300]){
     for(const wet of [0,1])for(const gas of [0,1]){
       const c=make();
       Object.assign(c,{x:1.85,u:kmh/3.6,gear:5,park:false});
       c.omega.fill(c.u/Ws);
       const hold=wet?78:72;
       const drive=(steer,ticks)=>{
         for(let j=0;j<ticks;j++){
           p.steer=steer;p.gas=gas;
           c.step(1/120,p,ve,wet,world);
           check(Math.abs(c.x)<3.05 && !c.damage,'left pavement '+[model,kmh,wet,gas,c.x]);
         }
       };
       for(const direction of [-1,1]){
         drive(direction,hold);drive(-direction,hold);drive(0,78);
         const vx=c.u*Math.sin(c.yaw)+c.v*Math.cos(c.yaw);
         const result=[model,kmh,wet,gas,direction,c.x,vx];
         check(Math.abs(c.x-direction*1.85)<1 && Math.abs(vx)<.45,'unstable lane change '+result);
         passes.push(result);
       }
     }
     const tap=make();
     Object.assign(tap,{x:1.85,u:kmh/3.6,gear:5,park:false});
     tap.omega.fill(tap.u/Ws);
     p.gas=0;
     for(let j=0;j<72;j++){
       p.steer=j<12?-1:0;
       tap.step(1/120,p,ve,0,world);
     }
     check(tap.x>1.25 && tap.x<1.65,'100 ms tap '+[model,kmh,tap.x]);
   }
   // Release after tapping toward the shoulder. At full help the car settles
   // parallel to the old heading. At default help retain the original response.
   for(const kmh of [170,220,280]){
     const c=make(),prev=ve.weaveSlip;
     ve.weaveSlip=100;
     Object.assign(c,{x:1.85,u:kmh/3.6,gear:5,park:false});
     c.omega.fill(c.u/Ws);
     for(let j=0;j<320;j++){
       p.steer=j<18?1:0;
       const rim=c.rim;c.step(1/120,p,ve,0,world);
       check(c.lastRim===rim,'wheel interpolation');
       if(j===15)check(Math.abs(c.rim)>.005,'rim motion');
       check(c.x<3.05,'tap crossed shoulder '+[kmh,c.x]);
     }
     check(c.x>1.95&&Math.abs(c.yaw)<.001,'tap recovery '+[kmh,c.x,c.yaw]);
     ve.weaveSlip=prev;
   }
   const nose=make();nose.u=40;
   rs(nose,tn(0,202.4,0,9,.1,"wall"));
   check(!nose.rollSpeed && nose.damage>0,"frontal");
 }
 const bot=(s,u,id)=>{
   const n={s,u,id,offset:0,spin:0,kick:0,dir:1,cruise:26,acc:0,hazard:0,kind:id%3,tint:1,bruise:0,active:true};
   lanePose(n);return n;
 };
 const follower=bot(200,24,1),block=bot(280,0,2);
 const flow=freshFlow(3);flow.cars=[follower];flow.scan=100;
 for(let k=0;k<1200;k++)runFlow(flow,[block],k/120,1/120);
 check(follower.s<275.4&&follower.s>262&&follower.u<.3,"stop "+JSON.stringify(follower));
 const urgent=bot(201,29,3);followRoad([urgent],[bot(220,0,5)],0);
 check(urgent.emergency&&urgent.acc< -9,"emergency");
 const pile=[bot(100,33,1),bot(104.5,0,2),bot(109.1,0,3)];
 chainContacts(pile);check(pile.every(a=>a.hazard>0&&a.bruise>0)&&pile[2].u>0,'chain');
 const frame=packFlow(pile,105),copy=unpackFlow(frame,0,null);
 check(copy.length===3&&copy.every((a,k)=>a.id===pile[k].id&&Math.abs(a.s-pile[k].s)<.01&&a.hazard),'packet');
 check(unpackFlow([1,0,0,0,0,3],0).length===0,'reject malformed');
 const testCar=de=new Ja(200);testCar.highway=pile;
 const tape=new cd(),view={weather:{time:1,wet:0,glass:{phase:0}},look:[0,0],world:{broken:new Map()}};
 Cf(testCar,-.87,.42,18,'wall');
 for(let i=0;i<30;i++){
   flexPanels(testCar,1/120);testCar.clock+=1/120;
   tape.tick(testCar,{}, {},ve,view,false);
 }
 const last=tape.reader()(14).car;
 check(last.highway.length===3&&last.shards===1&&last.brokenParts===4&&last.panels[4]>.55,'tape');
 const motion=bot(204,24,11),sound=[];
 Object.assign(motion,{dir:-1,yaw:Math.PI,x:-1.85});
 passingSound({s:200,x:1.85,u:38,v:0,yaw:0,highway:[motion]},{outside:1},(...x)=>sound.push(x),new Map(),1);
 check(sound.length===2&&sound[0][2]>sound[1][2]&&sound[0][4]<0,'passing');
 const driver=de=new Ja(200);
 ve.desertDensity=3;
 let peak=0;
 for(let k=0;k<10800;k++){
   driver.s+=.44;driver.x=we(driver.s)+7;driver.clock+=1/120;
   desertPhysics(driver,1/120);peak=Math.max(peak,driver.highway.length);
   check(driver.highway.every(n=>isFinite(n.s)&&isFinite(n.x)),'traffic stability');
 }
 check(peak>8&&peak<=80&&driver.highway.length>4,'stream '+[peak,driver.highway.length]);
 const before=driver.highway.length;
 const testRoom={stage:{map:'desert',density:3},drivingRace:true,convoy:driver.stream};
 hostFlow(testRoom);check(!testRoom.convoy,'sprint');
 const aid=[0,100].map(weaveSlip=>{
   const c={u:25,v:4,steer:0,w:.34,support:1,grip:[1,1]};
   for(let j=0;j<20;j++)weaveAssist(c,1/120,{hand:false,steer:0},{weaveSlip,weaveBalance:0},2.76);
   return c.v;
 });
 check(aid[0]===4&&aid[1]<2,'slider');
 return {hits,turns,drifts,passes,followGap:280-follower.s,peak,before,aid}

};"""
html=(Path(sys.argv[1])/'index.html').read_text().replace('KC().catch(QS);',script)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
    page=browser.new_page()
    page.on('pageerror',lambda e: print(str(e)[:250]))
    page.context.set_offline(True)
    page.route('http://127.0.0.1:8137/*',lambda route:route.fulfill(body=html,content_type='text/html'))
    page.goto('http://127.0.0.1:8137/test')
    data=page.evaluate('checkRoad()')
    print({k:data[k] for k in ['followGap','peak','before','aid']})
    print('lane changes',len(data['passes']),'max residual m/s',max(abs(r[-1]) for r in data['passes']))
    print('min speed',min(row[3] for row in data['drifts']))
    assert all(row[3]>21 for row in data['drifts'])
    assert all(row['flip']==(row['name']=='hard') for row in data['hits'])
    assert all(abs(row['hit']-2)<.01 for row in data['hits'] if row['name']=='pass')
    assert all(.01<r[5]<1.4 and abs(r[4])<.05 for r in data['turns'])
    browser.close()
