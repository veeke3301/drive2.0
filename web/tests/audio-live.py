"""Live game audio, pause, mix and settings. python web/tests/audio-live.py site shots"""
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import sys,threading,time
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
    b=pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--autoplay-policy=no-user-gesture-required','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--disable-background-timer-throttling'])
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
        t.on("console",lambda m:log(m.text[:250]) if m.type=="error" else None)
        t.goto(url+'#qa')
        t.wait_for_function('!!window.qa && !!window.frameTest && !!navigator.serviceWorker.controller')
        log('menu',t.evaluate('[qa.state.mode,!!qa.view.renderer,navigator.onLine]'))
        assert t.evaluate('qa.state.mode==="home"&&!qa.view.renderer')
        t.evaluate("""()=>{qa.fire('settings');document.querySelector('[data-act="tab:Графика"]').click();
          document.querySelector('[data-act="quality:1"]').click();qa.fire('back')}""")
        return t

    t=menu()
    t.set_default_timeout(180000)
    t.evaluate("""()=>{qa.p.chaser=true;qa.p.volvex=qa.p.x5=false;qa.p.chase=1;qa.p.weather=1;qa.p.day=1;document.querySelector('[data-pick=ridge]').click();document.querySelector('.goDrive').click()}""")
    t.wait_for_function('qa.state.mode==="drive"')
    log('driving',problems)
    t.evaluate("""()=>{window.now=performance.now();window.stepHUD=()=>frameTest(now+=100);
    qa.car.u=38;qa.car.gear=4;qa.car.omega.fill(38/.316);stepHUD()}""")
    def shot(name):
        t.screenshot(path=str(shots/(name+'.jpg')),quality=93,animations='disabled')
        log(name,problems)
    shot('buttons')
    m=t.evaluate("""async()=>{
      const a=qa.sound;
      await a.ready;
      await a.ctx.resume();
      const test=a.ctx.createAnalyser();
      a.output.connect(test);
      const sample=async()=>{
        await new Promise(resolve=>setTimeout(resolve,510));
        let data=new Float32Array(test.fftSize);test.getFloatTimeDomainData(data);
        return Math.max(...data.map(Math.abs));
      };
      const key=a.engine.key,src=a.engine.source.type;
      const live=await sample();
      qa.fire('pause');stepHUD();
      const muted=await sample();
      return {key,src,live,muted};
    }""")
    log(m)
    t.evaluate("""()=>{qa.fire('settings');document.querySelector('[data-act="tab:Звук"]').click()}""")
    shot('mixer')
    t.evaluate("""()=>{document.querySelectorAll('details').forEach(e=>{if(e.innerText.includes('Двигатель и трансмиссия'))e.open=true})}""")
    shot('volumes')
    assert t.evaluate("""()=>{
      const slider=document.querySelector('[data-setting=pipeVol]');
      slider.value=36;slider.dispatchEvent(new Event('input',{bubbles:true}));
      slider.dispatchEvent(new Event('change',{bubbles:true}));
      return qa.p.pipeVol===36&&qa.p.blockVol===80;
    }""")
    assert not problems and m['key']=='chaser' and m['src']=='worklet' and m['live']>.001 and m['muted']<.0005
    b.close()
