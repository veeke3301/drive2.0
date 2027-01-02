// DRIVE 0.9.9 — Adaptive Drive Assist. SI, body axes +u forward, +v right.
// This module writes controls only. Only classic corner help reads the road.
const adaSpinKmh=100;
const adaTunes = [
  // prediction horizon, slip budget, drift bias, yaw servo frequency
  [.114,.097,1,5.7],   // E34
  [.127,.112,1.05,5.9],// JZX
  [.098,.083,.90,6.3], // STI
  [.151,.089,.84,4.8]  // X5
];
// Shared by the settings panel, HUD and physics. The original controller
// is opt-in. Existing classic saves use the updated 0.6.0 response.
function adaClassic(p) {
  return !!(p.legacyAids && p.easyDrift && p.classicDrift && !p.original060);
}
function originalSpin(p){
  return !!(p.aidMode && p.legacyAids && p.original060 && p.easyDrift && p.classicDrift);
}
function adaAvailable(p) {
  return !!(p.aidMode??2) && (!p.legacyAids || adaClassic(p));
}
function adaState(c,p) {
  const mode=+(p.aidMode??2), classic=!!mode&&adaClassic(p);
  const legacy=!!mode&&!!p.legacyAids&&!classic;
  let a=c.ada;
  if(!a || a.source!==p || a.mode!==mode || a.legacy!==legacy || a.classic!==classic || a.chassis!==c.rb) {
    Lw(c); c.arc=c.aim=null;
    c.ada=a={source:p,mode,legacy,classic,classicAngle:0,chassis:c.rb,input:{},prefs:legacy?p:Object.assign(Object.create(p),{
      easyDrift:false,classicDrift:false,magic:false,esp:false,assist:0,weaveGrip:0,weaveBalance:0,weaveSlip:0
    }),cut:0,esc:0,correction:0,weight:0,intent:0,dir:0,landing:0,air:0,hold:0,latch:false,
      rack:0,blend:0,spin:0,recover:0,manual:0,integral:0,demand:0,active:false};
    if(!mode||legacy)c.cruise=false;
  }
  if(!legacy){
    a.prefs.abs=!!mode&&p.abs!==false;
    a.prefs.weave=mode?p.weave:0;
  }
  return a;
}
function adaCancel(c) {
  if(!c)return;
  c.cruise=false;
  c.ada=null;
}
function adaCruise(c,a,t,dt,speed) {
  if(!c.running||c.park||t.brake>.02||t.clutch||c.gear<=0||c.impact>0||c.bogged||c.u<-.5||a.spin)c.cruise=false;
  if(!c.cruise){a.integral=a.demand=0;return}
  // PI with conditional integration. Wheel spin is not ground speed.
  const goal=a.source.cruiseKmh/3.6, error=goal-speed;
  const coasting=t.hand||c.support<.65||t.gas>.03||Math.abs(c.slip)>.82;
  const feed=.07+.00031*goal*goal+R(c.grade*2,-.23,.38);
  const request=.24*error+a.integral+feed;
  // Bleed off the extra pedal accumulated in a bend. Otherwise the PI
  // keeps accelerating after the tyres regain longitudinal grip.
  if(a.classic && Math.abs(c.slip)>.085)a.integral=Qs(a.integral,0,dt,.28);
  else if(!coasting&&c.shiftTime<=0&&((request<1&&error>0)||(request>0&&error<0)))
    a.integral=R(a.integral+.115*error*dt,-.35,.73);
  a.demand=Qs(a.demand,coasting?0:R(request,-.24,1),dt,coasting?.06:.14);
  if(coasting)return;
  t.gas=Math.max(t.gas,a.demand);
  if(error<-.7&&Math.abs(c.slip)<.12)t.brake=Math.max(0,-a.demand);
}

// Measure an accumulated turn, not an absolute compass heading. A second
// gesture in reverse uses the remaining angle to the momentum vector.
function adaGesture(c,a,t,dt,speed){
  const sign=Math.sign(t.steer), full=t.hand&&Math.abs(t.steer)>=.96&&(t.digital||t.rimTouch||t.wheel);
  if(!full){a.hold=0;a.latch=false}
  else if(a.spin)a.latch=true;
  const brake=t.brake>.02;
  if(a.spin)a.elapsed+=dt;
  a.recover=Math.max(0,a.recover-dt);
  if(a.spin&&(brake||c.impact>0||c.park||c.support<.32||t.clutch||
     t.steer*a.spin<-.69||speed<2.8||a.elapsed>6)){
    a.spin=0;a.manual=1;
    a.latch=!!full;a.intent=a.esc=a.cut=0;
  }
  if(a.manual){
    // No target attitude on cancellation. Brake torque and momentum decide
    // whether the car stops, rolls backwards or keeps sliding.
    if(speed<1.6||c.u>0&&Math.abs(c.v)<speed*.12&&Math.abs(c.w)<.48&&!brake)a.manual=0;
    if(a.latch){t.hand=false;t.steer=0}
  }
  a.slow=false;
  if(!a.spin&&full&&!a.latch&&!brake&&!t.clutch&&c.running&&!c.park&&!c.bogged&&c.support>.72){
    if(!a.hold||sign!==a.direction){
      a.direction=sign;a.hold=0;a.origin=c.yaw;a.reverse=c.u<0;
      a.entrySpeed=speed;
      a.goal=a.reverse?Math.PI-Math.atan2(sign*c.v,-c.u):Math.PI*2;
    }
    a.hold+=dt;
    if(a.hold>=(a.reverse?.2:.4)){
      if(a.entrySpeed>=(a.reverse?5:adaSpinKmh/3.6)&&speed>3){
        a.spin=sign;a.elapsed=0;a.latch=true;a.manual=0;
        a.esc=a.cut=a.intent=0;c.cruise=false;
      }else a.slow=!a.reverse;
    }
  }else if(!a.spin){a.hold=0}
  if(a.spin){
    const done=(c.yaw-a.origin)*a.spin, left=a.goal-done;
    a.progress=done;
    const rate=c.w*a.spin;
    // Build yaw on locked rears, unwind while broadside, then use opposite
    // lock as the car rolls backwards. Start recovery earlier at high speed.
    const fast=Su(a.entrySpeed,25,53);
    // Extra speed increases the side-wind moment while broadside. Keep
    // front force available longer instead of stalling halfway through.
    const wind=c.rb?Su(a.entrySpeed,51,67):0;
    const pivot=2.65-.09*fast+.16*wind;
    if(left<1.70&&speed>8)a.turn=0;
    else if(a.reverse||done>pivot)a.turn=-1;
    else a.turn=done<1.05+.55*wind?1:.4*wind;
    t.hand=!a.reverse&&done<(c.rb?2.90:.92);
    t.gas=0;t.clutch=true;
    if(left<.15+Math.max(0,rate)*.14){a.spin=0;a.manual=0;a.hold=0;a.recover=.95}
  }else if(a.latch&&!a.manual){t.hand=false;t.steer=0}
}

// Invert the monotone pre-saturation branch of the Fiala brush model.
// The actual tyre forces still come exclusively from the chassis.
function adaBrush(force,capacity,stiffness) {
  const q=R(Math.abs(force)/Math.max(100,capacity),0,.973);
  return Math.sign(force)*Math.atan(3*(1-Math.cbrt(1-q))/stiffness);
}
function adaUpdate(c,a,dt,input,mass,iz,base,radius){
  if(a.legacy){
    // Observe the gesture without touching the original drift inputs.
    if(!originalSpin(a.source))return input;
    const t=Object.assign(a.input,input), was=a.spin;
    adaGesture(c,a,t,dt,Math.hypot(c.u,c.v));
    a.active=!!a.spin;
    if(a.spin&&!was){
      Lw(c); c.arc=c.aim=null;
      a.spinPrefs=Object.assign(Object.create(a.source),{classicDrift:false,easyDrift:false,magic:false,esp:false,assist:0});
    }
    return a.spin||was||a.latch?t:input;
  }
  if(!a.mode)return input;
  const p=a.source,t=a.input;
  t.steer=input.steer;t.hand=input.hand;t.gas=input.gas;t.brake=input.brake;t.clutch=input.clutch;
  t.digital=input.digital;t.wheel=input.wheel;t.rimTouch=input.rimTouch;
  const speed=Math.hypot(c.u,c.v);
  adaGesture(c,a,t,dt,speed);
  // Keep the existing 360 calibration for a qualifying full-lock hold.
  a.preparing=!!a.hold && a.entrySpeed>=(a.reverse?5:adaSpinKmh/3.6);
  adaCruise(c,a,t,dt,speed);
  const master=R(+p.adaPower*.01)*(a.mode===1?.59:1);
  a.active=!!a.spin||!!master&&!a.manual;
  if(!a.active||a.spin){a.classicAngle=a.rack=a.blend=a.esc=a.cut=a.weight=0;return t}
  const index=c.x5?3:usingR3()?2:c.chaser?1:0,car=rbFleet[index],tune=adaTunes[index];
  const awd=index>=2;
  let front=0,rear=0,slip=0,load=0,compression=0;
  for(let n=0;n<4;n++){
    const normal=c.load[n],capacity=c.grip[n]*normal;
    if(n<2)front+=capacity;else rear+=capacity;
    load+=normal;
    compression+=Math.abs(c.spring[n]);
    if((n>=2||awd)&&normal>mass*.48){
      const theta=n<2?c.frontAngles[n]:0;
      const arm=c.x5?.765:index===2?(n<2?In.frontTrack:In.rearTrack):.74;
      const vx=(c.u-c.w*(n%2?arm:-arm))*Math.cos(theta)+(c.v+c.w*car.front)*Math.sin(theta);
      slip=Math.max(slip,(c.omega[n]*radius-vx)/Math.max(5,Math.abs(vx)));
    }
  }
  const mu=p.adaSurface?R((front+rear)/Math.max(300,load),.24,1.35):1;
  const soft=R((1.02-mu)/.68);
  const unloaded=R(1-rear/Math.max(1,mass*9.81*mu*car.front/base));
  if(c.support<.48)a.air+=dt;
  else if(a.air>0){a.landing=Math.max(a.landing,R(a.air*5));a.air=0}
  a.landing=Math.max(0,a.landing-dt*1.9);
  const bump=R(a.landing+.45*R(compression*3)+.26*unloaded+.18*R(c.shock));
  const contact=Su(c.support,.28,.92)*Su(c.u,2,6)*(c.impact>0||c.park||c.bogged?0:1);
  const beta=Math.atan2(c.v,Math.max(c.u,3));
  const course=R((c.u*c.ay-c.v*c.ax)/Math.max(25,speed*speed),-2,2);
  // During a transition the yaw rate changes sign before sideslip does.
  // Reserve extra lead while stored rotation can overshoot the next slide.
  const swinging=Su(Math.abs(c.w-course),.56,1.22)*Su(speed,10,19);
  const lead=tune[0]*(1+.32*soft+.24*bump+.85*swinging);
  const rate=R(course-c.w,-2.8,2.8);
  const predicted=beta+lead*rate, angle=Math.abs(predicted);
  const drift=R(+p.adaDrift*.01),stability=R(+p.adaStability*.01);
  const counter=R(+p.adaCounter*.01);
  const entry=t.hand&&Math.abs(t.steer+c.w)>.16;
  const power=t.gas>.59&&Math.abs(t.steer)>.31&&angle>.102&&slip>.105;
  if(entry||power&&a.intent<.05)a.dir=Math.sign(t.steer||c.w);
  if(entry||power)a.intent=1;
  else {
    const driving=!a.classic||Math.abs(t.steer)>.08||input.gas>.15;
    const sustain=driving&&(angle>.08||c.cruise&&Math.abs(t.steer)>.35)&&(t.gas>.14||c.cruise);
    const decay=a.classic ? .21*(1-Su(input.gas,.28,.62)) : .21;
    a.intent=Math.max(0,a.intent-dt*(t.brake>.07?6:sustain?decay:1.55));
  }
  if(a.intent&&!entry&&a.dir*c.w<-.18&&a.dir*predicted>.08)a.dir=-a.dir;
  const intent=a.intent*drift*contact;
  const guided=a.classic&&!a.preparing;
  const angleLimit=Math.min(.70,p.adaAngle*Math.PI/180*tune[2]);
  let wanted=-a.dir*angleLimit*intent*(.58+.42*R(Math.max(t.gas,c.cruise?.65:0)+(t.hand?.65:0)));
  if(a.classic){
    // Use the progressive throttle response of $x. A short handbrake
    // initiates rotation, then the driver controls the angle. Signed
    // filtering lets opposite inputs cross zero without a step in yaw.
    const pedal=c.cruise?Math.max(.58,input.gas):He(c.throttle,input.gas,.46);
    const turn=a.dir*t.steer;
    const request=R(.025+.80*pedal*(.57+.43*pedal)+.175*turn)*(.58+.42*Su(pedal,.10,.46));
    const goal=-a.dir*angleLimit*intent*request*(1-R(t.brake*3));
    const tau=goal*a.classicAngle<0 ? .085 : Math.abs(goal)>Math.abs(a.classicAngle) ? .068 : .16;
    a.classicAngle=Qs(a.classicAngle,goal,dt,tau);
    if(guided)wanted=a.classicAngle;
  }
  // beta' = course rate - yaw rate. Use a short prediction to catch a
  // breakaway before a large angle develops, then allow a deliberate slide.
  // Feed the projected slip error and its rate into the same rack as
  // $x. Fade the correction as the front axle unloads on crests.
  const trail=R(front/(mass*9.81*(-car.rear/base)))*Math.min(c.contact[0],c.contact[1]);
  const following=guided?Su(angle,.025,.165)*intent*trail:0;
  const error=predicted-wanted, excess=Math.max(0,(intent>.15?-a.dir:Math.sign(predicted))*error-.055);
  const delay=a.mode===1?.021:0;
  const rolling=predicted*c.w>0?Su(speed,6,13):1;
  const risk=Su(angle,.049-.012*soft+delay,.225-.033*soft+delay)*rolling;
  const desired=course+R(3.35*error,-1.7,1.7);
  const yawAccel=R((desired-c.w)*tune[3],-8,8);
  const force=(iz*yawAccel-car.rear*mass*c.ay)/base;
  const align=Math.atan2(c.v+car.front*c.w,Math.max(c.u,3));
  const solution=align+adaBrush(force,front,car.cf*(1-.21*soft))+.076*swinging*rate
    +following*(.068*rate+.18*error)*tune[2];
  const override=predicted*t.steer>0?Math.abs(t.steer):0;
  // Reuse the 0.6.0 throttle / opposite-lock law, without its route
  // follower or chassis forces. Unload the rack at lift-off and leave
  // emergency catches to the predictive controller.
  const grip=Su(-a.dir*beta,.025,.17)*intent*trail*counter*master;
  const blend=grip*(1-.82*swinging)*(1-override);
  a.blend=Qs(a.blend,blend,dt,blend>a.blend?.065:.095);
  const classic=$x(c,t,solution,a.dir,1,car.front);
  const offset=R(classic-solution,-.105,.105)*a.blend*(1-.37*following);
  a.rack=Qs(a.rack,offset,dt,.052);
  a.correction=R(solution+a.rack,-A0,A0);
  // At walking speed the CG moves sideways in a tight turn even when
  // the rear axle is tracking. Distinguish this from actual rear slip.
  a.entry=contact*intent*master*Su(speed,4,8)*(1-Su(speed,11,18))*Su(Math.abs(t.steer),.32,1)*
    (1-Su(-a.dir*predicted,.08,.28))*R(1.7*a.dir*t.steer);
  if(guided)a.entry*=.68+.32*R(Math.abs(wanted)*2);
  const need=R(master*counter*(1.17+.54*risk+(a.mode===1?1.06*risk*risk:0)));
  a.weight=Qs(a.weight,contact*Math.max(risk,R(following*1.11))*need*(1-.42*override*(1-swinging)),dt,.038);
  a.sensitivity=1-contact*master*Su(speed,16,54)*(.055+.13*soft+.17*bump);
  const danger=Su(excess,.055,.245)*Su(-Math.sign(beta)*rate,-.24,.6);
  const emergency=R(danger+.36*bump*Su(angle,.02,.15)+.48*swinging);
  a.esc=Qs(a.esc,t.hand?0:contact*master*stability*emergency*Math.min(front*.43*radius,1550),dt,.061);
  const budget=tune[1]+.067*soft+.31*intent;
  const spin=Su(slip,budget,budget+.29);
  const torque=R(p.adaTraction*.01)*master;
  const reduce=R((spin*(1-.58*intent)+.57*danger+.24*bump)*torque*1.68,0,.93);
  a.cut=Qs(a.cut,(t.hand||c.bogged?0:reduce*contact)+
    (c.u>=0&&!c.bogged&&!t.hand?torque*Su(slip,budget,budget+.4)*(1-Su(c.u,2,6)):0),dt,reduce>a.cut?.046:.13);
  return t;
}
function adaSteer(c,target) {
  const a=c.ada;
  if(a.spin)return a.spin*A0*a.turn;
  const base=He(He(target*a.sensitivity,Math.sign(target)*A0,a.entry),a.correction,a.weight);
  return a.bend?.weight?He(base,a.bend.angle,a.bend.weight):base;
}

// Use the 0.6.0 road scan only on bends. Feed the rack, never the body.
function adaCorner(c,a,t,wet,dt){
  const u=c.u;
  if(!a.source.cornerHelp||!a.active||a.spin||a.preparing||a.recover||t.hand||t.wheel||
     c.park||c.gear<=0||c.impact||c.bogged||c.explore||u<4||Gn(c.s)||c.support<.5){
    a.bend=null;return;
  }
  const r=Ie&&Nn(c.x,c.s);
  if(Ie&&(!r||Math.min(r.d,r.r.length-r.d)<9)){a.bend=null;return}
  const dir=r&&Math.cos(r.yaw-c.yaw)<0?-1:1;
  const heading=r?r.yaw+(dir<0?Math.PI:0):ft(c.s);
  const offset=r?dir*r.offset:c.x-we(c.s);
  if(Math.abs(offset)>5.6||Math.cos(c.yaw-heading)<.72){a.bend=null;return}
  const b=a.bend??={scanAt:0,weight:0,angle:0,tail:0};
  if(c.clock>=b.scanAt){Y$(c,b,wet,u,false,r,dir);b.limit*=.78}
  const look=R(4+.55*u,7,26);
  const ds=look*Math.cos(heading);
  const curve=r?Mw(r,dir,look):Tw(c.s+ds,6);
  const here=r?Mw(r,dir,0):Tw(c.s);
  if(Math.max(Math.abs(curve),Math.abs(here))>.00085){
    if(!b.tail&&!b.weight)b.lane=R(offset,-1.7,1.7);
    b.tail=.68;
  }else b.tail=Math.max(0,b.tail-dt);
  const free=1-Su(Math.abs(t.steer),.04,.7);
  const grip=1-Su(Math.abs(c.slip),.10,.32);
  b.weight=Qs(b.weight,(b.tail?1:0)*free*grip*R(a.source.adaPower/75),dt,free<.5?.055:.13);
  if(b.weight<.001&&!b.tail)b.weight=0;
  if(!b.weight)return;
  const point=r&&Dn(r.r,r.d+dir*look,dir*b.lane);
  if(r&&!point){a.bend=null;return}
  const x=r?point.x-c.x:we(c.s+ds)+b.lane-c.x;
  const z=r?point.s-c.s:ds;
  const k=2*(x*Math.cos(c.yaw)-z*Math.sin(c.yaw))/Math.max(4,x*x+z*z);
  b.angle=R(Math.atan((c.x5?2.87:2.76)*k)+.003*u*R(u*k,-.8,.8),-.42,.42);
}
