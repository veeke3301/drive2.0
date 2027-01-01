"""Dimitrovgrad integration. Run city.py site frames [shots]."""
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
    b=pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--disable-background-timer-throttling','--disable-gpu-compositing'])
    ctx=b.new_context(viewport=dict(width=1000,height=500),has_touch=True)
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
    t.on('console',lambda m:log(m.text[:510]) if m.type=='error' else None)
    choose('dimitrov',0)
    t.wait_for_function('qa.state.mode==="drive"',timeout=100000)
    log('start',t.evaluate('[qa.car.x,qa.car.s,qa.car.yaw,qa.car.h,qa.view.world.tiles.size]'))
    t.evaluate("""()=>{
     const q=qa,v=q.view,c=q.car,p=q.input.pad(false);
     Object.assign(q.p,{day:1,weather:1,cityDensity:2,chase:true,realism:true});
     c.park=false;
     for(let i=0;i<60;i++)c.step(1/120,p,q.p,0,v.world);
     v.renderer.info.autoReset=false;
     window.shoot=(name)=>{
       q.p.chase=name!=='driver';
       q.p.day=name==='night'?3:1;q.controls.lights=name==='night'?2:0;
       const works=(x,s,yaw,d)=>{q.cityPoint(x/10-d*Math.sin(yaw/1000),s/10-d*Math.cos(yaw/1000),yaw/1000);
       for(let i=0;i<150;i++){c.u=c.v=c.w=0;c.step(1/120,p,q.p,0,v.world)}};
       if(name==='exit')works(...window.bar.slice(0,3),34);
       if(name==='close')works(...window.bar.slice(0,3),16);
       if(name==='avenue')works(-4135,-1264,790,12);
       if(name==='aerial')works(-6266,-3357,814,150);
       if(name==='impact'){
         const [x,s,yaw]=window.bar;
         c.u=16;c.gear=2;c.omega.fill(16/.316);let hit=false;
         for(let j=0;j<110;j++){c.step(1/120,p,q.p,0,v.world);if(c.hitKind==='wall')hit=true}
         const into=(c.x-x/10)*Math.sin(yaw/1000)+(c.s-s/10)*Math.cos(yaw/1000);
         if(!hit||into>-5)throw new Error(JSON.stringify(['miss',into,c.hitKind,c.u,c.s,c.x]));
       }
       if(name==='drive'){
         Object.assign(p,{gas:.78,brake:0,hand:false,steer:0});
         for(let j=0;j<660;j++)c.step(1/120,p,q.p,0,v.world);
         p.gas=0;
       }
       if(name==='signal')works(-6234,-3389,783,21);
       if(name==='surface')works(-5060,-4900,-2348,12);
       if(name==='avenue2')works(-5950,-3660,2371,17);
       if(name==='yard')works(-5170,-5757,1560,20);
       if(name==='plaque')works(-6518,-3433,786,20);
       const photo=name==='surface'?{walk:true,x:-502.9,y:c.h+1.6,s:-485.7,yaw:2.348,pitch:-.39,fov:66}:
         name==='yard'?{walk:true,x:-510.8,y:c.h+2,s:-582.65,yaw:.673,pitch:-.11,fov:63}:
         name==='avenue2'?{walk:true,x:-613,y:c.h+1.5,s:-352,yaw:-2.37,pitch:-.19,fov:66}:
         name==='plaque'?{walk:true,x:-648.1,y:c.h+2.35,s:-353.6,yaw:.79,pitch:.014,fov:57}:name==='aerial'?{walk:true,x:c.x,y:c.h+102,s:c.s,yaw:-.814,pitch:-.59,fov:66}:null;
       v.renderer.info.reset();v.chaseCar=null;
       v.update(.016,c,q.controls,p,photo?'photo':'drive',false,photo,1);
       const {calls,triangles}=v.renderer.info.render;
       return [[c.x,c.s,c.h,c.u,c.damage,c.meters,c.hitKind,c.cityFlow?.length,v.world.tiles.size,calls,triangles,v.renderer.getContext().getError()],v.renderer.domElement.toDataURL('image/jpeg',.95).split(',')[1]];
     };
    }""")
    import json
    bar=next(b for b in json.loads((Path(__file__).parent.parent/'city.json').read_text())['barriers'] if b[3]==106)
    t.evaluate('b=>window.bar=b',bar)
    for name in (sys.argv[3:] or ['spawn','drive','driver','avenue','aerial','exit','close','impact','night']):
      info,img=t.evaluate('shoot',name)
      (shots/(name+'.jpg')).write_bytes(base64.b64decode(img))
      log(name,info,problems[:1])
      assert not problems and not info[-1], problems
    bars=json.loads((Path(__file__).parent.parent/'city.json').read_text())['barriers']
    report=t.evaluate("""bars=>{
      const q=qa,v=q.view,c=q.car,p=q.input.pad(false),prev=q.p.cityDensity,fail=[];
      q.p.cityDensity=0;
      Object.assign(p,{gas:0,brake:0,steer:0,hand:false});
      for(const [a,b,z,w] of bars){
        c.reset(0);const yaw=z/1000,dx=Math.sin(yaw),ds=Math.cos(yaw);
        q.cityPoint(a/10-13*dx,b/10-13*ds,yaw);c.park=false;c.hitKind='';
        for(let i=0;i<45;i++){c.u=c.v=c.w=0;c.step(1/120,p,q.p,0,v.world)}
        c.u=19;c.gear=2;c.omega.fill(19/.316);
        for(let i=0;i<80;i++)c.step(1/120,p,q.p,0,v.world);
        const delta=(c.x-a/10)*dx+(c.s-b/10)*ds;
        if(!Number.isFinite(delta)||delta>-5||c.hitKind!=='wall')fail.push([a,b,delta,c.hitKind]);
      }
      if(c.cityFlow.length)throw Error('disabled traffic');
      q.p.cityDensity=prev;c.reset(0);
      return {total:bars.length,failed:fail};
    }""",bars)
    log('Roadwork test',report)
    assert not report['failed']
    t.evaluate("qa.fire('cityMap');window.frameTest(performance.now()+100)")
    assert t.locator('.gps.largeDM canvas').is_visible()
    def tap(button):t.locator('[data-dm="'+button+'"]').tap()
    def state():return t.evaluate('document.querySelector(".largeDM").mapState')
    # Browser touch events with two simultaneous contacts, then a cancelled drag.
    touch=t.context.new_cdp_session(t)
    def multi(kind,dist):
        touch.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=[
          dict(id=i+1,x=500+sign*dist,y=210) for i,sign in enumerate([-1,1])] if dist else []))
    z=state()['zoom']
    multi('touchStart',48)
    multi('touchMove',95)
    multi('touchEnd',0)
    assert state()['zoom']>z*1.6 and not state()['spot'], state()
    tap('in')
    assert state()['zoom']>.8
    tap('all')
    t.screenshot(path=str(shots/'gps.png'))
    # Aim at the NE district, zoom the map and exercise one finger pan.
    t.mouse.move(568,190)
    t.mouse.wheel(0,-800)
    t.wait_for_timeout(350)
    assert state()['zoom']>.3
    t.mouse.move(490,210);t.mouse.down();t.mouse.move(522,235,steps=4);t.mouse.up()
    assert not state()['spot']
    t.touchscreen.tap(540,230)
    spot=state()['spot'];assert spot, state()
    t.screenshot(path=str(shots/'navigate.png'))
    tap('star')
    tap('go')
    assert t.evaluate('qa.car.dmNav?.length>50')
    t.evaluate("qa.fire('cityMap')")
    tap('star')
    t.screenshot(path=str(shots/'route.png'))
    tap('warp')
    result=t.evaluate('()=>{const c=qa.car;return [c.x,c.s,c.u,c.v,c.h]}')
    log('teleport',spot,result)
    assert abs(result[0]-spot['x'])+abs(result[1]-spot['s'])<36 and not result[2] and not result[3]
    assert not t.locator('.largeDM').count()
    assert not problems, problems
    t.evaluate("qa.fire('pause');qa.fire('home')")
    assert t.evaluate('qa.state.mode==="home"')
    b.close();server.shutdown()
