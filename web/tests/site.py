"""Usage: python web/tests/site.py site screenshots. Chrome + Playwright, no Firebase writes."""
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import sys,threading,base64,time,json
from pathlib import Path
from playwright.sync_api import sync_playwright

site,shots=map(Path,sys.argv[1:3])
shots.mkdir(exist_ok=True,parents=True)
events=[]
problems=[]
start=time.monotonic()

def log(*msg):
    print(round(time.monotonic()-start,1),*msg,flush=True)

class Files(SimpleHTTPRequestHandler):
    changed=False
    def __init__(self,*args,**kw):
        super().__init__(*args,directory=str(site),**kw)
    def log_message(self,*args):pass
    def do_GET(self):
        events.append(self.path)
        if self.path=='/' and Files.changed:
            raw=(site/'index.html').read_bytes().replace(b'<html lang="ru">', b'<html lang="ru" data-updated="1">')
            self.send_response(200)
            self.send_header('Content-type','text/html; charset=utf-8')
            self.send_header('Content-length',str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)
        else:
            super().do_GET()

def requested():
    return [s.split('/')[-1].split('-')[0] for s in events if s.startswith('/packs/') and 'preview-' not in s]

with ThreadingHTTPServer(('127.0.0.1',0),Files) as server,sync_playwright() as pw:
    url='http://127.0.0.1:%s/' % server.server_port
    threading.Thread(target=server.serve_forever,daemon=True).start()
    b=pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--disable-background-timer-throttling'])
    ctx=b.new_context(viewport=dict(width=780,height=390),has_touch=True)
    ctx.set_default_timeout(90000)
    ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
    ctx.add_init_script("""let seed=1749; Math.random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
       const raf=requestAnimationFrame.bind(window);
       window.requestAnimationFrame=f=>{if(f.name==='KS'&&window.qa){window.frameTest=f;return 0;}return raf(f)};""")

    def menu():
        t=ctx.new_page()
        t.on('pageerror',lambda e: (log('error',str(e)),problems.append(str(e))))
        t.on('console',lambda m:problems.append(m.text[:256]) if 'Shader Error' in m.text or 'GL_INVALID' in m.text else None)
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

    def check(route,car,shot):
        t.wait_for_function('!document.querySelector("#drivePacks") || !document.querySelector("#drivePacks button:last-child").hidden')
        assert not t.locator('#drivePacks').count(),t.locator('#drivePacks').inner_text()
        info,photo=t.evaluate("""()=>{
          let q=qa,v=q.view,p=q.input.pad(false);
          if(q.state.mode==='snow')q.fire('day');
          if(q.state.mode!=='drive')throw Error('state '+q.state.mode);
          const c=q.car;c.park=false;p.gas=1;
          for(let i=0;i<190;i++)c.step(1/120,p,q.p,v.weather.wet,v.world);
          v.update(.016,c,q.controls,p,'drive',false,null,1);
          const result=[[c.volvex?1:c.chaser?2:0,c.meters,!!v.traffic,!!q.sound.mix,v.renderer.getContext().getError()],
            v.renderer.domElement.toDataURL().split(',')[1]];
          q.fire('pause');q.fire('home');return result}""")
        log(shot,info,requested())
        assert info[0]==car and info[1]>1 and info[3] and info[4]==0
        (shots/(shot+'.png')).write_bytes(base64.b64decode(photo))

    t=menu()
    assert not requested()
    t.screenshot(path=str(shots/'menu.png'))
    choose('stage',1)
    check('stage',1,'stage')
    assert sorted(requested())==['Subaru','motorSTI','sound','world']
    t.close()
    Files.changed=True
    t=menu()
    assert t.evaluate('document.documentElement.dataset.updated')=='1'
    t.close()
    ctx.set_offline(True)
    t=menu()
    assert t.evaluate('document.documentElement.dataset.updated')=='1'
    # Simulate unavailable optional assets. No fake car, the menu must recover.
    choose('free',2)
    t.wait_for_selector('#drivePacks button:last-child:visible')
    t.wait_for_timeout(350)
    assert 'Подключись' in t.locator('#drivePacks').inner_text()
    t.screenshot(path=str(shots/'missing.png'))
    t.locator('#drivePacks button:first-child').click()
    choose('stage',1)
    check('stage',1,'cached-stage')
    assert sorted(requested())==['Subaru','motorSTI','sound','world']
    ctx.set_offline(False)
    for route,car in [('free',2),('pass',0),('winter',1),('airfield',0),('rally',2)]:
        choose(route,car)
        check(route,car,route)
    assert sorted(requested())==['Chaser','Subaru','motorE34','motorJZX','motorSTI','sound','traffic','world']
    t.close()
    server.shutdown()
    server.server_close()
    ctx.set_offline(True)
    t=menu()
    choose('free',2)
    check('free',2,'server-stopped')
    log('errors',problems)
    assert not problems
    b.close()
    (shots/'requests.json').write_text(json.dumps(events,indent=2))
