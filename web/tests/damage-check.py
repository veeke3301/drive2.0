"""Measure longitudinal strain on the actual three painted GLBs in a local browser.
Usage: python3 web/tests/damage-check.py site. No cloud services or WebGL required.
"""
import sys,json
from pathlib import Path
from playwright.sync_api import sync_playwright
assets=Path(__file__).resolve().parents[1]/'assets'
html=(Path(sys.argv[1])/'index.html').read_text()
# Instrument just before/after projection, preserving the real impact and solving code.
html=html.replace('solve(displaced,paint||glass);','measure(rest,displaced,g,0);solve(displaced,paint||glass);measure(rest,displaced,g,1);')
script="""let stats;
function measure(rest,posed,g,j){
  const indices=g.index.array;
  for(let k=0;k<indices.length;k++){
    const a=indices[k]*3,b=indices[k%3===2?k-2:k+1]*3;
    const dist=x=>Math.hypot(x[a]-x[b],x[a+1]-x[b+1],x[a+2]-x[b+2]);
    const d=dist(rest);
    if(d<.003)continue;
    const extension=dist(posed)/d-1;
    if(!Number.isFinite(extension))throw Error("Nonfinite");
    const s=stats[j];s.edges++;
    s.excess+=Math.max(0,extension-.06);
    if(extension>.1)s.over++;
    s.peak=Math.max(s.peak,extension);
  }
}
window.testPanels=async()=>{
  jo(true,0);desert=true;
  const result={};
  for(const [model,asset,material] of [['BMW','4abe3fb414843a','Red_paint_metallic'],['Chaser','Chaser','Meshesdoor1Mtl'],['Subaru','Subaru','mat_1']]){
    const raw=await fetch('/'+asset+'.glb'),car=new wn();
    const scene=await Tk(new Uint8Array(await raw.arrayBuffer()));
    const scale=2.73/(40.61-28.816);
    if(model==='Chaser'){
      // loadChaser reparents the meshes into its own frame, bypassing the
      // source scene's up-axis conversion.
      const meshes=[];scene.traverse(m=>{if(m.isMesh)meshes.push(m)});
      for(const m of meshes)scene.add(m);
      scene.rotation.x=Math.PI/2;scene.scale.set(scale,scale,-scale);scene.position.set(-36.21*scale,0,-34.713*scale);
    }
    const root=be(car);root.add(scene);
    if(model==='Subaru')root.rotation.y=Math.PI;
    car.updateWorldMatrix(true,true);
    const panels=[];
    scene.traverse(m=>{
      if(!m.isMesh||m.material.name!==material)return;
      const panel=makePanel({car,body:{paint:m.material}},car,m);
      if(panel)panels.push(panel);
    });
    const driver=de=new Ja();
    Cf(driver,-.54,2.24,11.3,'wall');Cf(driver,-.86,.23,8.35,'player');
    for(let i=0;i<120;i++)flexPanels(driver,1/120);
    stats=[0,1].map(()=>({edges:0,over:0,peak:0,excess:0}));
    for(const panel of panels)panel.deform(driver.panels,0,[],driver.contacts);
    for(const panel of panels)panel.restore();
    result[model]=stats;
    ou(driver);
    if(driver.brokenParts||driver.shards||driver.panels.some(Boolean)||driver.plastic.some(Boolean))throw Error("repair");
  }
  return result;
}"""
html=html.replace('KC().catch(QS);',script)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
    page=browser.new_page()
    page.context.set_offline(True)
    def serve(r):
        name=r.request.url.rsplit('/',1)[1]
        if name in ['Chaser.glb','Subaru.glb','4abe3fb414843a.glb']:
            r.fulfill(body=(assets/name).read_bytes(),content_type='model/gltf-binary')
        else:r.fulfill(body=html,content_type='text/html')
    page.route('http://127.0.0.1:8137/*',serve)
    page.goto('http://127.0.0.1:8137/test')
    data=page.evaluate('testPanels()')
    print(json.dumps(data))
    for before,after in data.values():
        assert before['edges']>500 and after['over']<before['over']
        assert after['excess']<before['excess']*.55
    browser.close()
