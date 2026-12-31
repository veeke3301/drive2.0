"""python web/tests/forest-load.py Drive77c.html
Count triangles on identical live scene graphs with/without per-tree filtering.
This replaces the final draw call, so measures geometry only, not GPU speed.
"""
import json,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
    t=browser.new_page(viewport=dict(width=740,height=370),has_touch=True)
    t.context.set_offline(True)
    t.set_default_timeout(240000)
    t.route('http://127.0.0.1:8137/*',lambda route:route.fulfill(path=Path(sys.argv[1]),content_type='text/html'))
    t.add_init_script("""(()=>{
        let seed=1749; Math.random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
        const raf=requestAnimationFrame.bind(window);
        window.requestAnimationFrame=f=>{
           if(f.name==='KS'&&window.qa){window.frameTest=f;return 0}
           return raf(f);
        };
    })()""")
    t.goto('http://127.0.0.1:8137/game.html#qa')
    t.wait_for_function('!!window.qa && !!window.frameTest')
    data=t.evaluate("""()=>{
      const q=qa,v=q.view,r=v.renderer,click=s=>document.querySelector(s).click(),rows=[];
      let sum=0,calls=0;
      r.renderBufferDirect=(cam,scene,geo,material,obj,group)=>{
        if(!obj.isMesh)return;
        const range=geo.drawRange;
        const start=Math.max(range.start,group?.start??0);
        const end=Math.min((geo.index||geo.attributes.position).count,range.start+range.count,
          group?group.start+group.count:Infinity);
        if(end<=start)return;
        sum+=(end-start)*(obj.isInstancedMesh?obj.count:1)/3;calls++;
      };
      r.clear=()=>{};
      for(const level of [5,6]){
        if(q.state.mode!=='home')q.fire('home');
        click('[data-act=settings]');click('[data-act="tab:Графика"]');
        click('[data-act="quality:'+level+'"]');q.fire('back');
        Object.assign(q.p,{day:1,weather:1,chase:false,realism:true,volvex:true,chaser:false,mirrorRate:-1,resume:0});
        click('[data-pick="stage"]');click('.goDrive');
        const car=q.car,p=q.input.pad(false);
        v.update(.035,car,q.controls,p,'drive',false,null,1);
        for(const chase of [false,true]){
          q.p.chase=chase;
          const batches=[];
          v.scene.traverse(obj=>{if(obj.treeViews)batches.push([obj,obj.treeViews])});
          const row={level,chase,batches:batches.length};
          for(const enabled of [false,true]){
            for(const [obj,trees] of batches)obj.treeViews=enabled?trees:null;
            sum=calls=0;
            v.lastMirror=-10;
            v.update(0,car,q.controls,p,'drive',false,null,1);
            row[enabled?'filtered':'original']={triangles:Math.round(sum),calls};
          }
          if(!(row.filtered.triangles<row.original.triangles))throw Error(JSON.stringify(row));
          rows.push(row);
        }
        q.fire('pause');
      }
      return rows
    }""")
    print(json.dumps(data,indent=2))
    browser.close()
