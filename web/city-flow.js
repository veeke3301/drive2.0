// The stop line, signal head and driving model use the same approach and clock.
function dmPhase(t,gate){
  const cycle=(t+gate.id*7+gate.group*24)%48;
  return cycle<19?2:cycle<22?1:0;
}
function dmStreets(idx,obj){
  idx.gates=[];idx.nodes=dmPoints(dmExtra.nodes);
  for(const [id,[x,s,r]] of idx.cross.entries()){
    const lights=dmExtra.lights.some(([a,b])=>Math.hypot(a/10-x,b/10-s)<3);
    const arms=[];
    for(const l of idx.lane.get(dmKey(x,s,32))||[]){
      if(!l.cat||dmDist(l,x,s)+l.w>2)continue;
      for(const dir of [1,-1]){
        if(l.one&&l.one!==dir)continue;
        const d=dir>0?Math.hypot(l.x-x,l.s-s):Math.hypot(l.u-x,l.v-s);
        if(d<2)continue;
        const yaw=l.yaw+(dir<0?Fe:0);
        if(!arms.some(b=>Math.cos(b.yaw-yaw)>.87))arms.push({l,yaw});
      }
    }
    if(arms.length<2||(!lights&&arms.length<3))continue;
    arms.sort((a,b)=>b.l.w-a.l.w||b.l.cat-a.l.cat);
    for(const {l,yaw} of arms){
      const dx=Math.sin(yaw),ds=Math.cos(yaw),group=+(Math.abs(Math.cos(yaw-arms[0].yaw))<.72);
      const gate={id,group,lights,x,s,yaw,dx,ds,w:l.w,one:l.one,stop:r+6.6};
      idx.gates.push(gate);
      const k=l.w+.91,b=r+5.9;
      const X=x-dx*b+k*ds,S=s-ds*b-k*dx;
      if(dmRoad(X,S)>.1&&!dmHome(X,S))obj(X,S,{gate,x:X,s:S,yaw});
    }
  }
  idx.routes=dmExtra.loops.map(loop=>{
    let pts=loop.map(i=>idx.nodes[i]);
    for(let k=0;k<2;k++){
      const next=[];
      pts.forEach(([x,s],i)=>{
        const [u,v]=pts[(i+1)%pts.length],t=Math.min(.24,4.7/Math.max(.1,Math.hypot(x-u,s-v)));
        for(const f of [t,1-t])next.push([He(x,u,f),He(s,v,f)]);
      });pts=next;
    }
    const lines=[],gates=[];
    let len=0;
    dmLines([...pts,pts[0]],(x,s,u,v,d,yaw)=>{
      const dx=Math.sin(yaw),ds=Math.cos(yaw),X=(x+u)/2,S=(s+v)/2;
      let lane,best=Infinity;
      for(const l of idx.lane.get(dmKey(X,S,32))||[]){
        if(!l.cat)continue;
        const error=dmDist(l,X,S)+l.w+4*(1-Math.abs(Math.cos(l.yaw-yaw)));
        if(error<best){best=error;lane=l}
      }
      lines.push({x,s,d,dx,ds,yaw,at:len,side:lane?.one?0:Math.min(1.73,(lane?.w||3.2)*.49),speed:lane?.cat===1?10:15});
      len+=d;
    });
    const path={lines,gates,len};
    for(const g of idx.gates){
      let best=3.1,at;
      for(const l of lines){
        if(Math.cos(g.yaw-l.yaw)<.9)continue;
        const t=R((g.x-l.x)*l.dx+(g.s-l.s)*l.ds-g.stop,0,l.d);
        const err=Math.hypot(l.x+t*l.dx-g.x+g.dx*g.stop,l.s+t*l.ds-g.s+g.ds*g.stop);
        if(err<best){best=err;at=l.at+t}
      }
      if(at!=null)gates.push({at,g});
    }
    return path;
  });
}
function dmSample(path,at){
  const lines=path.lines;
  at=(at+path.len)%path.len;
  let a=0,b=lines.length;
  while(b-a>1){let i=(a+b)>>1;if(lines[i].at>at)b=i;else a=i}
  const l=lines[a],d=at-l.at;
  return {x:l.x+d*l.dx,s:l.s+d*l.ds,l};
}
function dmPose(v){
  const path=v.path,d=v.at,p=dmSample(path,d),a=dmSample(path,d-2.5),b=dmSample(path,d+2.5);
  v.yaw=Math.atan2(b.x-a.x,b.s-a.s);
  v.dx=Math.sin(v.yaw);v.ds=Math.cos(v.yaw);
  const k=(a.l.side+2*p.l.side+b.l.side)*.25;
  v.x=p.x+v.ds*k;v.s=p.s-v.dx*k;v.limit=p.l.speed;
  const turn=dmSample(path,d+Math.max(9,1.8*v.u)).l.yaw-v.yaw;
  v.signal=Math.cos(turn)<.78?Math.sign(Math.sin(turn)):0;
}
function dmFleet(density){
  const cars=[],rand=ct(55339);
  for(const path of dmPrep().routes){
    const count=Math.max(2,Math.round(path.len/[Infinity,439,224,142][density]));
    for(let i=0;i<count;i++){
      const v={path,at:(i+.15+rand()*.65)*path.len/count,u:8+rand()*4,turn:0,pace:.79+rand()*.19};
      dmPose(v);
      if(Math.hypot(v.x+689,v.s+405)<20||cars.some(o=>Math.hypot(v.x-o.x,v.s-o.s)<12))continue;
      v.id=cars.length;cars.push(v);
    }
  }
  return {cars,density};
}
function dmRun(fleet,time,drivers){
  let dt=R(time-(fleet.time??time-.05),0,.2);
  if(dt<.04&&time>=fleet.time)return;
  fleet.time=time;
  const grid=new Map();
  for(const v of [...drivers,...fleet.cars]){
    const k=dmKey(v.x,v.s,64);
    if(!grid.has(k))grid.set(k,[]);
    grid.get(k).push(v);
  }
  for(const v of fleet.cars){
    const k=dmKey(v.x,v.s,64),near=[];
    for(let j=-1024;j<=1024;j+=1024)for(let i=-1;i<=1;i++){
      const row=grid.get(k+i+j);if(!row)continue;
      for(const o of row)if(o!==v&&Math.abs(v.x-o.x)<54&&Math.abs(v.s-o.s)<54)near.push(o);
    }
    let goal=v.signal?6.7:v.limit*v.pace;
    for(const {at,g} of v.path.gates){
      const d=(at-v.at+v.path.len)%v.path.len;
      if(d>50)continue;
      let stop=false;
      if(g.lights){
        const color=dmPhase(time,g);
        stop=color===0||color===1&&d>v.u*.4+v.u*v.u/10;
      }else if(g.group){
        goal=Math.min(goal,7);
        stop=near.some(o=>{
          const x=g.x-o.x,s=g.s-o.s,dx=Math.sin(o.yaw),ds=Math.cos(o.yaw);
          return Math.abs(dx*g.dx+ds*g.ds)<.73&&Math.abs(x*ds-s*dx)<5&&
            x*dx+s*ds>-4&&x*dx+s*ds<Math.max(7,o.u*2.7);
        });
      }
      if(stop)goal=Math.min(goal,Math.sqrt(Math.max(0,6*(d-3))));
    }
    for(const o of near){
      const x=o.x-v.x,s=o.s-v.s,along=x*v.dx+s*v.ds,lateral=x*v.ds-s*v.dx;
      if(along<=0||along>50||Math.abs(lateral)>2.02)continue;
      const align=Math.cos(v.yaw-o.yaw);
      if(align<-.6&&Math.abs(lateral)>1.78)continue;
      const speed=Math.max(0,o.u*align),gap=along-6;
      goal=Math.min(goal,Math.sqrt(Math.max(0,speed*speed+7*gap)),Math.max(0,gap/1.1));
    }
    v.braking=goal<v.u-.38||goal<.4;
    v.next=Math.max(0,v.u+R(goal-v.u,-dt*8.6,dt*2.65));
  }
  for(const v of fleet.cars){
    v.u=v.next;v.turn+=v.u*dt;v.at=(v.at+v.u*dt)%v.path.len;dmPose(v);
  }
}
function dmHost(room){
  if(room.stage.map!=='dimitrov'||!room.stage.density){room.district=null;return}
  if(room.district?.density!==room.stage.density)room.district=dmFleet(room.stage.density);
  dmRun(room.district,room.time,Array.from(room.players.values(),p=>p.frame).filter(Boolean));
}
function dmNear(all,c){
  return all.filter(v=>Math.abs(v.x-c.x)<265&&Math.abs(v.s-c.s)<265&&Math.hypot(v.x-c.x,v.s-c.s)<265)
    .sort((a,b)=>(a.x-c.x)**2+(a.s-c.s)**2-(b.x-c.x)**2-(b.s-c.s)**2).slice(0,16);
}
function dmPack(cars){
  const out=[];
  for(const v of cars)out.push(v.id,Math.round(v.x*100),Math.round(v.s*100),Math.round(v.yaw*10000),
    Math.round(v.u*100),Math.round(v.turn*100),+v.braking+2*(v.signal||0));
  return out;
}
function dmUnpack(frame,time){
  const out=[],dt=R(time,0,.15);
  for(let i=0;i<frame.length;i+=7){
    const yaw=frame[i+3]/10000,u=frame[i+4]/100,d=u*dt;
    out.push({id:frame[i],yaw,u,x:frame[i+1]/100+d*Math.sin(yaw),s:frame[i+2]/100+d*Math.cos(yaw),
      turn:frame[i+5]/100+d,braking:!!(frame[i+6]&1),signal:frame[i+6]>>1});
  }
  return dmDecorate(out);
}
function dmDecorate(cars){
  for(const v of cars){
    const {x,s,yaw,id}=v,dx=Math.sin(yaw),ds=Math.cos(yaw);
    v.kind=id%3;v.tint=(id*7+1)%desertColors.length;v.dir=1;
    v.h=dmHeight(x,s);v.pitch=Math.atan((dmHeight(x+dx,s+ds)-dmHeight(x-dx,s-ds))*.5);
  }
  return cars;
}
// Static parking bays come from the same road data for replay and both peers.
function dmParked(car){
  const density=st?.connected?st.stage.density:ve.cityDensity??2;
  if(!density)return [];
  const cars=dmIndex.parking.filter(v=>Math.abs(v.x-car.x)<98&&Math.abs(v.s-car.s)<98)
    .sort((a,b)=>(a.x-car.x)**2+(a.s-car.s)**2-(b.x-car.x)**2-(b.s-car.s)**2);
  return dmDecorate(cars.slice(0,4));
}
function dmCars(car,hit=false){
  if(!hit&&car.cityFlow)return car.cityFlow;
  const online=st?.connected,density=online?st.stage.density:ve.cityDensity??2;
  const time=online?st.time:car.clock;
  car.dmTime=time;
  if(!density){car.district=null;return car.cityFlow=[]}
  if(online&&!st.host){
    car.cityFlow=dmUnpack(st.dmFrame||[],time-st.dmAt||0);
  }else{
    if(!online){
      if(car.district?.density!==density||car.district.time>time)car.district=dmFleet(density);
      dmRun(car.district,time,[car]);
    }
    const fleet=online?st.district:car.district;
    if(!fleet)return car.cityFlow=[];
    if(car.dmTick!==fleet.time||car.dmFleet!==fleet||Math.abs(car.dmX-car.x)+Math.abs(car.dmS-car.s)>12){
      car.dmTick=fleet.time;car.dmFleet=fleet;car.dmX=car.x;car.dmS=car.s;
      car.cityFlow=dmDecorate(dmNear(fleet.cars,car));
    }
  }
  if(hit)for(const v of dmIndex.parking)if(Math.abs(v.x-car.x)<6&&Math.abs(v.s-car.s)<6)
    rs(car,tn(v.x,v.s,v.yaw,.89,2.18,'traffic'),0);
  if(hit)for(const v of car.cityFlow)if(Math.abs(v.x-car.x)<6&&Math.abs(v.s-car.s)<6)
    rs(car,tn(v.x,v.s,v.yaw,.89,2.18,'traffic'),v.u);
  return car.cityFlow;
}
