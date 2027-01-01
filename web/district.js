// Footpaths and public spaces share the terrain mask. Keep the vegetation out.
function dmClearPath(x,s){
  const k=dmKey(x,s,32);
  return dmIndex.trails.get(k)?.some(l=>dmDist(l,x,s)<.54)||
    dmIndex.plots.get(k)?.some(b=>dmInside(b.p,x,s));
}
function dmNearest(x,s,limit,graded=true){
  let lane,best=limit;
  for(const l of dmIndex.lane.get(dmKey(x,s,32))||[]){
    if(graded&&!l.cat)continue;
    const d=dmDist(l,x,s)+l.w;
    if(d<best){best=d;lane=l}
  }
  return lane;
}
function dmDistrict(idx,obj){
  for(const [i,name,num,osm] of dmExtra.addresses)
    idx.buildings[i].addr={name,num,osm,text:dmExtra.names[name]+', '+dmExtra.numbers[num]};
  idx.parking=[];idx.trails=new Map();idx.paving=new Map();idx.plots=new Map();idx.walks=new Map();
  function trail(x,s,u,v,d,yaw,kind){
    const l={x,s,u,v,d,dx:(u-x)/d,ds:(v-s)/d,w:[.61,.97,1.04,1.29,.85][kind],kind};
    dmCells(idx.trails,32,x,s,u,v,3,l);dmCells(idx.paving,160,x,s,u,v,3,l);
  }
  for(const row of dmExtra.paths)dmLines(dmPoints(row,1),(...args)=>trail(...args.slice(0,6),row[0]));
  for(const row of dmExtra.areas){
    const p=dmPoints(row,1),xs=p.map(q=>q[0]),ss=p.map(q=>q[1]);
    const a=Math.min(...xs),b=Math.max(...xs),c=Math.min(...ss),d=Math.max(...ss),x=(a+b)/2,s=(c+d)/2;
    const area={p,area:true,kind:row[0]};
    dmCells(idx.plots,32,a,c,b,d,1,area);dmCells(idx.paving,160,a,c,b,d,1,area);
    if(!dmInside(p,x,s)||dmRoad(x,s)<2||dmHome(x,s))continue;
    let longest=0,yaw=0;
    dmLines(p,(x,s,u,v,len,angle)=>{if(len>longest){longest=len;yaw=angle}});
    const dx=Math.sin(yaw),ds=Math.cos(yaw);
    const spot=(r,t)=>[x+r*ds+t*dx,s-r*dx+t*ds];
    function fits(r,t,w,h){
      const samples=[spot(r,t)];
      for(const i of [-1,1])for(const j of [-1,1])samples.push(spot(r+w*i,t+h*j));
      return samples.every(([a,b])=>dmInside(p,a,b)&&dmRoad(a,b)>.6&&!dmHome(a,b)&&
        !idx.trails.get(dmKey(a,b,32))?.some(l=>dmDist(l,a,b)<.25));
    }
    function add(r,t,fixture,angle=yaw){
      const [x,s]=spot(r,t);obj(x,s,{x,s,yaw:angle,fixture});
    }
    if(row[0]===0){
      const across=Math.max(...p.map(([a,b])=>(a-x)*ds-(b-s)*dx));
      let used=0;
      for(let t=-longest*.38;t<longest*.4&&used<5;t+=2.95){
        const r=across-3.05;
        if(!fits(r,t,2.51,1.26))continue;
        const [X,S]=spot(r,t);
        if(idx.parking.some(v=>Math.hypot(X-v.x,S-v.s)<2.8))continue;
        const id=800+idx.parking.length;
        idx.parking.push({x:X,s:S,id,yaw:yaw+(id%3?Fe/2:-Fe/2),parked:true,u:0,turn:0});
        add(r,t,'bay',yaw+Fe/2);used++;
      }
      add(-.5,0,'park',yaw+Fe/2);
    }else if(row[0]===1){
      add(0,0,'play');
      if(fits(-3.4,1.8,1,2.35))add(-3.4,1.8,'tower');
      if(fits(3.42,1.7,1.3,1.3))add(3.42,1.7,'sand');
      for(const r of [-3.6,3.6])if(fits(r,-2.14,.55,1.36))add(r,-2.14,'bench',yaw+Math.sign(r)*Fe/2);
    }else{
      const half=Math.max(...p.map(([a,b])=>(a-x)*dx+(b-s)*ds))-1.4;
      for(const z of [-1,1])if(fits(0,z*half,1.7,.42))add(0,z*half,'sport',yaw+(z>0?0:Fe));
    }
  }
  // Connect apartment entrances to a nearby service lane or mapped path.
  for(const b of idx.buildings){
    const faces=[];
    dmLines([...b.p,b.p[0]],(x,s,u,v,d,angle,j)=>{
      const dx=(u-x)/d,ds=(v-s)/d,X=(x+u)/2,S=(s+v)/2;
      const out=dmInside(b.p,X-ds*.38,S+dx*.38)?-1:1;
      if(d>3.1&&!dmHome(X-ds*out*.5,S+dx*out*.5))faces.push({j,d,X,S,angle,dx,ds,out});
      if(b.use!==1||d<=11)return;
      for(let z=6;z<d-2;z+=17){
        const A=x+z*dx,B=s+z*ds;
        for(let i=2;i<19;i+=.8){
          const C=A-ds*out*i,D=B+dx*out*i;
          if(dmHome(C,D))break;
          if(dmRoad(C,D)<.6||dmClearPath(C,D)){
            trail(A,B,C,D,i,angle,4);break;
          }
        }
      }
    });
    faces.sort((a,b)=>b.d-a.d);
    if(!faces.length)continue;
    b.plates=faces.slice(0,2).map(f=>f.j);
    const {X,S,angle,dx,ds,out,d}=faces[0];
    if(b.use===1&&d>15){
      const x=X-ds*out*4+dx*2,s=S+dx*out*4+ds*2;
      if(dmRoad(x,s)>2.6&&!dmHome(x,s)&&!dmClearPath(x,s))obj(x,s,{x,s,yaw:angle+(out>0?Fe/2:-Fe/2),fixture:'bench'});
    }
  }
  for(const l of idx.lines){
    if(!l.one||!l.cat||l.d<8)continue;
    const x=l.one===1?l.u:l.x,s=l.one===1?l.v:l.s;
    if(!idx.cross.some(([X,S])=>Math.hypot(X-x,S-s)<8))continue;
    const a=l.yaw+(l.one===1?Fe:0);
    const X=x+Math.sin(a)*8+Math.cos(a)*(l.w+.9),S=s+Math.cos(a)*8-Math.sin(a)*(l.w+.9);
    if(dmRoad(X,S)>.2&&!dmHome(X,S))obj(X,S,{x:X,s:S,yaw:a,fixture:'wrong'});
  }
  for(const [a,b] of dmExtra.stops){
    const x=a/10,s=b/10,l=dmNearest(x,s,17);
    if(!l)continue;
    const side=Math.sign((x-l.x)*l.ds-(s-l.s)*l.dx),shift=(l.w+3.1)*side-((x-l.x)*l.ds-(s-l.s)*l.dx);
    const X=x+shift*l.ds,S=s-shift*l.dx;
    if(dmRoad(X,S)>1.9&&!dmHome(X,S))obj(X,S,{x:X,s:S,yaw:l.yaw+(side>0?Fe/2:-Fe/2),fixture:'bus'});
  }
  for(const [a,b] of dmExtra.zebra){
    const x=a/10,s=b/10,l=dmNearest(x,s,3);
    if(!l||idx.cross.some(([u,v])=>Math.hypot(u-x,v-s)<22))continue;
    const at=(x-l.x)*l.dx+(s-l.s)*l.ds;
    dmCells(idx.walks,160,x,s,x,s,11,{l,at});
    for(const dir of [-1,1]){
      const X=x+dir*((l.w+.8)*l.ds-2.1*l.dx),S=s-dir*((l.w+.8)*l.dx+2.1*l.ds);
      if(dmRoad(X,S)>.32&&!dmHome(X,S))obj(X,S,{x:X,s:S,yaw:l.yaw+(dir<0?Fe:0),fixture:'crossing'});
    }
  }
}
function dmPaving(c,k,line){
  const list=dmIndex.paving.get(k)||[];
  for(const l of list)if(l.area){
    c.fillStyle=['#a40000','#006000','#009000'][l.kind];
    c.beginPath();for(const [x,s] of l.p)c.lineTo(x,s);c.fill();
  }
  for(const l of list)if(!l.area){
    line(l,2*l.w+.32,'#004200');
    line(l,2*l.w,['#007000','#00c300','#00b000','#007c00','#00b300'][l.kind]);
    if(l.kind===2)for(let t=0;t<l.d;t+=.48)line(l,.14,'#004500',0,t,t+.06);
  }
}
// Shared atlas instead of an individual texture and draw call per address.
function dmAtlas(){
  const map=je(2048,2048,c=>{
    c.textAlign='center';c.textBaseline='middle';
    function label(x,y,w,h,t,size){
      c.fillStyle='#102f6d';c.fillRect(x,y,w,h);
      c.fillStyle=c.strokeStyle='#f6fbff';c.lineWidth=2.7;c.strokeRect(x+5,y+5,w-10,h-10);
      c.font='bold '+size+'px sans-serif';c.fillText(t,x+w/2,y+h*.515,w-18);
    }
    dmExtra.names.forEach((s,i)=>label(i%8*256,Math.floor(i/8)*80,256,80,s.replace(/улица/i,'ул.').replace('проспект','пр-т').toUpperCase(),38));
    dmExtra.numbers.forEach((s,i)=>label(i%21*96,576+Math.floor(i/21)*96,96,96,s,67));
    const blue='#1052a8',white='#ffffff',ink='#111922',red='#dd251b';
    for(let i=0;i<6;i++){
      c.save();c.translate(i*256+128,1920);c.lineJoin='round';
      function path(pts,fill,stroke,width=6){
        c.beginPath();for(const p of pts)c.lineTo(...p);
        if(fill){c.closePath();c.fillStyle=fill;c.fill()}
        if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
      }
      if(i===0)path([[-113,-86],[113,-86],[0,106]],white,red,20);
      if(i===1){
        path([[-121,0],[0,-121],[121,0],[0,121]],white,ink,3);
        path([[-100,0],[0,-100],[100,0],[0,100]],'#ffce22',ink,3);
      }
      if(i>=2&&i<=4){
        c.fillStyle=white;c.fillRect(-125,-125,250,250);c.fillStyle=blue;c.fillRect(-118,-118,236,236);
        if(i===2){
          path([[-108,90],[0,-99],[108,90]],white);
          c.fillStyle=ink;c.beginPath();c.arc(-9,-36,12,0,7);c.fill();
          path([[-35,58],[3,12],[26,61]],null,ink,13);path([[-6,-22],[3,17]],null,ink,16);
          path([[-38,16],[-6,-16],[29,2]],null,ink,10);
          for(let j=-2;j<=2;j++)c.fillRect(32*j-10,68,24,8);
        }
        if(i===3){c.fillStyle=white;c.font='bold 209px sans-serif';c.fillText('P',0,10)}
        if(i===4){
          c.fillStyle=white;c.fillRect(-99,-101,198,177);c.fillStyle=ink;c.fillRect(-79,-51,158,83);
          for(let j=-1;j<2;j++){c.fillStyle=white;c.fillRect(j*48-20,-41,40,37)}
          for(const j of [-51,51]){c.fillStyle=ink;c.beginPath();c.arc(j,35,16,0,7);c.fill()}
        }
      }
      if(i===5){c.fillStyle=red;c.beginPath();c.arc(0,0,123,0,7);c.fill();c.fillStyle=white;c.fillRect(-93,-19,186,38)}
      c.restore();
    }
  });
  return {mat:K(0xffffff,.53,0,{map,side:Vt,alphaTest:.4,emissive:0x555555,emissiveMap:map}),
    led:ot(0xffffff,{vertexColors:true,toneMapped:false,side:Vt})};
}
function dmFurniture(tile,m,ox,os,box,detail){
  const pos=[],uv=[],ix=[],dots=[],tints=[],tris=[],heads=[];
  function panel(x,s,y,a,w,h,u,v,W,H){
    const i=pos.length/3,dx=Math.cos(a)*w*.5,ds=-Math.sin(a)*w*.5;
    for(const [r,t] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      pos.push(x-ox+dx*r,y+h*t/2,os-s-ds*r);
      uv.push((u+W*.5+r*(W*.5-1.6))/2048,1-(v+H*.5-t*(H*.5-1.6))/2048);
    }
    ix.push(i,i+1,i+2,i,i+2,i+3);
  }
  function facade(b,X,S,a,d,out,base,face,j){
    if(d>8&&b.floors>=2){
      const at=-d/2+.39;
      face(at,.18,b.floors*1.52,.115,3.04*b.floors,.135,0x646869);
      for(let i=1;i<=b.floors;i+=2)face(at,.18,i*3-.4,.17,.08,.2,0xa7a6a2);
      if(b.use===1&&d>13){
        face(5.18-d/2,.29,1.25,.18,.43,.09,0xb6b8af);
        face(6-d/2,1.33,2.51,.64,.06,.24,0xffe6be);
        for(let r=0;r<4;r++)face(6-d/2,.38,.47+r*.09,1.26,.019,.025,0x727470);
      }
    }
    if(!b.addr||!b.plates?.includes(j))return;
    const dx=Math.cos(a),ds=-Math.sin(a),yaw=out>0?a+Fe:a,at=1.98-d/2;
    const y=b.use===2&&d<9?3.48:Math.max(2.85,dmHeight(X+at*dx,S+at*ds)-base+2.65);
    const w=Math.min(d-.6,3.32),h=w*.19;
    face(at,.205,y,w+.08,h+.07,.105,0x273446);
    const {name,num}=b.addr;
    function put(offset,width,u,v,W,H){
      const r=at-out*offset;
      panel(X+dx*r-ds*out*.27,S+ds*r+dx*out*.27,base+y,yaw,width,h,u,v,W,H);
    }
    put(-w*.124,w*.748,name%8*256,Math.floor(name/8)*80,256,80);
    put(w*.378,w*.244,num%21*96,576+Math.floor(num/21)*96,96,96);
  }
  function place(o){
    const {x,s,yaw:a,fixture:f,gate:g}=o,y=dmHeight(x,s),dx=Math.sin(a),ds=Math.cos(a);
    const metal=0x535b62,steel=0x939797,wood=0xb06a36;
    const part=(r,b,h,w,H,d,c)=>box(x+r*ds+b*dx,s-r*dx+b*ds,y+h,a,w,H,d,c);
    function sign(id,r,b,h,w){panel(x+r*ds+b*dx,s-r*dx+b*ds,y+h,a,w,w,id*256,1792,256,256)}
    if(g||f==='crossing'||f==='park'||f==='wrong'){
      part(0,0,g?.lights?2.12:1.41,.092,g?.lights?4.26:2.86,.092,steel);
      part(0,0,.26,.17,.52,.17,metal);
      sign(g?g.group?0:1:f==='park'?3:f==='wrong'?5:2,0,-.1,2.43,.93);
      if(g?.lights){
        part(0,-.16,3.72,.51,1.34,.33,0x171d24);
        for(let n=0;n<3;n++){
          const h=4.14-.42*n;
          part(0,-.45,h+.173,.39,.04,.32,0x292f33);
          const start=dots.length/3;
          for(let i=0;i<16;i++){
            const t=Fe*i/8,r=Math.sin(t)*.157;
            dots.push(x+ds*r-.34*dx-ox,y+h+.157*Math.cos(t),os-s+dx*r+.34*ds);
            tints.push(0,0,0);
            if(i>=2)tris.push(start,start+i-1,start+i);
          }
          heads.push({start,n,g});
        }
      }
      return;
    }
    if(!detail)return;
    if(f==='bay'){
      for(const side of [-1,1])part(side*1.41,0,.022,.07,.023,4.9,0xc0bdb0);
      part(0,2.3,.095,1.59,.18,.17,0x67696a);
    }
    if(f==='tower'){
      const paint=0x266b88;
      for(const r of [-.67,.67]){
        for(const z of [.33,1.63])part(r,z,1.28,.093,2.56,.095,paint);
        part(r,.98,1.86,.077,.08,1.32,paint);
        for(let i=0;i<5;i++)part(r,.47+.25*i,1.59,.04,.57,.047,paint);
        for(let i=0;i<20;i++)part(r*.72,.41-i*.124,1.41-i*.058,.085,.23,.145,0xe76530);
      }
      for(let i=0;i<20;i++)part(0,.41-i*.124,1.31-i*.058,.95,.064,.148,0xb7bdbe);
      for(let i=0;i<5;i++)part(0,1.65,.24+i*.225,1.3,.052,.09,0xeab23e);
      part(0,.98,1.26,1.45,.12,1.42,wood);
      for(let i=0;i<7;i++)part(0,.98,2.49+.074*i,1.88-.23*i,.085,1.88-.23*i,0xc74a2b);
    }
    if(f==='sand'){
      part(0,0,.08,2.27,.17,2.27,0xd4b478);
      for(const r of [-1.17,1.17]){
        part(r,0,.136,.11,.29,2.46,0x2d819d);part(0,r,.136,2.28,.29,.12,0xe69d29);
        for(const z of [-1,1])part(r*.86,z*1.01,.31,.52,.06,.51,0xb64926);
      }
    }
    if(f==='bus'){
      part(0,0,.01,5.1,.19,2.35,0x848682);
      part(0,0,2.66,5.12,.17,2.33,0x24608b);
      part(0,0,2.79,4.91,.1,2.15,0x939ea3);
      for(const r of [-2.27,0,2.27])part(r,.89,1.32,.08,2.58,.08,metal);
      for(const r of [-1.12,1.12])part(r,.89,1.47,2.12,2.1,.06,0x52727d);
      part(1.37,.81,1.5,.65,1.01,.07,0xf4eee2);
      for(let i=0;i<9;i++)part(1.37,.76,1.87-.09*i,.54,.026,.015,i===0?0xc63811:metal);
      part(2.9,-.35,1.5,.08,3,.08,steel);sign(4,2.9,-.41,2.74,.81);
    }
    if(f==='bench'||f==='bus'){
      for(const r of [-.87,.87]){
        part(r,0,.25,.12,.58,.49,metal);part(r,.23,.69,.07,.63,.07,metal);
      }
      for(let j=0;j<3;j++){
        part(0,.16*j-.16,.52,2.14,.067,.135,wood);
        part(0,.18,.68+.13*j,2.14,.104,.06,wood);
      }
      part(-1.57,0,.39,.42,.76,.42,0x405257);part(-1.57,0,.78,.46,.05,.46,metal);
      part(-1.57,0,.81,.34,.02,.34,0x141b1a);
    }
    if(f==='play'){
      for(const r of [-.72,.72])part(r,0,.021,1.32,.05,2.61,0x7d5144);
    }
    if(f==='play'||f==='sport'){
      const h=f==='play'?2.27:2.52;
      for(const r of [-1.55,1.55])part(r,0,h*.5,.1,h,.11,f==='play'?0xc33826:0xdfdfde);
      part(0,0,h,3.23,.12,.12,f==='play'?0x296cac:0xefefef);
      if(f==='play')for(const r of [-.72,.72]){
        for(const z of [-.29,.29])part(r+z,0,1.39,.028,1.75,.026,metal);
        part(r,0,.54,.69,.085,.38,0xe6a221);
      }else for(let i=0;i<13;i++)part(i*.24-1.44,.22,h/2,.02,h,.019,steel);
    }
  }
  function finish(){
    if(ix.length)_t(tile,dmGeometry(pos,uv,ix),m.atlas.mat).castShadow=false;
    if(!heads.length)return;
    const geo=dmGeometry(dots,new Float32Array(dots.length/3*2),tris,tints),col=geo.attributes.color;
    _t(tile,geo,m.atlas.led).castShadow=false;
    const colors=[new Le(0xff2117),new Le(0xffb400),new Le(0x10ff94)];
    tile.userData.signals=time=>{
      let dirty=false;
      for(const head of heads){
        const active=dmPhase(time,head.g)===head.n;
        if(active===head.on)continue;
        head.on=active;dirty=true;
        const c=colors[head.n],k=active?1:.028;
        for(let j=head.start;j<head.start+16;j++)col.setXYZ(j,c.r*k,c.g*k,c.b*k);
      }
      if(dirty)col.needsUpdate=true;
    };
  }
  return {place,facade,finish};
}
