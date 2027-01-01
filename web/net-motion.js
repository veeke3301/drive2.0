// One playout clock per driver. Stamps are monotonic seconds on the *source*
// device, including when a guest is relayed by the host. Never compare two
// drivers' clocks or move the playhead backwards after a late burst.
const netFields=['x','s','h','pitch','roll','lift','u','v','steer','rev','skid','snowDepth','spin'];
const netAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
const netStamp=t=>Number.isFinite(t)&&t>=0&&t<1e10;
function uw(p,f,now,stamp){
  const q=p.samples, last=q.at(-1), time=netStamp(stamp)?stamp:now;
  if(last && time<=last.t)return false;
  const dt=last?time-last.t:0, since=now-p.arrival;
  const jump=last && (last.f.warp!==f.warp || since>1.5 || dt>1.5 ||
    Za(last.f,f)>6+Math.max(Math.hypot(f.u,f.v),Math.hypot(last.f.u,last.f.v),12)*dt*1.6+10*dt*dt);
  if(!last||jump){
    q.length=0;
    p.offset=now-time;
    p.jitter=0;
    p.delay=.105;
    p.cursor=time-p.delay;
    p.shown=now;
    p.visual=null;
    p.dirty=false;
    p.ghost=now+(jump?.8:.25);
    p.correction=null;
  }else{
    // Floor of the observed transit times, with a slow release for clock drift.
    p.offset=Math.min(now-time,p.offset+.003*dt);
    const variation=Math.min(.18,Math.abs(since-dt));
    p.jitter=He(p.jitter,variation,variation>p.jitter?.18:.035);
    p.delay=R(.092+2.35*p.jitter,.092,.225);
    p.dirty=true;
  }
  p.frame=f;
  p.arrival=now;
  p.stamp=time;
  q.push({t:time,f});
  if(q.length>22)q.shift();
  return true;
}
function netPose(q,time){
  let j=q.length-1;
  while(j>0 && q[j].t>time)j--;
  const a=q[j],b=q[j+1],f={...a.f};
  if(b){
    const t=R((time-a.t)/(b.t-a.t));
    for(const k of netFields)f[k]=He(f[k],b.f[k],t);
    for(const k of ['yaw','flip'])f[k]+=netAngle(b.f[k]-f[k])*t;
    if(f.axles&&b.f.axles)f.axles=f.axles.map((x,i)=>He(x,b.f.axles[i],t));
    return f;
  }
  // Missing updates: follow the arc very briefly, easing to rest. Avoid
  // projecting a paused driver, or overshooting a slow device's simulation.
  if(!j||!f.active||time<=a.t)return f;
  const prev=q[j-1],dt=a.t-prev.t,age=time-a.t;
  const sec=Math.min(.09,age)+.075*(1-Math.pow(1-R((age-.09)/.15),2));
  const rate=R(netAngle(f.yaw-prev.f.yaw)/dt,-4,4);
  const step=sec*R(Za(f,prev.f)/(dt*Math.max(.1,Math.hypot(f.u,f.v))),0,1.05);
  const mid=f.yaw+rate*sec*.5;
  f.x+=(Math.sin(mid)*f.u+Math.cos(mid)*f.v)*step;
  f.s+=(Math.cos(mid)*f.u-Math.sin(mid)*f.v)*step;
  f.yaw+=rate*sec;
  f.h+=R((f.h-prev.f.h)/dt,-3,3)*sec;
  return f;
}
function QT(p,now){
  const elapsed=Math.max(0,now-p.shown), age=now-p.arrival;
  if(age>1.5)return null;
  const target=now-p.offset-p.delay;
  // The initial world packet can sit on the event queue while a heavy map
  // loads. Start at the current playout position, not at the first packet.
  // After a burst, rebase excess lag before calculating the position error.
  if(!p.visual||elapsed>.35){
    p.cursor=Math.max(p.cursor,target-elapsed);
    p.correction=null;
    p.dirty=false;
  }else if(target-p.cursor-elapsed>.065){
    p.cursor=target-elapsed-.065;
    p.dirty=true;
  }
  // Ease corrections of already displayed extrapolations, not every frame of
  // normal motion. Filtering the whole pose would add another car length of lag.
  if(p.dirty&&p.visual){
    const old=netPose(p.samples,p.cursor),v=p.visual;
    p.correction={x:v.x-old.x,s:v.s-old.s,h:v.h-old.h,yaw:netAngle(v.yaw-old.yaw),
      flip:netAngle(v.flip-old.flip),roll:v.roll-old.roll,pitch:v.pitch-old.pitch,steer:v.steer-old.steer};
  }
  p.dirty=false;
  p.shown=now;
  p.cursor+=elapsed+R(target-p.cursor-elapsed,-elapsed*.13,elapsed*.13);
  const f=netPose(p.samples,p.cursor);
  const c=p.correction;
  if(c){
    // Bound the extra speed when catching up after a long, lossy burst.
    const fade=Math.max(Math.exp(-elapsed/.095),1-25*elapsed/Math.max(.01,Math.hypot(c.x,c.s)));
    for(const k in c)f[k]+=(c[k]*=fade);
    if(Math.hypot(c.x,c.s)>2.6)p.ghost=now+.2;
  }
  if(age>.32){
    const fade=R(1-(age-.32)/.25);
    f.active=f.horn=false;
    if(f.axles)f.axles=f.axles.map((x,k)=>k<6?x:x*fade);
    f.spin*=fade;f.u*=fade;f.v*=fade;f.skid*=fade;f.rev*=fade;
  }
  return f;
}
function netPing(last,seconds){
  const ms=R(seconds*1000,0,2000);
  return Math.round(last==null?ms:He(last,ms,.16));
}
