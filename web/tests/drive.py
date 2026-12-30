from playwright.sync_api import sync_playwright
from pathlib import Path
import base64,sys,time,json
run,doc=sys.argv[1:3]
dest=Path(run);dest.mkdir(exist_ok=True)
start=time.monotonic()
def log(*a):print(round(time.monotonic()-start,1),*a,flush=True)
p=sync_playwright().start()
b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--disable-background-timer-throttling'])
t=b.new_page(viewport={'width':858,'height':444},has_touch=True)
t.on('pageerror',lambda e:log('PAGE ERROR',str(e),str(e.stack)[:350]))
t.on('console',lambda m:log(m.type,m.text[:1500]) if m.type in ['error','warning'] and not 'ReadPixels' in m.text else None)
t.set_default_timeout(145000)
t.context.set_offline(True)
t.route("http://127.0.0.1:8137/*",lambda route:route.fulfill(path=doc,content_type='text/html'))
t.add_init_script('''let seed=1749; Math.random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;''')
t.goto("http://127.0.0.1:8137/game.html#qa")
t.wait_for_function('!!window.qa')
log(t.evaluate("""()=>{qa.fire('settings');document.querySelector('[data-act="tab:Графика"]').click();document.querySelector('[data-act="quality:4"]').click();qa.fire('back');return [navigator.onLine,qa.view.plan,qa.p.view,qa.p.forest,qa.p.perf,qa.p.realism,qa.state.mode]}"""))
for route in sys.argv[3:] or ['stage','free','pass','winter','rally','airfield']:
 log(route)
 result=t.evaluate("""route=>{
 let q=qa;
 if(q.state.mode!=='home')q.fire('home');
 const night=route.endsWith('N');route=route.replace(/N$/,'');
 let orig=Math.random;Math.random=()=>.38612;
 Object.assign(q.p,{day:night?3:1,weather:1,chase:true,realism:true,volvex:route==='stage',chaser:route!=='pass',resume:0,passSave:null});
 q.fire(route);
 Math.random=orig;
 if(q.state.mode==='snow')q.fire(night?'night':'day');
 if(q.state.mode!=='drive')throw Error('Not driving '+q.state.mode);
 if(night)q.controls.lights=2;
 let v=q.view,c=q.car,pad=q.input.pad(false);
 pad.gas=.82;c.park=false;
 let before=[c.x,c.s];
 if(q.state.run)q.state.run.wait=0;
 for(let k=0;k<420;k++)c.step(1/120,pad,q.p,v.weather.wet,v.world);
 v.update(.016,c,q.controls,pad,'drive',false,null,1);
 let shot=v.renderer.domElement.toDataURL('image/png').split(',')[1];
 q.fire('pause');
 return {shot,info:[before,c.x,c.s,c.meters,c.u,c.h,c.chaser,c.volvex,q.state.mode,v.renderer.info.render.calls,v.renderer.info.render.triangles]};
}""",route)
 log(result['info'])
 (dest/(route+'.png')).write_bytes(base64.b64decode(result['shot']))
b.close()
