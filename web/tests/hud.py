"""Touch HUD and paused camera. python web/tests/hud.py site shots"""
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
    ctx=b.new_context(viewport=dict(width=960,height=600),has_touch=True)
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
    t.set_default_timeout(180000)
    t.evaluate("""()=>{qa.p.chase=1;document.querySelector('[data-pick=ridge]').click();document.querySelector('.goDrive').click()}""")
    t.wait_for_function('qa.state.mode==="drive"')
    log('driving',problems)
    t.evaluate("""()=>{window.now=performance.now();window.stepHUD=()=>frameTest(now+=100);
    qa.car.u=38;qa.car.gear=4;qa.car.omega.fill(38/.316);stepHUD()}""")
    def shot(name):
        t.screenshot(path=str(shots/(name+'.jpg')),quality=93,animations='disabled')
        log(name,problems)
    shot('buttons')
    t.locator('.tourShortcuts [data-act=chase]').click()
    assert t.evaluate('qa.p.chase===2')
    # Two controlled slip angles, same road direction. Capture the actual game renderer.
    t.evaluate("""()=>{window.roadYaw=qa.car.yaw; window.paintDrift=angle=>{
      const c=qa.car;
      Object.assign(c,{yaw:roadYaw-angle,u:28*Math.cos(angle),v:28*Math.sin(angle)});
      qa.view.update(.032,c,qa.controls,qa.input.pad(false),'drive',qa.state.sprint,null,1);
      const d=qa.view.driftRig;
      if(!d||!Number.isFinite(d.yaw+d.arm+qa.view.camera.position.y))throw Error('camera');
      return [d.yaw,d.arm];
    }}""")
    log('drift',t.evaluate('paintDrift(.85)'))
    shot('drift-right')
    log('transition',t.evaluate('paintDrift(-.85)'))
    shot('drift-left')
    t.evaluate('paintDrift(0)')
    assert not t.locator('.pads,.mobileDash').count()
    for key in ['left','right','hand','gas','brake']:
        el=t.locator('[data-hold='+key+']')
        box=el.bounding_box()
        t.mouse.move(box['x']+box['width']/2,box['y']+box['height']/2)
        t.mouse.down()
        assert t.evaluate('k=>!!qa.input.held[k]',key),key
        t.mouse.up()
        assert not t.evaluate('k=>!!qa.input.held[k]',key)
    def settings():
        t.evaluate("""()=>{qa.fire('pause');qa.fire('settings');document.querySelector('[data-act="tab:Руль"]').click()}""")
    settings()
    t.locator('[data-setting=tourSteering]').select_option('0')
    t.locator('[data-act=cameraTune]').click()
    distance=t.evaluate('qa.car.meters')
    t.evaluate('stepHUD()')
    shot('camera')
    assert t.locator('.viewTune [data-setting=camDistance]').is_visible()
    t.evaluate("""()=>{const el=document.querySelector('.viewTune [data-setting=camDistance]');
      el.value=72;el.dispatchEvent(new Event('input',{bubbles:true}));stepHUD()}""")
    assert t.evaluate('qa.p.camDistance===72 && qa.view.driftRig.arm>7 && JSON.parse(localStorage.getItem("drive2-v1")).chase===2')
    t.locator('.viewTune [data-setting=chase]').select_option('0')
    def camera(x):
        return t.evaluate("""x=>{const el=document.querySelector('.viewTune [data-setting=fov]');el.value=x;
          el.dispatchEvent(new Event('input',{bubbles:true}));stepHUD();return [qa.view.camera.fov,qa.car.meters]}""",x)
    a=camera(52)
    shot('cabin')
    z=camera(85)
    log('fov',a,z)
    assert a[0]<z[0] and a[1]==z[1]==distance
    t.locator('[data-act=cameraDone]').click()
    t.evaluate("qa.fire('back');qa.fire('resume')")
    wheel=t.locator('.tourWheel')
    box=wheel.bounding_box()
    t.mouse.move(box['x']+box['width']/2,box['y']+box['height']/2)
    t.mouse.down()
    t.mouse.move(box['x']+box['width']*.85,box['y']+box['height']/2)
    assert t.evaluate('qa.input.pad(true).steer>0')
    t.mouse.up()
    settings()
    t.locator('[data-setting=tourSteering]').select_option('2')
    state=t.evaluate("""()=>{const s=qa.input.tilt;for(let i=0;i<20;i++)s.read('orientation',{beta:25,gamma:i?22:0});return [s.state,qa.p.tourSteering,qa.input.pad(true).steer]}""")
    log('sensor',state)
    assert state[0]=='ready' and state[1]==2 and abs(state[2])>0
    t.evaluate("qa.input.tilt.stop('blocked')")
    assert t.evaluate("qa.p.tourSteering===1&&!qa.p.tilt")
    assert not problems,problems
    log('OK')
    b.close()
