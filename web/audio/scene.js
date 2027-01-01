// Fixed Web Audio listener. Convert x/station and height to the camera's
// local axes, so the radio, UI and voice chat stay head-locked.
function earPose(car,p,view,walk){
  const pos=view?.camera?.position,body=view?.car?.position;
  const m=view?.camera?.matrixWorld?.elements;
  if(walk)return [walk.x-car.x,walk.s-car.s,walk.y-car.h,-walk.yaw,walk.pitch];
  if(m&&body&&pos&&view.hasFrame){
    const x=pos.x-body.x,s=body.z-pos.z;
    if(Math.hypot(x,s)<14&&!!p.chase===(Math.hypot(x,s)>1))
      return [x,s,pos.y-body.y,Math.atan2(-m[8],m[10]),Math.asin(R(-m[9],-1,1))];
  }
  const d=p.chase?(p.chase===2?p.camDistance*.1:6):0;
  const heading=car.yaw+(p.chase===2?car.slip*.83:0);
  return [-d*Math.sin(heading),-d*Math.cos(heading),d?1.95:1.13,heading,d?-.13:-.21];
}
// Distance from the car to each side's nearest reflective collision box.
// Store only two scalars for a replay, not a copy of the scene.
function sideWalls(car,world){
  const wall=[42,42],sn=Math.sin(car.yaw),cs=Math.cos(car.yaw);
  function visit(list){
    if(!list)return;
    for(const b of list){
      if(!b.w||!['wall','building','bank','barrier'].includes(b.kind))continue;
      const x=car.x-b.x,s=car.s-b.s;
      if(Math.abs(x)>b.bound+42||Math.abs(s)>b.bound+42)continue;
      const a=R(x*b.rx+s*b.rs,-b.w,b.w),z=R(x*b.fx+s*b.fs,-b.l,b.l);
      const dx=a*b.rx+z*b.fx-x,ds=a*b.rs+z*b.fs-s;
      const side=dx*cs-ds*sn,dist=Math.hypot(dx,ds);
      if(Math.abs(side)>.32*dist)wall[+(side>0)]=Math.min(wall[+(side>0)],dist);
    }
  }
  if(dmCity){
    const grid=dmPrep().walls;
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)visit(grid.get(dmKey(car.x+i*32,car.s+j*32,32)));
  }else if(world?.tiles){
    for(let k=Math.floor(car.s/48)-1;k<=Math.floor(car.s/48)+1;k++)visit(world.tiles.get(k)?.userData?.colliders);
  }
  return wall;
}
class DriveSpace{
  constructor(mix){
    const c=this.ctx=mix.a;
    this.emitters=[];
    this.bus=oo(c,mix.gain,1);
    this.filtered=Yl(c,this.bus,2100);
    this.shield=Yl(c,this.filtered,1800,'highshelf',.65);
    this.send=oo(c,this.shield,1);
    this.returns=oo(c,this.filtered);
    this.taps=[];
    // Separate wall and tunnel paths. No feedback loop or full-scene raycast.
    for(const [seconds,pan,level] of [[.018,-.8,.47],[.026,.8,.41],[.049,-.68,.37],
      [.082,.73,.32],[.133,-.48,.23],[.201,.51,.18],[.294,-.19,.114],[.417,.28,.071]]){
      const delay=c.createDelay(.55),stereo=c.createStereoPanner();
      stereo.pan.value=pan;delay.delayTime.value=seconds;
      const color=Yl(c,delay,4200-5500*seconds);
      const tap=oo(c,color);
      this.send.connect(tap);
      delay.connect(stereo).connect(this.returns);
      this.taps.push({delay,tap,level,seconds});
    }
    this.wall=[42,42];this.nextWall=0;
  }
  emitter(name,side,ahead,height){
    const node=this.ctx.createPanner();
    node.panningModel="equalpower";
    node.distanceModel="inverse";
    node.refDistance=2;
    node.rolloffFactor=0;
    node.connect(this.send);
    if(name)this.emitters.push({node,side,ahead,height,name});
    return node;
  }
  position(node,dx,ds,h,t){
    const x=dx-this.pose[0],s=ds-this.pose[1],y=h-this.pose[2];
    const ahead=s*this.cos+x*this.sin;
    const px=x*this.cos-s*this.sin,py=y*this.cp-ahead*this.sp,pz=-ahead*this.cp-y*this.sp;
    Bn(node.positionX,px,t,.035);Bn(node.positionY,py,t,.035);Bn(node.positionZ,pz,t,.035);
  }
  update(car,p,scene,t,walk,mix){
    this.pose=car.audioPose||earPose(car,p,mix.view,walk);
    this.sin=Math.sin(this.pose[3]);this.cos=Math.cos(this.pose[3]);
    this.sp=Math.sin(this.pose[4]);this.cp=Math.cos(this.pose[4]);
    const sn=Math.sin(car.yaw),cs=Math.cos(car.yaw);
    const outer=walk||!!p.chase;
    const w=outer?1:scene.open;
    const away=walk?1/(1+.24*Math.max(0,Math.hypot(this.pose[0],this.pose[1])-1.9)):1;
    Bn(this.bus.gain,away,t,.065);
    Bn(this.filtered.frequency,outer?15800:2050+10500*w,t,.068);
    Bn(this.shield.gain,-7*(1-w),t,.078);
    for(const {node,side,ahead,height,name} of this.emitters){
      // Headphones mode is opt-in. Avoid HRTF on every moving tyre.
      const model=p.binaural&&['engine','tail'].includes(name)?'HRTF':'equalpower';
      if(node.panningModel!==model)node.panningModel=model;
      this.position(node,ahead*sn+side*cs,ahead*cs-side*sn,height,t);
    }
    if(t>=this.nextWall||mix.resetting){
      this.nextWall=t+.09;
      this.wall=car.audioWall||sideWalls(car,mix.view?.world);
      const tunnel=scene.tunnel;
      for(let i=0;i<this.taps.length;i++){
        const {delay,tap,level,seconds}=this.taps[i],d=this.wall[i%2];
        const outdoor=i<2?.62*R(1-d/36)**2:0;
        Bn(tap.gain,level*He(outdoor,1,tunnel),t,.076);
        if(i<2)Bn(delay.delayTime,He((2*d+1.5)/343,seconds,tunnel),t,.15);
      }
    }
    Bn(this.returns.gain,(p.echoVol??75)/75*(.43+.23*w),t,.088);
  }
}

// Four persistent slots share immutable engine buffers. No restart or new
// oscillator per car passing the camera. Reserve priority for network peers.
class TrafficAudio {
  constructor(mix){
    const c=this.c=mix.a;
    this.space=mix.spatial;
    this.slots=[];
    this.master=oo(c,this.space.send);
    this.candidates=[];
    this.at=-1;
    this.mix=mix;
    const {traffic,rpm}=mix.surfaceBank;
    this.base=rpm;
    this.clip=c.createBuffer(traffic.length,traffic[0].length,24000);
    traffic.forEach((wave,k)=>this.clip.copyToChannel(wave,k));
  }
  make(index){
    const ctx=this.c,node=ctx.createPanner();
    node.rolloffFactor=0;node.connect(this.master);
    const low=Yl(ctx,node,4500);
    const gain=oo(ctx,low),road=oo(ctx,low),horn=oo(ctx,low);
    const filter=Yl(ctx,road,920,'bandpass',.58);
    const hiss=x_(ctx,filter,this.mix.noise);
    hiss.loop=true;hiss.start(0,.37*index);
    const split=ctx.createChannelSplitter(3);
    const models=[0,1,2].map(k=>{
      const level=oo(ctx,gain);
      split.connect(level,k);
      return level.gain;
    });
    const src=x_(ctx,split,this.clip);
    src.loop=true;src.start(0,index*.27);
    for(const freq of [336,401]){
      const tone=ctx.createOscillator();tone.frequency.value=freq;
      tone.type="triangle";tone.connect(horn);tone.start();
    }
    return {gain,low,road,horn,node,src,models,id:null};
  }
  update(car,p,t,walk){
    if(t<this.at&&!this.mix.resetting)return;
    this.at=t+.029;
    const list=this.candidates;list.length=0;
    const eye=this.space.pose;
    const add=(a,id,peer=false)=>{
      if(!a||a.active===false||!Number.isFinite(a.s)||!Number.isFinite(a.x))return;
      const x=a.x-car.x-eye[0],s=a.s-car.s-eye[1];
      if(Math.abs(x)>106||Math.abs(s)>106)return;
      const d=Math.hypot(x,s);
      if(d<106)list.push({a,id,peer,x,s,d,rank:d-(peer?39:0)-(this.slots.some(v=>v.id===id)?6:0)});
    };
    add(car.traffic,'oncoming');
    for(const [group,tag] of [[car.flow,'f'],[car.highway,'h'],[car.cityFlow,'c'],[car.patrols,'p']])
      if(group)for(let k=0;k<group.length;k++)add(group[k],tag+(group[k].id??k));
    for(const peer of car.friends||[])add(peer.visual,'peer'+peer.slot,true);
    list.sort((a,b)=>a.rank-b.rank);list.length=Math.min(4,list.length);
    while(this.slots.length<list.length)this.slots.push(this.make(this.slots.length));
    for(const slot of this.slots){
      slot.target=list.find(obj=>obj.id===slot.id);
      if(slot.target)slot.target.used=true;
    }
    Bn(this.master.gain,(p.trafficVol??76)*.01*p.ambient*.01*(p.chase||walk?1:.69),t,.05);
    const sin=Math.sin(car.yaw),cos=Math.cos(car.yaw);
    const vx=walk?0:car.u*sin+car.v*cos,vs=walk?0:car.u*cos-car.v*sin;
    for(const slot of this.slots){
      const obj=slot.target||list.find(o=>!o.used);
      if(!obj){
        slot.id=null;
        for(const v of [slot.gain,slot.horn,slot.road])Bn(v.gain,0,t,.038);
        continue;
      }
      obj.used=true;
      const {id,a,d,x,s,peer}=obj;
      const speed=a.stopped?0:(a.u??a.speed??12),turn=a.yaw||0;
      const ux=speed*Math.sin(turn)+(a.v||0)*Math.cos(turn);
      const us=speed*Math.cos(turn)-(a.v||0)*Math.sin(turn);
      const line=Math.max(1.5,d);
      const approach=R((vx*x+vs*s)/line,-108,108),recede=R((ux*x+us*s)/line,-108,108);
      const doppler=R((343+approach)/(343+recede),.65,1.52);
      const amp=R((106-d)/38)/(1+Math.max(0,d-1.6)*.22);
      const rev=peer?a.rev:850+Math.min(3210,Math.abs(speed)*96)+(a.kind||0)*93;
      const flyby=R(Math.hypot(ux-vx,us-vs)/55);
      const height=Number.isFinite(a.h)?R(a.h-car.h,-14,14):0;
      this.space.position(slot.node,a.x-car.x,a.s-car.s,.6+height,t);
      const model=a.kind===1||a.kind===2?a.kind:0;
      if(slot.model!==model){
        slot.models.forEach((v,k)=>Bn(v,+(k===model),t,.037));
        slot.model=model;
      }
      slot.id=id;slot.pitch=doppler;
      Bn(slot.src.playbackRate,R(doppler*(rev||830)/this.base,.19,2.8),t,.034);
      Bn(slot.low.frequency,1800+8600*R(1-d/86),t,.064);
      Bn(slot.gain.gain,rev?amp*(.58+.59*R(rev/6200))*(peer?p.engine*.013:1):0,t,.032);
      Bn(slot.road.gain,amp*(.05+.72*flyby)*R((Math.abs(speed)+flyby*14)/13),t,.027);
      Bn(slot.horn.gain,a.horn?amp*.27:0,t,.012);
    }
  }
}

// Both the live game and the offline renderer hear the same officer. Use
// one spatial emitter for the closest siren, even in a crowded pursuit.
class PatrolAudio{
  constructor(mix){this.mix=mix;this.next=0}
  update(car,p,t){
    if(t<this.next&&!this.mix.resetting)return;
    this.next=t+.045;
    const {unit,range}=nearestSiren(car);
    if(!unit||range>=235){
      if(this.gain&&this.active)Bn(this.gain.gain,0,t,.024);
      this.active=false;
      return;
    }
    const c=this.mix.a;
    if(!this.gain){
      this.node=this.mix.spatial.emitter(null);
      this.gain=oo(c,this.node);
      this.low=Yl(c,this.gain,3600);
      this.tone=c.createOscillator();this.sweep=c.createOscillator();
      this.tone.setPeriodicWave(c.createPeriodicWave(new Float32Array(6),new Float32Array([0,1,.23,.33,.06,.12])));
      this.tone.frequency.value=945;
      this.sweep.frequency.value=.31;
      this.sweep.connect(oo(c,this.tone.frequency,326));
      this.tone.connect(this.low);
      this.sweep.start(t);this.tone.start(t);
    }
    const own=unit===car;
    const closing=this.active&&unit.id===this.id&&t>this.last?(this.range-range)/(t-this.last):0;
    this.id=unit.id;this.range=range;this.active=true;this.last=t;
    this.mix.spatial.position(this.node,unit.x-car.x,unit.s-car.s,1.52,t);
    const weight=own?.54:R((235-range)/85)/(1+range/41);
    Bn(this.gain.gain,.142*weight*p.ambient*.01*(p.sirenVol??80)/80,t,.055);
    Bn(this.tone.frequency,945*(1+R(closing/343,-.15,.18)),t,.09);
    Bn(this.low.frequency,6000/(1+range/170),t,.12);
    Bn(this.sweep.frequency,(own||range<45)&&car.clock%7.5>4.8?2.9:.31,t,.09);
  }
}
