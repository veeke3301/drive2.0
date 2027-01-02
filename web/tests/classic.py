"""Wheel response, road independence and backup. python web/tests/classic.py site [site98]"""
from pathlib import Path
import sys
import physics

physics.script=Path(__file__).with_name('assist-runs.js').read_text()
classic=dict(legacyAids=True,classicDrift=True,easyDrift=True,cornerHelp=True)
start=[[44,1,.4],[30,1,0,0,True]]
slide=start+[[170,1,.72],[180,0]]
switch=[[48,1,.35],[28,1,0,0,True],[128,-1,.62],[30,-1,0,0,True],[110,-1,.65],[180,0]]

def run(steps,model=1,kmh=80,backup=False,**args):
    return page.evaluate('exercise',dict(model=model,kmh=kmh,steps=steps,trace=1,
          options=dict(classic,original060=backup),**args))

def peak_accel(result):
    # Second difference of the road wheel angle, in degrees per second squared.
    angles=[row[4] for row in result['lines']]
    return max(abs(a-2*b+c)*120**2 for a,b,c in zip(angles,angles[1:],angles[2:]))

def reference():
    return [run(cmd,m,k,backup=True)['lines'] for m in range(4)
            for k in (65,80,120) for cmd in (slide,switch)]

with physics.sync_playwright() as pw:
    browser,page=physics.browser(pw,sys.argv[1])
    for m in range(4):
        old=run(switch,m,backup=True)
        fresh=run(switch,m)
        print(m,'peak steering acceleration',round(peak_accel(old)),round(peak_accel(fresh)))
        assert peak_accel(fresh)<peak_accel(old)
        assert abs(fresh['beta'])<2 and fresh['slideLeft']<0<fresh['slideRight']
        # Translate the entry while all wheels stay on the same asphalt.
        # Further into the turn one car would encounter shoulder drag first.
        entry=start+[[100,1,.72]]
        near=run(entry,m)
        moved=run(entry,m,offset=2)
        assert max(near['off'],moved['off'])<9
        assert [x[2:] for x in near['lines']]==[x[2:] for x in moved['lines']]
        assert abs(moved['x']-near['x']-2)<.001
    gas=[run(start+[[180,1,g],[200,0]])['slip'] for g in (.45,.72,1)]
    steer=[run(start+[[180,s,.72],[200,0]],wheel=True)['slip'] for s in (0,.45,1)]
    print('Chaser 80 km/h peak slip by pedal',gas,'and steering',steer)
    assert gas[0]<gas[1]<gas[2] and steer[0]<steer[1]<steer[2]
    for model in range(4):
        for direction in (-1,1):
            for speed in (100,120,150):
                result=run([[72,direction,0,0,True],[570,0]],model,speed,True,route="strip")
                assert result['started'] and abs(result['end']-360*direction)<18 and not result['damage'], (model,speed,result['end'])
            assert not run([[42,direction,0,0,True],[100,0]],model,120,True)['started']
            assert not run([[72,direction,0,0,True],[100,0]],model,80,True)['started']
    print("24 original 360 runs and 16 rejected gestures OK")
    if len(sys.argv)>2:
        reserve=reference()
        browser.close()
        browser,page=physics.browser(pw,sys.argv[2])
        assert reserve==reference()
        print(len(reserve),'unchanged backup runs')
    browser.close()

# A straight pad cannot detect missing automatic entry. Drive real bends
# without any steering, and compare the same start with corner help off.
with physics.sync_playwright() as pw:
    browser,page=physics.browser(pw,sys.argv[1])
    def bends(model,cruise,enabled=True):
        return page.evaluate('exercise',dict(model=model,route='forest',kmh=65,start=200,
            steps=[[9000 if enabled else 720,0,0 if cruise else 1]],cruise=cruise,
            options=dict(classic,cruiseKmh=65,cornerHelp=enabled)))
    assert bends(1,True,False)['off']>5
    for model in range(4):
        for cruise in (False,True):
            r=bends(model,cruise)
            print(model,'cruise',cruise,'max offset',r['off'],'distance',r['m'])
            assert r['off']<3 and r['m']>1000 and not r['damage'] and r['turn']>5
    browser.close()
