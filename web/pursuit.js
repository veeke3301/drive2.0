// Dry Wells dispatch. Only the single-player sim or the room host advances it.
// All positions are in world metres. Neither a driver nor a traffic frame is mutated.
const pursuitCauses=['','Скорость','Встречная полоса','ДТП','Требование полиции','Назначен розыск'];
function pursuitRecord(){
  return {level:0,cause:'',caught:0,escaped:0,escape:0,arrest:0,heat:0,cooldown:0,
    fast:0,wrong:0,signal:0,crash:0,damage:0,impact:0,dispatch:0,block:0,dir:1,search:0};
}
function pursuitPose(n){
  n.x=we(n.s)+n.lane;
  n.h=desertY(n.s,n.lane);
  n.yaw=ft(n.s)+(n.dir<0?Math.PI:0)+(n.type==='block'?.34:n.dir*Math.atan2(n.side,Math.max(4,n.u)));
}
function pursuitSpawn(state,drivers,traffic,id,type,p,dir,slot){
  if(state.units.length>=12)return;
  const block=type==='block',idle=type==='patrol',ahead=block||idle;
  const gap=block?255:idle?112:54+slot*25;
  const lane=dir*(block?1.95:slot===1?-1.85:1.85);
  for(let i=0;i<5;i++){
    const s=p.s+(ahead?1:-1)*dir*(gap+16*i);
    if((Math.abs(s)<52&&block)||drivers.some(a=>Math.abs(a.s-s)<42)||
      state.units.some(a=>Math.abs(a.s-s)<15)||traffic.some(a=>Math.abs(a.s-s)<15&&Math.abs(a.x-we(a.s)-lane)<2.1))continue;
    const u=block?0:idle?21:R(Math.hypot(p.u,p.v||0)+6,16,65);
    const n={id:state.serial=state.serial%30000+1,active:true,target:id,type,u,dir,s,
      side:0,lane,slot,flashing:!idle,braking:block,hit:0,age:0};
    pursuitPose(n);
    state.units.push(n);
    return n;
  }
}
function pursuitUpdate(record,id,p,drivers,units,dt){
  const w=record,speed=Math.hypot(p.u,p.v||0),lane=p.x-we(p.s);
  const along=p.u*Math.cos(p.yaw)-(p.v||0)*Math.sin(p.yaw);
  if(Math.abs(along)>3)w.dir=Math.sign(along);
  else if(!w.level)w.dir=Math.cos(p.yaw-ft(p.s))>=0?1:-1;
  let nearest=Infinity,stopped=false,signal=false;
  for(const a of drivers){
    if(!a.officer||!a.siren||a.active===false)continue;
    const d=Math.hypot(a.x-p.x,a.s-p.s);
    if(d<48&&speed>6&&Math.abs(lane)<5)signal=true;
    nearest=Math.min(nearest,d);
    if(d<11&&Math.hypot(a.u,a.v||0)<7)stopped=true;
  }
  for(const n of units){
    if(n.target!==id || n.type==='block')continue;
    const d=Math.hypot(n.x-p.x,n.s-p.s);
    nearest=Math.min(nearest,d);
    if(d<11&&n.u<7)stopped=true;
  }
  const impact=p.impact||0,damage=p.damage||0;
  const crash=(impact>.08&&w.impact<=.08 || damage>w.damage+.012)&&w.crash<=0;
  w.impact=impact;w.damage=damage;
  for(const key of ['caught','escaped','cooldown','crash','block','dispatch'])w[key]=Math.max(0,w[key]-dt);
  if(w.cooldown>0||p.active===false)return;
  // Brief overtakes, crossing a lane at the petrol station, and standing still
  // on the wrong side must not start a pursuit.
  w.fast=speed>120/3.6?w.fast+dt:0;
  w.wrong=Math.abs(along)>6&&lane*w.dir<-.55&&Math.abs(lane)<4.15?w.wrong+dt:0;
  w.signal=signal?w.signal+dt:0;
  if(crash)w.crash=2;
  const reason=crash?3:w.signal>=.8?4:w.wrong>=1.1?2:w.fast>=1?1:0;
  if(!w.level){
    if(!reason)return;
    w.cause=pursuitCauses[reason];w.level=1;w.block=7;w.dispatch=0;w.search=1.6;
    // Enlist a visible patrol, if one is close enough to give chase.
    const patrol=units.find(n=>n.type==='patrol'&&n.dir===w.dir&&Math.abs(p.s-n.s)<110);
    if(patrol){patrol.type='chase';patrol.target=id;patrol.flashing=true;patrol.slot=0}
    nearest=0;
  }
  if(crash)w.cause=pursuitCauses[3];
  w.search=Math.max(0,w.search-dt);
  w.escape=R(w.escape+(nearest>150&&!w.search?dt/6:-dt*.7));
  w.arrest=R(w.arrest+(stopped&&speed<2.5?dt/3:-dt*1.5));
  if(w.arrest>=1||w.escape>=1){
    const caught=w.arrest>=1;
    Object.assign(w,pursuitRecord(),{caught:caught?4:0,escaped:caught?0:3,
      cooldown:caught?12:9,impact,damage});
    return;
  }
  w.heat+=crash?8:dt*(.52+(w.fast>.3?.71:0)+(w.wrong>.3?.64:0));
  w.level=Math.min(5,1+Math.floor(w.heat/10));
}

// A second unit passes on the open side and pulls in ahead. Leave a braking
// distance for a stopped driver and only converge after clearing the bumper.
function pursuitMove(n,p,w,drivers,traffic,units,dt){
  if(n.type==='block')return;
  n.hit=Math.max(0,n.hit-dt);
  const dir=n.dir,level=w?.level||0;
  // If a suspect brakes earlier, a patrol can overshoot. Complete the arc
  // before steering again. The car never teleports or rotates in place.
  if(n.turn){
    const t=n.turn;
    t.arc=Math.min(Math.PI,t.arc+dt*1.65);
    n.s=t.start+dir*t.radius*Math.sin(t.arc)*Math.cos(ft(t.start));
    n.lane=t.lane+t.sign*t.radius*(1-Math.cos(t.arc));
    n.side=0;n.u=1.65*t.radius;
    pursuitPose(n);
    n.yaw+=dir*t.sign*t.arc;
    if(t.arc===Math.PI){n.dir=-dir;n.turn=null}
    return;
  }
  let lane=dir*1.85,speed=21;
  if(level){
    const gap=(p.s-n.s)*dir,side=R(p.x-we(p.s),-3.1,3.1);
    const angle=p.yaw-ft(p.s);
    const pace=Math.max(0,dir*(p.u*Math.cos(angle)-(p.v||0)*Math.sin(angle)));
    if(n.u<1 && gap<-9 && Math.abs(pace)<3 && n.hit<=0){
      n.turn={start:n.s,lane:n.lane,sign:n.lane>0?-1:1,arc:0,radius:2.5};
      return;
    }
    const pass=n.type==='intercept'&&pace>9;
    const flank=side>=0?-1.85:1.85;
    lane=pass&&gap>-13?flank:side;
    const target=pass?-18:n.slot===2?20:7;
    speed=R(pace+(gap-target)*.82,0,63+4*level);
    if(!pass && gap>4)speed=Math.min(speed,Math.sqrt(pace*pace+21*Math.max(0,gap-target)));
    if(!pass && gap<3 && pace>4){
      // A patrol initially ahead lets the driver past, without hard-braking
      // directly in the driver's path.
      lane=flank;speed=Math.min(27,pace*.68);
    }
    if(pass&&gap<-13)speed=Math.min(speed,Math.max(9,pace-4));
  }
  // Estimate the space in each lane. Treat a fast oncoming car as a closing
  // obstacle earlier than a car moving in the same direction.
  let left=Infinity,right=Infinity,leadL=0,leadR=0;
  for(const list of [traffic,units,drivers])for(const a of list){
    if(a===n||a===p||a.active===false)continue;
    const ds=(a.s-n.s)*dir;if(ds<0||ds>142)continue;
    const across=a.lane??(a.x-we(a.s));
    if(Math.abs(across)>4.4)continue;
    const u=list===drivers?dir*(a.u*Math.cos(a.yaw)-(a.v||0)*Math.sin(a.yaw)):a.u*a.dir*dir;
    const margin=ds-4.9-Math.max(0,n.u-u)*.62;
    if(across<.12&&margin<left){left=margin;leadL=u}
    if(across>-.12&&margin<right){right=margin;leadR=u}
  }
  if(level && (lane<0?left:right)<Math.max(13,n.u*.72) && Math.abs(left-right)>9){
    lane=left>right?-1.85:1.85;
  }
  const gap=lane<0?left:right, lead=lane<0?leadL:leadR;
  if(level&&n.u>14&&Math.min(left,right)<Math.max(19,n.u*1.1)&&Math.max(left,right)<Math.max(15,n.u*.9)&&Math.abs(n.s)>60){
    // If both lanes are occupied, pass on the near shoulder.
    lane=n.lane>=0?4.16:-4.16;
    speed=Math.min(speed,48);
  }else if(gap<Math.max(14,n.u*.76))speed=Math.min(speed,Math.max(0,lead+(gap-4)*.68));
  if(n.hit>0)speed=0;
  const accel=R((speed-n.u)*2.1,-11,level?6.2+level*.38:2.5);
  n.braking=accel<-1.5||n.u<.3;
  n.u=Math.max(0,n.u+accel*dt);
  const side=R((lane-n.lane)*2.9,-4.3,4.3)*R(n.u/6);
  n.side+=R(side-n.side,-10*dt,10*dt);
  n.lane=R(n.lane+dt*n.side,-4.16,4.16);
  n.s+=dir*Math.sqrt(Math.max(0,n.u*n.u-n.side*n.side))*Math.cos(ft(n.s))*dt;
  pursuitPose(n);
}

function stepPursuit(state,drivers,traffic,dt){
  state.units??=[];state.wanted??=new Map();state.serial??=0;
  const wanted=state.wanted,units=state.units;
  for(const id of wanted.keys())if(!drivers.some(p=>!p.officer&&String(p.id)===id))wanted.delete(id);
  for(const p of drivers){
    if(p.officer)continue;
    const id=String(p.id);
    if(!wanted.has(id)){
      const record=pursuitRecord();
      record.damage=p.damage||0;
      wanted.set(id,record);
    }
    pursuitUpdate(wanted.get(id),id,p,drivers,units,dt);
  }
  for(let i=units.length-1;i>=0;i--){
    const n=units[i],id=n.target,p=id!=null?drivers.find(a=>String(a.id)===id):null;
    const w=wanted.get(id);n.age+=dt;
    if(!drivers.some(d=>Math.abs(d.s-n.s)<400)){
      units.splice(i,1);continue;
    }
    if(id!=null && (!w?.level||!p||(n.dir!==w.dir&&Math.abs(p.s-n.s)>135)||n.type==='block'&&((n.s-p.s)*n.dir<-30||n.age>16))){
      n.target=null;n.flashing=false;n.type='patrol';n.age=0;
    }
    pursuitMove(n,n.target==null?null:p,n.target==null?null:w,drivers,traffic,units,dt);
  }
  for(const p of drivers){
    if(p.officer||p.active===false)continue;
    const id=String(p.id),w=wanted.get(id);
    if(w.cooldown||w.dispatch>0)continue;
    w.dispatch=.5;
    if(!w.level){
      if(!units.some(n=>Math.abs(n.s-p.s)<265))
        pursuitSpawn(state,drivers,traffic,null,'patrol',p,w.dir,0);
      continue;
    }
    // Once contact is lost no new units can magically appear behind a driver.
    if(w.escape>0)continue;
    for(let slot=0;slot<(w.level>=4?3:w.level>=2?2:1);slot++){
      if(units.some(n=>n.target===id&&n.slot===slot))continue;
      if(pursuitSpawn(state,drivers,traffic,id,slot===1?'intercept':'chase',p,w.dir,slot)){
        w.dispatch=2;break;
      }
    }
    if(w.level>=4&&!w.block&&!units.some(n=>n.target===id&&n.type==='block')){
      if(pursuitSpawn(state,drivers,traffic,id,'block',p,w.dir,3))w.block=13;
    }
  }
}
