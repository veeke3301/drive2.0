const rideVolumes={
  blockVol:80,intakeVol:80,pipeVol:80,gearVol:80,turboVol:80,roadVol:78,
  windVol:72,suspVol:78,trafficVol:76,hornVol:80,echoVol:75,sirenVol:80
};
// Fade opposite ends of each ambience into one another once at decode.
// Share these read-only buffers with the offline replay renderer.
function rideLoop(ctx,fx,name){
  const pool=fx.seams??={};
  if(pool[name])return pool[name];
  const src=name==='rain'?fx.rain:fx.library;
  if(!src)return null;
  const [offset,length]=Kc[name]||[0,src.duration];
  const hz=src.sampleRate,start=Math.round(offset*hz),count=Math.min(src.length-start,Math.floor(length*hz));
  const cross=Math.min(Math.floor(count*.12),Math.floor(hz*.31));
  if(count<2)return null;
  const b=ctx.createBuffer(src.numberOfChannels,count-cross,hz);
  for(let k=0;k<b.numberOfChannels;k++){
    const a=src.getChannelData(k),out=b.getChannelData(k);
    out.set(a.subarray(start+cross,start+count));
    for(let i=0;i<cross;i++){
      const q=(i/cross)*Math.PI*.5,j=out.length-cross+i;
      out[j]=out[j]*Math.cos(q)+a[start+i]*Math.sin(q);
    }
  }
  return pool[name]=b;
}

class Hl {
  constructor(ctx,destination){
    this.a=ctx;
    this.events=new Xd();
    this.gain=oo(ctx,destination);
    this.spatial=new DriveSpace(this);
    this.surfaceBank=readMotorPCM(pcmRubber);
    const s=this.channels={};
    for(const key of ['road','impact','susp','horn','tyres'])
      s[key]=oo(ctx,this.spatial.send);
    for(const key of ['cabin','nature','weather','wind'])s[key]=oo(ctx,this.gain);
    this.tyres=Yl(ctx,s.road,5600);
    this.breeze=Yl(ctx,s.nature,1860);
    this.metal=Yl(ctx,s.impact,5100);
    this.glass=Yl(ctx,s.weather,2300);
    const random=ct(84715);
    const noise=this.noise=ctx.createBuffer(2,Math.round(ctx.sampleRate*3.47),ctx.sampleRate);
    for(let k=0;k<2;k++){
      const a=noise.getChannelData(k);
      for(let i=0;i<a.length;i++)a[i]=2*random()-1;
    }
    const horn=this.spatial.emitter('horn',.32,1.95,.58);
    s.horn.disconnect();s.horn.connect(horn);
    for(const f of [335,402]){
      const tone=ctx.createOscillator();tone.frequency.value=f;
      tone.type="triangle";tone.connect(s.horn);tone.start();
    }
    this.wind=oo(ctx,s.wind);this.buffet=oo(ctx,s.wind);
    this.windFilter=Yl(ctx,this.wind,760);
    this.buffetFilter=Yl(ctx,this.buffet,105,'bandpass',1.14);
    const air=x_(ctx,this.windFilter,noise);
    air.connect(this.buffetFilter);air.loop=true;air.start();
    this.loops={};
    this.engine=new DriveMotor(this);
    this.road=new RoadAudio(this);
    this.dash=new DashAudio(this);
    this.passing=new TrafficAudio(this);
    this.siren=new PatrolAudio(this);
  }
  async prepare(key){
    await prepareMotor(this.a);
    this.engine.select(key);
  }
  install(fx,offset=0){
    this.fx=fx;
    for(const name of ["rumble","grit","spray","scrub","powder","woods","gust","dusk","rain"]){
      const b=rideLoop(this.a,fx,name);
      if(!b)continue;
      const dest=name==="rain"?this.glass:name==="scrub"?this.channels.tyres:
        ['woods','gust','dusk'].includes(name)?this.breeze:this.tyres;
      const gain=oo(this.a,dest);
      const src=x_(this.a,gain,b);
      src.loop=true;
      const t=this.a.currentTime;
      src.start(t,(offset+t)%b.duration);
      this.loops[name]={src,level:gain.gain};
    }
  }
  loop(name,amp,pitch=1,tau=.065){
    const l=this.loops[name];
    if(!l)return;
    const t=this.time;
    Bn(l.level,amp,t,tau);
    Bn(l.src.playbackRate,pitch*(1+.013*Math.sin((this.clock+name.length)*1.37)),t,.088);
  }
    play(e, t, i, s = 0, r = 0, a = "cabin") {
      if (!this.fx || t < 0.001) return;
      let o = this.a,
        l = this.time + s,
        f =
          a==="susp" || e==="creak" ? this.channels.susp : a === "road" ? this.tyres : a === "nature" ? this.breeze : a === "impact" ? this.metal : this.channels.cabin,
        c = this.fx.library,
        h = Kc[e],
        u = Math.abs(Math.sin(this.clock * 19.173));
      if (
        (e === "cool" && ((c = this.fx.cool), (h = [[0.08, 1.43, 2.52, 3.8, 4.92][Math.floor(u * 4.99)], 0.55])),
        e === "chips" && ((c = this.fx.chips), (h = [1.54 + u * 1.83, 0.38])),
        e === "creak" && ((c = this.fx.creak), (h = [[0.006, 1.22, 2.31][Math.floor(u * 2.99)], 0.75])),
        e === "wiper" || e === "thunder")
      ) {
        let d = e === "thunder";
        ((c = this.noise), (h = [0, d ? 1.19 : 0.32]));
        let p = Yl(o, f, d ? 97 : 1030, d ? "lowpass" : "bandpass", d ? 2 : 1.75);
        return (d || p.frequency.exponentialRampToValueAtTime(380, l + 0.27), this.one(c, h, p, t, i, r, l, !0));
      }
      (e === "powder" && (h = [h[0] + u * 2, 0.68]),
        c && h && this.one(c, h, f, t, i, r, l, e === "chips" || e === "creak" || e === "powder"));
    }
    one(e, [t, i], s, r, a, o, l, f) {
      let c = this.a,
        h = Math.min(i, e.duration - t) / a;
      if (!(h > 0.02)) return;
      let u = c.createStereoPanner();
      ((u.pan.value = o), u.connect(s));
      let d = oo(c, u),
        p = x_(c, d, e);
      ((p.playbackRate.value = a),
        d.gain.setValueAtTime(0, l),
        d.gain.linearRampToValueAtTime(r, l + (f ? h * 0.15 : 0.001)),
        d.gain.setValueAtTime(r, l + h * (f ? 0.35 : 0.81)),
        d.gain.linearRampToValueAtTime(0, l + h),
        p.start(l, t),
        p.stop(l + h),
        p.onended=()=>{p.disconnect();d.disconnect();u.disconnect()});
    }
  update(car,input,v,p,wet,mode,photo,t=this.a.currentTime){
    this.time=t;
    const walk=mode==='walk';
    if(mode!=='drive'&&!walk){
      if(this.live){
        Bn(this.gain.gain,0,t,.016);
        this.engine.source?.update(t,830,0,false);
        this.events.paused=true;this.live=false;
      }
      return;
    }
    const reset=this.resetting=!this.live||this.owner!==car||this.reset!==car.resetId;
    if(reset){
      this.owner=car;this.reset=car.resetId;this.live=true;
      Bn(this.gain.gain,.47,t,.022);
    }
    this.clock=walk?t:car.clock;
    const scene=C4(car,p,v,wet,walk);
    this.spatial.update(car,p,scene,t,walk?photo:null,this);
    this.engine.update(car,input,v,p,t,walk,reset);
    const ambient=p.ambient*.01,out=scene.outside;
    const vol=(name,defaultLevel)=>ambient*(p[name]??defaultLevel)/defaultLevel;
    const g=(key,amp)=>Bn(this.channels[key].gain,amp,t,.034);
    g('nature',vol('nature',75));g('wind',vol('windVol',72));
    g('road',vol('roadVol',78));g('tyres',vol('tyres',78));
    g('cabin',vol('cabin',78)*(walk?.07:p.chase?.31:1));
    g('impact',.8*vol('impacts',79));g('susp',vol('suspVol',78));
    g('weather',p.rain*.01);
    g('horn',!walk&&input.horn?.108*(p.hornVol??80)/80:0);
    Bn(this.metal.frequency,4600+10400*out,t,.055);
    Bn(this.tyres.frequency,2700+8100*out,t,.065);
    Bn(this.breeze.frequency,1150+11800*out,t,.068);
    Bn(this.glass.frequency,1800+11700*out,t,.08);
    Bn(this.windFilter.frequency,270+scene.air*660+out*550,t,.06);
    Bn(this.buffetFilter.frequency,71+scene.air*90,t,.091);
    const rush=(p.speedFX&&car.rush)||0;
    Bn(this.wind.gain,walk?0:(.013+.32*scene.air**1.45+.096*rush)*(.48+out*.8)*(1-scene.tunnel*.57),t,.095);
    Bn(this.buffet.gain,walk?0:scene.air**1.17*(.1+.33*scene.open)*(1+.12*Math.sin(car.clock*7.7)),t,.073);
    this.road.update(car,p,scene,t,walk,reset);
    this.dash.update(car,input,v,t,reset);
    this.passing.update(car,p,t,walk);
    this.siren.update(car,p,t);
    const trees=scene.forest*out*(1-scene.rain*.67);
    this.loop('woods',trees*.225*(1-scene.dusk)*(1-scene.snow));
    this.loop('gust',trees*(.135+.11*scene.snow+.035*Math.sin(car.clock*.4)));
    this.loop('dusk',trees*.132*scene.dusk*(1-scene.snow));
    this.loop('rain',scene.rain*(.59+.47*out)*(1-.9*scene.tunnel),1,.12);
    this.events.update(car,input,v,scene,(...args)=>this.play(...args),t);
  }
}
