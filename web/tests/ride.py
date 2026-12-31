"""Offline regression run. Usage: python ride.py Drive74.html rideBase [stage free pass winter rally airfield]
Drives the unmodified game's RAF loop on a virtual clock. Only selected frames are sent to the renderer
to keep CPU-only SwiftShader runs bounded. This is a functional test, not an FPS benchmark."""
import argparse, base64, json, time, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser()
ap.add_argument("html",type=Path)
ap.add_argument("out",type=Path)
ap.add_argument("routes",nargs="*",default=["stage","free","pass","winter","rally","airfield"])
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
    t.set_default_timeout(145000)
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
    # Count actual WebGL passes including shadow and mirror work. Do not
    # estimate device FPS from virtual time or software rendering.
    t.evaluate("""()=>{
        const r=qa.view.renderer,gl=r.getContext();
        r.info.autoReset=false;
        const invalidate=gl.invalidateFramebuffer.bind(gl);
        window.discards=[];
        gl.invalidateFramebuffer=(target,attachments)=>{
            discards.push([target,...attachments]);
            return invalidate(target,attachments);
        };
    }""")
    for idx,route in enumerate(args.routes):
        log('start',route)
        result=t.evaluate("""([route,record])=>{
            const q=qa;
            if(q.state.mode!=='home')q.fire('home');
            if(record){
               clickUI('[data-act=settings]');
               clickUI('[data-act="tab:Заезд"]');
               clickUI('[data-act=rideStart]');
            }
            Object.assign(q.p,{day:1,weather:1,chase:true,realism:true,volvex:route==='stage',chaser:route!=='pass',resume:0,passSave:null});
            clickUI('[data-pick="'+route+'"]');
            const selected=document.querySelector('.goDrive').dataset.act;
            if(selected!==route)throw Error(selected+' != '+route);
            const orig=Math.random;Math.random=()=>.38612;
            clickUI('.goDrive');
            Math.random=orig;
            if(q.state.mode==='snow')clickUI('[data-act=day]');
            if(q.state.mode!=='drive')throw Error('Not driving '+q.state.mode);
            const v=q.view,c=q.car;
            const update=v.update;
            let render=false,draws=0;
            v.update=function(...args){if(render){draws++;return update.apply(this,args)}};
            const before=[c.x,c.s,c.meters],photos={},samples=[];
            let simTime=performance.now();
            function tick(shot){
               render=!!shot;
               if(render){v.renderer.info.reset();discards.length=0}
               frameTest(simTime+=125);
               if(render){
                  const gl=v.renderer.getContext(),status=gl.getError();
                  if(status||gl.isContextLost())throw Error('GPU error '+status);
                  photos[shot]=v.renderer.domElement.toDataURL('image/png').split(',')[1];
                  const {render:stats,memory}=v.renderer.info;
                  samples.push({shot,calls:stats.calls,triangles:stats.triangles,memory:{...memory},discards:[...discards],x:c.x,s:c.s,u:c.u,meters:c.meters,gear:c.gear,steer:c.rim,day:q.p.day,cam:q.p.chase?'chase':'cockpit'});
               }
            }
            try{
                q.input.held.gas=.79;
                for(let n=0;q.state.run?.wait>0&&n<64;n++)tick();
                const cabin=['stage','free','pass'].includes(route);
                for(let i=0;i<34;i++){
                   if(i===14)q.input.held.left=true;
                   if(i===15){q.input.held.left=false;q.input.held.right=true;}
                   if(i===16)q.input.held.right=false;
                   q.p.chase=!(cabin&&i===15);
                   if(i===29){q.p.day=3;q.controls.lights=2;}
                   tick(i===15?(cabin?'cockpit':'start'):i===26?'day':i===33?'night':'');
                }
            }finally{v.update=update}
            const info={before,samples,draws,chaser:c.chaser,subaru:c.volvex,mode:q.state.mode,recorded:q.rec.tape?.length??0};
            q.fire('pause');info.pause=q.state.mode;
            return {photos,info};
        }""",[route,idx==len(args.routes)-1])
        info=result['info']
        log(route,info)
        if info['draws']!=3 or info['mode']!='drive' or info['pause']!='pause' or not (info['samples'][-1]['meters']>info['before'][2]+2):
            log('error',route,'drive checks')
        if idx==len(args.routes)-1 and not info['recorded']:log('error',route,'recorder')
        for label,photo in result['photos'].items():
            (args.out/(route+'-'+label+'.png')).write_bytes(base64.b64decode(photo))
    browser.close()
log('done',len(errors))
sys.exit(int(bool(errors)))
