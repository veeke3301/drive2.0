// Coordinates in metres, north up. All labels, routing and placements use the same district.
function dmDestination(x,s,yaw,occupied=true){
  if(!dmInside(dmIndex.border,x,s))return null;
  let best=145,spot;
  const cars=st?.connected?st.host?st.district?.cars:de.cityFlow:de.district?.cars;
  for(const l of dmIndex.lines){
    if(l.d<6||dmDist(l,x,s)>best)continue;
    const t=R((x-l.x)*l.dx+(s-l.s)*l.ds,3,l.d-3);
    const offset=(x-l.x)*l.ds-(s-l.s)*l.dx;
    const dir=l.one||(Math.abs(offset)<.25?Math.cos(yaw-l.yaw)>=0?1:-1:Math.sign(offset));
    const k=l.one||l.w<2.8?0:dir*Math.min(1.75,l.w*.5);
    for(const delta of [0,8,-8,17,-17]){
      if(t+delta<2.5||t+delta>l.d-2.5)continue;
      const X=l.x+(t+delta)*l.dx+l.ds*k,S=l.s+(t+delta)*l.ds-l.dx*k;
      const d=Math.hypot(X-x,S-s);
      if(d>=best||!dmInside(dmIndex.border,X,S)||dmHome(X,S)||
         dmSource.barriers.some(([a,b])=>Math.hypot(X-a/10,S-b/10)<18)||
         dmIndex.cross.some(([a,b])=>Math.hypot(X-a,S-b)<14))continue;
      const angle=l.yaw+(dir<0?Fe:0),test=tn(X,S,angle,1.08,2.65);
      if(dmIndex.walls.get(dmKey(X,S,32))?.some(w=>w.r?p$(test,w):m$(test,w)))continue;
      if(dmIndex.parking.some(o=>Math.hypot(X-o.x,S-o.s)<5))continue;
      if(occupied&&(cars?.some(o=>Math.hypot(X-o.x,S-o.s)<9)||st?.peers?.some(o=>o.visual&&Math.hypot(X-o.visual.x,S-o.visual.s)<10)))continue;
      best=d;spot={x:X,s:S,yaw:angle,name:l.name||'Внутриквартальный проезд'};
    }
  }
  return spot;
}
function dmDirections(start,end){
  // Connect the two projections to a directed street graph, including long segments.
  const nodes=dmIndex.nodes,edges=dmExtra.edges,first=nodes.length,last=first+1;
  const adj=Array.from({length:last+1},()=>[]);
  const at=[start,end].map(p=>{
    let best=Infinity,point;
    for(const [a,b] of edges){
      const [x,s]=nodes[a],[u,v]=nodes[b],dx=u-x,ds=v-s;
      const t=R(((p.x-x)*dx+(p.s-s)*ds)/(dx*dx+ds*ds)),X=x+t*dx,S=s+t*ds;
      const d=(X-p.x)**2+(S-p.s)**2;
      if(d<best){point={a,b,t,x:X,s:S};best=d}
    }
    return point;
  });
  for(const [a,b,cat] of edges){
    const len=Math.hypot(nodes[a][0]-nodes[b][0],nodes[a][1]-nodes[b][1])*[2,1.15,1][cat];
    adj[a].push([b,len]);
    const [from,to]=at.map(p=>p.a===a&&p.b===b?p.t:p.a===b&&p.b===a?1-p.t:null);
    if(from!=null)adj[first].push([b,len*(1-from)]);
    if(to!=null)adj[a].push([last,len*to]);
    if(from!=null&&to!=null&&from<=to)adj[first].push([last,len*(to-from)]);
  }
  const cost=new Float64Array(last+1).fill(Infinity),prev=[],open=new Set([first]);
  cost[first]=0;
  while(open.size){
    let u;for(const j of open)if(u==null||cost[j]<cost[u])u=j;
    if(u===last)break;
    open.delete(u);
    for(const [v,w] of adj[u])if(cost[u]+w<cost[v]){
      cost[v]=cost[u]+w;prev[v]=u;open.add(v);
    }
  }
  if(!Number.isFinite(cost[last]))return null;
  const path=[[at[1].x,at[1].s]];
  for(let u=prev[last];u!==first;u=prev[u])path.push(nodes[u]);
  path.push([at[0].x,at[0].s]);path.reverse();
  let length=0;dmLines(path,(x,s,u,v,d)=>length+=d);
  return {path,length,end,x:start.x,s:start.s};
}
function dmGps(root){
  mx(root);
  const el=root.querySelector('.gps');el.dataset.act='cityMap';
  el.setAttribute('aria-label','Развернуть карту Димитровграда');
  el.querySelector('b').textContent='© OpenStreetMap · ODbL';
}
function dmOpenMap(root){
  const old=root.querySelector('.largeDM');
  if(old){old.remove();return}
  dmPrep();
  const el=document.createElement('section');
  el.className='gps largeDM';el.setAttribute('role','dialog');el.setAttribute('aria-label','Карта Димитровграда');
  el.innerHTML='<canvas></canvas><header><strong>Димитровград</strong><small>Западный район</small></header>'+
    '<aside><button data-dm="close" aria-label="Закрыть">×</button><button data-dm="in" aria-label="Приблизить">+</button><button data-dm="out" aria-label="Отдалить">−</button><button data-dm="me" aria-label="Моя машина">◎</button><button data-dm="all" aria-label="Весь район">⛶</button></aside>'+
    '<div class="dmBar"><div><strong></strong><small></small></div><button data-dm="star" aria-label="Сохранённое место">☆</button><button data-dm="go">Маршрут</button><button data-dm="warp">Перенестись</button></div><small class="dmCredit">© OpenStreetMap contributors · ODbL</small>';
  root.appendChild(el);
  const q=s=>el.querySelector(s),c=q('canvas'),btn=n=>q('[data-dm='+n+']');
  const state=el.mapState={x:de.x,s:de.s,zoom:.56},points=new Map();
  let moved=false,mark=null,saved=null;
  try{saved=JSON.parse(localStorage.driveDimitrov||'null')}catch{}
  if(!Number.isFinite(saved?.x)||!Number.isFinite(saved?.s))saved=null;
  function refresh(){
    c.width=Math.round(c.clientWidth*Math.min(devicePixelRatio,2));c.height=Math.round(c.clientHeight*Math.min(devicePixelRatio,2));
    state.min=Math.min(c.clientWidth/4550,c.clientHeight/4750);
    state.zoom=R(state.zoom,state.min,6);draw();
  }
  function draw(){
    state.x=R(state.x,-2220,2220);state.s=R(state.s,-2040,1950);
    dmDraw(c,de,state,de.dmNav);
  }
  function choose(p){
    mark=p;
    state.spot=p&&dmDestination(p.x,p.s,de.yaw,false);
    const v=state.spot,house=p&&dmIndex.houses.get(dmKey(p.x,p.s,32))?.find(b=>b.addr&&dmInside(b.p,p.x,p.s));
    q('.dmBar strong').textContent=house?.addr.text||v?.name||(p?'Здесь нет доступной дороги':'Выбери точку на карте');
    q('.dmBar small').textContent=v?'До точки по прямой · '+dmDistance(Math.hypot(v.x-de.x,v.s-de.s)):p?'Выбери другую точку в границах района':'Два пальца для масштаба · Один для сдвига';
    btn('warp').disabled=!v;btn('go').disabled=!v&&!de.dmNav;
    btn('go').textContent=!v&&de.dmNav?'Убрать путь':'Маршрут';
    btn('star').textContent=saved&&(!v||Math.hypot(saved.x-v.x,saved.s-v.s)<2)?'★':'☆';
    btn('star').disabled=!v&&!saved;draw();
  }
  function zoom(f,x=0,y=0){
    const old=state.zoom;state.zoom=R(old*f,state.min,6);
    state.x+=x*(1/old-1/state.zoom);state.s-=y*(1/old-1/state.zoom);
  }
  function pointer(e){
    const b=c.getBoundingClientRect();return [e.clientX-b.left-b.width/2,e.clientY-b.top-b.height/2];
  }
  function centre(){
    const [[a,b],[x,s]=[a,b]]=[...points.values()];
    return [(a+x)/2,(b+s)/2,Math.max(4,Math.hypot(x-a,s-b))];
  }
  let down;
  c.onpointerdown=e=>{
    e.preventDefault();c.setPointerCapture(e.pointerId);points.set(e.pointerId,pointer(e));
    if(points.size===1){moved=false;down=pointer(e)}else moved=true;
  };
  c.onpointermove=e=>{
    if(!points.has(e.pointerId))return;
    const [u,v,l]=centre();points.set(e.pointerId,pointer(e));const [x,s,d]=centre();
    if(Math.hypot(x-down[0],s-down[1])>5)moved=true;
    state.x-=(x-u)/state.zoom;state.s+=(s-v)/state.zoom;
    if(points.size===2)zoom(d/l,x,s);
    draw();
  };
  c.onpointerup=e=>{
    if(!points.delete(e.pointerId)||moved||points.size)return;
    const [x,s]=pointer(e);choose({x:state.x+x/state.zoom,s:state.s-s/state.zoom});
  };
  c.onlostpointercapture=c.onpointercancel=e=>{points.delete(e.pointerId);moved=true};
  c.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0018),...pointer(e));draw()};
  el.onclick=e=>{
    e.stopPropagation();
    switch(e.target.dataset.dm){
      case 'close':el.remove();return;
      case 'in':zoom(1.65);break;
      case 'out':zoom(1/1.65);break;
      case 'me':Object.assign(state,{x:de.x,s:de.s,zoom:1.55});choose(null);return;
      case 'all':Object.assign(state,{x:0,s:0,zoom:state.min});break;
      case 'star':
        if(!state.spot&&saved){Object.assign(state,{...saved,zoom:1.35});choose(saved);return}
        saved=btn('star').textContent==='★'?null:{x:state.spot.x,s:state.spot.s};
        try{localStorage.driveDimitrov=JSON.stringify(saved)}catch{}
        choose(mark);return;
      case 'go':
        de.dmNav=state.spot?dmDirections(de,state.spot):null;
        if(!de.dmNav&&state.spot){q('.dmBar small').textContent='Нет сквозного проезда до этой точки';return}
        el.remove();return;
      case 'warp':{
        if(st?.connected&&(st.rope||st.drivingRace)){q('.dmBar small').textContent='Сначала заверши заезд или буксировку';return}
        const spot=dmDestination(state.spot.x,state.spot.s,de.yaw);
        if(!spot||Math.hypot(spot.x-state.spot.x,spot.s-state.spot.s)>25){q('.dmBar small').textContent='Полоса занята. Выбери точку рядом';return}
        if(st?.connected)st.teleport();
        const flow=de.district;
        H1(spot);de.district=flow;de.dmNav=null;qe.arms.reset(de);dmCars(de);
        el.remove();ze.message(spot.name);return;
      }
    }
    draw();
  };
  el.redraw=()=>{if(Math.abs(c.width-c.clientWidth*Math.min(devicePixelRatio,2))>1||Math.abs(c.height-c.clientHeight*Math.min(devicePixelRatio,2))>1)refresh();else draw()};
  refresh();choose(null);
}
function dmDistance(d){return d>=1000?(d/1000).toFixed(1).replace('.',',')+' км':Math.round(d)+' м'}
function dmDraw(canvas,car,map,nav){
  const c=canvas.getContext('2d'),full=!!map,ratio=full?canvas.width/canvas.clientWidth:1;
  const scale=map?.zoom??.62,x=map?.x??car.x,s=map?.s??car.s,w=canvas.width/ratio,h=canvas.height/ratio;
  const px=X=>w/2+(X-x)*scale,py=S=>h/2-(S-s)*scale;
  c.setTransform(ratio,0,0,ratio,0,0);c.fillStyle='#0c1725';c.fillRect(0,0,w,h);
  c.lineCap=c.lineJoin='round';
  function poly(p){
    c.beginPath();for(const [x,s] of p)c.lineTo(px(x),py(s));
  }
  poly(dmIndex.border);c.fillStyle='#182b35';c.fill();
  if(full){
    c.save();c.clip();c.fillStyle='#1b3d3b';
    for(const p of dmIndex.parks??=dmSource.parks.map(p=>dmPoints(p))){poly(p);c.fill()}
    if(scale>.34){
      c.fillStyle='#3b505b';
      for(const b of dmIndex.buildings){
        if(Math.abs(b.x-x)>w/scale*.5+80||Math.abs(b.s-s)>h/scale*.5+80)continue;
        poly(b.p);c.fill();
      }
    }
    if(scale>1){
      c.strokeStyle='#4b6868';c.lineWidth=1;
      for(const p of dmIndex.foot??=dmExtra.paths.map(p=>dmPoints(p,1))){poly(p);c.stroke()}
    }
    c.restore();
  }
  let closest=Infinity,label='Димитровград';
  const names=[];
  for(let cat=0;cat<=2;cat++){
    c.strokeStyle=['#536873','#9baab3','#e8bf81'][cat];
    c.lineWidth=full?Math.max([.85,1.7,3][cat],scale*[3.7,5.9,8.5][cat]):[1,2,6][cat];c.beginPath();
    for(const l of dmIndex.lines){
      if(l.cat!==cat||Math.abs(l.x-x)>w*.5/scale+l.d||Math.abs(l.s-s)>h*.5/scale+l.d)continue;
      c.moveTo(px(l.x),py(l.s));c.lineTo(px(l.u),py(l.v));
      if(!l.name)continue;
      const d=dmDist(l,car.x,car.s);if(d<closest){label=l.name;closest=d}
      if(full&&l.cat)names.push(l);
    }
    c.stroke();
  }
  if(nav){
    poly(nav.path);c.strokeStyle='#083868';c.lineWidth=9;c.stroke();c.strokeStyle='#45baff';c.lineWidth=5;c.stroke();
  }
  c.textAlign='center';c.textBaseline='middle';
  function text(str,X,Y,size,color){
    c.font='600 '+size+'px system-ui';c.lineWidth=3.3;c.strokeStyle='#142532';c.strokeText(str,X,Y);
    c.fillStyle=color;c.fillText(str,X,Y);
  }
  if(full){
    if(scale>1.3)for(const b of dmIndex.buildings)if(b.addr&&Math.abs(b.x-x)<w/scale*.5&&Math.abs(b.s-s)<h/scale*.5)
      text(dmExtra.numbers[b.addr.num],px(b.x),py(b.s),11,'#ccdae3');
    const used=[];
    for(const l of names.sort((a,b)=>b.cat-a.cat||b.d-a.d)){
      const mid=R((x-l.x)*l.dx+(s-l.s)*l.ds,.19*l.d,.81*l.d);
      const X=px(l.x+mid*l.dx),Y=py(l.s+mid*l.ds);
      if(X<56||X>w-70||Y<23||Y>h-63||used.some(p=>Math.hypot(X-p.X,Y-p.Y)<(l.name===p.name?340:124)))continue;
      used.push({X,Y,name:l.name});
      c.save();c.translate(X,Y);c.rotate(l.yaw-Fe/2+(l.dx<0?Fe:0));
      text(l.name.replace('проспект','пр-т').replace('улица','ул.'),0,-5,12,'#fff');c.restore();
    }
    for(const [x,s] of dmExtra.lights){
      c.fillStyle='#10212a';c.fillRect(px(x/10)-5,py(s/10)-9,10,18);
      for(let j=0;j<3;j++){c.beginPath();c.arc(px(x/10),py(s/10)+5*j-5,2.1,0,7);c.fillStyle=['#ff554e','#ffca62','#49e488'][j];c.fill()}
    }
    const bar=[10,20,50,100,200,500,1000,2000].find(v=>v*scale>52)||2000;
    c.fillStyle='#d5e5ee';c.fillRect(20,h-92,bar*scale,2);text(dmDistance(bar),20+bar*scale/2,h-104,11,'#fff');
  }
  for(const [x,s,a,w,g] of dmSource.barriers){
    if(full&&!g&&scale<.5)continue;
    c.save();c.translate(px(x/10),py(s/10));c.rotate(a/1000);c.fillStyle='#ff6745';c.fillRect(-6,-2,12,4);c.restore();
  }
  if(st?.connected)st.peers.forEach(g=>{const f=g.visual;if(f){
    c.fillStyle='#4fe3c8';c.beginPath();c.arc(px(f.x),py(f.s),6,0,7);c.fill();
    if(full)text(g.name,px(f.x),py(f.s)-16,12,'#72fce7');
  }});
  const spot=map?.spot||nav?.end;
  if(spot){
    c.beginPath();c.arc(px(spot.x),py(spot.s),9,0,7);c.fillStyle='#2484ff';c.fill();c.strokeStyle='#fff';c.lineWidth=3;c.stroke();
  }
  c.save();c.translate(px(car.x),py(car.s));c.rotate(car.yaw);
  if(full)c.scale(.77,.77);
  c.beginPath();c.moveTo(0,-18);c.lineTo(13,13);c.lineTo(0,8);c.lineTo(-13,13);c.closePath();
  c.fillStyle='#2398ff';c.strokeStyle='#fff';c.lineWidth=3;c.fill();c.stroke();c.restore();
  return closest<28?label:'Димитровград';
}
function dmMap(root,car,p){
  const el=root.querySelector('.gps[data-act=cityMap]');if(!el)return;
  el.hidden=!p.hud;
  if(Math.abs(el.stamp-car.clock)<.14)return;
  el.stamp=car.clock;
  const full=root.querySelector('.largeDM');
  if(full){full.redraw();return}
  if(el.hidden)return;
  const n=car.dmNav;
  if(n&&Math.hypot(n.end.x-car.x,n.end.s-car.s)<12){car.dmNav=null;ze.message('Вы на месте')}
  else if(n&&Math.hypot(n.x-car.x,n.s-car.s)>28)car.dmNav=dmDirections(car,n.end);
  const name=dmDraw(el.querySelector('canvas'),car,null,car.dmNav);
  el.querySelector('span').textContent=car.dmNav?dmDistance(car.dmNav.length)+' · '+name:name;
}
