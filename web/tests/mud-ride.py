"""python web/tests/mud-ride.py Drive78.html frames --quality 3
Fixed 120 Hz physics and 30 Hz wheel samples with full rendering at checkpoints.
"""
import argparse, base64, json, time, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser()
ap.add_argument("html",type=Path)
ap.add_argument("out",type=Path)
ap.add_argument("routes",nargs="*",default=["stage","free","pass","winter","rally","airfield"])
ap.add_argument("--rain",action="store_true",help="wet shoulder by day and night, mirrors and wet asphalt")
ap.add_argument("--quality",type=int,default=3)
ap.add_argument("--width",type=int,default=740)
ap.add_argument("--height",type=int,default=370)
args=ap.parse_args()
args.out.mkdir(exist_ok=True,parents=True)
start=time.monotonic()
errors=[]
evidence=[]
def log(kind,*more):
    item=[round(time.monotonic()-start,1),kind,*more]
    print(json.dumps(item,ensure_ascii=False),flush=True)
    evidence.append(item)
    (args.out/'report.json').write_text(json.dumps(evidence,ensure_ascii=False,indent=2))
    if kind=='error':errors.append(item)
def console(m):
    if m.type in ('error','warning') and 'ReadPixels' not in m.text:
        log('error' if m.type=='error' or 'GL_INVALID' in m.text or 'Shader Error' in m.text else 'warning',m.text[:1400])
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--disable-background-timer-throttling'])
    t=browser.new_page(viewport={'width':args.width,'height':args.height},has_touch=True)
    t.on('pageerror',lambda e:log('error',str(e),str(e.stack)[:500]))
    t.on('console',console)
    t.set_default_timeout(220000)
    t.context.set_offline(True)
    t.route("http://127.0.0.1:8137/*",lambda route:route.fulfill(path=args.html,content_type='text/html'))
    t.add_init_script("""(()=>{
        let seed=1749; Math.random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
        const raf=requestAnimationFrame.bind(window);
        window.requestAnimationFrame=f=>{
           if(f.name==='KS'&&window.qa){window.frameTest=f;return 0;}
           return raf(f);
        };
    })()""")
    t.goto("http://127.0.0.1:8137/game.html#qa")
    t.wait_for_function('!!window.qa && !!window.frameTest')
    info=t.evaluate("""level=>{
      window.clickUI=selector=>{const el=document.querySelector(selector);if(!el)throw Error(selector);el.click()};
      clickUI('[data-act=settings]');
      clickUI('[data-act="tab:Заезд"]');
      const recording=!!document.querySelector('[data-act=rideStart]');
      clickUI('[data-act="tab:Графика"]');
      clickUI('[data-act="quality:'+level+'"]');
      qa.fire('back');
      return {online:navigator.onLine,level:qa.p.perf,recording,mode:qa.state.mode,maps:[...document.querySelectorAll('[data-pick]')].map(e=>e.dataset.pick),stats:document.querySelector('#liveDrivers')?.textContent};
    }""",args.quality)
    log('boot',info)
    if info['online'] or info['level']!=args.quality or not info['recording']:log('error','boot checks')
    t.evaluate("""()=>{
        Object.assign(qa.p,{weather:5,day:1,chase:true,realism:true,volvex:true,chaser:false,resume:0});
        clickUI('[data-pick="stage"]');clickUI('.goDrive');
        const q=qa,v=q.view,c=q.car,p=q.input.pad(false);
        window.testDrive=(station,wet,mode)=>{
          if(q.rainTest)v.tracks.prints?.clear();
          c.reset(station);c.park=false;q.p.weather=wet?5:1;
          if(q.rainTest){q.p.day=mode==='night'?3:1;q.controls.lights=mode==='night'?0:1;v.weather.time=5;}
          v.weather.mode=-1;
          const dt=1/120;
          Object.assign(p,{gas:.91,brake:0,steer:0,hand:false});
          const render=()=>v.update(1/30,c,q.controls,p,'drive',false,null,1);
          render();
          const start=c.s;
          let peak=0,skid=0;
          for(let k=0;k<427;k++){
            if(!wet && k===362){p.gas=0;p.brake=1;p.hand=true}
            c.step(dt,p,q.p,wet,v.world);
            peak=Math.max(peak,...c.sink);skid=Math.max(skid,c.skid);
            if(k%4===0)v.tracks.update(4*dt,c,Math.floor(c.s/240)*240,wet,true,0,1);
          }
          render();
          const ink=v.tracks.prints;
          const capture=()=>v.renderer.domElement.toDataURL('image/png').split(',')[1];
          const photo=capture(),count=()=>ink.pages.reduce((sum,page)=>sum+page.count,0);
          const segments=count(), coat=c.mudCoat;
          const velocity=c.u;
          for(let i=0;i<60;i++)ink.update(c,ink.origin,wet,1);
          const held=count();
          const cam={walk:true,x:c.x-Math.sin(c.yaw)*6,s:c.s-Math.cos(c.yaw)*6,y:c.h+1.6,pitch:-.39,yaw:-c.yaw,fov:57};
          v.update(1/30,c,q.controls,p,'photo',false,cam,1);
          const close=capture();
          let mirror='',passes=[0,0];
          if (mode==='mud' && q.rainTest) {
            Object.assign(q.p,{chase:false,mirrorRate:120,sideMirrors:true,rearMirror:true});
            v.lastMirror=-10;
            for(const pg of ink.pages)pg.mesh.onBeforeRender=(renderer,scene,cam)=>{
              if(cam===v.rear)passes[0]++;
              if(cam===v.sideCam)passes[1]++;
            };
            render(); mirror=capture(); q.p.chase=true;
            for(const pg of ink.pages)pg.mesh.onBeforeRender=()=>{};
          }
          return {photo,close,mirror,stats:{passes,mode,start,s:c.s,velocity,segments,held,peak,skid,coat,cells:c.ruts?.cells.size||0,error:v.renderer.getContext().getError()}};
        };
    }""")
    t.evaluate('flag=>{qa.rainTest=flag}',args.rain)
    runs=[('mud',540,1),('night',540,1),('tar',48,1)] if args.rain else [('mud',540,1),('braking',48,0)]
    for mode,station,wet in runs:
        result=t.evaluate('args=>testDrive(...args)',[station,wet,mode])
        d=result['stats']
        log(mode,d)
        for shot in ['photo','close','mirror']:
            if not result[shot]:continue
            (args.out/(mode+'-'+shot+'.png')).write_bytes(base64.b64decode(result[shot]))
        if not (d['s']>station+5 and d['segments'] and d['segments']==d['held'] and not d['error']):log('error',mode)
        if wet and mode!='tar' and not (0.02<d['peak']<=0.07 and d['coat']>0):log('error','contact')
        if not wet and d['peak']!=0:log('error','dry asphalt')
    browser.close()
log('done',len(errors))
sys.exit(int(bool(errors)))
