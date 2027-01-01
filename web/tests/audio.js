async function testLoadBanks(data,unpack,signal,packs){
  pcmRubber=data.pcmRubber;
  for(const name of Object.keys(packs).filter(k=>k.startsWith('motor')))
    Object.assign(data,await unpack(name,signal,()=>{}));
  ({pcmJZX,pcmE34,pcmX5,pcmSTI}=data);
}
window.testChunk=sec=>{
 const frame=new Int16Array(96000);
 for(let ch=0;ch<2;ch++){
  const data=window.testWav.getChannelData(ch);
  for(let i=0;i<48000;i++)frame[2*i+ch]=Math.round(32767*data[i+sec*48000]);
 }
 const bytes=new Uint8Array(frame.buffer);
 let s="";for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(s);
};
window.testDrive=async key=>{
 const seconds=24, hz=48000;
 jo(false);
 const c=new OfflineAudioContext(2,seconds*hz,hz),bank=await Gd(c);
 const mix=new Hl(c,qd(c,c.destination)),p={...ve,chase:0},car=new Ja(),ctrl=ic(),input=Ri.pad(false);
 mix.install(bank,0);
 if(mix.prepare)await mix.prepare(key);
 Object.assign(car,{x5:key==='x5',chaser:key==='chaser',volvex:key==='sti',gear:1,engagement:1,yaw:0});
 for(let j=0;j<seconds*60;j++){
  const t=j/60;
  const u=t<6?0:t<10?(t-6)*9:t<20?29:0;
  const rpm=t<.25?0:t<2?830:t<3?1500:t<4?3000:t<5?4500:t<6?6000:t<9?1500+(t-6)*1750:t<10?6820:t<10.35?6700-(t-10)*6600:t<13?4200:t<15?5200:t<20?3300:840;
  const throttle=t<2?0:t<6?.32:t<10?1:t<10.35?0:t<11?.9:t<13?0:t<15?.83:t<20?.28:0;
  if(j===17*60)jo(true,54,true);
  if(j===18*60)jo(false);
  const s=t>=18&&t<19?1056:t>=15&&t<17?930:530,drift=t>=13&&t<15;
  Object.assign(car,{clock:t,rpm,throttle,gear:t>=10?2:1,shiftTime:R(10.35-t,0,.35)*(t>=10),shiftId:+(t>=10),
    s,x:we(s)+(t>=15&&t<17?8:0),running:t>=.25&&t<23,u,v:drift?19:0,slip:drift?.57:0,skid:drift?.87:0,
    rough:t>=15&&t<17?.5:0,shock:j===950?.85:0,airborne:t>=19&&t<19.35,
    highway:t>=20&&t<23?[{id:2,x:car.x+3,s:s+(21.5-t)*39,u:39,yaw:Math.PI,kind:1}]:null});
  car.omega.fill(u/.319);car.contact.fill(car.airborne?0:1);car.load?.fill(3800);
  p.chase=t>=6&&t<11?1:t>=13&&t<19?2:0;
  ctrl.opening=R(t-11);ctrl.window=t>=11;ctrl.rainfall=+(t>=16&&t<17);
  input.gas=throttle;
  if(j===1178)Jl(car,'wall',8,.65,true);
  mix.update(car,input,ctrl,p,ctrl.rainfall,'drive',null,t);
 }
 const wav=window.testWav=await c.startRendering();
 const peaks=[],levels=[];
 for(let i=0;i<seconds;i++){
  let peak=0,sum=0;
  for(let j=0;j<2;j++)for(const v of wav.getChannelData(j).subarray(i*hz,(i+1)*hz)){
   peak=Math.max(peak,Math.abs(v));sum+=v*v;
  }
  if(!(peak>0&&peak<1))throw Error("bad output "+[key,i,peak]);
  levels.push(+(10*Math.log10(sum/(2*hz))).toFixed(1));peaks.push(+peak.toFixed(3));
 }
 return {seconds,levels,peaks,source:mix.engine.source?.type};
};
window.testReplay=async()=>{
  jo(false);
  const c=new Ja(),v=ic(),input=Ri.pad(false),p={...ve,chase:1};
  const tape=new cd(),view={weather:{time:1,wet:0,glass:{phase:0}},look:[.2,.7],world:{broken:new Map()}};
  Object.assign(c,{x:we(530),s:530,rpm:2700,throttle:.48,gear:2,engagement:1,park:false,
    running:true,u:18,chaser:true,volvex:false,x5:false});
  c.omega.fill(18/.319);c.contact.fill(1);c.load.fill(3830);
  for(let n=0;n<980;n++){
    c.clock=n/60;
    if(n===390)p.chase=2;
    if(n===695)p.chase=0;
    if(n===303)Jl(c,'wall',10,-.5,true);
    tape.tick(c,v,input,p,view,false);tape.tick(c,v,input,p,view,false);
  }
  const read=tape.reader(), frame=read(391);
  if(frame.p.chase!==2||!frame.car.chaser||frame.car.load[3]!==3830||frame.look[1]!==.7||
     !Number.isFinite(frame.car.audioPose[0])||frame.p.pipeVol!==p.pipeVol)throw Error('tape fields');
  const get=V4(tape),levels=[];
  let peak=0,last=0,jump=0;
  for(let n=0;n<tape.length;n++){
    const block=await get(n);
    if(n===900)jump=Math.abs(block[0]-last);
    last=block[block.length-2];
    let sum=0;
    for(const v of block){peak=Math.max(peak,Math.abs(v));sum+=v*v}
    if(n%60===42||n===900||n===899)levels.push(+Math.sqrt(sum/block.length).toFixed(4));
  }
  if(!(peak>0&&peak<.98&&Math.min(...levels)>.005&&jump<.25))throw Error([peak,jump,levels]);
  return {model:motorKey(tape.vehicle),peak,jump,levels};
};
window.testNative=async()=>{
  jo(false);
  const c=new OfflineAudioContext(2,48000*3,48000),mix=new Hl(c,qd(c,c.destination)),p={...ve,chase:0},car=new Ja();
  motorModules.set(c,{ready:false,done:Promise.resolve()});
  mix.install(await Gd(c));await mix.prepare('sti');
  Object.assign(car,{x5:false,volvex:true,chaser:false,gear:1,rpm:3450,running:true,throttle:.58});
  Object.assign(p,{ambient:0,rain:0});
  for(let i=0;i<180;i++){
    if(i===90)p.engine=0;
    mix.update(car,Ri.pad(false),ic(),p,0,'drive',null,i/60);
  }
  const out=(await c.startRendering()).getChannelData(0);
  const peak=Math.max(...out.subarray(24000,48000)),muted=Math.max(...out.subarray(-9600));
  if(!(peak>.01&&peak<1&&muted<1e-4))throw Error([peak,muted]);
  return {source:mix.engine.source.type,peak,muted};
};
window.testLive=async()=>{
  jo(false);
  await Li.start();await prepareMotor(Li.ctx);
  const a=Li.ctx,view=ic(),car=new Ja(),inp=Ri.pad(false);
  const meter=a.createAnalyser();
  Li.output.connect(meter);
  const peaks=[];
  const p={...ve,chase:0};
  const get=async()=>{
    const end=a.currentTime+.4;while(a.currentTime<end)await new Promise(resolve=>setTimeout(resolve,50));
    const data=new Float32Array(meter.fftSize);meter.getFloatTimeDomainData(data);
    peaks.push(Math.max(...data.map(Math.abs)));
  };
  Object.assign(car,{x:we(530),s:530,rpm:3150,running:true,gear:2,throttle:.52});
  for(const key of ['chaser','e34','sti','x5']){
    Object.assign(car,{x5:key==='x5',chaser:key==='chaser',volvex:key==='sti'});
    p.chase=(p.chase+1)%3;p.binaural=key==='sti';
    Li.update(car,inp,view,p,0,'drive',null);
    if(Li.engine.key!==key||Li.engine.source.type!=='worklet')throw Error('wrong pack');
    await get();
  }
  Li.update(car,inp,view,p,0,'pause',null);await get();
  if(Math.min(...peaks.slice(0,4))<.003||peaks[4]>.001)throw Error('live: '+peaks);
  await a.close();
  return {peaks};
};
// Real 120 Hz physics on a straight, non-networked run. Same input for
// each car, and no UI music, normalisation or replacement audio.
window.testLap=async key=>{
  jo(true,0,false,true);
  Object.assign(ve,{physicsMode:1,x5:key==='x5',volvex:key==='sti',chaser:key==='chaser',
    manual:false,magic:false,boost:1,traffic:false,police:false,weather:0,day:1,exhaust:0});
  const seconds=12,hz=48000,ctx=new OfflineAudioContext(2,hz*seconds,hz);
  const mix=new Hl(ctx,qd(ctx,ctx.destination)),car=de=new Ja(200),p=Ri.pad(false),v=ic();
  const world={tiles:new Map()};
  Object.assign(car,{x:0,yaw:0,gear:1,x5:ve.x5,volvex:ve.volvex,chaser:ve.chaser,park:false,running:false});
  car.omega.fill(0);Lo(car);
  mix.install(await Gd(ctx));await mix.prepare(key);
  let speed=0,rpm=0,slip=0;
  for(let n=0;n<seconds*60;n++){
    const t=n/60;
    ve.chase=t<3.6?0:t<9.5?1:2;
    car.running=t>=.15;
    Object.assign(p,{gas:Il((t-1.6)/.44)*(1-Il((t-10.08)/.21)),brake:0,steer:t>=9.33&&t<9.88?.71:0,
      hand:t>=9.47&&t<9.81,clutch:false,wheel:false});
    car.step(Ts,p,ve,0,world);car.step(Ts,p,ve,0,world);
    speed=Math.max(speed,Math.hypot(car.u,car.v)*3.6);rpm=Math.max(rpm,car.rpm);slip=Math.max(slip,Math.abs(car.slip));
    mix.update(car,p,v,ve,0,'drive',null,t);
  }
  const wav=window.testWav=await ctx.startRendering();
  let peak=0;for(let ch=0;ch<2;ch++)for(const x of wav.getChannelData(ch))peak=Math.max(peak,Math.abs(x));
  if(!(peak>.03&&peak<.96&&rpm>4100&&speed>65&&car.shiftId>=1))throw Error([key,peak,speed,rpm,car.shiftId]);
  return {key,seconds,source:mix.engine.source.type,peak,rpm,kmh:speed,slip:slip*180/Math.PI,shifts:car.shiftId};
};
window.testScene=async()=>{
  jo(false);
  const seconds=13,ctx=new OfflineAudioContext(2,seconds*48000,48000);
  const mix=new Hl(ctx,qd(ctx,ctx.destination)),v=ic(),input=Ri.pad(false),p={...ve,chase:0},car=new Ja();
  const {x,s}=Object.assign(car,{x:we(530),s:530,rpm:4350,yaw:0,running:true,
    chaser:true,volvex:false,x5:false,u:24,park:false,throttle:.87,engagement:1});
  car.load.fill(3900);car.contact.fill(1);car.omega.fill(24/.319);
  const walls=[tn(x-4,s,0,1,7,'building'),tn(x+9,s,0,1,7,'wall')];
  const world={tiles:new Map([[11,{userData:{colliders:walls}}]])};
  const dist=sideWalls(car,world);
  if(dist[0]!==3||dist[1]!==8)throw Error('reflections '+dist);
  mix.install(await Gd(ctx));await mix.prepare('chaser');
  const tests=['blockVol','pipeVol','intakeVol','gearVol','turboVol','trafficVol','tyres','sirenVol','roadVol','windVol','cabin','rain','mute'];
  const pitch=[];
  for(let j=0;j<seconds*60;j++){
    const t=j/60,i=Math.floor(t);
    for(const k of tests)p[k]=k===tests[i]?100:0;
    Object.assign(p,{nature:0,impacts:0,suspVol:0,echoVol:0,engine:100,ambient:100});
    Object.assign(car,{clock:t,v:i===6?15:0,skid:i===6?.9:0,slip:i===6?.43:0,
      police:i===7?{officer:true,siren:true}:null,highway:i===5?[{x:x+2.7,s:s+(5.5-t)*58,u:34,yaw:Math.PI,kind:2}]:null});
    v.heater=i===10;v.rainfall=+(i===11);
    mix.update(car,input,v,p,v.rainfall,'drive',null,t);
    if(j===311||j===348)pitch.push(mix.passing.slots[0].pitch);
  }
  const wav=await ctx.startRendering(),levels={};
  tests.forEach((name,n)=>{
    const data=wav.getChannelData(0).subarray((n+.43)*48000,(n+.96)*48000);
    let sum=0;for(const x of data)sum+=x*x;
    levels[name]=+(Math.sqrt(sum/data.length)).toFixed(6);
    if(name==='mute'?levels[name]>.0001:!(levels[name]>.0002))throw Error('isolated '+JSON.stringify(levels));
  });
  if(!(pitch[0]>1.12&&pitch[1]<.9))throw Error('Doppler '+pitch);
  return {levels,pitch,dist};
};
