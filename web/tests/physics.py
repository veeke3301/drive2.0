"""Reproducible browser runs using the built game, without GPU rendering or live services.
Usage: python web/tests/physics.py site results.json [mode ...]"""
from pathlib import Path
import json, sys
from playwright.sync_api import sync_playwright

script="""window.runCar=({mode,model,kmh,route='strip',wet=0,steps,options={},trace=false})=>{
 jo(true,0,false,route==='strip'); desert=route==='desert';
 Object.assign(ve,{aidMode:2,legacyAids:true,physicsMode:mode,x5:model===3,volvex:model===2,chaser:model===1,magic:false,esp:false,
  assist:0,easyDrift:false,classicDrift:false,cornerHelp:false,abs:false,tourHandling:false,
  weave:0,traffic:false,police:false,desertDensity:0,boost:1,manual:false},options);
 const world={tiles:new Map()},c=de=new Ja(200),p=Ri.pad(false);
 const start=desert?1.85:0;
 Object.assign(c,{x:start,yaw:0,u:kmh/3.6,v:0,gear:kmh<38?1:kmh<80?2:kmh<115?3:kmh<160?4:model===2?6:5,
                  x5:ve.x5,chaser:ve.chaser,volvex:ve.volvex,park:false});
 c.omega.fill(c.u/(c.x5?.37:Ws));Lo(c);
 let yaw=0,slip=0,steer=0,roll=0,side=0,off=0,driftTicks=0,ticks=0,lines=[],peakYawRate=0;
 const deg=180/Math.PI;
 for(const [count,direction,gas=0,brake=0,hand=false] of steps){
   Object.assign(p,{steer:direction,gas,brake,hand,wheel:false,clutch:false});
   for(let j=0;j<count;j++){
     c.step(Ts,p,ve,wet,world);ticks++;
     if(!Number.isFinite(c.x+c.s+c.u+c.v+c.w+c.pitch+c.roll+c.steer+c.omega.reduce((a,b)=>a+b)))
       throw Error('nonfinite '+[model,mode,kmh,ticks]);
     yaw=Math.max(yaw,Math.abs(c.yaw)*deg); slip=Math.max(slip,Math.abs(c.slip)*deg);
     if(Math.abs(c.slip)*deg>=10&&Math.abs(c.slip)*deg<55&&c.u>5)driftTicks++;
     steer=Math.max(steer,Math.abs(c.steer)*deg);roll=Math.max(roll,Math.abs(c.roll)*deg);
     side=Math.max(side,Math.abs(c.ay)); off=Math.max(off,Math.abs(c.x));peakYawRate=Math.max(peakYawRate,Math.abs(c.w)*deg);
     if(trace&&ticks%12===0)lines.push([ticks/120,c.s,c.x,c.u*3.6,c.steer*deg,c.yaw*deg,c.slip*deg,c.w*deg,c.ay,c.omega[2]*Ws,c.brake]);
     if(kmh>0&&brake&&Math.hypot(c.u,c.v)<.14)break;
   }
 }
 return JSON.parse(JSON.stringify({m:c.meters,longitudinal:c.u,x:c.x-start,vx:c.u*Math.sin(c.yaw)+c.v*Math.cos(c.yaw),v:Math.hypot(c.u,c.v)*3.6,
   sec:ticks/120,steer,slip,yaw,roll,peakYawRate,side,off,drift:driftTicks/120,endYaw:c.yaw*deg,endSlip:c.slip*deg,
   endRate:c.w*deg,damage:c.damage,lines},(_,x)=>typeof x==='number'?+x.toFixed(4):x));
};"""
def runs():
    for kmh in [60,150,200,250]:
        yield f'tap{kmh}',dict(kmh=kmh,steps=[[12,1],[144,0]])
    for wet in [0,1]:
        for abs_on in [False,True]:
            yield f'brake{wet}{int(abs_on)}',dict(kmh=100,wet=wet,options=dict(abs=abs_on),steps=[[900,0,0,1]])
        for kmh in [150,200,250]:
            hold=86
            yield f'lane{wet}_{kmh}',dict(route='desert',kmh=kmh,wet=wet,steps=[[hold,-1,.4],[hold,1,.4],[150,0,.4]])
    yield 'turn',dict(kmh=60,steps=[[120,1,.18],[60,0,.18]])
    yield 'slide',dict(kmh=65,steps=[[48,1,.4],[24,1,0,0,True],[44,-1,.55],[55,0,.25]])
    yield 'launch',dict(kmh=0,steps=[[1200,0,1]])

    yield 'handbrake',dict(kmh=65,steps=[[48,1,.4],[39,1,0,0,True],[50,-1,.6],[60,0,.2]])
    yield 'switch',dict(kmh=65,trace=True,steps=[[48,1,.4],[39,1,0,0,True],[130,-1,.65],
        [36,-1,0,0,True],[58,1,.58],[75,0,.2]])
    for profile in [0,1]:
        for kmh in [150,200,250]:
            yield f'pass{profile}_{kmh}',dict(route='desert',kmh=kmh,options=dict(weave=profile),
                steps=[[86,-1,.4],[86,1,.4],[132,0,.4],[86,1,.4],[86,-1,.4],[150,0,.4]])
    for boost in [2,3]:
        yield f'boost{boost}',dict(kmh=0,steps=[[1200,0,1]],options=dict(boost=boost))
    yield 'reverse',dict(kmh=0,steps=[[200,0,0,1]])
    yield 'power',dict(kmh=65,steps=[[48,1,.4],[24,1,0,0,True],[44,-1,1],[55,0,.25]])

def check(group,mode,model):
    if mode==4:
        return
    for name,r in group.items():
        key=(mode,model,name,r)
        assert not r['damage'],key
        if name.startswith('brake'):
            assert 31<r['m']<58 and r['v']<.51,key
        if name.startswith('lane'):
            assert r['off']<2.9 and abs(r['vx'])<.65 and r['slip']<5,key
            if name.startswith('lane0'):
                assert -4.5<r['x']<-2.9,key
        if name.startswith('pass'):
            assert r['off']<2.95 and abs(r['x'])<1.4 and abs(r['vx'])<.45,key
        if name=='turn':
            assert 18<r['yaw']<35 and abs(r['endSlip'])<1 and r['roll']>.8,key
        if name=='slide':
            assert r['slip']<20 and abs(r['endSlip'])<4,key
        if name=='handbrake' and mode==3:
            assert 14<r['slip']<32 and abs(r['endSlip'])<3,key
        if name=='switch' and mode==3:
            angles=[row[6] for row in r['lines']]
            assert min(angles)<-15 and max(angles)>15 and abs(r['endSlip'])<3 and r['off']<9,key
        if name=='reverse':
            assert r['v']>3 and r['longitudinal']<0,key
    assert group['launch']['v']<group['boost2']['v']<group['boost3']['v']
    assert group['brake11']['m']>group['brake01']['m']
    assert group['tap200']['steer']<group['tap60']['steer']

def browser(pw,path):
    html=(Path(path)/'index.html').read_text()
    assert html.count('KC().catch(QS);')==1
    html=html.replace('KC().catch(QS);',script)
    b=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=b.new_page()
    p.on('pageerror',lambda e:print(str(e)[:250]))
    p.context.set_offline(True)
    p.route('http://127.0.0.1:8137/*',lambda r:r.fulfill(body=html,content_type='text/html'))
    p.goto('http://127.0.0.1:8137/test')
    return b,p

if __name__=='__main__':
    with sync_playwright() as pw:
        b,p=browser(pw,sys.argv[1])
        out={}
        for mode in (list(map(int,sys.argv[3:])) or range(5)):
            for model in range(4):
                key=f'{mode}-{model}'
                group=out[key]={name:p.evaluate('runCar',dict(mode=mode,model=model,**args)) for name,args in runs()}
                print(key,'stop',*[round(group['brake'+n]['m'],1) for n in ('00','01','10','11')],
                    'lanes',*[(round(r['x'],1),round(r['vx'],2)) for n,r in group.items() if n.startswith('lane0')],
                    'turn',round(group['turn']['yaw'],1),'slide',round(group['slide']['slip'],1),
                    'launch',round(group['launch']['v'],1))
        Path(sys.argv[2]).write_text(json.dumps(out,indent=1))
        b.close()
        for key,group in out.items():
            check(group,*map(int,key.split('-')))
        print(sum(map(len,out.values())),'runs OK')
