"""Offline regression for warrants, car physics and recording. Usage: police-check.py site"""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

script="""window.checkPolice=()=>{
  jo(true,0);desert=true;
  const check=(v,msg)=>{if(!v)throw Error(msg)};
  function player(id,s=0,u=16,x=we(s)+1.85){
    return {id:String(id),s,x,u,v:0,active:true,yaw:ft(s)};
  }
  function sim(state,drivers,time,step=.025){
    for(let i=0;i<Math.round(time/step);i++){
      for(const p of drivers){
        const lane=p.x-we(p.s);
        p.yaw=ft(p.s);p.s+=Math.cos(p.yaw)*p.u*step;p.x=we(p.s)+lane;
      }
      stepPursuit(state,drivers,[],step);
      check(state.units.length<=12 && state.units.every(n=>isFinite(n.s+n.x+n.yaw+n.u+n.h)),'unstable patrols');
      if(state.units.some(n=>n.type==='block'))state.hadBlock=true;
    }
    return state.wanted.get(drivers[0]?.id);
  }
  check(!sim({},[player(0,0,45)],.9).level,'short burst');
  check(sim({},[player(0,0,10,-1.85)],1.2).cause==='Встречная полоса','wrong lane');
  check(!sim({},[player(0,0,0,-1.85)],1.2).level,'parked');
  check(sim({},[{...player(0),impact:.2}],.1).cause==='ДТП','impact');
  check(!sim({},[{...player(0),damage:.8}],.1).level,'old damage');
  const officer={...player(1,111),officer:true,siren:true};
  const drivers=[player(0,120),officer,player(2,240)],room={};
  const w=sim(room,drivers,1);
  check(w.cause==='Требование полиции' && !room.wanted.get('2').level,'siren range');
  drivers[0].u=officer.u=0;
  sim(room,drivers,3.1);
  check(w.caught>0,'arrest');
  sim(room,drivers,5);
  check(!w.level&&!w.caught,'release');
  sim(room,[officer],1);
  check(!room.wanted.size,'cleanup');
  for(const dt of [1/120,.025]){
    const many=Array.from({length:4},(_,i)=>player(i,i*670,42)),fleet={};
    sim(fleet,many,35,dt);
    check(fleet.wanted.size===4 && [...fleet.wanted.values()].every(w=>w.level===5),'four warrants');
    const chase={};
    check(sim(chase,[player(0,0,45)],36,dt).level===5 && chase.hadBlock,'roadblock');
    check(chase.units.some(n=>n.type==='intercept'),'intercept');
    check(sim({},[player(0,0,88)],12,dt).escaped>0,'escape');
  }
  Object.assign(ve,{desertDensity:0,police:true,magic:false});
  const c=de=new Ja(200),p=Ri.pad(false),tape=new cd();
  const view={look:[0,0],weather:{wet:0,time:0,mode:0,glass:{phase:0}},world:{tiles:new Map(),broken:new Map()}};
  Object.assign(c,{x:1.85,yaw:0,gear:5,u:45,park:false});c.omega.fill(c.u/Ws);
  Object.assign(p,{gas:.5,brake:0,steer:0,hand:false});
  for(let i=0;i<170;i++){
    c.step(1/120,p,ve,0,view.world);
    tape.tick(c,{},p,ve,view,false);
  }
  check(c.police?.cause==='Скорость' && c.patrols.some(n=>n.flashing),'live car');
  const read=tape.reader(),last=read(tape.length-1).car;
  check(last.police && last.patrols.some(n=>n.flashing && Math.abs(n.s-c.patrols[0].s)<.55),'replay');
  check(!read(4).car.patrols.some(n=>n.flashing),'rewind');
  ve.police=false;
  c.step(1/120,p,ve,0,view.world);
  check(!c.police&&!c.patrols&&!c.pursuit,'disabled');
  return 'OK: triggers, arrest, cooldown, escape, 4 warrants, blockade, intercept, live car, replay, toggle';
};"""
html=(Path(sys.argv[1])/'index.html').read_text().replace('KC().catch(QS);',script)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
    page=browser.new_page()
    page.context.set_offline(True)
    page.route('http://127.0.0.1:8137/*',lambda route:route.fulfill(body=html,content_type='text/html'))
    page.goto('http://127.0.0.1:8137/test')
    print(page.evaluate('checkPolice()'))
    browser.close()
