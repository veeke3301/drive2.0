"""Garage and streamed X5 integration, Chromium. Usage: garage.py site frames."""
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

    t=menu()
    t.set_default_timeout(100000)
    requests=[]
    t.on('request',lambda r:requests.append(r.url) if '/packs/X5-' in r.url else None)
    t.locator('.carChoice').tap()
    assert t.locator('.gCar').count()==4
    t.locator('.gCar[data-model=x5]').tap()
    t.locator('.gExit').tap()
    assert not t.evaluate('qa.p.x5')
    t.locator('[data-pick=ridge]').tap()
    t.locator('.carChoice').tap()
    t.locator('.gCar[data-model=x5]').tap()
    t.wait_for_timeout(480)
    t.screenshot(path=str(shots/'garage.jpg'),quality=94)
    t.locator('.gApply').tap()
    assert t.evaluate('JSON.parse(localStorage.getItem("drive2-v1")).x5')
    t.reload()
    t.wait_for_function('!!window.qa && !!window.frameTest')
    assert t.evaluate('qa.p.x5&&!qa.p.volvex&&!qa.p.chaser&&!qa.view.renderer')
    assert not requests
    t.wait_for_timeout(1200)
    t.screenshot(path=str(shots/'home.jpg'),quality=90)
    t.evaluate('Object.assign(qa.p,{chase:true,day:1,weather:1})')
    t.locator('.goDrive').tap()
    t.wait_for_function("qa.state.mode==='drive'")
    log('Ready',requests,problems[:1])
    assert len(requests)==1
    t.evaluate("""()=>{
      const q=qa,v=q.view,c=q.car;
      let now=performance.now(),draw=false;
      const update=v.update;
      v.update=function(...args){if(draw)update.apply(v,args)};
      window.drive=([steps,chase,day,lights,park])=>{
        Object.assign(q.p,{chase,day});
        Object.assign(q.controls,{lights});
        Object.assign(c,{park});
        q.input.held.gas=park?0:.73;
        for(let i=0;i<steps;i++){
          draw=i===steps-1;
          frameTest(now+=100);
        }
        return [v.renderer.getContext().getError(),c.x5,v.x5Model.root.visible,v.body.root.visible,c.s,c.u,c.gear];
      }
    }""")
    for name,args in [('rear',[1,True,1,0,False]),('cockpit',[21,False,1,0,False]),('night',[3,True,3,1,True])]:
      state=t.evaluate('drive',args)
      log(name,state,problems[:1])
      assert state[:4]==[0,True,True,False] and not problems
      if name=='cockpit':assert state[4]>202 and state[5]>2
      t.screenshot(path=str(shots/(name+'.jpg')),quality=95)
    t.evaluate('()=>{delete qa.view.update}')
    for car in ('sti','chaser','e34','x5'):
      t.evaluate("qa.fire('home');document.querySelector('.carChoice').click()")
      t.locator('.gCar[data-model='+car+']').tap()
      t.locator('.gApply').tap()
      t.locator('.goDrive').tap()
      t.wait_for_function("qa.state.mode==='drive'")
      state=t.evaluate("""()=>{
        frameTest(performance.now()+200);
        const q=qa,v=q.view,c=q.car;
        return [c.x5?'x5':c.volvex?'sti':c.chaser?'chaser':'e34',v.x5Model.root.visible,v.body.root.visible,v.renderer.getContext().getError()];
      }""")
      log(car,state,problems[:1])
      assert state==[car,car=='x5',car in ('sti','e34'),0] and not problems
    assert len(requests)==1
    b.close()
