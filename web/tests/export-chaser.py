"""python3 web/tests/export-chaser.py Drive78.html frames
Render two real frames and save the exported video. Software WebGL can take several minutes.
"""
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
import threading
import argparse, base64, json, time, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser()
ap.add_argument("html",type=Path)
ap.add_argument("out",type=Path)
ap.add_argument("--quality",type=int,default=3)
ap.add_argument("--width",type=int,default=1060)
ap.add_argument("--height",type=int,default=570)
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
class LocalGame(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path!='/':
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header('Content-Type','text/html')
        self.send_header('Content-Length',str(args.html.stat().st_size))
        self.end_headers()
        self.wfile.write(args.html.read_bytes())
with ThreadingHTTPServer(('127.0.0.1',0),LocalGame) as server,sync_playwright() as p:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--disable-background-timer-throttling','--disable-gpu-compositing'])
    t=browser.new_page(viewport={'width':args.width,'height':args.height},has_touch=True)
    t.on('pageerror',lambda e:log('error',str(e),str(e.stack)[:500]))
    t.on('console',console)
    t.set_default_timeout(220000)
    t.route("https://**/*",lambda route:route.abort())
    t.add_init_script("""(()=>{
        Object.defineProperty(navigator,'onLine',{get:()=>false});
        document.addEventListener('DOMContentLoaded',()=>{
          const s=document.createElement('style');s.textContent='body>*:not(canvas):not(dialog){display:none!important}';document.head.append(s);
        });
        let seed=1749; Math.random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
        const raf=requestAnimationFrame.bind(window);
        window.requestAnimationFrame=f=>{
           if(f.name==='KS'&&window.qa){window.frameTest=f;return 0;}
           return raf(f);
        };
    })()""")
    t.goto(f"http://127.0.0.1:{server.server_port}/#qa")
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
    if info['level']!=args.quality or not info['recording']:log('error','boot checks')

    log('recording',t.evaluate('''()=>{
        const q=qa;
        Object.assign(q.p,{weather:1,day:1,chase:true,realism:true,volvex:false,chaser:true,resume:0,movieHeight:360,movieFormat:0});
        clickUI('[data-pick="free"]');clickUI('.goDrive');
        const c=q.car, input=q.input.pad(false);
        if(!c.chaser || !q.view.setChaser)throw Error('Chaser not loaded');
        c.reset(905);c.park=false;c.u=17;
        q.rec.start();
        for(let j=0;j<4;j++){
            c.step(1/120,input,q.p,0,q.view.world);
            q.rec.capture(c,q.controls,input,q.p,q.view,false);
        }
        let tape=q.rec.tape,read=tape.reader();
        if(!read(0).car.chaser||!read(1).car.chaser)throw Error('Chaser lost');
        // Hold the normal inter-frame yield once, so the short export cannot
        // close the monitor while Playwright captures it. No change to encoding.
        const timeout=window.setTimeout;
        window.setTimeout=function(fn,ms,...a){
          if(ms===0 && document.querySelector('.rideMonitor progress')?.value===1){
            window.setTimeout=timeout;
            window.continueExport=()=>timeout(fn,ms,...a);
            return 0;
          }
          return timeout(fn,ms,...a);
        };
        q.fire('rideStop');return [tape.length,q.state.mode,tape.vehicle];
    }'''))
    t.wait_for_function('''!!window.continueExport||qa.rec.url||document.querySelector('.rideModal button[data-next]')''',timeout=650000)
    if t.evaluate('!!window.continueExport'):
        try:
            log('preview',t.evaluate('document.querySelector(".rideMonitor")?.innerText'))
            png=t.evaluate('document.querySelector(".rideScreen canvas")?.toDataURL().split(",")[1]')
            if png:(args.out/'preview.png').write_bytes(base64.b64decode(png))
            t.screenshot(path=args.out/'progress.png',timeout=45000)
        except Exception as e:log('screenshot warning',str(e)[:200])
        finally:t.evaluate('window.continueExport()')
    t.wait_for_function('''qa.rec.url||!!document.querySelector('.rideModal button[data-next]')''',timeout=650000)
    if t.evaluate('!!qa.rec.url'):
        b=t.evaluate('''async()=>{let b=await(await fetch(qa.rec.url)).arrayBuffer(); let out='';for(let v of new Uint8Array(b))out+=String.fromCharCode(v);return btoa(out)}''')
        filename=t.evaluate("qa.rec.name")
        (args.out/filename).write_bytes(base64.b64decode(b))
        log('exported',filename)
    else:log('error',t.evaluate("document.querySelector('.rideModal').textContent"))
    browser.close()
    server.shutdown()
log('done',len(errors))
sys.exit(int(bool(errors)))
