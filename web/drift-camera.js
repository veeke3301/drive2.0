// Sweep the camera arm in the horizontal plane of the game's static collision boxes.
function driftArm(world, car, dx, ds, reach) {
  function sweep(list){
    if(!list)return;
    for(const box of list){
      if(box.kind!=="wall" && box.kind!=="bank" && box.kind!=="building")continue;
      if(!box.w)continue;
      const x=car.x-box.x, s=car.s-box.s;
      if(Math.abs(x)>reach+box.bound+.24 || Math.abs(s)>reach+box.bound+.24)continue;
      let near=0,far=reach;
      for(let k=0;k<2;k++){
        const a=k?box.fx:box.rx, b=k?box.fs:box.rs;
        const origin=x*a+s*b, dir=dx*a+ds*b, size=(k?box.l:box.w)+.24;
        if(Math.abs(dir)<1e-6){
          if(Math.abs(origin)>size){far=-1;break}
        }else{
          const lo=(-size-origin)/dir, hi=(size-origin)/dir;
          near=Math.max(near,Math.min(lo,hi));
          far=Math.min(far,Math.max(lo,hi));
        }
      }
      if(near<=far)reach=near;
    }
  }
  if(dmCity){
    const walls=dmPrep().walls;
    const start=dmKey(car.x,car.s,32),end=dmKey(car.x+dx*reach,car.s+ds*reach,32);
    sweep(walls.get(start));
    if(start!==end)sweep(walls.get(end));
  }else{
    const first=Math.floor((car.s-reach)/48),last=Math.floor((car.s+reach)/48);
    for(let i=first;i<=last;i++)sweep(world.tiles?.get(i)?.userData.colliders);
    if(desert && last<0 && car.s>-36)sweep(world.tiles?.get(0)?.userData.colliders);
  }
  return Math.max(.72,reach);
}

function driftCamera(view,car,f,dt,origin,rush){
  const cam=view.camera, speed=Math.hypot(car.u,car.v);
  const smooth=x=>{x=R(x);return x*x*(3-2*x)};
  const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
  // Suppress tiny tyre movements and fade the side bias approaching reverse.
  const forward=smooth((car.u+speed*.65)/Math.max(1,speed*.65));
  const slip=Math.atan2(car.v,Math.max(.5,car.u));
  const bias=forward*smooth((speed-2)/7)*smooth((Math.abs(slip)-.018)/.13);
  const angle=R(slip,-1.47,1.47)*bias*f.camSwing*.01;
  // If the player switches to DRIFT CAM mid-turn, start on the
  // trajectory. An existing camera keeps its actual pre-turn azimuth.
  const heading=car.yaw+(car.spinView===2?Math.atan2(car.v,car.u):angle);
  const h=car.h-.55*R(car.h-car.plane,0,.9);
  const pace=f.speedFX?smooth(speed/52)+.42*rush:0,slide=smooth(Math.abs(angle)/1.1);
  let d=view.driftRig;
  if(!d || d.car!==car || d.reset!==car.resetId || Math.hypot(d.x-car.x,d.s-car.s)>16){
    d=view.driftRig={car,reset:car.resetId,yaw:heading,goal:heading,h,pitch:car.pitch,
      pace,slide,bank:0,arm:0,phase:0,hold:0,recover:0};
  }
  d.x=car.x;d.s=car.s;
  const time=.038+.00125*f.camSmooth;
  const blend=t=>1-Math.exp(-dt/t);
  // Lock the world-space boom direction from the qualified gesture,
  // letting the car rotate under it. A short handbrake tap has no tail.
  if(car.spinView===2){d.hold=.32;d.recover=2.4}
  else d.hold=Math.max(0,d.hold-dt);
  d.h+=(h-d.h)*blend(.075);
  if(!car.spinView && !d.hold){
    // A brake interruption may leave the car pointing backwards.
    // Reacquire on the shortest arc without whipping around the car.
    const lag=d.recover?time+.18:time, maxStep=(d.recover?1.95:4.9)*dt;
    d.goal+=wrap(heading-d.goal)*blend(lag*.55);
    d.yaw+=R(wrap(d.goal-d.yaw)*blend(lag),-maxStep,maxStep);
    if(d.recover){
      d.recover=Math.max(0,d.recover-dt);
      if(Math.abs(wrap(heading-d.yaw))<.035 && Math.abs(wrap(d.goal-d.yaw))<.035)d.recover=0;
    }
    d.pitch+=(R(car.pitch,-.32,.32)-d.pitch)*blend(.21);
    d.pace+=(pace-d.pace)*blend(.38);
    d.slide+=(slide-d.slide)*blend(.21);
    d.bank+=(R((car.ay||0)*.0015,-.018,.018)-d.bank)*blend(.24);
  }
  d.phase+=dt*(22+speed*.68);
  const yaw=d.yaw-view.look[0]*1.8, dx=-Math.sin(yaw),ds=-Math.cos(yaw);
  const distance=f.camDistance*.1+(car.x5?.58:0)+.58*d.pace+.52*d.slide+Math.max(0,1.55-cam.aspect)*2;
  const limit=driftArm(view.world,car,dx,ds,distance);
  // Pull in instantly, ease out when clear. Lift above the roof at close quarters.
  d.arm=(!d.arm || dt===0 || limit<d.arm)?limit:d.arm+(limit-d.arm)*blend(.26);
  const close=smooth((3.9-d.arm)/2.6);
  const x=car.x+dx*d.arm,s=car.s+ds*d.arm;
  const roof=car.x5?.38:0;
  let y=d.h+roof+f.camHeight*.01+.17*d.slide+.12*d.pace-d.pitch*d.arm-view.look[1]*1.8+1.85*close;
  for(let i=1;i<=3;i++){
    const a=i/3,station=car.s+ds*d.arm*a;
    const floor=vt(station,car.x+dx*d.arm*a-we(station))+.56;
    y=Math.max(y,d.h+1+(floor-d.h-1)/a);
  }
  const lead=yaw+R(wrap(d.goal-d.yaw),-.34,.34)*.54;
  const ahead=2.15+.62*d.pace;
  cam.position.set(x,y,origin-s);
  cam.lookAt(car.x+Math.sin(lead)*ahead,He(d.h,car.h,.34)+.82+roof*.5+d.pitch*ahead,
             origin-car.s-Math.cos(lead)*ahead);
  if(f.shake)cam.rotateX(Math.sin(d.phase)*.0018*R(speed/18)*R(.16+(car.rough||0)*2));
  cam.rotateZ(d.bank*(1-f.camLevel*.01));
  cam.fov=R(f.fov-17+6*d.pace+2*d.slide+12*close+Math.max(0,1.45-cam.aspect)*32,38,98);
}
