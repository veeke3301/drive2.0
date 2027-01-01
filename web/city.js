// Dimitrovgrad, west. Geometry © OpenStreetMap contributors (ODbL).
// Local X points east and S north. Collision data is independent of tile LOD.
const dmSource=/*CITY_DATA*/;
const dmSize=160;
let dmIndex;
const dmKey=(x,s,m=dmSize)=>Math.floor(x/m)+1024*Math.floor(s/m);
function dmHeight(x,s){
  x=R(x/60+48,0,95.999);s=R(s/60+48,0,95.999);
  const a=Math.floor(x),b=Math.floor(s),i=a+97*b,t=dmSource.height;
  return .1*He(He(t[i],t[i+1],x-a),He(t[i+97],t[i+98],x-a),s-b);
}
function dmPoints(row,k=0){
  const out=[];for(;k<row.length;k+=2)out.push([row[k]/10,row[k+1]/10]);return out;
}
function dmLines(p,visit){
  for(let i=1;i<p.length;i++){
    const [x,s]=p[i-1],[u,v]=p[i],d=Math.hypot(u-x,v-s);
    if(d>.05)visit(x,s,u,v,d,Math.atan2(u-x,v-s),i);
  }
}
function dmCells(map,step,x,s,u,v,r,val){
  for(let i=Math.floor((Math.min(x,u)-r)/step);i<=Math.floor((Math.max(x,u)+r)/step);i++)
    for(let j=Math.floor((Math.min(s,v)-r)/step);j<=Math.floor((Math.max(s,v)+r)/step);j++){
      const k=i+j*1024;if(!map.has(k))map.set(k,[]);map.get(k).push(val);
    }
}
function dmInside(p,x,s){
  let flag=false;
  for(let i=0,j=p.length-1;i<p.length;j=i++){
    const [a,b]=p[i],[c,d]=p[j];
    if((b>s)!==(d>s)&&x<(c-a)*(s-b)/(d-b)+a)flag=!flag;
  }
  return flag;
}
function dmDist(l,x,s){
  const t=R((x-l.x)*l.dx+(s-l.s)*l.ds,0,l.d);
  return Math.hypot(x-l.x-l.dx*t,s-l.s-l.ds*t)-l.w;
}
function dmRoad(x,s){
  const lines=dmIndex?.lane.get(dmKey(x,s,32));if(!lines)return 100;
  let gap=100;
  for(const l of lines)gap=Math.min(gap,dmDist(l,x,s));
  return gap;
}
function dmPrep(){
  if(dmIndex)return dmIndex;
  const src=dmSource,border=dmPoints(src.border);
  const idx=dmIndex={lane:new Map(),tiles:new Map(),walls:new Map(),houses:new Map(),objects:new Map(),
    lines:[],buildings:[],lamps:[],cross:src.cross.map(([x,s,r])=>[x/10,s/10,r/10]),border};
  function wall(x,s,u,v,r=.15){
    const ob=tn((x+u)/2,(s+v)/2,Math.atan2(s-v,u-x),Math.hypot(u-x,v-s)/2+.04,r,'wall');
    dmCells(idx.walls,32,x,s,u,v,r+4,ob);
  }
  function obj(x,s,o){
    const k=dmKey(x,s);if(!idx.objects.has(k))idx.objects.set(k,[]);idx.objects.get(k).push(o);
  }
  dmLines(border,(x,s,u,v)=>wall(x,s,u,v,1.2));
  for(const a of src.roads){
    let dist=0;
    dmLines(dmPoints(a,3),(x,s,u,v,d,yaw)=>{
      const l={x,s,u,v,d,dx:(u-x)/d,ds:(v-s)/d,yaw,w:a[2]/20,name:src.names[a[1]],cat:a[0],dist};
      dist+=d;idx.lines.push(l);
      dmCells(idx.tiles,dmSize,x,s,u,v,21,l);
      dmCells(idx.lane,32,x,s,u,v,l.w+13,l);
    });
  }
  for(const a of src.blocks){
    const p=dmPoints(a,2),xx=p.map(v=>v[0]),ss=p.map(v=>v[1]);
    const x=Math.min(...xx),u=Math.max(...xx),s=Math.min(...ss),v=Math.max(...ss);
    const block={p,use:a[0],floors:a[1],x:(x+u)/2,s:(s+v)/2};
    idx.buildings.push(block);obj(block.x,block.s,{block});
    dmCells(idx.houses,32,x,s,u,v,2,block);
    dmLines([...p,p[0]],(x,s,u,v)=>wall(x,s,u,v));
  }
  for(const [a,b,c,width,grade] of src.barriers){
    const yaw=c/1000,dx=Math.sin(yaw),ds=Math.cos(yaw),x=a/10-6*dx,s=b/10-6*ds,w=width/20+.85;
    wall(x-w*ds,s+w*dx,x+w*ds,s-w*dx,.48);
    obj(x,s,{works:true,x,s,yaw,w,grade});
  }
  for(const a of src.rail)dmLines(dmPoints(a),(x,s,u,v,d,yaw)=>obj((x+u)/2,(s+v)/2,{rail:true,x,s,d,yaw}));
  // Do not put posts in cross streets, driveways or on top of a works site.
  const posts=new Map();
  for(const l of idx.lines){
    if(l.cat!==2)continue;
    const spacing=39;
    for(let i=(15-l.dist%spacing+spacing)%spacing;i<l.d;i+=spacing){
      const offset=l.w+1.25,x=l.x+l.dx*i+l.ds*offset,s=l.s+l.ds*i-l.dx*offset;
      if(src.barriers.some(([a,b,y,w,g])=>g&&[28,60].some(d=>{
        const angle=y/1000,r=w/20+1.26;
        return Math.hypot(x-a/10+d*Math.sin(angle)-r*Math.cos(angle),s-b/10+d*Math.cos(angle)+r*Math.sin(angle))<6;
      })))continue;
      if(dmRoad(x,s)<.99||dmHome(x,s)||posts.get(dmKey(x,s,24))?.some(p=>Math.hypot(p.x-x,p.s-s)<18))continue;
      const lamp={lamp:true,x,s,yaw:l.yaw,name:l.name,sign:idx.cross.some(p=>Math.hypot(p[0]-x,p[1]-s)<46)};
      obj(x,s,lamp);idx.lamps.push(lamp);
      dmCells(posts,24,x,s,x,s,18,lamp);dmCells(idx.walls,32,x,s,x,s,4,Xn(x,s,.17,'lamp'));
    }
  }
  // Soften the bends in the closed traffic route and precompute arc lengths.
  let pts=dmPoints(src.loops[0]);pts.pop();
  for(let k=0;k<3;k++){
    const next=[];
    pts.forEach(([x,s],i)=>{
      const [u,v]=pts[(i+1)%pts.length],t=Math.min(.25,7/Math.max(.1,Math.hypot(x-u,s-v)));
      for(const f of [t,1-t])next.push([He(x,u,f),He(s,v,f)]);
    });pts=next;
  }
  idx.route=[];idx.len=0;
  dmLines([...pts,pts[0]],(x,s,u,v,d,yaw)=>{
    idx.route.push({x,s,d,yaw,at:idx.len});idx.len+=d;
  });
  return idx;
}
function dmHome(x,s){
  return dmIndex.houses.get(dmKey(x,s,32))?.some(b=>dmInside(b.p,x,s));
}
function dmHit(car,world){
  const list=dmPrep().walls.get(dmKey(car.x,car.s,32));
  if(list)for(const obj of list)rs(car,obj);
  for(const t of world?.tiles.values()||[]){
    if(t.userData.trunks && Math.abs(t.position.x+80-car.x)<87&&Math.abs(t.userData.s+80-car.s)<87)
      for(const obj of t.userData.trunks)rs(car,obj);
  }
}
function dmStart(car,slot=0,follow=null){
  dmPrep();
  const a=Math.atan2(94.3,94.8),b=5.1,back=93+slot*8;
  car.x=dmSource.spawn[0]/10-back*Math.sin(a)+b*Math.cos(a);
  car.s=dmSource.spawn[1]/10-back*Math.cos(a)-b*Math.sin(a);
  car.yaw=a;
  if(follow){
    const x=follow.x-8*Math.sin(follow.yaw),s=follow.s-8*Math.cos(follow.yaw);
    if(dmInside(dmIndex.border,x,s)&&dmRoad(x,s)<-1.1){car.x=x;car.s=s;car.yaw=follow.yaw}
  }
  Lo(car);
}
function dmRecover(car){
  let best=Infinity,spot;
  for(const l of dmPrep().lines){
    if(l.d<8)continue;
    const t=R((car.x-l.x)*l.dx+(car.s-l.s)*l.ds,4,l.d-4);
    const x=l.x+t*l.dx,s=l.s+t*l.ds,dist=Math.hypot(car.x-x,car.s-s);
    if(dist>=best||!dmInside(dmIndex.border,x,s)||dmSource.barriers.some(([a,b])=>Math.hypot(a/10-x,b/10-s)<16))continue;
    const dir=Math.cos(car.yaw-l.yaw)>0?1:-1,k=(l.w>3?1.65:0)*dir;
    best=dist;spot={x:x+l.ds*k,s:s-l.dx*k,yaw:l.yaw+(dir<0?Fe:0)};
  }
  return spot;
}
function dmCars(car,hit=false){
  const idx=dmPrep(),path=idx.route;
  const density=st?.connected?st.stage.density:ve.cityDensity??2;
  const count=[0,12,23,37][density]||0;
  const cars=car.cityFlow??=[];
  let used=0;
  for(let dir of [1,-1]){
    const speed=dir>0?12.4:11.2;
    for(let j=0;j<count;j++){
      const id=j*2+(dir<0?1:0);
      const distance=((j+.17*Math.sin(j*33)+.45)*idx.len/count+dir*car.clock*speed+18)%idx.len;
      const d=distance<0?distance+idx.len:distance;
      let a=0,b=path.length;
      while(b-a>1){let i=(a+b)>>1;if(path[i].at>d)b=i;else a=i}
      const l=path[a];
      if(Math.abs(l.x-car.x)>410||Math.abs(l.s-car.s)>410)continue;
      const yaw=l.yaw+(dir<0?Fe:0),dx=Math.sin(yaw),ds=Math.cos(yaw);
      const x=l.x+dx*dir*(d-l.at)+ds*1.72,s=l.s+ds*dir*(d-l.at)-dx*1.72;
      if(Math.hypot(x-car.x,s-car.s)>265)continue;
      const v=cars[used++]??={};
      v.id=id;v.kind=id%3;v.tint=(id*7+1)%desertColors.length;
      v.x=x;v.s=s;v.yaw=yaw;v.h=dmHeight(x,s);v.u=speed;v.dir=dir;
      v.turn=car.clock*speed;v.pitch=Math.atan((dmHeight(x+dx,s+ds)-dmHeight(x-dx,s-ds))*.5);
      if(hit&&Math.abs(x-car.x)<6&&Math.abs(s-car.s)<6)rs(car,tn(x,s,yaw,.89,2.18,'traffic'),speed);
    }
  }
  cars.length=used;return cars;
}

// A small local coverage map blends repeating full-resolution texture layers.
// All crossings share the ground mesh, including driveways and the shoulders.
function dmGround(tile,world,ox,os,lines,mats,detail){
  const n=detail?768:256;
  const mask=je(n,n,c=>{
    c.fillStyle='#000';c.fillRect(0,0,n,n);
    const scale=n/160;c.setTransform(scale,0,0,-scale,-ox*scale,(os+160)*scale);
    c.lineCap=c.lineJoin='round';
    function line(l,r,color,k=0,p=0,q=l.d){
      c.beginPath();c.strokeStyle=color;c.lineWidth=r;
      c.moveTo(l.x+l.ds*k+l.dx*p,l.s-l.dx*k+l.ds*p);
      c.lineTo(l.x+l.ds*k+l.dx*q,l.s-l.dx*k+l.ds*q);c.stroke();
    }
    for(const l of lines)line(l,l.w*2+(l.cat?5:1.2),'#006400');
    for(const l of lines)if(l.cat)line(l,l.w*2+4,'#00cb00');
    for(const l of lines)line(l,l.w*2+.6,l.cat?'#00ff00':'#804400');
    for(const l of lines)line(l,l.w*2,l.cat?'#bd0000':'#ed0000');
    for(const l of lines)if(l.cat)line(l,l.w*2-.55,'#da0000');
    c.lineCap='butt';
    // Keep fine paint as geometry. A texture mask alone would blur the two
    // centre lines into a single stripe in the driver's view.
    const marks=[],coords=[],tris=[],tints=[];
    function strip(l,off,p,q,width,shade,y=.022,top=y){
      if(p>=q)return;
      const N=Math.ceil((q-p)/3.2);
      for(let j=0;j<N;j++){
        const a=p+(q-p)*j/N,b=p+(q-p)*(j+1)/N;
        if(dmKey(l.x+l.dx*(a+b)/2,l.s+l.ds*(a+b)/2)!==dmKey(ox,os))continue;
        const id=marks.length/3;
        for(const [d,sign] of [[a,-1],[a,1],[b,1],[b,-1]]){
          const x=l.x+d*l.dx+l.ds*(off+sign*width/2),s=l.s+d*l.ds-l.dx*(off+sign*width/2);
          marks.push(x-ox,dmHeight(x,s)+(sign===1?top:y),os-s);
          coords.push(x*.7,s*.7);tints.push(shade,shade*.985,shade*.92);
        }
        tris.push(id,id+1,id+2,id,id+2,id+3);
      }
    }
    for(const l of lines){
      if(!l.cat||l.w<3)continue;
      let p=0,q=l.d;
      for(const [x,s,r] of dmIndex.cross){
        const d=(x-l.x)*l.dx+(s-l.s)*l.ds;
        if(Math.abs((x-l.x)*l.ds-(s-l.s)*l.dx)>9||d< -16||d>l.d+16)continue;
        if(d<l.d/2)p=Math.max(p,d+r+6);else q=Math.min(q,d-r-6);
      }
      if(p>=q)continue;
      if(l.cat===2){
        if(l.w>5.9){
          for(const z of [-1,1]){
            strip(l,.151*z,p,q,.123,.87);
            for(let d=-l.dist%9.5;d<q;d+=9.5)strip(l,l.w*z/2,Math.max(d,p),Math.min(d+3.45,q),.142,.86);
          }
        }else strip(l,0,p,q,.132,.88);
        for(const z of [-1,1]){
          strip(l,(l.w-.32)*z,p,q,.125,.79);
          line(l,.52,'#ba0000',z*l.w*.65,p,q);
        }
      }
      if(!detail)continue;
      for(const z of [-1,1]){
        for(let d=0;d<l.d;d+=1.55){
          const t=Math.min(l.d,d+1.53),k=l.w+.14;
          const x=l.x+(d+t)*.5*l.dx+z*l.ds*k,s=l.s+(d+t)*.5*l.ds-z*l.dx*k;
          if(dmRoad(x,s)<.075)continue;
          strip(l,k*z,d,t,.216,.44,.115);
          strip(l,(k-.108)*z,d,t,.001,.192,0,.115);
          strip(l,(k+.108)*z,d,t,.001,.192,.115,0);
        }
      }
    }
    if(marks.length)_t(tile,dmGeometry(marks,coords,tris,tints),mats.stripe).castShadow=false;
    for(const [x,s,r] of dmIndex.cross){
      if(x<ox-22||s<os-22||x>ox+182||s>os+182)continue;
      const used=[];
      for(const l of lines){
        if(l.cat!==2||l.d<13)continue;
        const rev=Math.hypot(l.x-x,l.s-s)>9;
        if(rev&&Math.hypot(l.u-x,l.v-s)>9)continue;
        const a=l.yaw+(rev?Fe:0);
        if(used.some(v=>Math.cos(v-a)>.9))continue;
        used.push(a);
        const mid=rev?l.d-r-3:r+3;
        for(let i=-Math.floor(l.w-.45);i<=Math.floor(l.w-.45);i++)line(l,.5,'#c900ed',i,mid-1.6,mid+1.6);
      }
    }
    // Broad contact shade makes the ground readable with dynamic shadows off.
    c.globalCompositeOperation='lighter';
    for(const b of dmIndex.buildings){
      if(Math.abs(b.x-ox-80)>195||Math.abs(b.s-os-80)>195)continue;
      c.beginPath();b.p.forEach(([x,s],i)=>i?c.lineTo(x,s):c.moveTo(x,s));c.closePath();
      for(const r of [2,6,12]){
        c.strokeStyle='rgb(0,0,'+(r===2?47:r===6?32:17)+')';c.lineWidth=r;c.stroke();
      }
    }
    c.globalCompositeOperation='source-over';
    for(const [a,b,z,w] of dmSource.barriers){
      const x=a/10,s=b/10;
      if(x<ox-14||x>ox+174||s<os-14||s>os+174)continue;
      c.save();c.translate(x,s);c.rotate(-z/1000);c.fillStyle='#170f00';
      c.fillRect(-w/20,-4,w/10,10);c.restore();
    }
  });
  mask.colorSpace=Qn;mask.anisotropy=2;
  const mat=world.mats[1].clone();mat.vertexColors=false;mat.color.set(0xffffff);
  mat.normalScale.set(.38,.38);
  mat.customProgramCacheKey=()=> 'dm-asphalt-v1';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.streetMask={value:mask};shader.uniforms.grassTex={value:world.mats[3].map};
    shader.vertexShader='varying vec2 blockUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      blockUV=vec2(position.x,-position.z)/160.;`);
    shader.fragmentShader='varying vec2 blockUV; uniform sampler2D streetMask,grassTex;\n'+shader.fragmentShader
    .replace('#include <map_fragment>',`
      vec3 plan=texture2D(streetMask,blockUV).rgb;
      vec3 tar=texture2D(map,vMapUv).rgb;
      vec3 soil=texture2D(grassTex,vMapUv*1.35).rgb;
      float grain=dot(soil,vec3(.39,.45,.16));
      float grassPatch=texture2D(grassTex,vMapUv*.215).r;
      vec3 lawn=(.048+grain*.69+grassPatch*.47)*vec3(.57,.62,.22);
      vec3 walk=vec3(.28,.256,.22)*(.49+grain*.95+tar.r)*(.46+plan.g);
      vec3 road=tar*mix(.44,.93,plan.r)+.012*grain;
      float paint=clamp(plan.b*1.35-.045,0.,1.)*smoothstep(.53,.73,plan.r);
      road=mix(road,vec3(.81,.8,.71)*(.57+tar.r+grain*.55),paint);
      diffuseColor.rgb=mix(mix(lawn,walk,smoothstep(.03,.25,plan.g)),road,smoothstep(.1,.61,plan.r));
      diffuseColor.rgb*=1.-min(.66,plan.b*1.75)*(1.-smoothstep(.38,.6,plan.r));`)
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor=mix(.92,roughnessFactor,plan.r);`);
  };
  const pos=[],uv=[],ix=[],res=40;
  for(let j=0;j<=res;j++)for(let i=0;i<=res;i++){
    const x=ox+i*4,s=os+j*4;
    pos.push(i*4,dmHeight(x,s),-j*4);uv.push(x/5,s/5);
    const k=j*(res+1)+i;
    if(i&&j)ix.push(k-res-2,k-res-1,k,k-res-2,k,k-1);
  }
  const geo=dmGeometry(pos,uv,ix);
  _t(tile,geo,mat).castShadow=false;
  tile.userData.disposeCity=()=>{mask.dispose();mat.dispose()};
  tile.userData.road=mat;
  if(detail)mat.userData.shade=mask.image.getContext("2d");
}
function dmGeometry(pos,uv,ix,colors){
  const geo=new ht();geo.setAttribute('position',new Ye(pos,3));
  if(colors)geo.setAttribute('color',new Ye(colors,3));
  geo.setAttribute('uv',new Ye(uv,2));geo.setIndex(ix);geo.computeVertexNormals();
  geo.userData.owned=true;return geo;
}
function dmFacade(){
  const rand=ct(7422);
  const map=je(1024,1024,c=>{
    for(let i=0;i<8;i++)for(let j=0;j<8;j++){
      c.save();c.translate(i*128,j*128);
      c.fillStyle=['#d3cbbb','#d4cfc5','#cec7bd','#c9c4bb'][Math.floor(rand()*4)];c.fillRect(0,0,128,128);
      c.fillStyle='#46362a44';c.fillRect(0,0,2,128);c.fillRect(0,0,128,2);
      c.fillStyle='#fff9dc70';c.fillRect(2,2,125,1);
      const x=24,y=27,w=80;
      c.fillStyle='#544f4b';c.fillRect(x-3,y-3,w+6,76);
      c.fillStyle=rand()<.22?'#8f8276':'#ebebe1';c.fillRect(x,y,w,70);
      for(let f=0;f<3;f++){
        let col=c.createLinearGradient(0,y,0,y+66);
        col.addColorStop(0,rand()<.5?'#405160':'#526067');col.addColorStop(1,'#1c252b');
        c.fillStyle=col;c.fillRect(x+4+f*25,y+4,22,62);
        if(rand()<.68){c.fillStyle=rand()<.65?'#e7d9c977':'#b8d3e366';c.fillRect(x+4+f*25,y+4,rand()*17+3,62)}
        if(rand()<.25){c.fillStyle='#20262e';c.fillRect(x+4+f*25,y+4,22,29)}
      }
      c.fillStyle='#100c0638';c.fillRect(x,y,w,7);c.fillRect(x-4,y+72,w+12,7);
      c.fillStyle='#f6eee1';c.fillRect(x-4,y+69,w+8,4);
      if(rand()<.21){
        c.fillStyle='#45393170';c.fillRect(6,89,29,25);c.fillStyle='#ded9cc';c.fillRect(3,87,28,21);
        c.fillStyle='#636660';c.beginPath();c.arc(13,97,8,0,7);c.fill();
        c.fillStyle='#ccc';for(let j=0;j<6;j++)c.fillRect(6,90+j*2.7,14,1);
      }
      c.restore();
    }
    for(let i=0;i<50000;i++){c.fillStyle=rand()>.5?'#473c2b19':'#fbfaeb20';c.fillRect(rand()*1024,rand()*1024,1+rand()*2,1)}
  });
  map.wrapS=map.wrapT=an;
  const mat=K(0xffffff,.85,0,{map,side:Vt,vertexColors:true});
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      vec2 panel=fract(vMapUv*8.);
      vec2 pane=abs(panel-.5);
      float lit=step(.73,fract(dot(floor(vMapUv*8.),vec2(.375,.625))+.04));
      totalEmissiveRadiance+=emissive*lit*step(pane.x,.287)*step(pane.y,.237)*.85-emissive;`);
  };
  mat.emissive.set(0xffc580);mat.emissiveIntensity=0;
  return mat;
}
function dmSigns(){
  const tex=je(1024,1024,c=>{
    c.fillStyle='#afb5b8';c.fillRect(0,0,1024,1024);
    // Construction warning and entry prohibited signs, a chevron and a reflective board.
    c.save();c.translate(128,130);c.lineJoin='round';
    c.beginPath();c.moveTo(0,-109);c.lineTo(115,93);c.lineTo(-115,93);c.closePath();
    c.fillStyle='#ffdc51';c.fill();c.strokeStyle='#d62013';c.lineWidth=18;c.stroke();
    c.fillStyle=c.strokeStyle='#17191f';c.beginPath();c.arc(14,-28,13,0,7);c.fill();
    c.beginPath();c.moveTo(55,69);c.lineTo(37,13);c.lineTo(8,-6);c.lineTo(-17,41);c.lineTo(-30,69);
    c.moveTo(7,11);c.lineTo(25,41);c.lineTo(16,69);c.moveTo(7,-7);c.lineTo(-20,17);c.lineTo(-31,5);c.lineWidth=12;c.stroke();
    c.beginPath();c.moveTo(-44,-3);c.lineTo(11,58);c.lineWidth=6;c.stroke();
    c.beginPath();c.moveTo(-86,73);c.lineTo(-59,43);c.lineTo(-35,52);c.lineTo(-11,73);c.fill();c.restore();
    c.fillStyle='#fff';c.fillRect(256,0,256,256);
    c.fillStyle='#cc2114';c.beginPath();c.arc(384,128,116,0,7);c.fill();c.fillStyle='#fff';c.fillRect(297,107,174,42);
    c.fillRect(512,0,512,256);
    c.fillStyle='#cb210f';
    for(let i=0;i<4;i++){let x=i*128+512;c.beginPath();c.moveTo(x,250);c.lineTo(x+65,6);c.lineTo(x+128,6);c.lineTo(x+63,250);c.fill()}
    const labels=['РЕМОНТ ДОРОГИ','ОБЪЕЗД','ПРОЕЗД ЗАКРЫТ','ДИМИТРОВГРАД','пр-т ЛЕНИНА','пр-т ДИМИТРОВА','ул. ГВАРДЕЙСКАЯ','МУЛЛОВСКОЕ ш.','ПРОДУКТЫ','АПТЕКА','ПЕКАРНЯ','МАГАЗИН'];
    c.textAlign='center';c.textBaseline='middle';
    labels.forEach((v,i)=>{
      const x=i%2*512,y=256+128*Math.floor(i/2);
      c.fillStyle=i<3?'#ffd345':i<8?'#145197':['#932d20','#146e43','#824b27','#11547f'][i-8];c.fillRect(x,y,512,128);
      c.fillStyle=c.strokeStyle=i<3?'#202330':'#fff';c.lineWidth=4;c.strokeRect(x+7,y+7,498,114);
      c.font='bold 61px sans-serif';c.fillText(v,x+256,y+66,465);
    });
  });
  return K(0xffffff,.5,.08,{map:tex,side:Vt});
}
function dmTile(world,k,ox,os,m,detail,forest){
  const idx=dmIndex,tile=be(world.root,ox,0,0),rand=ct((k*727+9468)>>>0);
  const data=tile.userData,lines=idx.tiles.get(k)||[];
  Object.assign(data,{parts:[],lamps:[],trunks:[],s:os,detail,trees:[],land:[]});
  dmGround(tile,world,ox,os,lines,m,detail);
  const boxes=[],extras=[],cones=[],sleeves=[],reflectors=[],lamps=[],leaves=[],tree=[[],[],[]];
  const walls=[],uv=[],ix=[],col=[],signs=[],signUV=[],signIx=[];
  const place=(x,s,y,a,w,h,d)=>_n(x-ox,y,os-s,-a,w,h,d);
  function box(x,s,y,a,w,h,d,c,arr=boxes){arr.push([place(x,s,y,a,w,h,d),new Le(c)])}
  function plate(x,s,y,a,w,h,id){
    const u=id<0?(-id-1)*256:id%2*512,v=id<0?0:256+128*Math.floor(id/2);
    const x0=(u+3)/1024,x1=(u+(id===-1||id===-2?253:509))/1024,y0=1-(v+3)/1024,y1=1-(v+(id<0?253:125))/1024;
    const i=signs.length/3,dx=Math.cos(a)*w*.5,ds=-Math.sin(a)*w*.5;
    for(const [side,hgt] of [[-1,-1],[1,-1],[1,1],[-1,1]])signs.push(x-ox+side*dx,y+h*hgt/2,os-s-side*ds);
    signUV.push(x0,y1,x1,y1,x1,y0,x0,y0);signIx.push(i,i+1,i+2,i,i+2,i+3);
  }
  function works(o){
    const {x,s,yaw:a,w,grade}=o,dx=Math.sin(a),ds=Math.cos(a);
    function at(d,r,fn){
      const X=x+d*dx+r*ds,S=s+d*ds-r*dx;fn(X,S,dmHeight(X,S));
    }
    function cone(d,r){
      at(d,r,(X,S,y)=>{
        box(X,S,y+.04,a,.48,.08,.48,0x2a2928);
        cones.push([place(X,S,y+.415,a,1,1,1)]);
        sleeves.push([place(X,S,y+.49,a,1,1,1)]);
      });
    }
    const count=Math.ceil(w*2/1.82),step=2*w/count;
    for(let i=0;i<count;i++)at(0,-w+step*(i+.5),(X,S,y)=>{
      const c=i%2?0xebece4:0xd84620;
      box(X,S,y+.155,a,step-.04,.32,.91,c);box(X,S,y+.45,a,step-.06,.29,.62,c);
      box(X,S,y+.695,a,step-.055,.27,.39,c);
      for(const b of [-.26,.26])box(X+ds*b*step,S-dx*b*step,y+.845,a,.155,.04,.16,0x524939);
      if(i%2===0){
        box(X,S,y+.954,a,.14,.18,.14,0x322c29);
        box(X,S,y+1.123,a,.16,.19,.16,0xff950b,reflectors);
      }
    });
    for(const side of [-1,1]){
      const r=side*w*.58;
      at(-1.6,r,(X,S,y)=>{
        for(const z of [-1,1]){
          const A=X+.77*z*ds,B=S-.77*z*dx;
          box(A,B,y+.6,a,.065,1.22,.07,0x787777);box(A,B,y+.06,a,.31,.12,.65,0x373a38);
        }
        plate(X-.07*dx,S-.07*ds,y+.95,a,Math.min(2*w*.52,2.4),.46,-3);
      });
      for(let j=0;j<(grade?7:3);j++)cone(-3.2-j*2.7,side*(w*.43+j*w*.074));
    }
    at(-.45,0,(X,S,y)=>{
      box(X,S,y+1.37,a,.076,2.78,.09,0x797977);
      plate(X-.1*dx,S-.1*ds,y+2.52,a,.9,.9,-2);
      plate(X-.1*dx,S-.1*ds,y+1.74,a,2.37,.54,2);
    });
    if(grade){
      for(const d of [-22,-54])at(d,w+.41,(X,S,y)=>{
        box(X,S,y+1.26,a,.08,2.57,.08,0x939698);
        box(X,S,y+.11,a,.47,.23,.47,0x3c3934);
        plate(X-.08*dx,S-.08*ds,y+2.35,a,1.02,1.02,-1);
        plate(X-.08*dx,S-.08*ds,y+1.58,a,1.96,.45,0);
      });
      for(let i=0;i<5;i++)at(4+i*1.17,w*.54,(X,S,y)=>{
        box(X,S,y+.34,a,2.72,.72,1.05,0x8c877f);
        box(X,S,y+.85,a,2.58,.27,1,0x99938c);
      });
      for(let i=0;i<38;i++)at(3+rand()*7,(rand()-.59)*w,(X,S,y)=>{
        const t=.1+rand()*.65;box(X,S,y+t*.15,rand()*3,t,t*.46,t*.73,0x5d5141);
      });
    }
  }
  function building(b){
    const p=b.p,f=b.floors,kind=b.use,base=dmHeight(b.x,b.s),roof=base+3.03*f+.8;
    const color=new Le((kind===1?[0xe8c5a1,0xecdfd4,0xd4d8da,0xe5ccae,0xc88669,0xe6cfb2]:
      [0xcca288,0xc4baa6,0xc8856e,0xb7bdbe,0xadb4aa,0xe5ceaa])[Math.floor(rand()*6)]);
    const v=rand()>.5?.125:0;
    let longest=0;
    dmLines([...p,p[0]],(x,s,u,t,d,angle,j)=>{
      const h=base-2.6,a=angle-Fe/2,i=walls.length/3,X=(x+u)/2,S=(s+t)/2;
      walls.push(x-ox,h,os-s,u-ox,h,os-t,u-ox,roof,os-t,x-ox,roof,os-s);
      const w=Math.max(1,Math.round(d/3.2))/8;
      uv.push(0,v-.125,w,v-.125,w,v+f/8,0,v+f/8);ix.push(i,i+1,i+2,i,i+2,i+3);
      for(const r of [.49,.49,.95,.95])col.push(color.r*r,color.g*r,color.b*r);
      if(!detail)return;
      box(X,S,roof+.05,a,d+.24,.29,.38,0x635e59,extras);
      box(X,S,base+.02,a,d+.08,1.46,.22,0x847970,extras);
      const dx=Math.cos(a),ds=-Math.sin(a);
      const out=dmInside(p,X-ds*.38,S+dx*.38)?-1:1;
      function face(at,off,up,W,H,D,c){
        box(X+at*dx-off*ds*out,S+at*ds+off*dx*out,base+up,a,W,H,D,c,extras);
      }
      if(kind===1&&d>11){
        for(let z=6;z<d-2;z+=17){
          const at=z-d/2;
          face(at,.12,1.22,1.52,2.5,.4,0x384043);
          face(at,.69,2.62,2.64,.18,1.64,0x54585c);
          face(at,.59,.19,2.52,.38,1.4,0x858482);
          face(at,1.42,.09,2.53,.18,.46,0x6a6862);
          face(at,.35,1.77,.85,.58,.06,0x172327);
          face(at+.44,.39,1.1,.07,.29,.08,0xa69f99);
          face(at-1,.21,2.04,.42,.3,.085,0x34476b);
          for(const r of [-1.15,1.15])face(at+r,1.28,1.36,.06,2.47,.065,0x535550);
          for(let l=1;l<Math.min(12,f);l++){
            const mid=l*3.03+.9;
            face(at,.57,mid,3.54,.18,1.26,0x7f7b76);
            face(at,1.15,mid+.53,3.54,.99,.14,l%4?0xb7b5a9:0x857064);
            face(at,1.16,mid+1.08,3.54,.08,.16,0x494950);
            for(const r of [-1.72,1.72])face(at+r,.55,mid+.53,.1,1,.99,0x858381);
            if(l%3===0){
              face(at,.99,mid+1.9,3.5,1.62,.09,0x536574);
              for(const r of [-1.64,-.55,.55,1.64])face(at+r,1.07,mid+1.9,.062,1.7,.1,0xb8b3a5);
              face(at,1.07,mid+2.78,3.52,.1,.25,0x554f4a);
            }
          }
        }
      }
      if(kind===2&&d>longest&&d>7){
        longest=d;
        plate(X-.23*ds*out,S+.23*dx*out,base+2.95,out>0?a+Fe:a,5,.88,8+Math.floor(rand()*4));
        face(0,.1,1.36,5.3,2.4,.15,0x495963);
        face(0,.68,2.55,5.8,.17,1.46,0x615651);
      }
    });
    const start=walls.length/3;
    for(const [x,s] of p){
      walls.push(x-ox,roof,os-s);uv.push(.003,.002);col.push(.22,.23,.24);
    }
    for(const tri of Ys.triangulateShape(p.map(([x,s])=>new xe(x,s)),[]))for(const j of tri)ix.push(start+j);
    if(f>2&&detail){
      box(b.x,b.s,roof+.39,0,2.1,.86,2.1,0x797873,extras);
      box(b.x,b.s,roof+2.28,0,.053,4.6,.053,0x4d4d4d,extras);
    }
  }
  for(const o of idx.objects.get(k)||[]){
    if(o.block)building(o.block);
    else if(o.works)works(o);
    else if(o.lamp){
      const {x,s,yaw:a}=o,y=dmHeight(x,s),dx=Math.cos(a),ds=-Math.sin(a);
      box(x,s,y+3.94,a,.2,7.88,.21,0x858483);box(x,s,y+.58,a,.34,1.16,.33,0x525554);
      box(x-dx*1.12,s-ds*1.12,y+7.82,a,2.44,.095,.105,0x777b7e);
      box(x-dx*2.25,s-ds*2.25,y+7.75,a,1.05,.14,.42,0xd6e0e0,lamps);
      data.lamps.push({obj:{x:x-2.25*dx-1.6,s:s-2.25*ds},yaw:a,y:y+2.83});
      if(o.sign){
        const id=['проспект Ленина','проспект Димитрова','улица Гвардейская','Мулловское шоссе'].indexOf(o.name);
        if(id>=0)plate(x-.16*Math.sin(a),s-.16*Math.cos(a),y+3.1,a,2.7,.62,id+4);
      }
    }else if(o.rail&&detail){
      const {x,s,d,yaw:a}=o,dx=Math.sin(a),ds=Math.cos(a);
      for(let t=0;t<d;t+=1.15){
        const X=x+t*dx,S=s+t*ds,y=dmHeight(X,S);
        box(X,S,y+.078,a,2.77,.16,.27,0x544a3b,extras);
        for(const r of [-.76,.76])box(X+r*ds,S-r*dx,y+.215,a,.09,.13,1.16,0x756960,extras);
      }
    }
  }
  if(walls.length)_t(tile,dmGeometry(walls,uv,ix,col),m.facade);
  if(signs.length)_t(tile,dmGeometry(signs,signUV,signIx),m.sign);
  ui(tile,m.cube,m.solid,boxes);
  ui(tile,m.cube,m.flash,reflectors,false);ui(tile,m.cube,world.bulb,lamps,false);
  ui(tile,m.cone,m.orange,cones);ui(tile,m.sleeve,m.white,sleeves);
  const trim=ui(tile,m.cube,m.solid,extras);if(trim)data.trim=trim;
  const noise=ct(12341+Math.abs(k*743));
  // Stable tree positions at every graphics setting. Thin only undergrowth.
  for(let i=0;i<134;i++){
    const x=ox+noise()*160,s=os+noise()*160,edge=dmRoad(x,s),r=noise();
    const near=idx.houses.has(dmKey(x,s,32));
    if(edge<3.35||dmHome(x,s)||near&&r<.61||!near&&r<.23)continue;
    if(dmSource.barriers.some(([a,b])=>Math.hypot(a*.1-x,b*.1-s)<10))continue;
    const y=dmHeight(x,s),h=.49+noise()*.53,ang=noise()*6,kind=i%3;
    tree[kind].push([place(x,s,y-.12,ang,h,h,h),new Le(i%2?0xa9be86:0xd0c37f)]);
    data.trunks.push(Xn(x,s,.17*h,'tree'));
  }
  // Tree-lined avenues. Reject trunks over an entrance or another road.
  for(const l of lines)if(l.cat===2){
    for(let d=(6-l.dist%18+18)%18;d<l.d;d+=18)for(const z of [-1,1]){
      const x=l.x+l.dx*d+l.ds*z*(l.w+3.86),s=l.s+l.ds*d-l.dx*z*(l.w+3.86);
      if(dmKey(x,s)!==k||dmHome(x,s)||dmRoad(x,s)<3.15||dmHome(x+l.ds*z*1.5,s-l.dx*z*1.5))continue;
      if(data.trunks.some(t=>Math.hypot(t.x-x,t.s-s)<4))continue;
      if(dmSource.barriers.some(([a,b])=>Math.hypot(a*.1-x,b*.1-s)<10))continue;
      const y=dmHeight(x,s),h=.54+noise()*.3;
      tree[z>0?0:1].push([place(x,s,y-.13,noise()*6,h,h,h),new Le(0xbacd93)]);
      data.trunks.push(Xn(x,s,.18*h,'tree'));
    }
  }
  if(detail){
    const c=data.road.userData.shade;
    for(const t of data.trunks){
      const g=c.createRadialGradient(t.x,t.s,0,t.x,t.s,4);
      g.addColorStop(0,'rgba(0,0,131,.94)');g.addColorStop(.24,'rgba(0,0,92,.61)');g.addColorStop(1,'rgba(0,0,51,0)');
      c.fillStyle=g;c.fillRect(t.x-4,t.s-4,8,8);
    }
    delete data.road.userData.shade;
  }
  for(let j=0;j<3;j++)for(const child of world.types[j].children){
    const batch=ui(tile,child.geometry,child.material,child.material.alphaTest?tree[j]:tree[j].map(([a])=>[a]));
    if(batch)boundBatch(batch);
    const small=Z2.get(child.geometry);
    if(batch&&small)data.trees.push({obj:batch,full:child.geometry,small});
  }
  if(detail){
    for(let j=0;j<520*forest;j++){
      const x=ox+rand()*160,s=os+rand()*160;
      if(dmRoad(x,s)<2.65||dmHome(x,s))continue;
      const y=dmHeight(x,s),h=.35+rand()*.84;
      for(let i=0;i<3;i++)leaves.push([place(x,s,y,i*2,1.82*h,h,h),new Le(j%2?0x85995e:0xb8a767)]);
    }
    data.bushes=ui(tile,world.sprig,world.bush,leaves,false);
  }
  return tile;
}
function dmWorld(world,s,origin,settings,time,x){
  dmPrep();
  const m=world.cityMaterials??={stripe:K(0xffffff,.82,0,{side:Vt,vertexColors:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),solid:K(0xffffff,.79),cube:new Ci(1,1,1),facade:dmFacade(),sign:dmSigns(),
    flash:K(0xff9a0a,.4,.12,{emissive:0xff6a00}),orange:K(0xff4b0d),white:K(0xfaf8ef),
    cone:new Ei(.041,.214,.69,12),sleeve:new Ei(.093,.14,.158,12)};
  m.flash.emissiveIntensity=.1+2.7*Math.max(0,Math.sin(time*5.7))**4;
  m.facade.emissiveIntensity=(1-world.light.value)*.41;
  world.wind.value=time;world.gate.visible=false;
  const radius=R(185+settings.view*.46,235,395),want=[];
  world.dmRadius=radius;
  for(const [k,t] of world.tiles)if(Math.hypot(t.position.x+80-x,t.userData.s+80-s)>radius+175)world.clear(k);
  const i0=Math.floor(x/160),j0=Math.floor(s/160);
  for(let i=i0-4;i<=i0+4;i++)for(let j=j0-4;j<=j0+4;j++){
    const d=Math.hypot(i*160+80-x,j*160+80-s),k=i+j*1024;
    if(d>radius+135)continue;
    const current=world.tiles.get(k);
    if(!current||d<197&&!current.userData.detail)want.push({i,j,k,d});
  }
  want.sort((a,b)=>a.d-b.d);
  for(const o of want){
    if(o.d>radius+55&&world.tiles.size>1&&o!==want[0])break;
    if(world.tiles.has(o.k))world.clear(o.k);
    world.tiles.set(o.k,dmTile(world,o.k,o.i*160,o.j*160,m,o.d<241,settings.forest/100));
    if(o.d>radius+55)break;
  }
  for(const t of world.tiles.values()){
    const data=t.userData,d=Math.hypot(t.position.x+80-x,data.s+80-s);
    t.position.z=origin-data.s;
    data.road.roughness=world.mats[1].roughness;
    data.far=d>162;data.grid=0;
    if(data.trim)data.trim.visible=d<230;
    if(data.bushes)data.bushes.visible=d<210;
    for(const child of t.children)if(child.isInstancedMesh&&child.material!==world.bulb)child.castShadow=d<143;
  }
  world.geometryPass(false);
}

// Mini-map uses the same roads and closures as the physical scene.
function dmGps(root){
  mx(root);
  const el=root.querySelector('.gps');el.dataset.act='cityMap';
  el.setAttribute('aria-label','Развернуть карту Димитровграда');
  el.querySelector('b').textContent='© OpenStreetMap · ODbL';
}
function dmMap(root,car,p){
  const el=root.querySelector('.gps');if(!el)return;
  el.hidden=!p.hud;
  if(el.hidden||Math.abs(el.stamp-car.clock)<.12)return;
  el.stamp=car.clock;
  const full=el.classList.contains('largeDM'),canvas=el.querySelector('canvas'),c=canvas.getContext('2d');
  if(canvas.width!==(full?1080:380)){canvas.width=full?1080:380;canvas.height=full?850:260}
  const scale=full?.198:.62;
  const w=canvas.width,h=canvas.height;
  c.fillStyle='#192d30';c.fillRect(0,0,w,h);
  c.save();c.translate(w/2,h/2);c.scale(scale,-scale);c.translate(full?0:-car.x,full?0:-car.s);
  c.lineCap='round';
  let closest=Infinity,label='Димитровград';
  for(let cat=0;cat<=2;cat++){
    c.strokeStyle=['#486065','#859697','#f5cd86'][cat];c.lineWidth=(cat===0?1:cat===1?2:full?4:6)/scale;c.beginPath();
    for(const l of dmIndex.lines){
      if(l.cat!==cat)continue;
      if(!full&&(Math.abs(l.x-car.x)>360+l.d||Math.abs(l.s-car.s)>250+l.d))continue;
      c.moveTo(l.x,l.s);c.lineTo(l.u,l.v);
      const d=dmDist(l,car.x,car.s);if(d<closest&&l.name){label=l.name;closest=d}
    }
    c.stroke();
  }
  for(const [x,s,a,w,g] of dmSource.barriers){
    if(full&&!g)continue;
    c.save();c.translate(x/10,s/10);c.rotate(-a/1000);c.fillStyle='#ff623a';c.fillRect(-8/scale,-3/scale,16/scale,6/scale);c.restore();
  }
  if(full){
    c.save();c.scale(1/scale,-1/scale);c.fillStyle='#fff';c.font='bold 20px sans-serif';c.textAlign='center';
    for(const [x,s,name] of [[-282,-14,'пр-т Ленина'],[179,-40,'пр-т Димитрова'],[231,-167,'ул. Гвардейская'],[12,277,'Мулловское шоссе']]){
      c.strokeStyle='#192d30';c.lineWidth=5;c.strokeText(name,x,s);c.fillText(name,x,s);
    }
    c.restore();
  }
  if(st?.connected)st.peers.forEach(g=>{const f=g.visual;if(f){c.fillStyle='#4fe3c8';c.beginPath();c.arc(f.x,f.s,8/scale,0,7);c.fill()}});
  c.translate(car.x,car.s);c.scale(1/scale,1/scale);c.rotate(-car.yaw);
  c.beginPath();c.moveTo(0,18);c.lineTo(13,-13);c.lineTo(0,-8);c.lineTo(-13,-13);c.closePath();
  c.fillStyle='#36a7ff';c.strokeStyle='#fff';c.lineWidth=3;c.fill();c.stroke();c.restore();
  el.querySelector('span').textContent=closest<28?label:'Димитровград';
}
