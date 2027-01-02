"""Rendered Chaser drive & simultaneous touch input. Usage: assist-drive.py site out [--classic]"""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import sys,threading,time
from playwright.sync_api import sync_playwright

site,out=map(Path,sys.argv[1:3])
out.mkdir(exist_ok=True,parents=True)
classic="--classic" in sys.argv
errors=[]
start=time.monotonic()
def log(*msg):print(round(time.monotonic()-start,1),*msg,flush=True)
class Files(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kw):
        super().__init__(*args,directory=str(site),**kw)
    def log_message(self,*args):pass

with ThreadingHTTPServer(('127.0.0.1',0),Files) as server,sync_playwright() as pw:
    url='http://127.0.0.1:%s/' % server.server_port
    threading.Thread(target=server.serve_forever,daemon=True).start()
    b=pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--disable-background-timer-throttling'])
    ctx=b.new_context(viewport=dict(width=1024,height=640),has_touch=True)
    ctx.set_default_timeout(120000)
    ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
    ctx.add_init_script("""let seed=1749; Math.random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
       const raf=requestAnimationFrame.bind(window);
       window.requestAnimationFrame=f=>{if(f.name==='KS'&&window.qa){window.frameTest=f;return 0;}return raf(f)};""")
    t=ctx.new_page()
    t.on('pageerror',lambda e: (log('ERROR',str(e),str(e.stack)[:450]),errors.append(str(e))))
    t.on('console',lambda m:errors.append(m.text[:550]) if 'Shader Error' in m.text or 'GL_INVALID' in m.text else None)
    t.goto(url+'#qa')
    t.wait_for_function('!!window.qa && !!window.frameTest && !!navigator.serviceWorker.controller')
    def snap(name):
        t.screenshot(path=str(out/(name+'.jpg')),quality=95,animations='disabled')
        log(name,errors)
    def field(name):return t.locator('[data-setting="'+name+'"]')
    t.evaluate("""()=>{qa.fire('settings');document.querySelector('[data-act="tab:Графика"]').click();
        document.querySelector('[data-act="quality:3"]').click();document.querySelector('[data-act="tab:Заезд"]').click()}""")
    log('settings')
    field('aidMode').select_option('0')
    t.locator('[data-fold=aids] summary').click()
    assert not field('adaPower').is_visible() and not field('abs').is_visible()
    field('aidMode').select_option('1')
    field('legacyAids').click()
    assert field('classicDrift').is_visible() and field('adaAngle').is_visible()
    assert field('original060').is_visible() and not field('original060').is_checked()
    field('original060').click()
    assert not field('adaAngle').is_visible() and field('cornerHelp').is_visible()
    field('original060').click()
    field('classicDrift').select_option('0')
    assert field('driftPower').is_visible() and not field('adaAngle').is_visible()
    field('classicDrift').select_option('1')
    assert t.evaluate('qa.p.classicDrift&&qa.p.easyDrift')
    field('legacyAids').click()
    field('aidMode').select_option('2')
    assert field('adaPower').is_visible() and not field('classicDrift').is_visible()
    assert t.evaluate('''()=>{let p=JSON.parse(localStorage.getItem('drive2-v1'));
      return [p.aidMode,p.adaPower,p.adaDrift,p.adaCounter,p.adaTraction,p.adaStability,p.adaSurface]}''')==[2,75,90,90,45,60,True]
    if classic:
        field('legacyAids').click()
        assert field('adaCounter').is_visible() and not field('cornerHelp').is_visible()
        assert t.evaluate('''()=>{const p=JSON.parse(localStorage.getItem('drive2-v1'));
          return p.classicDrift&&p.easyDrift&&p.legacyAids&&!p.original060}''')
    t.locator('[data-fold=aids]').evaluate('n=>n.scrollIntoView({block:"start"})')
    t.wait_for_timeout(500)
    snap('assist')
    t.evaluate("""()=>{qa.fire('back');Object.assign(qa.p,{chase:1,day:1,weather:1,volvex:false,x5:false,chaser:true,tourSteering:1,resume:0});
      document.querySelector('[data-pick=airfield]').click();document.querySelector('.goDrive').click()}""")
    t.wait_for_function("qa.state.mode==='drive'")
    t.evaluate("""()=>{
      const q=qa,v=q.view,c=q.car;
      let draw=false,now=performance.now();
      const original=v.update;
      v.update=function(...args){if(draw)original.apply(this,args)};
      window.place=kmh=>{now=Math.max(now,performance.now());c.reset(200);c.park=false;c.x=c.yaw=0;c.u=kmh/3.6;
        c.gear=kmh>90?4:1;c.omega.fill(c.u/.316)};
      window.advance=([n,render])=>{
        for(let i=0;i<n;i++){draw=render&&i===n-1;frameTest(now+=50)}
        if(q.state.mode!=='drive'||!c.rb||!Number.isFinite(c.x+c.s+c.u+c.v)||c.damage||
            v.renderer.getContext().getError())throw Error('state '+[q.state.mode,c.damage,c.s,c.x]);
        return [c.clock,c.u*3.6,c.v*3.6,c.yaw*57.296,c.ada?.spin||0,c.cruise]
      };
      window.cadence=hz=>{
        draw=false;q.p.fps=0;
        now=Math.max(now,performance.now());frameTest(now);
        place(120);
        const first=now,held=q.input.held;
        held.tourAxis=1;held.hand=true;
        for(let i=1;i<=5*hz;i++){
          if(i>hz*.60){delete held.tourAxis;held.hand=false}
          frameTest(now=first+1000*i/hz)
        }
        return [c.u*3.6,c.yaw*57.296,c.x,c.damage]
      };
      place(0);advance([4,false])
    }""")
    def step(n,name=''):
        result=t.evaluate('advance',[n,bool(name)])
        log(name,*[round(x,3) for x in result])
        if name:snap(name)
        assert not errors,errors
        return result
    def cc(speed):t.locator('[data-cc="'+str(speed)+'"]').tap()
    cc(-10);cc(-10);cc(10);cc(0)
    assert t.evaluate('qa.car.cruise&&qa.p.cruiseKmh===30')
    assert abs(step(200,'cruise')[1]-30)<1
    assert t.evaluate('!!qa.car.ada.classic')==classic
    driver=ctx.new_cdp_session(t)
    def touch(event,*points):
        contacts=[]
        for i,k in enumerate(points):
            box=t.locator('.tourWheel' if k.startswith('wheel') else '[data-hold="'+k+'"]').bounding_box()
            contacts.append(dict(x=box['x']+box['width']*(1.04 if k=='wheelRight' else .5),y=box['y']+box['height']*.5,id=i+1))
        driver.send('Input.dispatchTouchEvent',dict(type='touch'+event,touchPoints=contacts))
    if classic:
        cc(10)
        assert abs(step(170)[1]-40)<1
        touch('Start','right')
        step(5)
        touch('Start','right','hand')
        step(5)
        touch('End')
        touch('Start','right')
        data=step(19,'slide')
        assert data[5] and not data[4] and t.evaluate('Math.abs(qa.car.slip)>.15')
        touch('End')
        # Already heading across the runway. Stop before the edge rather
        # than expecting the car to turn back towards the centreline.
    touch('Start','brake')
    assert not step(2)[5]
    if classic:assert abs(step(26)[1])<1
    touch('End')
    if classic:t.evaluate('qa.p.chase=2')
    t.evaluate('place(120)')
    if classic:
        step(1,'before')
        azimuth=t.evaluate('qa.view.driftRig.yaw')
        def check_lock():
            assert t.evaluate('heading=>Math.abs(qa.view.driftRig.yaw-heading)<1e-6',azimuth)
        cc(0)
        assert t.evaluate('qa.car.cruise')
    touch('Start','right','hand')
    if classic:
        step(5,'entry')
        assert step(6,'start')[4]==1
        check_lock()
    else:assert step(11)[4]==1
    assert not t.evaluate('qa.car.cruise')
    touch('End')
    if classic:
        for i in range(3):
            step(8,'spin'+str(i))
            check_lock()
        step(5,'spin')
        check_lock()
    else:step(29,'spin')
    touch('Start','brake')
    assert not step(4)[4]
    touch('End')
    assert step(10,'backwards')[1]<-20
    touch('Start','right','hand')
    assert step(6)[4]==1
    touch('End')
    if classic:
        for i in range(3):step(12,'resume'+str(i))
        end=step(28,'exit')
    else:end=step(64,'exit')
    assert end[1]>2 and abs(end[3]-360)<20
    t.evaluate("""()=>{qa.fire('pause');qa.fire('settings');document.querySelector('[data-act="tab:Руль"]').click()}""")
    field('tourSteering').select_option('0')
    t.evaluate("qa.fire('back');qa.fire('resume');place(125);advance([1,false])")
    touch('Start','wheel','hand')
    touch('Move','wheelRight','hand')
    assert step(11)[4]==1
    touch('End')
    step(24,'wheel')
    end=step(70)
    assert end[1]>2 and abs(end[3]-360)<15
    for hz in [30,60,120,165]:
        u,y,x,damage=t.evaluate('cadence',hz)
        log(hz,'Hz',u,y,x,damage)
        assert abs(y-360)<10 and 15<u<38 and abs(x)<10 and not damage
    assert not errors,errors
    # Verify the interactive row on narrow devices without reloading WebGL.
    layout=ctx.new_page()
    layout.set_content(t.evaluate("""()=>'<meta name="viewport" content="width=device-width">'+
        Array.from(document.head.querySelectorAll('style'),s=>s.outerHTML).join('')+
        '<div id="ui" class="mobile">'+document.querySelector('#tourDeck').outerHTML+'</div>'"""))
    for w,h in [(1024,640),(1992,1240),(844,390),(640,320),(390,844),(360,640)]:
        layout.set_viewport_size(dict(width=w,height=h))
        assert layout.evaluate("""()=>{
          const rect=s=>document.querySelector(s).getBoundingClientRect();
          const c=rect('.tourCruise'),p=rect('.tourFoot'),quick=rect('.tourShortcuts');
          return c.width>0 && c.right<=innerWidth && c.bottom<=innerHeight && c.top>p.bottom &&
                 c.left>quick.right && [...document.querySelectorAll('[data-cc]')].every(b=>{
                    const r=b.getBoundingClientRect();
                    return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('[data-cc]')===b
                 })
        }"""),(w,h)
    layout.close()
    log('OK')
    b.close()
