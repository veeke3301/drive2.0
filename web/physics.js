// DRIVE 0.9.0. All dimensions in SI, fixed step 120 Hz. These are game tunes,
// not factory measurements. Index 4 runs the complete 0.8.6 path in Ja.
const rbModes = [
  {rise:.158,release:.093,turn:1,   support:1.08,loss:.135,damping:.86, spring:1,   throttle:1.4},
  {rise:.118,release:.079,turn:1.07,support:1.055,   loss:.17, damping:.77, spring:1.18,throttle:1},
  {rise:.094,release:.084,turn:1.11,support:1.035, loss:.215,damping:.68,spring:1,   throttle:.87},
  {rise:.102,release:.068,turn:1.1, support:1.01, loss:.105,damping:.8, spring:1.13,throttle:1}
];
const rbFleet = [
  {cg:.535,front:1.32,rear:-1.44,cf:13.6,cr:16.5,roll:.0059,pitch:.0034,axle:.54,inertia:1.65},
  {cg:.508,front:1.353,rear:-1.407,cf:14,cr:16.6,roll:.0051,pitch:.0031,axle:.52,inertia:1.58},
  {cg:.463,front:1.145,rear:-1.3525,cf:14.5,cr:17.8,roll:.0047,pitch:.0035,axle:.6,inertia:1.32},
  {cg:.674,front:1.435,rear:-1.435,cf:13,cr:16.5,roll:.0078,pitch:.0046,axle:.56,inertia:2.25}
];
// Separate road tunes, without the old speed-triggered engine multiplier.
const rbM50 = [111,189,259,314,358,366,339,252];
const rbEJ = [106,176,291,361,388,375,344,261];

function rbConfigure(c,p){
  const mode=+p.physicsMode===4?null:(rbModes[p.physicsMode]||rbModes[0]);
  if(c.rb!==mode){
    c.rb=mode;
    c.rbPitch=c.rbRoll=c.rbHand=c.rbPress=0;
    c.tourPitchRate=c.tourRollRate=0;
    c.rbDirection=0;
    c.arc=c.weaveHeading=null;
    Lw(c);
  }
  if(mode)c.chassis=rbFleet[c.x5?3:usingR3()?2:c.chaser?1:0];
  return mode;
}

function rbSteer(c,dt,input,p,speed,base,gain){
  const mode=c.rb||rbModes[0], car=c.chassis||rbFleet[c.x5?3:usingR3()?2:c.chaser?1:0], weave=c.weaving;
  c.rbWeave=1+.0014*p.weaveBalance;
  const raw=R(input.steer,-1,1), magnitude=Math.abs(raw), sign=Math.sign(raw);
  const feel=R((weave?p.weaveTurn:p.sensitivity)*.01);
  const fast=Su(speed,13,38), angle=Math.abs(c.slip);
  // A held button requests curvature. Include the difference in front/rear
  // tyre compliance, otherwise the available lateral acceleration tends to
  // zero at high speed. Quick taps use less travel than sustained turns.
  const support=mode.support*(weave?c.rbWeave:1);
  const balance=1/car.cf-1/(car.cr*support*(mode===rbModes[3]?.955:1));
  const range=Math.atan(base*He(9,7.94,fast)/(speed*speed+base*9/Math.tan(A0)))+
    (balance*He(.89,.75,fast))*Su(speed,3,14);
  if(sign!==c.rbDirection)c.rbPress=0;
  c.rbDirection=sign;
  if(sign)c.rbPress+=dt;
  const digital=input.digital??(magnitude===1&&!input.wheel);
  const hold=digital?.72+.28*Su(c.rbPress,.035,.28):1;
  const curve=magnitude*(.61+feel*.23+(.39-feel*.23)*magnitude);
  const lock=Q$(p), slide=Su(angle,.065,.30);
  // Only open up counter-lock under driver input. With assists off, a
  // released wheel always centres, even in a spin.
  const returnLock=raw*c.slip>0&&c.u>2?slide:0;
  const strength=He(1,.79+.35*feel,Su(speed,.8,6))*He(mode.turn,mode===rbModes[0]?1.02:1,fast)*(c.touring?.94:1);
  let target=sign*curve*He(range*strength*hold,Math.min(A0,angle+.070),returnLock);
  if(input.wheel&&!digital)target=raw*A0;
  if(c.aim!=null)target=c.aim;
  else if(gain)target=p.classicDrift?Dx(c,$x(c,input,target)):counterSteer(c,input,target,gain,dt);
  if(c.ada?.active)target=adaSteer(c,target);
  target=R(target,-A0,A0);
  const old=c.steer, returning=!sign||old*target<0||Math.abs(old)>Math.abs(target);
  const release=weave?.15-.00114*p.weaveReturn:mode.release*(1.55-.01*(p.steerReturn??55));
  const tau=(input.wheel&&!digital?.034:returning?release:mode.rise*(1.34-.57*feel))*
    (c.touring?1.12:1)*(1-.18*fast)*(1-.38*slide);
  const rate=(1.34+1.12*feel)*(1+.63*returnLock)*(returning?1.3:1);
  let movement=R(Qs(old,target,dt,tau)-old,-rate*dt,rate*dt);
  // Limit changes in rack velocity during self-steer. Keep normal taps
  // and explicit corrections responsive.
  if(c.ada?.classic && c.ada.active && !c.ada.spin && !c.ada.preparing && !input.wheel){
    // Ease rack velocity, including when a digital button is released.
    // Do not filter the calibrated full-lock + handbrake gesture.
    const accel=16+9*Math.abs(raw)+9*slide;
    // After a 360, allow a full-rate catch before restoring the softer limit.
    const comfort=1.04+.26*Math.abs(raw)+.35*Su(Math.abs(c.w),1,2.4);
    const limit=He(comfort,rate,Su(c.ada.recover,0,.4));
    const velocity=Qs(c.steerRate,R(movement/dt,-limit,limit),dt,.026);
    movement=dt*R(velocity,c.steerRate-accel*dt,c.steerRate+accel*dt);
  }else if(c.ada?.blend>.001){
    const dv=dt*(16+14*Math.abs(input.steer));
    const travel=dt*(.94+.28*Math.abs(input.steer));
    const eased=R(R(movement,-travel,travel),(c.steerRate-dv)*dt,(c.steerRate+dv)*dt);
    movement=He(movement,eased,R(c.ada.blend*3));
  }
  c.steer=R(old+movement,-A0,A0);
  if(!target&&Math.abs(c.steer)<.00001)c.steer=0;
  c.steerRate=(c.steer-old)/dt;
  c.lastRim=c.rim;c.rim=-c.steer*lock;c.unwind=0;
  const track=c.x5?.765:usingR3()?In.frontTrack:.74;
  c.frontAngles[0]=Ex(c.steer,-track,base);
  c.frontAngles[1]=Ex(c.steer,track,base);
}

// Resolve pitch and roll as damped oscillators about the road plane.
// Body deflection feeds the wheel loads on the next step.
function rbBody(c,dt,grade,bank,stiffness){
  const mode=c.rb,car=c.chassis,k=stiffness*mode.spring;
  const pitch=13*Math.sqrt(k), roll=11*Math.sqrt(k);
  const damp=mode.damping+(c.touring?.07:0);
  const dive=grade+car.pitch*R(c.rbLong,-14,14)/k;
  const lean=bank+car.roll*R(c.ay,-15,15)/k;
  c.rbPitch+=dt*pitch*((dive-c.pitch)*pitch-2*damp*c.rbPitch);
  c.rbRoll+=dt*roll*((lean-c.roll)*roll-2*damp*c.rbRoll);
  c.pitch=R(c.pitch+c.rbPitch*dt,-.34,.34);
  c.roll=R(c.roll+c.rbRoll*dt,-.32,.32);
}
function rbLoads(c,mass,base,track,stiffness){
  const car=c.chassis, weight=mass*9.81;
  const front=R(-car.rear/base-(c.rbLong)*car.cg/(9.81*base),0,1);
  // Axle cornering stiffness grows more slowly than vertical load.
  c.rbFrontRate=Math.sqrt(R((-car.rear/base)/front,.7,1.35));
  c.rbRearRate=Math.sqrt(R((car.front/base)/(1-front),.7,1.35));
  const transfer=c.ay*car.cg/(9.81*track);
  // Split geometric and sprung transfer. Subtract mean spring compression
  // before normalisation, so a body heave cannot add a second static load.
  const s=c.spring,mean=(s[0]+s[1]+s[2]+s[3])*.25;
  let sum=0;
  for(let n=0;n<4;n++){
    const share=n<2?front:1-front;
    const lateral=transfer*(n<2?car.axle:1-car.axle)*(n%2?-1:1);
    const deflection=(s[n]-mean)*stiffness*c.rb.spring;
    const fraction=share*.5+lateral*.82+deflection*.73;
    sum+=c.load[n]=Math.max(0,fraction)*c.contact[n];
  }
  const scale=sum>0?weight*Math.min(1,c.support*1.34)/sum:0;
  for(let n=0;n<4;n++)c.load[n]*=scale;
}

// Combined-slip brush. Solve the longitudinal spring implicitly against
// wheel inertia. The friction envelope rounds off in BOTH directions,
// with no discontinuous cancellation of the lateral component at lockup.
function rbContact(c,n,dt,forward,side,limit,drive,service,aux,hand,abs,pressure){
  const mode=c.rb,car=c.chassis,front=n<2;
  const speed=Math.hypot(forward,2.4), grip=c.grip[n], inertia=car.inertia;
  const soft=R((1.02-grip)/.54);
  const alpha=Math.atan2(side,speed);
  const relaxed=c.tyreSlip[n]=Qs(c.tyreSlip[n],alpha,dt,
    R((front?.32:.39)*(1+.38*soft)/speed,.008,.046));
  let stiffness=(front?car.cf*c.rbFrontRate:car.cr*c.rbRearRate)*(1-.21*soft)*(.8+.2*pressure);
  if(!front){
    stiffness*=mode.support;
    if(c.weaving)stiffness*=c.rbWeave;
    if(mode===rbModes[3])limit*=.955;
  }
  const radius=c.x5?.37:Ws;
  const spin=c.omega[n]*radius, slip=(spin-forward)/speed;
  const response=dt*radius*radius/inertia;
  const demand=service+aux;
  // Limit only the hydraulic service torque when ABS is enabled. The
  // parking brake and lever always remain able to lock the rear wheels.
  const braking=abs&&Math.abs(forward)>1.3&&demand>0?
    Math.min(demand,limit*radius*R(1.02+(.105+slip*Math.sign(forward))*1.65,.18,1.14)):demand;
  const free=spin+drive*response/radius;
  const impulse=(braking+hand)*response/radius;
  const trial=Math.sign(free)*Math.max(0,Math.abs(free)-impulse);
  const x=(trial-forward)/(speed/15+response*limit);
  const y=-relaxed*stiffness;
  const r2=x*x+y*y, peak=1/Math.sqrt(Math.sqrt(1+r2*r2));
  const sliding=Su(Math.hypot(slip,relaxed),.115,.55);
  const scale=limit*peak*(1-mode.loss*sliding);
  const fx=x*scale, fy=y*scale;
  const reacted=free-fx*response;
  c.omega[n]=R(Math.sign(reacted)*Math.max(0,Math.abs(reacted)-impulse)/radius,-320,320);
  c.rbFx=fx;c.rbFy=fy;
}
