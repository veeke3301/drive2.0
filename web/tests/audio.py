"""Render deterministic game audio in Chromium. Usage: audio.py site out [e34 chaser sti x5 scene replay native live lap-e34 ...]"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys,base64,json,wave
site,out=map(Path,sys.argv[1:3])
out.mkdir(exist_ok=True,parents=True)
script=Path(__file__).with_suffix('.js').read_text()
html=(site/'index.html').read_text().replace('KC().catch(QS);',script).replace('const state = {ready:false, busy:false, gate, preview};','''const state = {ready:false, busy:false, gate, preview};
  window.testAssets=async()=>{const {signal}=new AbortController(), data=await unpack("sound",signal,()=>{});
    for(const [key,,mime] of packs.sound.entries)if(mime)data[key]=URL.createObjectURL(new Blob([data[key]],{type:mime}));
    ({Bd,v4,y4,M4,T4,x4,Zx}=data);
    if(typeof testLoadBanks==="function")await testLoadBanks(data,unpack,signal,packs);
  };''')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--autoplay-policy=no-user-gesture-required'])
 page=b.new_page(service_workers='block')
 page.on('pageerror',lambda e: print('ERROR',e))
 page.on('console',lambda m:print(m.type,m.text[:180]) if m.type in ('warning','error') else None)
 root='http://127.0.0.1:8137/'
 def serve(r):
    url=r.request.url
    if url==root:r.fulfill(body=html,content_type='text/html')
    elif url.startswith(root+'packs/'):r.fulfill(path=site/url[len(root):])
    else:r.abort()
 page.route('**/*',serve);page.goto(root)
 page.evaluate('testAssets()')
 for k in (sys.argv[3:] or ['e34','chaser','sti','x5']):
    result=page.evaluate("""k=>{
        const cases={live:testLive,replay:testReplay,native:testNative,scene:testScene};
        if(k.startsWith('lap-'))return testLap(k.slice(4));
        return cases[k]?cases[k]():testDrive(k);
    }""",k)
    print(k,json.dumps(result)[:780],flush=True)
    (out/(k+'.json')).write_text(json.dumps(result,indent=2))
    if result.get('seconds'):
     with wave.open(str(out/(k+'.wav')),'wb') as w:
      w.setparams((2,2,48000,0,'NONE',''))
      for i in range(result['seconds']):w.writeframes(base64.b64decode(page.evaluate('i=>testChunk(i)',i)))
 b.close()
