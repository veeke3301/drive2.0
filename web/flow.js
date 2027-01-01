// The analytic convoy seeds the far end of each stream. Only this bounded
// neighbourhood needs car following, contact response or network bandwidth.
function freshFlow(density){
  return {density,cars:[],scan:0,think:0,anchors:[]};
}
function lanePose(n){
  const turn=ft(n.s),lane=n.dir*1.85+n.offset;
  n.x=we(n.s)+lane;n.h=desertY(n.s,lane);
  n.yaw=turn+(n.dir<0?Math.PI:0)+n.spin;
}
function populateFlow(flow,drivers,clock){
  const distance=(s,list)=>list.reduce((d,p)=>Math.min(d,Math.abs(s-p.s)),Infinity);
  flow.cars=flow.cars.filter(n=>distance(n.s,drivers)<455);
  for(const d of drivers){
    const arrived=distance(d.s,flow.anchors)>135;
    desertTraffic({s:d.s,clock},417,n=>{
      const dist=Math.abs(n.s-d.s);
      if(!arrived && dist<350 || flow.cars.length>=80 || drivers.some(c=>Math.abs(c.s-n.s)<19))return;
      if(flow.cars.some(a=>a.id===n.id||a.dir===n.dir&&Math.abs(n.s-a.s)<29))return;
      n.cruise=n.u*(.89+.26*An(n.id+51));
      n.offset=n.x-we(n.s)-n.dir*1.85;
      n.acc=n.spin=n.kick=n.bruise=n.hazard=n.shove=0;
      flow.cars.push(n);
    });
  }
  flow.anchors=drivers.map(d=>({s:d.s}));
}
function followRoad(cars,drivers,time){
  for(const n of cars){
    let gap=134,lead=50;
    function obstacle(a,player){
      if(a===n||a.active===false)return;
      const ds=(a.s-n.s)*n.dir;
      if(ds<=0||ds>gap+6)return;
      const angle=a.yaw-ft(a.s),across=a.x-we(a.s)-n.dir*1.85-n.offset;
      const width=.88+Math.abs(Math.cos(angle))*.88+Math.abs(Math.sin(angle))*2.28;
      const drift=player?(a.u*Math.sin(angle)+(a.v||0)*Math.cos(angle)):0;
      if(Math.abs(across)>width+.12&&Math.abs(across+R(drift,-5,5)*Math.min(.6,ds/35))>width)return;
      const dist=ds-2.34-2.32*Math.abs(Math.cos(angle))-.86*Math.abs(Math.sin(angle));
      if(dist<gap){gap=dist;lead=n.dir*(a.u*Math.cos(angle)-(a.v||0)*Math.sin(angle))}
    }
    for(const a of cars)obstacle(a,false);
    for(const a of drivers)obstacle(a,true);
    const speed=Math.max(0,n.u),closing=speed-lead;
    // Occasional moving queue behind a slower driver, not a lane-wide hard stop.
    const wave=An(n.id+25)<.145 ? R((Math.sin(time*.084+n.id)-.38)*2):0;
    const target=n.hazard>0?0:n.cruise*(1-.63*wave);
    const headway=1.12+.46*An(n.id+84);
    const safe=2.6+Math.max(0,speed*headway+speed*closing/6.6);
    const emergency=gap<1.6 || (closing>1 && gap/closing<1.07);
    const free=target>0?2.45*(1-(speed/target)**4):-6;
    n.acc=emergency?-9.4:R(free-2.45*(safe/Math.max(.5,gap))**2,-7,2.45);
    n.braking=n.acc<-.84||n.hazard>0||speed<.5;
    n.emergency=emergency;
  }
}
function dentTraffic(n,impulse,side){
  if(impulse<1.05)return;
  n.bruise=R(n.bruise+impulse*.038);
  n.hazard=Math.max(n.hazard,Math.min(11,2+impulse*.47));
  n.kick=R(n.kick+side*impulse*.085,-4,4);
  n.spin=R(n.spin+side*impulse*.015,-.88,.88);
  n.acc=-6.7;n.braking=true;
}
function chainContacts(cars){
  for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++){
    const a=cars[i],b=cars[j],ds=b.s-a.s;
    if(Math.abs(ds)>4.61||Math.abs(a.x-b.x)>1.72)continue;
    const sign=ds<0?-1:1,overlap=(4.61-Math.abs(ds))*.5*sign;
    a.s-=overlap;b.s+=overlap;
    const transfer=(a.u*a.dir-b.u*b.dir)*sign*.54;
    if(transfer<=0)continue;
    a.u-=transfer*sign*a.dir;b.u+=transfer*sign*b.dir;
    const side=a.x>b.x?1:-1;
    dentTraffic(a,transfer,side);dentTraffic(b,transfer,-side);
  }
}
function runFlow(flow,drivers,time,dt,patrols){
  if(!flow.density||!drivers.length)return;
  flow.scan-=dt;flow.think-=dt;
  if(flow.scan<=0){populateFlow(flow,drivers,time);flow.scan=.38}
  const cars=flow.cars;
  if(flow.think<=0){followRoad(cars,patrols?.length?drivers.concat(patrols):drivers,time);flow.think=.06}
  for(const n of cars){
    n.hazard=Math.max(0,n.hazard-dt);
    n.u=n.u<0?Math.min(0,n.u+dt*7):Math.max(0,n.u+dt*n.acc);
    n.s+=n.dir*n.u*Math.cos(ft(n.s))*dt;
    n.offset=R(n.offset+n.kick*dt,-2.36,2.36);
    n.kick*=Math.exp(-dt*2.1);
    if(!n.hazard){
      n.spin*=Math.exp(-dt*2);
      n.offset+=(.065*Math.sin(n.s*.013+n.id)-n.offset)*Math.min(1,dt*1.6);
    }
    lanePose(n);
  }
  chainContacts(cars);
}
function contactFlow(c,n,local){
  if(Math.abs(n.s-c.s)>5.4||Math.abs(n.x-c.x)>5.4)return;
  const u=c.u,v=c.v,x=c.x,s=c.s;
  if(!GT(c,n,0,0)||!local)return;
  const th=c.yaw-n.yaw;
  const along=(u-c.u)*Math.cos(th)-(v-c.v)*Math.sin(th);
  const side=(u-c.u)*Math.sin(th)+(v-c.v)*Math.cos(th);
  n.u=R(n.u+along,-32,68);
  n.s+=s-c.s;n.offset=R(n.offset+x-c.x,-2.36,2.36);
  dentTraffic(n,Math.hypot(along,side),Math.sign((n.x-x)||side||1));
  lanePose(n);
}
function desertPhysics(car,dt){
  car.traffic.active=false;car.flow=null;
  const online=st?.connected&&st.stage?.map==='desert';
  const density=online?st.stage.density:ve.desertDensity;
  if(!density||st?.drivingRace){car.highway=[];car.stream=null}
  else if(online){
    car.highway=roomTraffic(st,car);
  }else{
    if(!car.stream||car.stream.density!==density||car.stream.reset!==car.resetId){
      car.stream=freshFlow(density);car.stream.reset=car.resetId;
    }
    runFlow(car.stream,[car],car.clock,dt,ve.police?car.pursuit?.units:null);
    car.highway=car.stream.cars;
  }
  for(const n of car.highway)contactFlow(car,n,!online);
  policePhysics(car,dt,online?st:null);
}
function drawFlow(car,visit){
  if(st?.drivingRace)return;
  if(!car.highway)return desertTraffic(car,285,visit);
  for(const n of car.highway)if(Math.abs(n.s-car.s)<285)visit(n);
}

// Six integers per visible car, shared by replay and the host's periodic state.
// Position is in centimetres on the road, not in floating-origin screen space.
function packFlow(cars,s){
  const frames=[];
  for(const n of cars){
    if(Math.abs(n.s-s)>325)continue;
    const flags=n.kind+4*n.tint+(n.dir<0?32:0)+(n.braking?64:0)+(n.hazard?128:0)+256*Math.round(n.bruise*100);
    frames.push(n.id,Math.round(n.s*100),Math.round(n.offset*100),Math.round(n.u*100),Math.round(n.spin*100),flags);
    if(frames.length>=240)break;
  }
  return frames;
}
function unpackFlow(frame,dt,list){
  list??=[];
  let count=0;
  if(frame && frame.length<=240 && frame.length%6===0){
    for(let i=0;i<frame.length;i+=6){
      const flags=frame[i+5];
      if(Math.abs(frame[i])>3000000||Math.abs(frame[i+1])>1000100000||Math.abs(frame[i+2])>240||
        Math.abs(frame[i+3])>7000||Math.abs(frame[i+4])>100||flags<0||flags>25855||(flags&3)>2)continue;
      const n=list[count]??={active:true};
      count++;
      n.id=frame[i];n.s=frame[i+1]*.01;n.offset=frame[i+2]*.01;n.u=frame[i+3]*.01;n.spin=frame[i+4]*.01;
      n.kind=flags&3;n.tint=(flags>>2)&7;n.dir=flags&32?-1:1;
      n.braking=!!(flags&64);n.hazard=!!(flags&128);n.bruise=(flags>>8)*.01;
      n.s+=n.dir*n.u*Math.cos(ft(n.s))*R(dt,0,.2);
      lanePose(n);
    }
  }
  list.length=count;return list;
}
function hostFlow(room){
  if(room.stage.map!=='desert')return;
  if(!room.stage.density||room.drivingRace){room.convoy=null;return}
  const flow=room.convoy??=freshFlow(room.stage.density);
  const drivers=Array.from(room.players.values(),p=>p.frame).filter(Boolean);
  const time=room.time;
  let left=R(time-(flow.at??time-.05),0,.22);
  flow.at=time;
  while(left>0){
    const dt=Math.min(.025,left);
    runFlow(flow,drivers,time,dt,room.pursuit?.units);left-=dt;
  }
  // The host updates the impacted NPC. Each peer resolves its own driver's motion.
  for(const p of drivers)for(const n of flow.cars){
    if(!p.active||Math.abs(n.s-p.s)>5.2||Math.abs(n.x-p.x)>4)continue;
    const hit=m$(tn(p.x,p.s,p.yaw,.88,2.34,'player'),tn(n.x,n.s,n.yaw,.88,2.34,'traffic'));
    if(!hit)continue;
    const dx=p.u*Math.sin(p.yaw)+p.v*Math.cos(p.yaw)-n.u*Math.sin(n.yaw);
    const ds=p.u*Math.cos(p.yaw)-p.v*Math.sin(p.yaw)-n.u*Math.cos(n.yaw);
    const impulse=Math.max(0,-dx*hit.nx-ds*hit.ns)*.5;
    n.s-=hit.ns*hit.depth*.65;n.offset=R(n.offset-hit.nx*hit.depth*.65,-2.36,2.36);
    if(impulse>0){
      n.u=R(n.u-impulse*(hit.ns*Math.cos(n.yaw)+hit.nx*Math.sin(n.yaw)),-32,68);
      dentTraffic(n,impulse,Math.sign(n.x-p.x||1));
    }
    lanePose(n);
  }
}
function roomTraffic(room,c){
  if(room.host)return room.convoy?.cars||[];
  if(!room.roadPacket)return [];
  return unpackFlow(room.roadPacket,room.time-room.roadAt,c.highway);
}
function passingSound(c,mix,emit,cache,clock){
  if(!c.highway?.length)return;
  for(const [id,t] of cache)if(t<clock)cache.delete(id);
  const sn=Math.sin(c.yaw),cs=Math.cos(c.yaw);
  for(const n of c.highway){
    const ds=n.s-c.s,dx=n.x-c.x;
    if(Math.abs(ds)>31||Math.abs(dx)>25||cache.has(n.id))continue;
    const vx=n.u*Math.sin(n.yaw)-c.u*sn-c.v*cs;
    const vs=n.u*Math.cos(n.yaw)-c.u*cs+c.v*sn;
    const speed=Math.hypot(vx,vs);
    if(speed<7)continue;
    const t=-(dx*vx+ds*vs)/(speed*speed);
    if(t<-.025||t>.25)continue;
    const miss=Math.hypot(dx+vx*t,ds+vs*t);
    if(miss>12)continue;
    const pan=R(((dx+vx*t)*cs-(ds+vs*t)*sn)/4,-.92,.92);
    const volume=(.13+.47*mix.outside)*R(speed/46)*R(1-miss/14);
    const pitch=(.89+n.kind*.055)+.32*R(speed/78),doppler=Math.min(.24,speed/343);
    emit("pass",volume,pitch/(1-doppler),0,pan,"road");
    emit("pass",volume*.54,pitch/(1+doppler),Math.max(.09,t+.06),pan*.88,"road");
    cache.set(n.id,clock+1.6);
  }
}
// Limit private copies of traffic meshes to three nearby crash participants.
function trafficDamage(view,vehicle,n,distance){
  const level=n.bruise>.025 && distance<68 && view.dentCount++<3 ? Math.round(n.bruise*12):0;
  if(level===vehicle.crumpled)return;
  vehicle.crumpled=level;
  if(!level){
    for(const panel of vehicle.dents||[])panel.restore();
    vehicle.dents=null;return;
  }
  if(!vehicle.dents){
    const panels=vehicle.dents=[];
    vehicle.root.updateWorldMatrix(true,true);
    function scan(m){
      if(vehicle.joints.has(m))return;
      if(m.isMesh){
        const panel=makePanel(view,vehicle.root,m);
        if(panel)panels.push(panel);
      }
      for(const child of m.children)scan(child);
    }
    scan(vehicle.shell);
  }
  const f=level/12;
  for(const panel of vehicle.dents)panel.deform([f,.81*f,0,0,.09*f,0,0],0,[]);
}
