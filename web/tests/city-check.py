"""Reproducible city simulation in the assembled game. No live services or GPU required."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys
hook="""window.checkCity=()=>{
 jo(true,0);dmCity=true;
 const idx=dmPrep(),fleet=dmFleet(3),world={tiles:new Map()};
 const gates=idx.gates.filter(g=>g.lights),fixtures=[...idx.objects.values()].flat();
 const report={buildings:idx.buildings.length,addresses:idx.buildings.filter(b=>b.addr).length,
  plates:idx.buildings.filter(b=>b.addr&&b.plates).length,
  parked:idx.parking.length,arms:gates.length,lamps:fixtures.filter(o=>o.gate?.lights).length,bus:fixtures.filter(o=>o.fixture==='bus').length,
  streets:idx.routes.length,cars:fleet.cars.length,red:0,waiting:0,outside:0,crossed:0};
 for(let k=0;k<2400;k++){
  const t=k*.05;
  dmRun(fleet,t,[]);
  for(const v of fleet.cars){
   if(v.u<.1)report.waiting++;
   if(dmRoad(v.x,v.s)>0||!dmInside(idx.border,v.x,v.s))report.outside++;
   for(const {at,g} of v.path.gates){
    if(!g.lights||v.at<at||v.at-v.u*.05>=at)continue;
    report.crossed++;
    if(dmPhase(t,g)===0)report.red++;
   }
  }
 }
 const cars=dmNear(fleet.cars,{x:-607,s:-339});
 const frame=dmUnpack(dmPack(cars),0);
 if(!frame.length||frame.some((v,i)=>v.id!==cars[i].id||Math.abs(v.x-cars[i].x)>.006||v.signal!==cars[i].signal))throw Error('network');
 const pits=[...idx.repairs.values()].flat().filter(o=>o.type===2);
 report.holes=pits.length;
 report.maxDepth=Math.max(...pits.map(o=>dmUneven(o.x,o.s)));
 const p=Ri.pad(false);
 Object.assign(p,{gas:0,brake:0,steer:0,hand:false});
 Object.assign(ve,{cityDensity:0,magic:false,police:false});
 report.test=[];
 const h=pits.filter(h=>dmRoad(h.x,h.s)<-2.85&&dmInside(idx.border,h.x,h.s)&&h.depth>.031)
  .sort((a,b)=>Math.hypot(a.x+660,a.s+375)-Math.hypot(b.x+660,b.s+375))[0];
 report.hole=h;
 for(const speed of [8,20,37,55]){
  const c=de=new Ja(0);
  c.x=h.x-5*h.dx-.74*h.ds;c.s=h.s-5*h.ds+.74*h.dx;c.yaw=h.yaw;
  Lo(c);c.u=speed;c.omega.fill(speed/Ws);c.gear=speed<20?2:5;c.park=false;
  let max=0,air=0,dip=0;
  for(let i=0;i<Math.ceil(1260/speed);i++){
   c.step(1/120,p,ve,0,world);
   if(c.airborne)air++;
   max=Math.max(max,Math.abs(c.heave));dip=Math.max(dip,...Array.from(c.spring,Math.abs));
  }
  report.test.push([speed,max,air,dip,c.hitKind]);
 }
 // Traffic and lamp clock must come from the recording even after live AI has moved.
 const replay=new cd(),v={weather:{time:2,glass:{}},look:[0,0],world:{broken:new Map()}};
 const c=de=new Ja(0);c.cityFlow=frame;c.dmTime=19.25;c.clock=2;
 for(let j=0;j<8;j++){replay.tick(c,{},p,ve,v,false);c.clock+=1/120}
 const read=replay.reader(),old=frame[0].s;
 c.cityFlow[0].s+=25;
 const snap=read(0);
 if(!snap.car.cityFlow?.length||Math.abs(snap.car.cityFlow[0].s-old)>.01||snap.car.dmTime!==19.25)throw Error('replay traffic');
 report.replay=replay.length;
 return report;
};"""
html=(Path(sys.argv[1])/'index.html').read_text().replace('KC().catch(QS);',hook)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium')
 page=b.new_page()
 page.context.set_offline(True)
 page.route('http://127.0.0.1:8137/*',lambda route:route.fulfill(body=html,content_type='text/html'))
 page.goto('http://127.0.0.1:8137/test')
 r=page.evaluate('checkCity()')
 print(r,flush=True)
 assert not r['red'] and not r['outside'] and r['waiting'] and r['crossed']
 assert r['arms']==r['lamps'] and r['plates']==r['addresses']
 assert 0<r['maxDepth']<=.062 and all(not row[2] and row[3]<.12 for row in r['test'])
 b.close()
