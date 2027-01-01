"""Two clients, in-game Wi-Fi mode and a loopback relay. Usage: desert-room.py Drive86.html frames [--police | --city | --network]"""
import base64, json, sys, threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright

city='--city' in sys.argv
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
            if op=='world' and packet.get('city'):
                assert len(packet['city'])%7==0 and len(packet['city'])<=112
                counts['city']=counts.get('city',0)+1
            if op=='world' and packet.get('road'):
                assert len(packet['road'])%6==0 and len(packet['road'])<=240
                counts['road']=counts.get('road',0)+1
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
        window.requestAnimationFrame=f=>{if(f.name==='KS'&&window.qa){window.frameTest=f;return 0}return raf(f)};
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
          Object.assign(qa.p,{weather:1,desertDensity:1,day:1,chase:true,realism:true});
          qa.fire("online");
        }""")
        print('Ready',flush=True)
    a.evaluate("route=>{document.querySelector('#nickname').value='WellsA';document.querySelector('#roomMap').value=route;document.querySelector('#roomMap').dispatchEvent(new Event('change'));document.querySelector('#desertRoomDensity').value='2';qa.fire('create')}",'dimitrov' if city else 'desert')
    a.wait_for_function('qa.room?.connected',timeout=25000)
    code=a.evaluate('qa.room.code')
    b.evaluate("code=>{document.querySelector('#nickname').value='WellsB';document.querySelector('#joinCode').value=code;qa.fire('join')}",code)
    for i,tab in enumerate((a,b)):
        tab.wait_for_function('qa.room?.connected && qa.room.players.size===2',timeout=26000)
        tab.evaluate("""([i,city])=>{
          qa.fire('crew');
          const q=qa,v=q.view,c=q.car;
          if(q.room.stage.map!==(city?'dimitrov':'desert')||q.room.stage.density!==2||(city?c.x>-600:c.x!==14+i*6)) throw Error(JSON.stringify([q.room.stage,c.x]));
          c.park=false;q.room.teleport();
          const p=q.input.pad(false);
          Object.assign(p,{gas:.84,brake:0,steer:0,hand:false});
          v.weather.time=5;
          window.runPart=()=>{
            q.room.update();
            for(let k=0;k<48;k++){
              c.step(1/120,p,q.p,0,v.world);
              q.room.physics(c,1/120);
              if(k%4===0)v.tracks.update(1/30,c,Math.floor(c.s/240)*240,0,true,0,1);
            }
          };
        }""",[i,city])
    if '--network' in sys.argv:
        # Keep the real game timers. Only perturb snapshot delivery, as on
        # WebRTC. The loopback server above still forwards control messages.
        for tab in (a,b):
            tab.evaluate("""()=>{
              const r=qa.room;
              const receive=r.receive.bind(r);let k=0;
              r.receive=(from,p)=>{
                if(!['world','frame'].includes(p.op))return receive(from,p);
                k++;
                if(k%11)setTimeout(()=>receive(from,p),[125,36,47,78,10][k%5]);
              };
              window.startS=qa.car.s;window.t0=performance.now();
              window.followTest=setInterval(()=>{
                let elapsed=(performance.now()-t0)/1000;
                qa.car.s=startS+elapsed*45;
                qa.car.u=45;r.update();
              },16);
            }""")
        a.wait_for_timeout(2200)
        for tab in (a,b):
            stats=tab.evaluate("""()=>{
              clearInterval(followTest);const p=qa.room.peers[0];
              return [p.samples.length,p.delay,p.visual.u,p.frame.s-p.visual.s,p.visual.axles.length]
            }""")
            print('lag and losses',stats,flush=True)
            assert 5<=stats[0]<=22 and .092<=stats[1]<=.225 and stats[2]>40 and stats[4]==10
        for i,tab in enumerate((a,b)):
            tab.evaluate("""i=>{
              const c=qa.car;
              c.x=14+i*6;c.s=0;c.u=c.v=0;c.yaw=0;
              qa.room.teleport();
            }""",i)
        a.wait_for_timeout(600)
        a.evaluate("qa.fire('crew');qa.fire('carContact');qa.fire('nameTags')")
        assert a.evaluate("qa.room.hideNames && !qa.room.contact")
        b.wait_for_function('qa.room.contact===false')
        a.evaluate("qa.room.command('tow',1)")
        b.wait_for_function('qa.room.request?.ids[1]===1')
        b.evaluate("qa.room.command('tow',0)")
        a.wait_for_function('qa.room.rope?.ids[1]===1')
        a.evaluate("qa.fire('carContact');qa.fire('crew')")
        b.wait_for_function('qa.room.contact===true')
        b.evaluate("window.original=qa.car; window.seat=qa.room.me.seat")
        clients[code,'guest'].close(code=1001,reason='test')
        b.wait_for_function("qa.room?.recovering")
        b.wait_for_function("qa.room?.connected&&!qa.room.recovering",timeout=12000)
        assert b.evaluate("qa.car===original&&seat===qa.room.me.seat&&qa.room.players.size===2")
        assert a.evaluate("qa.room.players.size===2")
        b.evaluate("""()=>{
          qa.car.panels[0]=.6;qa.car.brokenParts=1;qa.controls.fogLights=true;
          qa.car.spring[0]=.032;
        }""")
        a.wait_for_function('qa.room.players.get(1)?.frame?.dents?.[0]===1')
        a.wait_for_timeout(500)
        # Exercise the actual remote mesh builder and repair, without GPU
        # readback blocking the test timers on software renderers.
        a.evaluate("""()=>{
          const r=qa.room,v=qa.view;
          window.checkMesh=()=>{
            r.update();
            const render=v.renderer.render;
            try{
              v.renderer.render=()=>{};
              v.update(1/30,qa.car,qa.controls,qa.input.pad(false),'drive',false,null,1);
            }finally{v.renderer.render=render}
            return r.peers[0].visual;
          };
          const f=checkMesh();
          if(f.dents[0]!==1||!f.fog||f.axles[0]!==32)throw Error('Chassis');
        }""")
        b.evaluate("qa.car.panels.fill(0);qa.car.brokenParts=0")
        a.wait_for_function('!qa.room.players.get(1).frame.dents')
        a.wait_for_timeout(400)
        assert a.evaluate("!checkMesh().dents")
        assert not errors,errors
        print("Network OK",counts)
        browser.close()
        server.shutdown()
        sys.exit(0)
    print('Driving',flush=True)
    for _ in range(7):
        for tab in (a,b):tab.evaluate('runPart()')
        a.wait_for_timeout(100)
    for tab in (a,b):tab.evaluate('qa.car.u=qa.car.v=0')
    a.wait_for_timeout(450)
    if '--police' in sys.argv:
        print("Checking patrol sync",flush=True)
        for tab in (a,b):
            assert tab.evaluate('qa.room.stage.police'),"police disabled"
            tab.evaluate("""()=>{qa.fire('crew');document.querySelector('[data-act=patrolRole]').getBoundingClientRect()}""")
        a.add_style_tag(content='#ui{display:block!important}')
        b.add_style_tag(content='#ui{display:block!important}')
        for tab in (a,b):tab.evaluate('window.frameTest(performance.now()+100)')
        assert not b.locator('.wantedStars').count()
        for level in (5,2,0):
            a.locator(f'[data-act="stars:1:{level}"]').tap(timeout=15000)
            b.wait_for_function(f'qa.room.me.warrant?.level==={level}',timeout=5000)
            assert not a.evaluate("qa.room.me.warrant?.level")
        b.evaluate("qa.fire('stars:0:5')")
        assert not a.evaluate("qa.room.me.warrant?.level")
        print('Host-only wanted levels OK',flush=True)
        b.locator('[data-act=patrolRole]').tap(timeout=14000)
        for tab in (a,b):
            tab.wait_for_function("qa.room.players.get(1).officer",timeout=5500)
            tab.evaluate("qa.fire('resume')")
        def pose(tab,s,u):
            tab.evaluate("""([s,u])=>{
              const c=qa.car;c.reset(s);c.x=1.85;c.yaw=0;c.u=u;c.omega.fill(u/.316);c.park=false;c.gear=3;
              qa.room.teleport()
            }""",[s,u])
        pose(a,475,14)
        pose(b,463,14)
        def physics(tab):
            return tab.evaluate("""()=>{
              const q=qa,r=q.room,c=q.car,v=q.view,p=q.input.pad(false);
              r.update(); c.step(1/120,p,q.p,0,v.world);
              return [c.police,c.patrols.map(n=>[n.id,n.flashing,n.s])]
            }""")
        b.evaluate("window.frameTest(performance.now()+100)")
        b.locator('button.dispatchSiren').tap(timeout=20000)
        for tab in (a,b):
            tab.wait_for_function('qa.room.players.get(1).siren && qa.room.players.get(0).warrant?.level>0',timeout=6500)
        a.wait_for_timeout(400)
        local,remote=physics(a),physics(b)
        print("Chase",local,remote,flush=True)
        assert local[0]['cause']=='Требование полиции' and remote[0]['officer'] and remote[0]['siren']
        assert remote[0]['target']=='WellsA' and remote[0]['targetLevel']>0
        # A recipient's visibility window excludes distant, idle patrols.
        flashing=lambda data:{x[0] for x in data[1] if x[0] and x[1]}
        assert flashing(local) and flashing(local)==flashing(remote)
        a.evaluate("qa.room.command('patrolRole',true)")
        assert not a.evaluate("!!qa.room.me.officer")
        pose(a,485,0)
        pose(b,477,0)
        for tab in (a,b):
            tab.wait_for_function('qa.room.players.get(0).warrant?.caught>0',timeout=7500)
        print("Arrest",physics(a)[0],flush=True)
        assert a.evaluate("qa.car.u===0")
        for tab in (a,b):tab.evaluate("qa.room.command('ready')")
        for tab in (a,b):
            tab.wait_for_function('qa.room.drivingRace',timeout=5500)
            tab.evaluate("qa.car.step(1/120,qa.input.pad(false),qa.p,0,qa.view.world)")
            assert tab.evaluate("!qa.car.police&&!qa.car.patrols")
        assert not errors,errors
        print("Police room OK",counts,flush=True)
        browser.close()
        server.shutdown()
        sys.exit(0)
    # Both cars have stopped. Keep software-rendered captures from timing out
    # the room while reading back the two canvases one at a time.
    assert counts.get('world',0)>1 and counts.get('city' if city else 'road',0)>1
    print('Network packets',counts,flush=True)
    for tab in (a,b):
        tab.evaluate('()=>{const t=performance.now();performance.now=()=>t;qa.room.update();qa.car.clock=5}')
    for i,tab in enumerate((a,b)):
        shot=tab.evaluate("""()=>{
          const q=qa,v=q.view,c=q.car,r=q.room;
          r.update();
          const m=r.peers[0].visual,behind=c.yaw;
          const photo={walk:true,x:(m.x+c.x)/2-Math.sin(behind)*8,s:(m.s+c.s)/2-Math.cos(behind)*8,
            y:c.h+2.5,pitch:-.42,yaw:-behind,fov:57};
          v.update(1/30,c,q.controls,q.input.pad(false),'photo',false,photo,1);
          const marks=v.tracks.prints, friend=v.friends.models[0];
          return {mode:q.state.mode,traffic:v.desertPool.map(row=>row.filter(m=>m.root.visible).length),stage:r.stage,peers:r.peers.length,
            local:[c.x,c.s],other:[m.x,m.s],seen:friend.root.visible,remoteTrails:!!friend.trailRoot?.visible,
            segments:marks.pages.reduce((n,page)=>n+page.count,0),gl:v.renderer.getContext().getError(),
            image:v.renderer.domElement.toDataURL().split(',')[1]};
        }""")
        (out/f'room-{i}.png').write_bytes(base64.b64decode(shot.pop('image')))
        print(shot,errors,flush=True)
        assert not errors and shot['mode']=='drive' and shot['seen'] and shot['peers']==1
        assert sum(shot['traffic'])>=(1 if city else 4) and not shot['gl'] and not shot['remoteTrails']
        assert (shot['other'][1]<-300 if city else shot['other'][1]>6) and abs(shot['local'][0]-shot['other'][0])>4
    for tab in (b,a):tab.evaluate("qa.fire('home')")
    a.wait_for_timeout(200)
    browser.close()
    server.shutdown()
