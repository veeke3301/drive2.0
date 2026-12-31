"""python web/tests/tree-check.py site
Use shipped generators and Three.js math in a local in-memory page. No GPU timing."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,sys
script="""window.checkTrees=()=>{
  const results=[],mat=K(0xffffff),leaf=K(0xff0000),rng=ct(777);
  function check(cond,msg){if(!cond)throw Error(msg)}
  let parts=[];
  for(let f=0;f<3;f++){
    const tree=crownVolume(p8(ct(432+f*899),f,mat,leaf,true),mat,f);
    for(const obj of tree.children)parts.push(obj.geometry);
  }
  for(const seed of [313,677]){
    const pine=Iw(seed);H5(pine,3);parts.push(pine);
  }
  let before=0,after=0,compared=0,submitted=0,whole=0,disposals=0;
  const cameras=[new Wn(65,2,.022,420),new Wn(42,3,.02,136),new R0().shadow.camera];
  for(const geo of parts){
    const attrs={...geo.attributes},far=Z2.get(geo),lod=far.index.array;
    before+=attrs.position.count;
    indexTree(geo);
    after+=geo.attributes.position.count;
    for(const [name,old] of Object.entries(attrs)){
      const n=old.itemSize;
      for(const g of [geo,far]){
        const count=g===geo?old.count:lod.length;
        check(g.index.count===count,'index length');
        const a=g.attributes[name].array;
        for(let i=0;i<count;i++)for(let k=0;k<n;k++){
          check(Object.is(a[g.index.array[i]*n+k],old.array[(g===geo?i:lod[i])*n+k]),name);
          compared++;
        }
      }
    }
    const group=new wn(),items=[];
    for(let i=0;i<24;i++)items.push([_n((rng()-.5)*46,0,-rng()*48,rng()*6,.7+rng()*.72),new Le(rng(),rng(),rng())]);
    const mesh=ui(group,geo,leaf,items);
    boundBatch(mesh);check(mesh.treeViews,'expected batch');
    group.position.z=21;group.updateMatrixWorld();
    const frustum=new Uo(),vp=new at(),box=new bs(),m=new at();
    for(let frame=0;frame<120;frame++){
      mesh.geometry=frame%2?far:geo;
      for(const cam of cameras){
        cam.position.set(1,2,0);cam.rotation.y=frame*Math.PI/60;
        cam.updateMatrixWorld();
        frustum.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
        if(!frustum.intersectsObject(mesh))continue;
        const view=visibleTrees(mesh,frustum,cam);
        whole+=mesh.count;submitted+=view?.count||0;
        let j=0;
        for(let i=0;i<mesh.count;i++){
          mesh.getMatrixAt(i,m);
          box.copy(geo.boundingBox).applyMatrix4(m).expandByScalar(.85).applyMatrix4(mesh.matrixWorld);
          if(!frustum.intersectsBox(box))continue;
          check(view && view.geometry===mesh.geometry,'missing LOD');
          for(const [attr,n] of [['instanceMatrix',16],['instanceColor',3]])
            for(let k=0;k<n;k++)check(view[attr].array[j*n+k]===mesh[attr].array[i*n+k],attr);
          j++;
        }
        check(j===(view?.count||0),'count');
      }
    }
    mesh.instanceMatrix.needsUpdate=true;
    check(visibleTrees(mesh,frustum,cameras[0])===mesh,'impact fallback');
    const slots=mesh.treeViews.views.size;
    check(slots>0&&slots<=3,'view count');
    let freed=0;
    for(const v of mesh.treeViews.views.values())v.addEventListener('dispose',()=>freed++);
    mesh.dispose();check(freed===slots&&!mesh.treeViews.views.size,'dispose');disposals+=freed;
  }
  check(after<before && submitted<whole,'no reduction');
  return {before,after,compared,submitted,whole,disposals};
};"""
html=(Path(sys.argv[1])/'index.html').read_text().replace('KC().catch(QS);',script)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
    page=browser.new_page()
    page.on('pageerror',lambda e: print(str(e)[:250]))
    page.context.set_offline(True)
    page.route('http://127.0.0.1:8137/*',lambda route:route.fulfill(body=html,content_type='text/html'))
    page.goto('http://127.0.0.1:8137/test')
    print(json.dumps(page.evaluate('checkTrees()')))
    browser.close()
