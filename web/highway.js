// One saved driver profile. Register a future route here with its active-map predicate.
const weaveMaps = {desert:()=>desert&&!ridgeActive};
const weaveSliders = {
  weaveSlip:"Подавление заноса", weaveBalance:"Стабилизация", weaveTurn:"Чувствительность руля",
  weaveReturn:"Возврат руля", weaveGrip:"Сцепление"
};
function weaveRoute(){
  for(const name in weaveMaps)if(weaveMaps[name]())return name;
}
function weaveMenu(ui,selection,field){
  if(!(ui.backdrop.hidden?weaveRoute():Object.hasOwn(weaveMaps,selection)))return "";
  return field("weave","Профиль шоссе",["Обычная","Шашки"])+
    ja("Настройки «Шашек»","weave",Object.entries(weaveSliders).map(([k,label])=>field(k,label,0,100)).join("")+
      '<p class="assistNote">При 0% подавления можно свободно уйти в занос. При 100% помощь максимальная. Ручник остаётся доступен.</p>');
}
// Blend in above 90 km/h. Keep parking and slow cornering on the original curve.
function weaveHighSpeedWeight(speed){
  const t=R((speed-25)/17);
  return t*t*(3-2*t);
}
function weaveLimit(speed){
  return A0/(1+speed*speed*.0088);
}
function weaveSteering(c,dt,input,p,speed,lock){
  // The range at full input follows a bicycle-model lateral acceleration envelope.
  const steer=R(input.steer,-1,1), sensitivity=p.weaveTurn*.01;
  const gain=.64+.68*sensitivity;
  const limit=weaveLimit(speed);
  const target=R(steer*(.72+.28*Math.abs(steer))*limit*gain,-A0,A0);
  const returning=steer*c.steer<=0||Math.abs(c.steer)>Math.abs(target);
  const response=returning ? .15-.00112*p.weaveReturn : .112-.062*sensitivity;
  const tau=response*(1-.24*weaveHighSpeedWeight(c.u));
  const old=c.steer;
  c.steer=Qs(old,target,dt,tau);
  if(!steer&&Math.abs(c.steer)<.00004)c.steer=0;
  c.steerRate=(c.steer-old)/dt;
  // Interpolation drives both the steering wheel and the hand rig.
  c.lastRim=c.rim;
  c.rim=-c.steer*lock;
  c.unwind=0;
  const track=usingR3()?In.frontTrack:.74;
  c.frontAngles[0]=Ex(c.steer,-track);c.frontAngles[1]=Ex(c.steer,track);
}
function weaveAssist(c,dt,input,p,base){
  if(c.airborne||c.park||input.hand||c.u<2||c.impact>.18){c.weaveHeading=null;return}
  const contact=R(c.support)*R((c.u-2)/7);
  const hold=p.weaveBalance*.01, slip=p.weaveSlip*.01;
  const allowed=(.68+.12*slip)*9.81*Math.min(c.grip[0],c.grip[1])/c.u;
  const desired=R(c.u*Math.tan(c.steer)/base,-allowed,allowed);
  const across=Math.abs(c.v)/Math.max(4,c.u);
  const recover=slip*R((across-.012)/.10);
  // At highway speeds, damping only excess yaw leaves the old turn carrying
  // through a reversal. Track the filtered wheel command in both directions.
  // Never aim at a lane or the road axis. Fade out when freely drifting.
  const fast=weaveHighSpeedWeight(c.u)*(1-(1-slip)*R((across-.03)/.08));
  const error=c.w-desired;
  const rate=hold*(Math.abs(input.steer)<.025?8:3.4)*(1-fast)+recover*6;
  if(error*c.w>0)c.w-=error*(1-Math.exp(-dt*contact*rate));
  if(fast && hold && contact){
    const command=c.steer/weaveLimit(c.u);
    // A front tyre on sand or wet asphalt limits the requested turn rate.
    let goal=R(command*1.04,-1.24,1.24)*allowed;
    // Above 80% help, unwind the small heading error after a short button press.
    // The target is the heading before that manoeuvre. No lane or position lock.
    if(slip>.8&&!input.wheel&&across<.09){
      if(Math.abs(input.steer)>.025){
        if(c.weaveHeading==null||c.weaveRelease>.15){c.weaveHeading=c.yaw;c.weaveAge=0}
        c.weaveAge+=dt;c.weaveRelease=0;
      }else if(c.weaveHeading!=null){
        c.weaveRelease+=dt;
        const err=c.weaveHeading-c.yaw;
        if(c.weaveAge>1.5||c.weaveRelease>1.3||Math.abs(err)>.15)c.weaveHeading=null;
        else{
          const mix=R((slip-.8)*5)*R(c.weaveRelease/.06)*fast;
          goal=He(goal,R(err*5.7,-allowed,allowed),mix);
        }
      }
    }else c.weaveHeading=null;
    c.w=Qs(c.w,goal,dt,1/(contact*hold*fast*38));
  }
  if(!fast||!hold||!contact)c.weaveHeading=null;
  c.v*=Math.exp(-dt*contact*slip*(4+recover*10+fast*12));
}
function rollImpulse(c,side,along,lateral,kind){
  if(c.rollSpeed||Math.abs(c.rollAngle)>.1||Math.abs(side)<.48||Math.abs(along)>1.95||
    kind==="post"||kind==="sign"||kind==="snow"||c.airborne)return;
  // Only a sideways impulse lifts the opposite wheels. Corner hits mostly produce yaw.
  const arm=R(1-.24*Math.abs(along));
  const load=R((c.ay||0)*Math.sign(side)/10,-1,1);
  const delta=Math.abs(lateral)*arm;
  const threshold=(c.volvex||he?20.5:19)-1.4*load;
  if(delta<threshold)return;
  c.rollSpeed=Math.sign(side)*Math.min(5.8,1.9+.26*(delta-threshold));
  c.launchSpeed=Math.min(2.6,.12*(delta-threshold));
}
