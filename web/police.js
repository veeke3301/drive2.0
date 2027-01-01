// The host is the sole authority for warrants, patrol AI, arrests and role changes.
// Peers report normal car inputs/motion; they never send wanted levels or AI poses.
function policeSession(room){
  return room?.stage?.map==="desert" && room.stage.police && !room.drivingRace;
}
function togglePatrolSiren(){
  if(st?.connected && policeSession(st) && st.me?.officer)st.command("siren",!st.me.siren);
}
function policeCommand(room,player,key,value){
  if(!policeSession(room)||typeof value!=="boolean")return;
  if(key==="siren"){
    if(player.officer)player.siren=value;
    return;
  }
  if(key!=="patrolRole"||player.officer===value||player.warrant?.level||player.warrant?.caught>0)return;
  player.officer=value;
  player.siren=false;
  player.warrant=null;
  room.pursuit?.wanted?.delete(String(player.slot));
}
function patrolRoleButton(room){
  if(!room.stage.police)return "";
  return '<div class="patrolChoice" style="display:grid;gap:7px">'+zi("patrolRole","Встать в патруль","pill soft")+
    '<small id="patrolHint"></small></div>';
}
function policeCrew(room,root){
  const btn=root.querySelector('[data-act="patrolRole"]');
  if(!btn)return;
  const me=room.me, officer=me.officer, wanted=me.warrant?.level||me.warrant?.caught>0;
  btn.disabled=room.drivingRace||!!wanted;
  const text=officer?"Стать водителем":"Встать в патруль";
  const hint=room.drivingRace?"На время спринта погоня отключена.":wanted?"Сначала закончи погоню.":
    officer?"Включи сирену рядом с едущим другом. Для задержания остановись рядом с ним на 3 с.":
    "В патруле можно преследовать друзей.";
  const note=root.querySelector("#patrolHint");
  if(btn.textContent!==text)btn.textContent=text;
  if(note.textContent!==hint)note.textContent=hint;
}
function policeTag(room,player){
  if(!policeSession(room))return "";
  if(player.officer)return player.siren?"Патруль · Сирена · ":"Патруль · ";
  const w=player.warrant;
  return w?.caught>0?"Задержан · ":w?.level?"Розыск "+w.level+"/5 · ":"";
}
function packWarrant(p){
  const w=p.warrant;
  return [p.officer?(p.siren?2:1):0,w?.level||0,Math.round((w?.caught||0)*100),
    Math.round((w?.escape||0)*100),Math.round((w?.arrest||0)*100),
    Math.max(0,pursuitCauses.indexOf(w?.cause)),Math.round((w?.escaped||0)*100)];
}
function readWarrant(player,data){
  if(!Array.isArray(data)||data.length!==7||!data.every(Number.isSafeInteger))return;
  const [role,level,caught,escape,arrest,cause,escaped]=data;
  if(role<0||role>2||level<0||level>5||!pursuitCauses[cause]&&cause!==0)return;
  player.officer=role!==0;player.siren=role===2;
  player.warrant={level,caught:R(caught*.01,0,10),escape:R(escape*.01),arrest:R(arrest*.01),
    cause:pursuitCauses[cause],escaped:R(escaped*.01,0,10)};
}
function packPatrols(units,s){
  const rows=[];
  for(const n of units){
    if(n.human||Math.abs(n.s-s)>365)continue;
    const flags=(n.flashing?1:0)|(n.braking?2:0)|(n.dir<0?4:0)|
      (n.type==="block"?8:n.type==="intercept"?16:n.type==="chase"?24:0);
    rows.push(n.id,Math.round(n.x*100),Math.round(n.s*100),Math.round(n.u*100),Math.round(n.yaw*10000),flags);
    if(rows.length>=72)break;
  }
  return rows;
}
function unpackPatrols(frame,elapsed,pool){
  const dt=R(elapsed,0,.15);
  let count=0;
  if(frame && frame.length<=72 && frame.length%6===0){
    for(let i=0;i<frame.length;i+=6){
      const id=frame[i],x=frame[i+1],s=frame[i+2],u=frame[i+3],yaw=frame[i+4],flags=frame[i+5];
      if(id<1||id>30000||Math.abs(x)>50000||Math.abs(s)>1000100000||
          Math.abs(u)>12000||Math.abs(yaw)>100000||flags<0||flags>31)continue;
      const n=pool[count++]??={active:true};
      n.id=id;n.yaw=yaw*.0001;n.u=u*.01;n.dir=flags&4?-1:1;
      n.x=x*.01+dt*n.u*Math.sin(n.yaw);
      n.s=s*.01+dt*n.u*Math.cos(n.yaw);
      n.h=desertY(n.s,n.x-we(n.s));
      n.flashing=!!(flags&1);n.braking=!!(flags&2);
      n.type=["patrol","block","intercept","chase"][flags>>3];
    }
  }
  pool.length=count;
  return pool;
}
function hostPatrols(room){
  if(!policeSession(room)){
    if(room.pursuit){
      for(const p of room.players.values()){p.warrant=null;p.siren=false}
      room.pursuit=null;
    }
    return;
  }
  const state=room.pursuit??={},time=room.time,drivers=[];
  for(const p of room.players.values()){
    const f=p.frame;
    if(!f)continue;
    drivers.push({...f,id:String(p.slot),officer:!!p.officer,siren:!!(p.siren&&f.active)});
  }
  let left=R(time-(state.updatedAt??time-.05),0,.22);
  state.updatedAt=time;
  while(left>0){
    const dt=Math.min(.025,left);
    stepPursuit(state,drivers,room.convoy?.cars||[],dt);
    left-=dt;
  }
  for(const p of room.players.values()){
    p.warrant=state.wanted?.get(String(p.slot));
    const f=p.frame;
    if(!f?.active)continue;
    for(const n of state.units||[]){
      if(n.hit>0||Math.abs(n.s-f.s)>5.3||Math.abs(n.x-f.x)>5.3)continue;
      if(m$(tn(f.x,f.s,f.yaw,.88,2.34,"player"),tn(n.x,n.s,n.yaw,.88,2.34,"traffic")))n.hit=1.5;
    }
  }
}
function setOfficerTarget(car,room,hud){
  let nearest=Infinity,priority=0;
  hud.target="";hud.distance=0;hud.detained="";hud.targetLevel=0;hud.targetAhead=false;
  for(const p of room.players.values()){
    if(p===room.me||p.officer||!p.frame?.active)continue;
    if(p.warrant?.caught>0){
      if(hud.siren&&Za(p.frame,car)<15)hud.detained=p.name;
      continue;
    }
    const level=p.warrant?.level||0,f=p.frame,dist=Za(f,car);
    if((priority&&!level)||((!!level===!!priority)&&dist>=nearest))continue;
    priority=level;nearest=dist;hud.target=p.name;hud.targetLevel=level;
    hud.distance=dist;hud.arrest=p.warrant?.arrest||0;
    hud.targetAhead=(f.s-car.s)*Math.cos(car.yaw)+(f.x-car.x)*Math.sin(car.yaw)>0;
  }
}
function policePhysics(car,dt,room){
  if(ridgeActive||(room?!policeSession(room):!ve.police)){
    car.police=car.patrols=car.pursuit=null;
    return;
  }
  let units,warrant;
  if(room){
    units=room.host?room.pursuit?.units||[]:
      unpackPatrols(room.patrolPacket,room.time-room.patrolAt,car.remotePatrols??=[]);
    warrant=room.me.warrant;
  }else{
    const state=car.pursuit??={};
    const driver=state.player??={id:"0",officer:false,active:true};
    driver.x=car.x;driver.s=car.s;driver.u=car.u;driver.v=car.v;driver.yaw=car.yaw;
    driver.damage=car.damage;driver.impact=car.impact;
    stepPursuit(state,state.localDrivers??=[driver],car.highway,dt);
    units=state.units;warrant=state.wanted.get("0");
  }
  const hud=car.police??={};
  hud.level=warrant?.level||0;hud.cause=warrant?.cause||"";
  hud.caught=warrant?.caught||0;hud.escaped=warrant?.escaped||0;
  hud.escape=warrant?.escape||0;hud.arrest=warrant?.arrest||0;
  hud.officer=!!room?.me?.officer;hud.siren=hud.officer&&room.me.siren;
  if(hud.officer)setOfficerTarget(car,room,hud);
  car.patrols=units;
  if(room){
    for(const p of room.peers){
      if(p.officer&&p.siren&&p.visual?.active){
        if(car.patrols===units)car.patrols=units.slice();
        car.patrols.push({...p.visual,human:true,flashing:true});
      }
    }
  }
  for(const n of units){
    if(Math.abs(n.s-car.s)>5.3||Math.abs(n.x-car.x)>5.3||hud.caught>0)continue;
    if(GT(car,n,0,dt)&&!room&&!(n.hit>0))n.hit=1.5;
  }
  if(hud.caught>0){
    car.u=car.v=car.w=car.throttle=0;
    car.omega.fill(0);car.brake=1;
  }
}
function renderPatrols(view,car,origin,active){
  const on=active&&desert&&!!car.police;
  if(!on&&!view.hadPolice)return;
  view.hadPolice=on;
  patrolDraw(view,car,origin,on,on?(car.patrols||[]).filter(n=>!n.human):[],
    on&&car.police.officer?(car.police.siren?2:1):0,
    g=>on&&g.officer?(g.siren?2:1):0);
}

// Only an explicit local pause action or the host's own crew panel can set
// warrants. Never route a guest packet through this path.
function starsControl(slot,level){
  let buttons="";
  for(let i=0;i<=5;i++){
    const label=i?"Розыск "+i+" из 5":"Снять розыск";
    buttons+='<button type="button" aria-label="'+label+'" aria-pressed="'+(level===i)+
      '" data-act="stars:'+slot+':'+i+'" class="'+(i&&i<=level?'lit':'')+'">'+(i?'★':'0')+'</button>';
  }
  return '<div class="wantedStars" role="group" aria-label="Уровень розыска"><strong>Розыск</strong>'+buttons+'</div>';
}
function setWantedLevel(state,slot,level,frame){
  const wanted=state.wanted??=new Map(),id=String(slot),old=wanted.get(id);
  if(!Number.isInteger(level)||level<0||level>5||old?.caught>0||!frame)return;
  const w=pursuitRecord();
  w.level=level;w.heat=Math.max(0,level-1)*10;
  w.damage=frame.damage||0;w.impact=frame.impact||0;
  w.dir=Math.cos(frame.yaw-ft(frame.s))>=0?1:-1;
  if(level){w.cause=pursuitCauses[5];w.search=2}
  else w.cooldown=9;
  wanted.set(id,w);
  // Let dismissed units drive away instead of disappearing on camera.
  for(const n of state.units||[]){
    if(n.target!==id)continue;
    if(n.slot<(level>=4?4:level>=2?2:level?1:0))continue;
    n.target=null;n.flashing=false;n.type='patrol';n.age=0;
  }
  return w;
}
function changeStars(action){
  const match=/^stars:([0-3]):([0-5])$/.exec(action);
  if(!match||!desert)return;
  const slot=+match[1],level=+match[2];
  if(ue.online){
    if(ue.mode!=='crew'||!st?.host||!policeSession(st))return;
    const player=st.players.get(slot);
    if(!player||player.officer)return;
    const w=setWantedLevel(st.pursuit??={},slot,level,player.frame);
    if(w){player.warrant=w;Vg(ze.root,st)}
  }else if(ue.mode==='pause'&&ve.police&&slot===0){
    const w=setWantedLevel(de.pursuit??={},0,level,de);
    if(!w)return;
    ze.root.querySelector('.wantedStars').outerHTML=starsControl(0,level);
  }
}
