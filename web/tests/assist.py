"""Run in Chromium. python web/tests/assist.py site results.json [unmodified-0.9.5-site] [--classic]"""
from pathlib import Path
import sys,json
import physics
physics.script=Path(__file__).with_name('assist-runs.js').read_text()
H=True
slide=[[44,1,.4],[30,1,0,0,H],[170,1,.72],[180,0]]
weave=[[86,-1,.4],[86,1,.4],[132,0,.4],[86,1,.4],[86,-1,.4],[150,0,.4]]
switch=[[48,1,.35],[28,1,0,0,H],[128,-1,.62],[30,-1,0,0,H],[110,-1,.65],[180,0]]
abort=[[66,1,0,0,H],[174,0],[24,0,0,1],[60,0]]
recover=abort+[[36,1,0,0,H],[384,0]]
stop=[[900,0,0,1]]
turn=[[120,1,.22],[120,0]]
spin=[[72,1,0,0,H],[570,0]]
manual=dict(easyDrift=False,classicDrift=False,magic=False,esp=False,abs=False,assist=0,weave=0)
classic="--classic" in sys.argv
if classic:sys.argv.remove("--classic")
updated=dict(legacyAids=True,classicDrift=True,easyDrift=True,original060=False,cornerHelp=True)
legacy=dict(updated,original060=True)
out={}
checks=[]
def verify(test,*details):
    if not test:checks.append((model,name,*details))
def suite():
    global name
    def run(label,kmh,steps,options=None,**args):
        global name
        name=label
        prefs=options or {}
        if classic and 'legacyAids' not in prefs:
            prefs=dict(updated,**prefs)
        r=g[label]=page.evaluate('exercise',dict(model=model,kmh=kmh,steps=steps,options=prefs,**args))
        verify(r['jerk']<5.5 or label.startswith('legacy'),'steer step',r['jerk'])
        return r
    for v in (20,30,40,60,90):
        r=run('cruise'+str(v),0,[[2400,0]],dict(cruiseKmh=v),route='strip',cruise=True)
        verify(abs(r['speed']-v)<.3 and r['cruise'],'speed',r['speed'])
    r=run('adjust',40,[[140,0],[1150,0,0,0,False,50],[1500,0,0,0,False,30]],cruise=True)
    verify(abs(r['speed']-30)<.5,'target',r['speed'])
    for k in (40,65,90,120,140):
        r=run('drift'+str(k),k,slide)
        verify(12<r['slip']<49 and abs(r['beta'])<3 and abs(r['rate'])<8,'drift',r['slip'],r['beta'],r['rate'])
    r=run('slow',40,[[32,1],[32,1,0,0,H],[220,1],[480,0]],cruise=True)
    verify(r['cruise'] and not r['started'] and r['slip']>10 and abs(r['speed']-40)<2,'slow drift',r['slip'],r['speed'])
    for label,opt in [('legacy',legacy),('previous',dict(legacyAids=True)),('sport',dict(aidMode=1)),('off',dict(aidMode=0))]:
        for case,k,cmd in [('brake',100,stop),('corner',60,turn),('drift',120,slide)]:
            run(label+'-'+case,k,cmd,opt)
    for case,k,cmd in [('brake',100,stop),('corner',60,turn),('drift',120,slide)]:
        run('manual-'+case,k,cmd,dict(manual,legacyAids=True))
        # The old airstrip standstill rule can erase transverse velocity
        # on a 90° slide. Require inertia here and exact parity elsewhere.
        off,old=g['off-'+case],g['manual-'+case]
        if case=='drift' and model in (0,1):
            verify(old['speed']==0 and off['speed']>20 and off['reverse']>.5,'lateral motion lost')
        else:
            verify(all(old[s]==off[s] for s in ('m','end','beta','rate','speed','slip','x')),'off differs')
        verify(off['cut']==off['esc']==off['correction']==0 and not off['started'],'off intervened')
    for profile in (0,1):
        run('manual-slide'+str(profile),90,slide[:2]+[[24,1,.72]],dict(manual,legacyAids=bool(profile),aidMode=2*profile))
    verify(all(g['manual-slide0'][s]==g['manual-slide1'][s] for s in ('m','end','beta','rate','speed','slip','x')),'manual slide changed')
    for k in (100,105,140,200,250):
        r=run('hold'+str(k),k,[[660,-1,0,0,H]],route='strip')
        verify(r['started'] and abs(r['end']+360)<15 and r['u']>0 and not r['hit'],'held gesture',r['end'],r['u'])
    for wet in (0,1):
        r=run('stop'+str(wet),100,stop,wet=wet,route='strip',cruise=True)
        verify(not r['cruise'] and r['speed']<.55 and 32<r['m']<70,'braking',r['m'])
    verify(g['stop1']['m']>g['stop0']['m'],'wet vs dry')
    run('corner',60,turn)
    r=run('transition',110,switch)
    verify(r['slideLeft']< -12 and r['slideRight']>12 and r['slip']<48 and abs(r['beta'])<3,'transition',r['slideLeft'],r['slideRight'],r['beta'])
    for k,start in [(150,200),(200,680),(250,660)]:
        r=run('traffic'+str(k),k,weave,dict(desertDensity=2,traffic=True),route='desert',start=start)
        verify(r['passed'] and not r['hit'] and r['off']<3.65,'passing',r['passed'],r['hit'],r['off'])
    for rt in ['strip','gravel','snow','soil']:
        r=run(rt,60,stop,route=rt,wet=1)
        verify(not r['hit'] and r['speed']<.55,'surface',r['hit'],r['speed'])
    verify(g['soil']['sink']>.01 and g['snow']['maxGrip']<.7,'surface setup')
    r=run('jump',70,[[60,0],[180,.7,.4,0,0,'jump'],[160,0]])
    verify(r['jump']>.2 and r['landing']>.5 and abs(r['beta'])<3,'landing')
    r=run('split',80,[[36,1,.5],[85,1,.75,0,0,'slick'],[95,-1,.16],[250,0,0,0,0,'restore']])
    verify(r['minGrip']<.42 and r['maxGrip']>1 and abs(r['beta'])<5,'grip',r['beta'])
    for mode in range(5):
        for k in [105,120,140]:
            for direction in (-1,1):
                r=run(f'rotation-{mode}-{k}-{direction}',k,[[72,direction,0,0,H],[570,0]],mode=mode,wheel=direction<0,route='strip')
                verify(r['started'] and abs(direction*r['end']-360)<21 and r['u']>0 and not r['hit'],'rotation',r['end'],r['u'],r['hit'])
    for k in (110,120,140):
        r=run('abort'+str(k),k,abort,route='strip')
        verify(r['u']< -10 and r['reverse']>.2,'no backward slide',r['u'],r['reverse'])
        r=run('exit'+str(k),k,recover,route='strip')
        verify(abs(r['end']-360)<20 and r['u']>0 and not r['hit'],'recovery',r['end'],r['u'])
    for label,k,cmd,opt in [('short',120,[[27,1,0,0,H],[260,0]],{}),('below',85,spin,{}),('off',120,spin,dict(aidMode=0)),
                         ('partial',120,[[75,.8,0,0,H],[320,0]],{})]:
        r=run(label,k,cmd,opt,wheel=label=='partial')
        verify(not r['started'],'unexpected spin')
    # Releasing both and tapping again must not act as a rotation shortcut.
    r=run('tap',120,[[11,1],[9,0],[11,1],[150,0]])
    verify(not r['started'],'double tap')
    r=run('brake-priority',120,[[78,1,0,0,H],[102,1,0,1,H],[220,0]])
    verify(r['started'] and abs(r['end'])<270,'brake did not interrupt',r['end'])
    r=run('wet360',120,spin,route='strip',wet=1)
    verify(r['started'] and abs(r['end']-360)<18 and not r['hit'],'wet strip',r['end'])
    if model==1:
        for key in ['adaPower','adaDrift','adaAngle','adaCounter','adaTraction','adaStability','adaSurface']:
            keySteps=slide
            a=run(key+'-low',75,keySteps,{key:12 if key=='adaAngle' else 0},mu=.72)
            b=run(key+'-high',75,keySteps,{key:42 if key=='adaAngle' else 1 if key=='adaSurface' else 100},mu=.72)
            verify(abs(a['x']-b['x'])>.001 or abs(a['end']-b['end'])>.01,'unchanged',key)
    log=['stop0','stop1','drift120','drift140','abort120','exit120']
    print(model,[(key,g[key][prop]) for key,prop in zip(log,['m','m','slip','slip','u','end'])],flush=True)

with physics.sync_playwright() as pw:
    browser,page=physics.browser(pw,sys.argv[1])
    for model in range(4):
        g=out[model]={}
        suite()
    browser.close()
    if len(sys.argv)>3:
        browser,page=physics.browser(pw,sys.argv[3])
        for model in range(4):
            for name,opt in [('previous',{}),('legacy',legacy),('manual',manual)]:
                for case,k,cmd in [('brake',100,stop),('corner',60,turn),('drift',120,slide)]:
                    a=page.evaluate('exercise',dict(model=model,kmh=k,steps=cmd,options=opt))
                    b=out[model][name+'-'+case]
                    verify(all(a[s]==b[s] for s in ('m','end','slip','rate','x','speed')),'0.9.5 regression',case)
        browser.close()
        print('36 reference runs')
Path(sys.argv[2]).write_text(json.dumps(out,indent=1))
print(sum(map(len,out.values())),'runs,',len(checks),'failures')
for failure in checks:print(failure)
assert not checks
