"""Usage: python web/tests/desert.py site screenshots. Chrome + Playwright, no Firebase writes."""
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
          document.querySelector('[data-act="quality:4"]').click();qa.fire('back')}""")
        return t

    def choose(route,car):
        t.evaluate("""([r,c])=>{if(qa.state.mode!=='home')qa.fire('home');
          Object.assign(qa.p,{chase:false,day:1,weather:1,volvex:c===1,chaser:c===2,resume:0});
          document.querySelector('[data-pick="'+r+'"]').click();
          document.querySelector('.goDrive').click()}""",[route,car])

    t=menu()
    t.locator('[data-pick=desert]').click()
    t.wait_for_function('document.querySelector(".film[data-art=desert]").style.backgroundImage.includes("blob:")')
    t.wait_for_timeout(650)
    t.screenshot(path=str(shots/'menu.png'))
    t.locator('[data-act=settings]').click()
    t.locator('[data-act="tab:Заезд"]').click()
    for level in ('0','3','2'):
        t.locator('[data-setting=desertDensity]').select_option(level)
        assert t.evaluate('qa.p.desertDensity')==int(level)
    t.evaluate("qa.fire('back')")
    choose('desert',2)
    t.wait_for_function('!document.querySelector("#drivePacks") || !document.querySelector("#drivePacks button:last-child").hidden')
    assert not t.locator('#drivePacks').count(),t.locator('#drivePacks').inner_text()
    log('packs',requested(),problems)
    t.evaluate("""()=>{
        const q=qa,v=q.view,c=q.car,p=q.input.pad(false);
        if(q.state.mode!=='drive')throw Error('mode '+q.state.mode);
        Object.assign(q.p,{day:1,weather:1,chase:true,realism:true});
        v.renderer.info.autoReset=false;
        window.capture=(spec)=>{
            const [where,day,density,steps,photo]=spec;
            q.p.day=day;q.p.desertDensity=density;
            if(where!==null){c.reset(where);c.clock=0;c.park=false}
            p.gas=.97;
            for(let i=0;i<steps;i++)c.step(1/120,p,q.p,0,v.world);
            v.renderer.info.reset();
            v.chaseCar=null;
            v.update(.016,c,q.controls,p,photo?'photo':'drive',false,photo,1);
            const img=v.renderer.domElement.toDataURL('image/png').split(',')[1];
            const stats=v.renderer.info.render;
            return [{x:c.x,s:c.s,y:c.h,speed:c.u,damage:c.damage,hit:c.hitKind,cam:v.camera.far,
                cars:v.desertPool.map(a=>a.filter(c=>c.root.visible).length),calls:stats.calls,triangles:stats.triangles,
                gl:v.renderer.getContext().getError()},img];
        }
    }""")
    def capture(file,where,steps=0,day=1,density=2,photo=None):
        info,img=t.evaluate("spec=>capture(spec)",[where,day,density,steps,photo])
        (shots/(file+'.png')).write_bytes(base64.b64decode(img))
        log(file,info,problems)
        assert not problems and not info['gl'] and info['cam']==2500
        return info
    startCar=capture('bay',0)
    assert startCar['x']==14 and abs(startCar['s'])<.01
    capture('station',0,photo=dict(walk=True,x=3,y=2.2,s=13,pitch=-.04,yaw=-2.37,fov=44))
    capture('apron',0,photo=dict(walk=True,x=1.5,y=1.67,s=27,pitch=-.18,yaw=-2.46,fov=54))
    capture('edge',125,photo=dict(walk=True,x=4.16,y=-2.43,s=128,pitch=-.23,yaw=.04,fov=57))
    capture('pump',0,photo=dict(walk=True,x=12.96,y=1.38,s=2.1,pitch=-.105,yaw=2.28,fov=54))
    capture('market',0,photo=dict(walk=True,x=15,y=1.63,s=10.4,pitch=.015,yaw=-2.32,fov=47))
    exitCar=capture('exit',None,383)
    assert exitCar['s']>10 and exitCar['damage']==0
    capture('highway',135,155)
    capture('open',140,320,density=0,photo=dict(angle=3.14,y=2.54,dist=7.6,target=1.36,fov=43))
    capture('traffic',297,347,density=3)
    capture('curve',1790,185,day=2)
    t.evaluate('qa.p.chase=false')
    capture('cockpit',135,188)
    t.evaluate("qa.fire('pause');qa.fire('home')")
    assert t.evaluate('qa.state.mode==="home"')
    choose('free',0)
    t.wait_for_function('qa.state.mode==="drive"')
    assert t.evaluate('!qa.state.rally && !!qa.view.traffic')
    log('free',requested(),problems)
    assert not problems
    b.close()
    server.shutdown()
