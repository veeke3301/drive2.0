"""python3 web/tests/export-check.py site. Exercise the tape and export dialog offline."""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

script = """window.checkRide=()=>{
  const models=[];
  for(const [chaser,volvex,stage] of [[true,false,false],[false,false,false],[false,true,false],[false,false,true]]){
    jo(stage,3265,false,false,stage);
    const car=new Ja(),tape=new cd();
    Object.assign(car,{chaser,volvex});
    const v={weather:{time:1,wet:0,glass:{phase:0}},look:[0,0],world:{broken:new Map()}};
    // Deliberately change garage settings, including a forced stage car.
    const options={chaser:!chaser,volvex:!volvex};
    for(let n=0;n<486;n++){
      car.ada={preparing:n<2,spin:n>=478&&n<482?-1:0};
      tape.tick(car,{}, {},options,v,false);
    }
    car.chaser=!chaser;
    for(const read of [tape.reader(),tape.reader()]){
      for(const i of [0,239,240,242,0]){
        const b=read(i);
        if(b.car.spinView!==(i===0?1:i===239||i===240?2:0))throw Error("Lost turn phase at "+i);
        for(const target of [b.car,b.p]){
          if(target.chaser!==chaser||target.volvex!==(volvex||stage))
            throw Error("Lost vehicle at "+i);
        }
      }
    }
    models.push(tape.vehicle);
  }
  jo(false);
  return models;
};
window.testDialog=(size)=>{
  const t=document.createElement('dialog');
  t.className='rideModal';document.body.append(t);t.showModal();
  const view=rideMonitor(t,{length:3600,vehicle:{chaser:true}},size);
  const c=document.createElement('canvas'),ctx=c.getContext('2d');
  ctx.fillStyle='#2671b0';ctx.fillRect(0,0,c.width,c.height);
  view.preview(c,1799);view.progress(1800);
  const screen=t.querySelector('canvas'),p=t.querySelector('progress');
  const box=screen.getBoundingClientRect(),btn=t.querySelector('button').getBoundingClientRect();
  const ok=screen.getContext('2d').getImageData(1,1,1,1).data[2]===176 &&
    Math.max(screen.width,screen.height)<=640 && box.width>100 && box.height>60 &&
    p.value===1800 && t.querySelector('strong').innerText==='50%' &&
    t.querySelector('time').innerText==='00:29' && btn.bottom<=innerHeight &&
    t.scrollWidth<=t.clientWidth+1 && t.scrollHeight<=t.clientHeight+1;
  view.progress(3600);
  const finished=p.value===3600 && t.querySelector('strong').innerText==='100%';
  t.close();t.remove();return ok && finished;
};
window.cancelTest=async()=>{
  const exporter=new lg(null,null,{movieHeight:720,movieFormat:0});
  exporter.tape={length:300,vehicle:{chaser:true}};
  const original=vT;
  const wait=async selector=>{
    for(let n=0;n<40;n++){
      const elem=document.querySelector(selector);
      if(elem)return elem;
      await new Promise(resolve=>setTimeout(resolve,25));
    }
    throw Error("Did not reach "+selector);
  };
  let calls=0;
  try{
    // Simulate a pending encoder, verify abort, retry and close on the real dialog.
    vT=async(view,tape,size,signal)=>{
      calls++;
      if(signal.aborted)signal.throwIfAborted();
      return new Promise((_,reject)=>signal.addEventListener("abort",()=>reject(signal.reason)));
    };
    const pending=exporter.stop();
    (await wait(".rideMonitor button")).click();
    (await wait('.rideModal [data-next="720"]')).click();
    (await wait(".rideMonitor button")).click();
    (await wait('.rideModal [data-next="0"]')).click();
    await pending;
    return calls===2&&!exporter.busy&&!document.querySelector('.rideModal');
  }finally{vT=original}
};
"""
html=(Path(sys.argv[1])/'index.html').read_text().replace('KC().catch(QS);',script)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
    page=browser.new_page()
    page.context.set_offline(True)
    page.route('http://127.0.0.1:8137/*',lambda route:route.fulfill(body=html,content_type='text/html'))
    page.goto('http://127.0.0.1:8137/test')
    print(page.evaluate('checkRide()'))
    for w,h in [(1080,675),(740,360),(640,320),(390,844),(360,640)]:
        page.set_viewport_size(dict(width=w,height=h))
        for size in [[3840,2160],[2160,3840],[1080,675]]:
            assert page.evaluate('size=>testDialog(size)',size), (w,h,size)
    print('15 preview layouts OK')
    assert page.evaluate('cancelTest()')
    print('Cancel, retry and close OK')
    browser.close()
