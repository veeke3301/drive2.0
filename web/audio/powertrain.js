// Motor files are loaded by the regular versioned asset cache. Inline builds
// set these four variables at startup. Audio never needs a third-party host.
  var pcmE34 = Ur("@@motor-e34.pcm@@");
  var pcmJZX = Ur("@@motor-chaser.pcm@@");
  var pcmSTI = Ur("@@motor-sti.pcm@@");
  var pcmX5 = Ur("@@motor-x5.pcm@@");
  var pcmRubber = Ur("@@motor-rubber.pcm@@");
const motorPacks={
  e34:   {asset:"pcmE34", data:()=>pcmE34,    cylinders:6, inlet:520,pipe:118,ratio:1,   turbo:0,   start:1,   tail:.92},
  chaser:{asset:"pcmJZX",data:()=>pcmJZX,     cylinders:6, inlet:685,pipe:93, ratio:1.07,turbo:1,   start:1.14,tail:1},
  sti:   {asset:"pcmSTI",data:()=>pcmSTI,     cylinders:4, inlet:455,pipe:82, ratio:1.16,turbo:.84, start:.96, tail:1.09},
  x5:    {asset:"pcmX5", data:()=>pcmX5,      cylinders:8, inlet:343,pipe:72, ratio:.89, turbo:0,   start:.98, tail:1.04}
};
function motorKey(c){return c.x5?"x5":c.chaser?"chaser":c.volvex||he?"sti":"e34"}
function readMotorPCM(bytes){
  const pos=bytes.indexOf(10),meta=JSON.parse(new TextDecoder().decode(bytes.subarray(0,pos)));
  if(meta.version!==1||meta.rate!==24000)throw Error('Unknown DRIVE motor pack');
  const raw=new DataView(bytes.buffer,bytes.byteOffset+pos+1,bytes.length-pos-1);
  let index=0;
  function channel(count){
    const a=new Float32Array(count);
    for(let i=0;i<count;i++,index+=2)a[i]=raw.getInt16(index,true)/32768;
    return a;
  }
  if(meta.split)return {
    front:channel(meta.split),rear:channel(meta.rear),
    traffic:[channel(meta.passing),channel(meta.passing),channel(meta.passing)],
    rpm:120*meta.rate/meta.period
  };
  for(const band of meta.bands){
    const n=band.cycles*band.period;
    band.tracks=[channel(n),channel(n),channel(n)];
  }
  meta.start=channel((raw.byteLength-index)/2);
  return meta;
}
function motorBank(key){
  const p=motorPacks[key];
  return p.bank??=readMotorPCM(p.data());
}
function monoClip(ctx,array,rate=24000){
  const buffer=ctx.createBuffer(1,array.length,rate);
  buffer.copyToChannel(array,0);
  return buffer;
}

// The processor has no dependency on the main thread once registered. All
// time-critical changes are AudioParams, including in OfflineAudioContext.
function driveProcessor(){
  class CrankMixer extends AudioWorkletProcessor {
    static get parameterDescriptors(){
      return ['rpm','pressure','enabled'].map(name=>({name,defaultValue:name==='rpm'?830:0,automationRate:'k-rate'}));
    }
    constructor(options){
      super();
      this.bands=options.processorOptions.bands;
      this.pulses=options.processorOptions.cylinders;
      this.phase=0;this.jitter=0;this.seed=167;
      this.cut=1;this.speed=830;this.on=true;
      this.port.onmessage=e=>{if(e.data==='dispose')this.on=false};
    }
    process(_,outs,p){
      if(!this.on)return false;
      if(p.enabled[0]<.0001)return true;
      const hz=sampleRate, rpm=p.rpm[0],load=p.pressure[0], table=this.bands;
      let slot=0;
      while(slot<table.length-2 && rpm>table[slot+1].rpm)slot++;
      const a=table[slot],b=table[slot+1];
      const blend=Math.max(0,Math.min(1,(rpm-a.rpm)/(b.rpm-a.rpm)));
      // Both bands share the same 720-degree clock. Correlated orders need
      // less centre boost than uncorrelated equal-power sources.
      const z=blend*blend*(3-2*blend), comp=1+.38*z*(1-z);
      const n=outs[0][0].length;
      this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;
      this.jitter+=((this.seed/2147483648-1)-this.jitter)*.083;
      const rough=1+this.jitter*(rpm<1240?.048:.007);
      const delta=(rpm*rough-this.speed)/n;
      const lim=Math.min(1,Math.max(0,(rpm-6580)/150))*load;
      const gainA=(1-z)*comp,gainB=z*comp;
      // A second take offset by whole engine cycles slowly changes the
      // broadband texture without detuning the cylinder firing harmonics.
      const offsetA=(a.cycles>>1)*a.period,offsetB=(b.cycles>>1)*b.period;
      const wash=.22+.14*Math.sin(currentTime*1.63)+.079*Math.sin(currentTime*2.39);
      const nA=a.tracks[0].length,nB=b.tracks[0].length;
      let phase=this.phase;
      for(let i=0;i<n;i++){
        this.speed+=delta;
        phase+=this.speed/(120*hz);
        // Firing cuts are tied to the crank, never to the render rate.
        const firing=Math.floor(phase*this.pulses);
        const fire=1-(((firing*7)%29)<13?.83:0)*lim;
        this.cut+=(fire-this.cut)*Math.min(1,690/hz);
        const pa=(phase%a.cycles)*a.period,pb=(phase%b.cycles)*b.period;
        const ia=pa|0,ib=pb|0,fa=pa-ia,fb=pb-ib;
        const ja=ia+1===nA?0:ia+1,jb=ib+1===nB?0:ib+1;
        const ia2=ia+offsetA>=nA?ia+offsetA-nA:ia+offsetA;
        const ib2=ib+offsetB>=nB?ib+offsetB-nB:ib+offsetB;
        const ja2=ia2+1===nA?0:ia2+1,jb2=ib2+1===nB?0:ib2+1;
        for(let k=0;k<3;k++){
          const x=a.tracks[k],y=b.tracks[k];
          const v=(x[ia]+(x[ja]-x[ia])*fa)*gainA+(y[ib]+(y[jb]-y[ib])*fb)*gainB;
          const alt=(x[ia2]+(x[ja2]-x[ia2])*fa)*gainA+(y[ib2]+(y[jb2]-y[ib2])*fb)*gainB;
          outs[k][0][i]=(v+(alt-v)*wash)*(k===1?1:this.cut);
        }
      }
      this.phase=phase;
      return true;
    }
  }
  registerProcessor('drive-crank',CrankMixer);
}
const motorModules=new WeakMap();
function prepareMotor(ctx){
  if(!motorModules.has(ctx)){
    const state={ready:false};
    motorModules.set(ctx,state);
    state.done=(async()=>{
      if(!ctx.audioWorklet||typeof AudioWorkletNode==='undefined')return;
      const url=URL.createObjectURL(new Blob(['('+driveProcessor.toString()+')()'],{type:'text/javascript'}));
      try{await ctx.audioWorklet.addModule(url);state.ready=true}
      catch(e){console.warn("DRIVE: Web Audio fallback",e.message)}
      finally{URL.revokeObjectURL(url)}
    })();
  }
  return motorModules.get(ctx).done;
}
function createMotorSource(ctx,key,targets){
  const bank=motorBank(key),base=motorPacks[key];
  if(motorModules.get(ctx)?.ready){
    try{
      const node=new AudioWorkletNode(ctx,'drive-crank',{numberOfInputs:0,numberOfOutputs:3,
        outputChannelCount:[1,1,1],processorOptions:{bands:bank.bands,cylinders:base.cylinders}});
      targets.forEach((v,i)=>node.connect(v,i));
      const rpm=node.parameters.get('rpm'),pressure=node.parameters.get('pressure'),enabled=node.parameters.get('enabled');
      const src={type:"worklet",update(t,r,load,run){
        Bn(rpm,r,t,.021);Bn(pressure,load,t,.014);Bn(enabled,+run,t,.03);
      },stop(){node.port.postMessage("dispose");node.disconnect();node.port.close()}};
      node.onprocessorerror=()=>{src.failed=true};
      return src;
    }catch(error){console.warn('DRIVE: motor node',error.message)}
  }
  // HTTP LAN pages without a secure context cannot load AudioWorklets.
  // Run the same bank via native looped buffers, using a common start time.
  const at=ctx.currentTime;
  const layers=bank.bands.map(b=>{
    const clip=ctx.createBuffer(3,b.period*b.cycles,bank.rate);
    b.tracks.forEach((track,i)=>clip.copyToChannel(track,i));
    const split=ctx.createChannelSplitter(3),gain=oo(ctx,split);
    const voice=x_(ctx,gain,clip);
    targets.forEach((n,i)=>split.connect(n,i));
    voice.loop=true;voice.playbackRate.value=830*b.period/(120*bank.rate);voice.start(at);
    return {voice,gain,split,b};
  });
  return {type:'native',update(t,r,load,run){
    let idx=0;
    while(idx<layers.length-2&&r>layers[idx+1].b.rpm)idx++;
    const low=layers[idx].b.rpm,blend=Il((r-low)/(layers[idx+1].b.rpm-low));
    const cut=1-R((r-6580)/160)*load*(.32+.25*Math.sin(t*74));
    for(let k=0;k<layers.length;k++){
      const l=layers[k];
      const level=k===idx?1-blend:k===idx+1?blend:0;
      Bn(l.voice.playbackRate,r*l.b.period/(120*bank.rate),t,.021);
      if(level||l.last){Bn(l.gain.gain,run?level*cut*(1+.38*blend*(1-blend)):0,t,.018);l.last=level}
    }
  }, stop(){for(const l of layers){l.voice.stop();l.split.disconnect()}}};
}

class DriveMotor {
  constructor(mix){
    const c=this.ctx=mix.a;
    this.mix=mix;
    this.bay=oo(c,mix.spatial.emitter('engine',0,1.43,.68),1);
    this.inlet=oo(c,mix.spatial.emitter('intake',-.43,1.71,.66),1);
    this.pipe=oo(c,mix.spatial.emitter('tail',-.49,-2.14,.28),1);
    this.box=oo(c,mix.spatial.emitter('gear',0,.17,.26),1);
    this.spool=oo(c,this.inlet);
    this.head=oo(c,this.bay);
    this.air=oo(c,this.inlet);
    this.outlet=oo(c,this.pipe);
    this.block=Yl(c,this.head,3200);
    this.throat=Yl(c,this.air,700,'peaking',.84);this.throat.gain.value=4.5;
    this.tail=Yl(c,this.outlet,2500);
    this.resonance=Yl(c,this.tail,90,'peaking',.94);
    this.inputs=[this.block,this.throat,this.resonance];
    this.whine=oo(c,this.box);this.gearTone=c.createOscillator();
    this.gearTone.connect(this.whine);this.gearTone.start();
    this.teeth=oo(c,this.box);
    this.mesh=Yl(c,this.teeth,800,'bandpass',4);
    this.turbo=Yl(c,this.spool,1450,'bandpass',16);
    this.hiss=oo(c,this.inlet);
    this.bypass=Yl(c,this.hiss,1800,'bandpass',.9);
    this.rattle=oo(c,this.bay);
    const valve=Yl(c,this.rattle,2800,'bandpass',1.8);
    const n=x_(c,this.mesh,mix.noise);n.loop=true;
    n.connect(this.turbo);n.connect(this.bypass);n.connect(valve);n.start();
    this.stopClip=QL(c)(kr.length*2+3);
    this.load=0;this.boost=0;this.running=false;
  }
  select(key){
    if(this.key===key&&!this.source?.failed)return;
    if(this.source?.failed)motorModules.get(this.ctx).ready=false;
    this.source?.stop();
    this.key=key;
    this.spec=motorPacks[key];
    this.startClip=monoClip(this.ctx,motorBank(key).start);
    this.source=createMotorSource(this.ctx,key,this.inputs);
  }
  crack(t,power){
    const c=this.ctx,amp=oo(c,this.pipe),n=x_(c,amp,this.mix.noise);
    const tone=Yl(c,amp,133,'lowpass',5);
    n.disconnect();n.connect(tone);
    tone.frequency.setValueAtTime(1900,t);tone.frequency.exponentialRampToValueAtTime(108,t+.034);
    amp.gain.setValueAtTime(0,t);amp.gain.linearRampToValueAtTime(power,t+.002);
    amp.gain.exponentialRampToValueAtTime(.0001,t+.145);
    n.start(t,(t*.39)%2);n.stop(t+.15);
  }
  update(car,input,v,p,t,walk,reset){
    const key=motorKey(car);
    reset=reset||key!==this.key;
    this.select(key);
    const spec=this.spec,ext=walk||!!p.chase,window=ext?1:R(v.opening||0);
    const dt=R(t-(this.time??t),0,.15);
    this.time=t;
    const run=!!car.running, engage=R(car.engagement||0);
    const rpm=walk?835:R(car.rpm||0,590,6860);
    const rev=Il((rpm-850)/5650);
    const pedal=walk?0:R(input.gas||0);
    const cut=Il(((car.shiftTime||0)-.025)/.1);
    const load=walk?0:R((car.throttle*.81+pedal*.19)*(1-cut)*(.6+.4*engage)*
      (1-.76*R(car.tractionCut||0)*engage));
    if(reset){
      this.startAt=-5;this.popAt=-1;this.boost=0;this.vent=0;this.thrust=0;
      this.load=load;this.gear=car.shiftId;
    }
    if(!reset&&this.running!==run){
      this.startAt=run?t:-5;
      const clip=run?this.startClip:this.stopClip;
      this.mix.one(clip,[0,clip.duration],this.bay,run?.94:.44,run?spec.start:1,0,t,false);
      this.mix.play('button',.14,.78,0,.2,'cabin');
    }
    const lift=reset?0:Math.max(0,this.load-load);
    const shifted=this.gear!==car.shiftId;
    this.gear=car.shiftId;
    this.running=run;
    this.load=load;
    this.thrust=Math.max(load,this.thrust*Math.exp(-dt*3.5));
    const coast=(1-load)**2*engage*Il((rpm-1450)/2100);
    const sport=p.exhaust===1;
    const release=this.thrust-load;
    if(run&&rpm>3200&&t>this.popAt&&(shifted||release>.37||lift>.35)&&(sport||spec.turbo)){
      const force=(sport?.26:.125)*(.57+.43*rev);
      this.crack(t+.043,force);
      if(sport&&rpm>4800)this.crack(t+.129,force*.37);
      this.popAt=t+.43;
    }
    this.vent=Math.max(this.vent*Math.exp(-dt*8),release*this.boost,lift*this.boost);
    const spool=spec.turbo*load*Il((rpm-(key==='sti'?1920:1650))/2350);
    this.boost+=(spool-this.boost)*(1-Math.exp(-dt/(spool>this.boost?.28:.15)));
    const motor=run?Math.max(Il((t-this.startAt-.48)/.54),pedal):0;
    const cold=R((70-(car.temp??70))/65);
    const pulse=rpm+(1-rev)*(4+3*cold)*Math.sin(5.1*t);
    this.source.update(t,pulse,load,run);
    const gain=(dest,value,tau=.03)=>Bn(dest.gain,value,t,tau);
    const volume=name=>(p[name]??80)*.0125;
    const main=R(p.engine*.01);
    gain(this.bay,main*volume('blockVol')*(ext?.8:1));
    gain(this.pipe,main*volume('pipeVol')*(ext?1.19:.64+.33*window));
    gain(this.inlet,main*(ext?.83:1));
    gain(this.head,motor*(.35+.19*rev+.25*load+.06*cold+.08*coast));
    gain(this.outlet,motor*spec.tail*(.31+.13*rev+.43*load+.17*coast)*(sport?1.17:1));
    gain(this.air,motor*volume('intakeVol')*(.057+.15*rev+.49*load+.09*pedal));
    gain(this.rattle,motor*(.011+.016*rev+.014*cold));
    gain(this.spool,motor*this.boost*volume('turboVol')*.42);
    gain(this.hiss,motor*spec.turbo*volume('turboVol')*(.034*this.boost+.31*this.vent),.018);
    Bn(this.turbo.frequency,1240+3160*this.boost+530*rev,t,.11);
    Bn(this.bypass.frequency,1450+930*this.boost,t,.052);
    Bn(this.throat.frequency,spec.inlet+900*rev+222*load,t,.045);
    Bn(this.resonance.frequency,spec.pipe+rev*74,t,.09);
    Bn(this.resonance.gain,(sport?4.7:2)+coast*1.1,t,.08);
    Bn(this.block.frequency,1650+1950*rev+2000*load+3000*window,t,.056);
    Bn(this.tail.frequency,690+1500*rev+load*2800+window*1200+(sport?1440:0),t,.043);
    const speed=Math.hypot(car.u,car.v);
    const tooth=R(speed*19*spec.ratio*(car.gear<0?1.84:1),80,2800);
    Bn(this.gearTone.frequency,tooth,t,.059);
    Bn(this.mesh.frequency,tooth*1.53,t,.067);
    gain(this.box,main*volume('gearVol')*(ext?.44:1));
    const torque=walk?0:Il(speed/11)*(.31+.69*engage)*(1-.68*cut);
    gain(this.whine,torque*(car.gear<0?.035:.004+.004*coast),.052);
    gain(this.teeth,torque*(.063+.068*load+.07*coast));
  }
}
