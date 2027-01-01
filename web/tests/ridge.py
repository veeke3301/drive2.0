"""Ridge driving regression. Run ridge.py site shots."""
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import sys,threading,base64,time
from pathlib import Path
from playwright.sync_api import sync_playwright

site,shots=map(Path,sys.argv[1:3])
shots.mkdir(exist_ok=True,parents=True)
problems=[]
start=time.monotonic()

def log(*msg):
    print(round(time.monotonic()-start,1),*msg,flush=True)

class Files(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kw):
        super().__init__(*args,directory=str(site),**kw)
    def log_message(self,*args):pass

with ThreadingHTTPServer(('127.0.0.1',0),Files) as server,sync_playwright() as pw:
    url='http://127.0.0.1:%s/' % server.server_port
    threading.Thread(target=server.serve_forever,daemon=True).start()
    b=pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--disable-background-timer-throttling'])
    ctx=b.new_context(viewport=dict(width=1104,height=552),has_touch=True)
    ctx.set_default_timeout(180000)
    ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
    ctx.add_init_script("""let seed=1749; Math.random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
       const raf=requestAnimationFrame.bind(window);
       window.requestAnimationFrame=f=>{if(f.name==='KS'&&window.qa){window.frameTest=f;return 0;}return raf(f)};""")

    def menu():
        t=ctx.new_page()
        t.on('pageerror',lambda e: (log("error",str(e),str(e.stack)[:500]),problems.append(str(e))))
        t.on('console',lambda m:problems.append(m.text[:1450]) if 'Shader Error' in m.text or 'GL_INVALID' in m.text else None)
        t.goto(url+'#qa')
        t.wait_for_function('!!window.qa && !!window.frameTest && !!navigator.serviceWorker.controller')
        log('menu',t.evaluate('[qa.state.mode,!!qa.view.renderer,navigator.onLine]'))
        assert t.evaluate('qa.state.mode==="home"&&!qa.view.renderer')
        t.evaluate("""()=>{qa.fire('settings');document.querySelector('[data-act="tab:Графика"]').click();
          document.querySelector('[data-act="quality:3"]').click();qa.fire('back')}""")
        return t

    def choose(route,car):
        t.evaluate("""([r,c])=>{if(qa.state.mode!=='home')qa.fire('home');
          Object.assign(qa.p,{chase:false,day:1,weather:1,volvex:c===1,chaser:c===2,resume:0});
          document.querySelector('[data-pick="'+r+'"]').click();
          document.querySelector('.goDrive').click()}""",[route,car])

    t=menu()
    t.set_default_timeout(50000)
    t.locator('[data-pick=ridge]').click()
    t.locator('[data-act=settings]').click()
    t.locator('[data-act="tab:Заезд"]').click()
    for setting in ['tourHandling']:
      t.locator('[data-setting='+setting+']').tap(timeout=6000)
    t.evaluate("qa.fire('back')")
    t.evaluate('qa.p.tourSteering=0')
    choose('ridge',0)
    t.wait_for_function('qa.state.mode==="drive"')
    log('Ready',problems)
    t.evaluate("""()=>{
     const q=qa,v=q.view,c=q.car,p=q.input.pad(false);
     Object.assign(q.p,{chase:false,realism:true});
     Object.assign(c,{park:false,gear:2,u:11});c.omega.fill(11/.316);
     const update=v.update;let draw=false,now=performance.now();
     v.update=function(...args){if(draw)update.apply(v,args)};
     q.input.held.gas=.58;
     window.go=([frames,day,weather,out])=>{
      q.p.day=day;q.p.weather=weather;q.p.chase=out;
      q.controls.lights=day===1?0:1;
      for(let j=0;j<frames;j++){draw=j===frames-1||(weather===4&&j%6===0);frameTest(now+=100)}
      return [c.x,c.s,c.u,c.h,c.pitch,c.roll,c.highway?.length,q.p.tourHandling,q.p.tourSteering,v.renderer.getContext().getError()]
     }
    }""")
    for name,args in [('day',[4,1,1,False]),('evening',[7,2,1,False]),('outside',[4,2,1,True]),('night',[3,3,2,True]),('wet',[32,1,4,False])]:
      state=t.evaluate('go',args)
      log(name,state,problems[:1])
      assert None not in state and not state[-1] and not problems
      t.screenshot(path=str(shots/(name+'.jpg')))
    box=t.locator('.tourWheel').bounding_box()
    x,y=box['x']+box['width']/2,box['y']+box['height']/2
    t.mouse.move(x,y)
    t.mouse.down()
    t.mouse.move(x+30,y)
    assert t.evaluate('qa.input.held.tourAxis>0')
    t.mouse.up()
    assert t.evaluate('qa.input.held.tourAxis===undefined')
    t.evaluate('qa.fire("home")')
    choose('desert',0)
    t.wait_for_function("qa.state.mode==='drive'")
    log('desert',t.evaluate('[qa.car.x,qa.car.s]'),problems)
    assert t.evaluate('qa.car.s<100') and not problems
    b.close()
