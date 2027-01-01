"""Touch controls, keyboard and rendered drives. python web/tests/physics-drive.py site shots"""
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
    t.locator('[data-act=settings]').click()
    t.locator('[data-act="tab:Заезд"]').click()
    modes=t.locator('[data-setting=physicsMode]')
    for i in [4,2,1,3,0]:
        modes.select_option(str(i))
        assert t.evaluate('qa.p.physicsMode')==i
        assert t.evaluate("JSON.parse(localStorage.getItem('drive2-v1')).physicsMode")==i
        log(i,t.locator('[data-physics-note]').inner_text())
    t.screenshot(path=str(shots/'settings.jpg'),quality=92,animations='disabled')
    t.locator('[data-act="tab:Руль"]').click()
    assert t.locator('[data-setting=steerReturn]').count()==1
    t.evaluate("""()=>{qa.fire('back');Object.assign(qa.p,{desertDensity:0,magic:false,esp:false,
      assist:0,easyDrift:false,classicDrift:false,cornerHelp:false,abs:false,tourHandling:false,
      weave:0,traffic:false,police:false,boost:1,manual:false})}""")

    def start_car(route,car,mode,kmh):
        choose(route,car)
        t.wait_for_function("qa.state.mode==='drive'")
        log('drive',route,car,mode,kmh)
        t.evaluate("""([mode,kmh,route])=>{
          const q=qa,v=q.view,c=q.car;
          q.p.physicsMode=mode;q.p.chase=true;
          c.reset(200);c.park=false;c.x=route==='desert'?1.85:0;c.yaw=0;
          c.gear=kmh>120?5:2;c.u=kmh/3.6;c.omega.fill(c.u/.316);
          v.origDraw??=v.update;
          let draw=false,now=performance.now();
          v.update=function(...args){if(draw)v.origDraw.apply(this,args)};
          window.advance=([n,gas,show,chase])=>{
            q.input.held.gas=gas;q.p.chase=chase;
            for(let i=0;i<n;i++){draw=show&&i===n-1;frameTest(now+=100)}
            if(q.state.mode!=='drive'||!c.rb||!Number.isFinite(c.x+c.s+c.u+c.v)||c.damage||
                v.renderer.getContext().getError())throw Error('state '+[q.state.mode,c.damage,c.s,c.x]);
            return [c.clock,c.x,c.s,3.6*c.u,c.steer*57.296,c.slip*57.296,c.w*57.296,c.roll*57.296,c.meters]
          };
        }""",[mode,kmh,route])

    def step(n,gas,name='',chase=True):
        result=t.evaluate('advance',[n,gas,bool(name),chase])
        log(name,*[round(x,3) for x in result])
        if name:t.screenshot(path=str(shots/(name+'.jpg')),quality=94)
        assert not problems, problems
        return result

    def button(name):
        box=t.locator('.pad[data-act='+name+']').bounding_box()
        t.mouse.move(box['x']+box['width']/2,box['y']+box['height']/2)
        t.mouse.down()
        assert t.evaluate('k=>!!qa.input.held[k]',name)

    start_car('desert',0,0,200)
    step(4,.4,'straight',False)
    button('left')
    step(7,.4,'turn',False)
    t.mouse.up()
    button('right')
    step(7,.4,'change')
    t.mouse.up()
    end=step(13,.4,'lane')
    assert -2.95<end[1]<-.1 and abs(end[5])<1 and end[-1]>100
    t.evaluate("qa.fire('home')")
    start_car('airfield',2,3,65)
    t.keyboard.down('d')
    step(4,.4)
    t.keyboard.down('Space')
    assert t.evaluate('!!qa.input.held.hand')
    step(3,0,'initiate')
    t.keyboard.up('Space')
    t.keyboard.up('d')
    t.keyboard.down('a')
    peak=step(2,.6,'slide')
    step(2,.6)
    t.keyboard.up('a')
    end=step(6,.2,'recover')
    assert abs(peak[5])>7 and abs(end[5])<4
    t.evaluate("qa.fire('home')")
    start_car('airfield',1,1,75)
    t.keyboard.down('d')
    step(7,.28,'subaru',False)
    t.keyboard.up('d')
    t.keyboard.down('s')
    end=step(32,0,'stop')
    assert abs(end[3])<1
    t.keyboard.up('s')
    log('done',problems)
    b.close()
