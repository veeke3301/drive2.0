"""Browser physics + placement regressions, without drawing. python web/tests/highway-check.py site"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,sys
script="""window.checkRoad=()=>{
 jo(true,0);desert=true;
 const check=(v,msg)=>{if(!v)throw Error(msg)};
 const hits=[],drifts=[],turns=[],world={tiles:new Map()};
 Object.assign(ve,{desertDensity:0,magic:false});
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
   const nose=make();nose.u=40;
   rs(nose,tn(0,202.4,0,9,.1,"wall"));
   check(!nose.rollSpeed && nose.damage>0,"frontal");
 }
 return {hits,turns,drifts}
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
    print(data['turns'])
    print('min speed',min(row[3] for row in data['drifts']))
    assert all(row[3]>21 for row in data['drifts'])
    assert all(row['flip']==(row['name']=='hard') for row in data['hits'])
    assert all(abs(row['hit']-2)<.01 for row in data['hits'] if row['name']=='pass')
    assert all(.01<r[5]<1.4 and abs(r[4])<.05 for r in data['turns'])
    browser.close()
