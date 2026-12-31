"""python web/tests/tyre-check.py site. Deterministic component checks using the shipped classes."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,sys
script="""window.checkTyres=()=>{
 const check=(v,msg)=>{if(!v)throw Error(msg)};
 const scene=new wn(), prints=new TyrePrints(scene);
 jo(true,3265,false,false,true);
 const c=new Ja(),wet=1;
 const spin=(u)=>{c.u=u;c.omega.fill(u/Ws)};
 spin(11);
 const move=(s,x=0)=>{c.s=s;c.x=we(s)+x;c.yaw=ft(s);c.clock+=.033;prints.update(c,240*Math.floor(s/240),0,1)};
 const total=()=>prints.pages.reduce((a,b)=>a+b.count,0);
 for(let i=0;i<36;i++)move(i*.5);
 check(total()===0,"rolling clean tar");
 c.omega.fill(0);c.brake=1;
 for(let i=36;i<64;i++)move(i*.5);
 const braking=total();check(braking>40,"brake");
 for(let i=0;i<200;i++)move(31.5);
 check(total()===braking,"stop");
 c.airborne=true;move(40);move(42);c.airborne=false;move(43);
 check(total()===braking,"jump");
 move(625);check(total()===0,"remote expiry");
 spin(8);c.brake=0;
 for(let i=0;i<780;i++)move(625+i*.45);
 const gravel=total();
 check(gravel>2400 && prints.pages[0].s<645,"distance retention");
 check(prints.pages.every(p=>p.mesh.position.z===prints.origin),"origin");
 for(let i=0;i<300;i++)move(625+(779-i)*.45);
 check(prints.pages[0].s<645,"return");
 const field=new RutField();
 c.load.fill(3900);c.meters=0;
 const base=field.press(c,0,1,1,wet,0);
 for(let i=0;i<120;i++){c.clock+=.01;check(field.press(c,0,1,1,wet,0)===base,"stationary")}
 field.press(c,0,2,1,wet,0);
 const deep=field.press(c,0,1,1,wet,1);
 check(deep>base && deep<=.07,"compression");
 for(let i=0;i<800;i++){c.meters+=6;field.press(c,1,i*6,7,wet,.4)}
 check(field.cells.size<=512 && !field.depth(1,1),"bounded");
 jo(true,1,true,false,false);
 const snow=new Ja();snow.u=6;snow.omega.fill(6/Ws);
 for(let i=0;i<20;i++){snow.s=i*.42;snow.x=we(snow.s);prints.update(snow,0,.4,1)}
 check(total()>0 && prints.pages[0].ink.array[2]===3,"snow");
 const snowCount=total();
 jo(true,3,false,true,false);
 const air=new Ja(),traces=new Yf(scene,true);air.u=12;air.skid=1;
 for(let i=0;i<8;i++){air.s=i;traces.update(.05,air,0,0,true)}
 check(!traces.prints && traces.used>0,"legacy airfield path");
 return {braking,gravel,snowCount,base,deep,cells:field.cells.size,airfieldLegacy:traces.used}
};"""
html=(Path(sys.argv[1])/'index.html').read_text().replace('KC().catch(QS);',script)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
    page=browser.new_page()
    page.on('pageerror',lambda e: print(str(e)[:250]))
    page.context.set_offline(True)
    page.route('http://127.0.0.1:8137/*',lambda route:route.fulfill(body=html,content_type='text/html'))
    page.goto('http://127.0.0.1:8137/test')
    print(json.dumps(page.evaluate('checkTyres()')))
    browser.close()
