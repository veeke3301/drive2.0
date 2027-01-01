"""Visual night and wanted-level regression. Run night.py site shots [0 BMW, 1 Subaru, 2 Chaser]."""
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
          document.querySelector('[data-act="quality:4"]').click();qa.fire('back')}""")
        return t

    def choose(route,car):
        t.evaluate("""([r,c])=>{if(qa.state.mode!=='home')qa.fire('home');
          Object.assign(qa.p,{chase:false,day:1,weather:1,volvex:c===1,chaser:c===2,resume:0});
          document.querySelector('[data-pick="'+r+'"]').click();
          document.querySelector('.goDrive').click()}""",[route,car])

    t=menu()
    t.on('console',lambda m:log(m.text[:510]) if m.type=='error' else None)
    model=int(sys.argv[3]) if len(sys.argv)>3 else 0
    choose('desert',model)
    t.wait_for_function('qa.state.mode==="drive"')
    t.evaluate("""()=>{
     const q=qa,v=q.view,c=q.car,p=q.input.pad(false);
     Object.assign(q.p,{day:3,weather:1,desertDensity:0,chase:true,realism:true});
     c.reset(200);c.park=false;c.x=1.85;c.yaw=0;
     for(let i=0;i<60;i++)c.step(1/120,p,q.p,0,v.world);
     c.patrols=[];c.highway=[];c.clock=1.6;
     v.renderer.info.autoReset=false;
     window.shoot=([name,mode,weather,angle,traffic,brake,day=3])=>{
       q.p.day=day;q.p.weather=weather;q.p.chase=!name.startsWith("cabin");q.controls.lights=mode;c.brake=brake||0;
       c.highway=[];c.patrols=[];
       // Fix traffic positions for reproducible low/high beam comparisons.
       if(traffic){
         const other=(id,s,dir,kind=0)=>({id,x:dir*1.85,s:200+s,h:c.h+s*Math.sin(c.pitch),yaw:dir<0?Math.PI:0,dir,u:14,braking:dir>0,kind,tint:1,active:true,bruise:0});
         c.highway=[other(45,34,1,1),other(47,78,-1,2),other(44,17,-1)];
         if(traffic===2)c.patrols=[{...other(2,10,1),x:3.18,flashing:true}];
       }
       c.lightsOut[0]=name==='broken'||name==='bothBroken'||name==='fogBroken';
       c.lightsOut[1]=name==='bothBroken'||name==='rightBroken';
       q.controls.fogLights=name.startsWith('fog');
       const photo=angle===null?null:angle===0?{walk:true,x:c.x,y:c.h+1.29,s:c.s+1.1,yaw:0,pitch:-.085,fov:66}:
       {walk:true,x:c.x+6*Math.sin(angle),y:c.h+1.27,s:c.s-6*Math.cos(angle),yaw:angle,pitch:-.103,fov:34};
       v.renderer.info.reset();v.chaseCar=null;
       v.update(.016,c,q.controls,p,photo?'photo':'drive',false,photo,1);
       const [left,right]=v.body.lamps;
       const mist=v.lens.u, sides=mist.lampSides.value;
       const on=!!(mode||q.controls.fogLights);
       for(const lamp of v.body.lamps){
         const side=+(lamp.position.x>0), expected=on&&!c.lightsOut[side];
         if(!!lamp.intensity!==expected || !!sides.getComponent(side)===!!c.lightsOut[side])
           throw Error('lamp state mismatch '+name);
       }
       if(!!mist.lampStrength.value!==!!(left.intensity||right.intensity))throw Error('mist mismatch '+name);
       if(name==='fogBroken' && (v.body.fogSides.x||!v.body.fogSides.y))throw Error('fog damage');
       if(name==='off' && (left.intensity||right.intensity))throw Error('lamps still on');
       if(mode===2 && left.distance<=100)throw Error('short high beam');
       if(name==='fog' && !v.body.fogLens.emissiveIntensity)throw Error('fog lamp');
       return [v.renderer.info.render.calls,v.renderer.getContext().getError(),c.pitch,v.renderer.domElement.toDataURL('image/jpeg',.95).split(',')[1]];
     };
    }""")
    cases=[['cabin',1,1,None],['cabinHigh',2,1,None],['fogRoad',0,1,0],['fogHigh',2,1,0],['rain',2,4,0],['low',1,1,0],['high',2,1,0],['front',1,1,2.77],['rear',1,1,-.54],['brake',1,1,-.54,0,1],['traffic',1,4,0,1],['patrol',1,4,None,2],['chase',1,1,None],['off',0,1,0],['fog',0,1,2.77],['broken',1,1,0],['rightBroken',1,1,0],['bothBroken',2,4,0],['fogBroken',0,4,2.77]]
    for args in cases:
      if len(sys.argv)>4 and args[0] not in sys.argv[4:]: continue
      n,err,pitch,img=t.evaluate('shoot',args)
      (shots/(str(model)+args[0]+'.jpg')).write_bytes(base64.b64decode(img))
      log(args[0],n,err,pitch,problems[:1])
      assert not problems and not err
    if model==0:
      t.evaluate("qa.fire('pause')")
      t.locator('[data-act="stars:0:5"]').tap(timeout=10000)
      t.screenshot(path=str(shots/'stars.jpg'))
      assert t.evaluate('qa.car.pursuit.wanted.get("0").level')==5
      t.evaluate("""()=>{
        qa.fire('resume');
        const q=qa,p=q.input.pad(false),c=q.car;
        c.lightsOut.fill(false);c.u=24;c.omega.fill(24/.316);c.park=false;c.gear=3;
        c.highway=[];q.controls.lights=2;
        for(let i=0;i<135;i++) c.step(1/120,p,q.p,0,q.view.world);
        window.frameTest(performance.now()+100)
      }""")
      log("drive",t.evaluate('[qa.car.s,qa.car.police,qa.car.patrols.map(n=>n.type)]'))
      assert t.locator('#dispatch .lit').count()==5
      t.screenshot(path=str(shots/'drive.jpg'))
      for level in [2,0]:
        t.evaluate("qa.fire('pause')")
        t.locator(f'[data-act="stars:0:{level}"]').tap(timeout=10000)
        data=t.evaluate("""()=>{
          qa.fire("resume");
          const q=qa,p=q.input.pad(false);
          for(let i=0;i<6;i++) q.car.step(1/120,p,q.p,0,q.view.world);
          return [q.car.police.level,q.car.patrols.some(n=>n.flashing)]
        }""")
        assert data[0]==level and (level or not data[1]),data
      log('Solo stars OK')
    assert not problems, problems
    b.close();server.shutdown()
