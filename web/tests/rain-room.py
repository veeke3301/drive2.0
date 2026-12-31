"""Two clients, in-game Wi-Fi mode and a loopback relay. Usage: rain-room.py Drive78.html frames"""
import base64, json, sys, threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright

game, out = map(Path, sys.argv[1:3])
out.mkdir(parents=True,exist_ok=True)
class Serve(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path=='/addresses':
            self.send_response(200)
            self.send_header('Content-Type','application/json')
            self.end_headers()
            self.wfile.write(b'[]')
            return
        if self.path!='/?wifi':
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header('Content-Type','text/html')
        self.send_header('Content-Length',str(game.stat().st_size))
        self.end_headers()
        with game.open('rb') as f:self.copyfile(f,self.wfile)

clients={}
counts={}
def relay(ws):
    params=parse_qs(urlparse(ws.url).query)
    code=params['code'][0]
    role='host' if params['host']==['1'] else 'guest'
    clients[code,role]=ws
    def forward(msg):
        data=json.loads(msg)
        target=clients.get((code,data.get('to')))
        if target:
            packet=data['data']
            op=packet.get('op')
            counts[op]=counts.get(op,0)+1
            target.send(json.dumps({'from':role,'data':packet}))
    ws.on_message(forward)
    ws.send('{"open":true}')
with ThreadingHTTPServer(('127.0.0.1',0),Serve) as server,sync_playwright() as pw:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium', args=[
        '--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage',
        '--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-gpu-compositing'])
    errors=[]
    def client():
        tab=browser.new_page(viewport={'width':760,'height':380},has_touch=True)
        tab.set_default_timeout(300000)
        tab.on('pageerror',lambda e: errors.append(str(e)))
        tab.on('console',lambda m: errors.append(m.text[:550]) if 'Shader Error' in m.text or 'GL_INVALID' in m.text else None)
        tab.route_web_socket('**/room?*',relay)
        tab.route('https://**/*',lambda r:r.abort())
        tab.add_init_script("""
        document.addEventListener('DOMContentLoaded',()=>{
          const s=document.createElement('style');s.textContent='body>*:not(canvas){display:none!important}';document.head.append(s);
        });
        const raf=requestAnimationFrame.bind(window);
        window.requestAnimationFrame=f=>f.name==='KS'&&window.qa?0:raf(f);
        """)
        tab.goto(f'http://127.0.0.1:{server.server_port}/?wifi#qa',wait_until='commit')
        return tab
    a,b=client(),client()
    for tab in (a,b):
        tab.wait_for_function('!!window.qa && qa.state.mode==="online"')
        tab.evaluate("""()=>{
          qa.fire("home");qa.fire("settings");
          document.querySelector('[data-act="tab:Графика"]').click();
          document.querySelector('[data-act="quality:3"]').click();qa.fire('back');
          Object.assign(qa.p,{weather:5,day:1,chase:true,realism:true});
          qa.fire("online");
        }""")
        print('Ready',flush=True)
    a.evaluate("()=>{document.querySelector('#nickname').value='RainA';qa.fire('create')}")
    a.wait_for_function('qa.room?.connected',timeout=25000)
    code=a.evaluate('qa.room.code')
    b.evaluate("code=>{document.querySelector('#nickname').value='RainB';document.querySelector('#joinCode').value=code;qa.fire('join')}",code)
    for i,tab in enumerate((a,b)):
        tab.wait_for_function('qa.room?.connected && qa.room.players.size===2',timeout=26000)
        tab.evaluate("""i=>{
          qa.fire('crew');
          const q=qa,v=q.view,c=q.car;
          c.reset(908);c.x-=i*3.55;c.park=false;q.room.teleport();
          const p=q.input.pad(false);
          Object.assign(p,{gas:.84,brake:0,steer:0,hand:false});
          v.weather.time=5;
          window.runPart=()=>{
            q.room.update();
            for(let k=0;k<48;k++){
              c.step(1/120,p,q.p,1,v.world);
              q.room.physics(c,1/120);
              if(k%4===0)v.tracks.update(1/30,c,Math.floor(c.s/240)*240,1,true,0,1);
            }
          };
        }""",i)
    print('Driving',flush=True)
    for _ in range(7):
        for tab in (a,b):tab.evaluate('runPart()')
        a.wait_for_timeout(100)
    for tab in (a,b):tab.evaluate('qa.car.u=qa.car.v=0')
    a.wait_for_timeout(450)
    # Both cars have stopped. Keep software-rendered captures from timing out
    # the room while reading back the two canvases one at a time.
    assert counts.get('world',0)>1
    for tab in (a,b):
        tab.evaluate('()=>{const t=performance.now();performance.now=()=>t;qa.room.update()}')
    for i,tab in enumerate((a,b)):
        shot=tab.evaluate("""()=>{
          const q=qa,v=q.view,c=q.car,r=q.room;
          r.update();
          const m=r.peers[0].visual,behind=c.yaw;
          const photo={walk:true,x:(m.x+c.x)/2-Math.sin(behind)*8,s:(m.s+c.s)/2-Math.cos(behind)*8,
            y:c.h+2.5,pitch:-.42,yaw:-behind,fov:57};
          v.update(1/30,c,q.controls,q.input.pad(false),'photo',false,photo,1);
          const marks=v.tracks.prints, friend=v.friends.models[0];
          return {mode:q.state.mode,wet:v.weather.wet,peers:r.peers.length,
            local:[c.x,c.s],other:[m.x,m.s],seen:friend.root.visible,remoteTrails:!!friend.trailRoot?.visible,
            segments:marks.pages.reduce((n,page)=>n+page.count,0),gl:v.renderer.getContext().getError(),
            image:v.renderer.domElement.toDataURL().split(',')[1]};
        }""")
        (out/f'room-{i}.png').write_bytes(base64.b64decode(shot.pop('image')))
        print(shot,errors,flush=True)
        assert not errors and shot['mode']=='drive' and shot['seen'] and shot['peers']==1
        assert shot['wet']>.9 and shot['segments']>60 and not shot['gl'] and not shot['remoteTrails']
        assert shot['other'][1]>913
    browser.close()
    server.shutdown()
