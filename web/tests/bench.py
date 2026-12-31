"""python web/tests/bench.py GAME.html FOLDER [--quality 6]
Fixed Subaru cockpit. Chromium software WebGL. Each sample synchronizes via
readPixels and includes shadows. Use geometry counters, not timing, for device
comparisons. The previous 0.7.6 build runs without mirror options.
"""
import argparse, base64, json, time
from pathlib import Path
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser()
ap.add_argument("html",type=Path)
ap.add_argument("out",type=Path)

ap.add_argument("--quality",type=int,default=6)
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
    options=t.evaluate("'mirrorRate' in qa.p")
    if options:
        saved=t.evaluate("""()=>{
          qa.fire("settings");clickUI('[data-act="tab:Графика"]');
          const get=key=>document.querySelector('[data-setting="'+key+'"]');
          const set=value=>{get("mirrorRate").value=value;get("mirrorRate").dispatchEvent(new Event('input',{bubbles:true}))};
          set(0);
          if(!get("rearMirror").disabled||!get("sideMirrors").disabled)throw Error('disabled');
          set(30);get('sideMirrors').click();get('frameStats').click();
          get('mirrorRate').scrollIntoView({block:'center'});
          const {mirrorRate,sideMirrors,rearMirror,frameStats,perf}=JSON.parse(localStorage['drive2-v1']);
          return [mirrorRate,sideMirrors,rearMirror,frameStats,perf]
        }""")
        assert saved==[30,False,True,True,args.quality],saved
        t.wait_for_timeout(450)
        t.screenshot(path=str(args.out/'settings.png'))
        t.evaluate("""()=>{qa.fire('back');Object.assign(qa.p,{mirrorRate:-1,sideMirrors:true,frameStats:false})}""")
    t.evaluate("""()=>{
      Object.assign(qa.p,{day:1,weather:1,chase:false,realism:true,volvex:true,chaser:false,resume:0});
      clickUI('[data-pick="stage"]'); clickUI('.goDrive');
      const q=qa,v=q.view,c=q.car,r=v.renderer,p=q.input.pad(false),g=r.getContext();
      r.info.autoReset=false;
      const draw=r.render.bind(r);
      let passes=[],parts={};
      r.render=(s,k)=>{
        const kind=k===v.rear?'rear':k===v.sideCam?'side':k===v.camera?'front':'fx';
        const before={...r.info.render};draw(s,k);
        passes.push([kind,r.info.render.calls-before.calls,r.info.render.triangles-before.triangles])
      };
      const raw=r.renderBufferDirect.bind(r);
      r.renderBufferDirect=(cam,sc,geo,mat,obj,group)=>{
        if(cam===v.camera && obj.isInstancedMesh){
          const id=Object.keys(v.world).find(k=>v.world[k]===geo||v.world[k]===mat)||geo.id;
          const a=parts[id]??=[0,0];a[0]++;a[1]+=obj.count*(geo.index||geo.attributes.position).count/3;
        }
        return raw(cam,sc,geo,mat,obj,group);
      };
      window.bench=(mode)=>{
        passes=[];parts={};q.p.chase=mode==='chase';q.p.mirrorRate=mode==='off'?0:120;
        q.p.sideMirrors=mode!=='rear';q.p.rearMirror=mode!=='side';
        r.info.reset();const start=performance.now();
        v.update(.035,c,q.controls,p,'drive',false,null,1);
        const submit=performance.now()-start;
        g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(4));
        return {ms:Math.round(performance.now()-start),submit:Math.round(submit),passes,mem:r.info.memory,heap:Math.round(performance.memory.usedJSHeapSize/1048576),err:g.getError(),parts:Object.entries(parts).sort((a,b)=>b[1][1]-a[1][1]).slice(0,9)}
      }
    }""")
    for mode in ['warm','all','all','chase','chase']+(['off','rear','side'] if options else []):
        data=t.evaluate('bench',mode)
        log(mode,data)
        assert not data['err']
        mirrors={x[0] for x in data['passes']} & {'rear','side'}
        assert mirrors==dict(chase=set(),off=set(),rear={'rear'},side={'side'}).get(mode,{'rear','side'}),(mode,mirrors)
        if mode!='warm':
            (args.out/(mode+'.png')).write_bytes(base64.b64decode(t.evaluate("qa.view.renderer.domElement.toDataURL().split(',')[1]")))
    if options:
        rates=t.evaluate("""()=>{
          const {view:v,car:c,p}=qa,r=v.renderer,counts=[];
          // Count scheduled updates over one second at 144 Hz, without drawing.
          let calls=0;r.render=(scene,cam)=>{if(cam===v.rear)calls++};
          for(const rate of [15,30,60,120,0]){
            Object.assign(p,{mirrorRate:rate,rearMirror:true,sideMirrors:false});
            v.selectMirrors(p);calls=0;
            for(let k=0;k<144;k++)v.mirrors(10+k/144,p,c);
            counts.push(calls);
          }
          return counts
        }""")
        log('updates',rates)
        assert rates==[15,30,60,144,0]
    browser.close()
    assert not errors
