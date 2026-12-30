"""Two local Chromium clients. In-process loopback relay for the game's ?wifi protocol.
Requires playwright, chromium. Does not connect to production Firebase."""
import json,sys
from pathlib import Path
from urllib.parse import urlparse,parse_qs
from playwright.sync_api import sync_playwright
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
with sync_playwright() as p:
    port=8137
    browser=p.chromium.launch(executable_path='/usr/bin/chromium', args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--disable-background-timer-throttling'])
    errors=[]
    def intercept(route):
        u=urlparse(route.request.url)
        if u.hostname!='127.0.0.1':route.abort()
        elif u.path=='/addresses':route.fulfill(json=[])
        else:route.fulfill(path=Path(sys.argv[1]),content_type='text/html')
    def client():
        tab=browser.new_page(viewport={'width':700,'height':350},has_touch=True)
        tab.set_default_timeout(120000)
        tab.on('pageerror',lambda e: errors.append(str(e)))
        tab.route_web_socket('**/room?*',relay)
        tab.route('**/*',intercept)
        tab.add_init_script("""const raf=requestAnimationFrame.bind(window);
          window.requestAnimationFrame=f=>{if(f.name==='KS'&&window.qa){window.frameTest=f;return 0;}return raf(f)};""")
        tab.goto(f'http://127.0.0.1:{port}/?wifi#qa')
        tab.wait_for_function('!!window.qa && qa.state.mode==="online"')
        print("Ready",flush=True)
        return tab
    a=client()
    b=client()
    a.evaluate("()=>{document.querySelector('#nickname').value='TestA'; qa.fire('create')}")
    a.wait_for_timeout(1200)
    print("Room",a.evaluate("qa.state.mode"),len(clients),errors,flush=True)
    a.wait_for_function('qa.room?.connected',timeout=26000)
    code=a.evaluate('qa.room.code')
    b.evaluate("code=>{document.querySelector('#nickname').value='TestB';document.querySelector('#joinCode').value=code;qa.fire('join')}",code)
    for clientpage in (a,b):
        clientpage.wait_for_function('qa.room?.connected && qa.room.players.size===2',timeout=26000)
        print(clientpage.evaluate("()=>{qa.fire('crew');return [qa.state.mode,qa.room.players.size,qa.room.slot]}"),flush=True)
    b.wait_for_timeout(1600)
    print('Packets',counts,'Errors',errors,flush=True)
    assert counts.get('world',0)>1 and not errors
    assert a.evaluate("qa.room.connected&&qa.state.mode==='drive'") and b.evaluate("qa.room.connected&&qa.state.mode==='drive'")
    browser.close()

