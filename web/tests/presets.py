"""Check presets via a locally intercepted URL in an offline context. Requires Playwright and /usr/bin/chromium."""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
    t=br.new_page(viewport={'width':760,'height':380},has_touch=True)
    t.context.set_offline(True)
    t.set_default_timeout(145000)
    errors=[]
    t.on('pageerror',lambda e: errors.append(str(e)))
    t.route("http://127.0.0.1:8137/*",lambda route:route.fulfill(path=Path(sys.argv[1]),content_type="text/html"))
    t.goto("http://127.0.0.1:8137/index.html#qa")
    t.wait_for_function('!!window.qa')
    result=t.evaluate("""()=>{
       const levels=[];
       qa.fire('settings');
       document.querySelector('[data-act="tab:Графика"]').click();
       for(const id of [1,3,4,5,0,6]){
          document.querySelector('[data-act="quality:'+id+'"]').click();
          const el=document.querySelector('[data-act="quality:'+id+'"]');
          levels.push([id,qa.p.perf,el.scrollWidth-el.clientWidth]);
       }
       qa.fire('back');
       return {title:document.title,online:navigator.onLine,level:qa.p.perf,levels,plan:qa.view.plan,saved:JSON.parse(localStorage['drive2-v1']).perf,mode:qa.state.mode};
    }""")
    print(result,errors,flush=True)
    assert not errors and all(i==j for i,j,_ in result['levels']) and not result['online']
    assert result['plan']['shadow']==4096 and result['plan']['aa']==4 and result['saved']==6
    br.close()
