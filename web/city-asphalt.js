// Damage is tied to road coordinates, never to the draw distance or the local RNG.
function dmWear(idx){
  idx.repairs=new Map();idx.holes=new Map();
  for(const [id,l] of idx.lines.entries()){
    if(l.d<4)continue;
    const random=ct(240190+id*1731);
    const wear=l.cat===0?1:l.cat===1?.92:l.name==='проспект Ленина'?.37:.64;
    function put(t,r,type,w,h,ang=0){
      const x=l.x+t*l.dx+r*l.ds,s=l.s+t*l.ds-r*l.dx;
      if(idx.cross.some(([a,b])=>Math.hypot(x-a,s-b)<15))return;
      const yaw=l.yaw+ang;
      const o={x,s,yaw,dx:Math.sin(yaw),ds:Math.cos(yaw),w,h,type,pattern:Math.floor(random()*4)};
      const key=dmKey(x,s);
      if(!idx.repairs.has(key))idx.repairs.set(key,[]);
      idx.repairs.get(key).push(o);
      if(type===2){
        o.depth=.017+wear*(.016+random()*.029);
        dmCells(idx.holes,16,x,s,x,s,2,o);
      }
    }
    const step=5.8/wear;
    for(let d=1.5+random()*step;d<l.d-1;d+=step*(.5+random())){
      const side=random()>.5?1:-1,r=side*(.4+random()*(l.w-1.28));
      const q=random(),edge=side*(l.w-.33);
      if(q<.25){
        put(d,r,1,1.1+random()*1.34,1.8+random()*3.5,(random()-.5)*.11);
        if(random()<.56)put(d+1,r+.14,0,1.72,3.8,.87);
      }else if(q<.51){
        const off=random()<.35?edge-side*.36:r;
        put(d,off,2,.75+random()*.77,1.14+random()*1.15,random()*.8);
        put(d+.27,off,0,1.82,3.9,.13);
        if(random()<.58)put(d+1.4,off+side*.13,2,.74,1.11,.2);
      }else if(q<.81){
        put(d,r,0,2.4,3.9+random()*2.9,random()<.58?.09:1.41);
      }else put(d,edge,3,.78+random()*.5,2.5+random()*4);
    }
  }
}
function dmUneven(x,s){
  const list=dmIndex?.holes?.get(dmKey(x,s,16));
  if(!list)return 0;
  let depression=0;
  for(const h of list){
    const u=((x-h.x)*h.ds-(s-h.s)*h.dx)/(.35*h.w+.07);
    const v=((x-h.x)*h.dx+(s-h.s)*h.ds)/(.33*h.h+.14);
    const t=R(1-u*u-v*v);
    depression=Math.max(depression,h.depth*t*t*(3-2*t));
  }
  return depression;
}
function dmAsphaltAtlas(){
  const map=je(1024,1024,c=>{
    const rand=ct(61905);
    for(let j=0;j<4;j++)for(let i=0;i<4;i++){
      c.save();c.translate(i*256+128,j*256+128);c.beginPath();c.rect(-125,-125,250,250);c.clip();
      c.lineJoin=c.lineCap='round';
      function split(x,y,angle,n,broad,branch){
        const pts=[[x,y]];
        for(let t=0;t<n;t++){
          angle+=.48*(rand()-.5);
          const a=angle+(rand()-.5)*1.75;
          x+=Math.sin(a)*8;y+=Math.cos(a)*7;
          if(Math.abs(x)>118||Math.abs(y)>119)break;
          pts.push([x,y]);
          if(branch&&rand()<.22)split(x,y,angle+(rand()<.5?1:-1)*1.2,3+rand()*11,1.72,false);
        }
        for(const [extra,color] of [[4,'#352f2e39'],[1.4,'#80787079'],[0,'#1c1c1de6']]){
          for(let t=1;t<pts.length;t++){
            c.lineWidth=.25+(broad+extra)*Math.sin(Fe*t/pts.length);
            c.beginPath();c.moveTo(...pts[t-1]);c.lineTo(...pts[t]);c.strokeStyle=color;c.stroke();
          }
        }
      }
      if(j===0){
        split(0,-118,(rand()-.5)*.32,42,3.25,true);
        split(-52,-65,.24,27,1.6,true);
      }else if(j===1){
        c.beginPath();
        for(const [x,y,a,b] of [[-98,-107,97,-107],[97,-107,97,107],[97,107,-98,107],[-98,107,-98,-107]]){
          for(let k=0;k<22;k++)c.lineTo(He(x,a,k/22)+rand()*5,He(y,b,k/22)+rand()*5);
        }
        c.closePath();c.strokeStyle='#282625b0';c.lineWidth=5;c.stroke();
        c.fillStyle=['#494a4cd3','#505052dc','#565552c9','#44464ac9'][i];c.fill();
        c.save();c.clip();for(let n=0;n<4100;n++){
          c.fillStyle=rand()<.64?'#20242a52':'#c6beb74a';c.fillRect(rand()*226-113,rand()*232-116,rand()*3,rand()*3);
        }c.restore();
        if(i%2)split(-95,-104,.03,32,1.72,true);
      }else if(j===3){
        for(let k=0;k<110;k++){
          const x=(rand()-.5)*140,y=(rand()-.5)*219;
          c.fillStyle=rand()<.6?'#3232317a':'#917d6763';
          c.beginPath();c.ellipse(x,y,rand()*17+3,rand()*6+.6,.08,0,Fe*2);c.fill();
        }
        for(let k=0;k<750;k++){
          c.fillStyle=rand()<.5?'#b1a18da2':'#34322fc2';
          c.fillRect(rand()*184-92,rand()*228-114,2+rand()*5,.65+rand()*1.7);
        }
        for(let k=0;k<4;k++)split(rand()*96-48,-105,.06,34,2.8,true);
      }else{
        const ring=Array.from({length:64},(_,k)=>.86+.25*rand()+.085*Math.sin(Fe*k/8+i));
        for(const [radius,color] of [[106,'#554f445a'],[95,'#4c4541bd'],[89,'#7c7265'],[79,'#282624'],[68,'#3b3530']]){
          c.beginPath();
          ring.forEach((v,k)=>{
            const a=k*Fe/32,r=radius*v*(.94+.12*rand());
            c.lineTo(Math.cos(a)*r,Math.sin(a)*r+(radius<72?6:0));
          });
          c.closePath();c.fillStyle=color;c.fill();
        }
        for(let k=0;k<1300;k++){
          const a=rand()*6.28,r=rand()**.59*120,size=1+rand()*5;
          c.fillStyle=r>80?(rand()<.5?'#9986719b':'#3031338a'):(rand()<.61?'#2625239e':'#8c7c6673');
          c.fillRect(Math.cos(a)*r,Math.sin(a)*r,size,size*.8);
        }
        for(let k=0;k<7;k++)split(0,0,rand()*6.28,17,1.45,false);
      }
      c.restore();
    }
  });
  return K(0xffffff,.91,0,{map,side:Vt,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
}
function dmRoadDetail(tile,k,ox,os,m){
  const pos=[],uv=[],ix=[];
  for(const o of dmIndex.repairs.get(k)||[]){
    const {x,s,w,h,dx,ds,type,pattern}=o;
    const n=Math.ceil(h/1.5),start=pos.length/3;
    for(let j=0;j<=n;j++)for(let i=0;i<=1;i++){
      const X=x+ds*w*(i-.5)+dx*h*(j/n-.5),S=s-dx*w*(i-.5)+ds*h*(j/n-.5);
      const a=Math.floor(X/4)*4,b=Math.floor(S/4)*4,u=(X-a)/4,v=(S-b)/4;
      const y=u+v<=1?dmHeight(a,b)*(1-u-v)+dmHeight(a+4,b)*u+dmHeight(a,b+4)*v:
        dmHeight(a+4,b+4)*(u+v-1)+dmHeight(a+4,b)*(1-v)+dmHeight(a,b+4)*(1-u);
      pos.push(X-ox,y+.009,os-S);
      uv.push((pattern*256+4+248*i)/1024,1-(type*256+4+248*j/n)/1024);
      if(j&&!i){const r=start+2*j;ix.push(r-2,r-1,r,r,r-1,r+1)}
    }
  }
  if(ix.length){
    const layer=_t(tile,dmGeometry(pos,uv,ix),m.worn);
    layer.castShadow=false;layer.renderOrder=1;tile.userData.worn=layer;
  }
}
function dmRails(lines,k,ox,os,boxes){
  for(const l of lines){
    if(l.name!=='проспект Ленина'&&l.name!=='проспект Димитрова')continue;
    const w=2.55;
    for(let t=w/2;t<l.d-w/2;t+=w)for(const z of [-1,1]){
      const x=l.x+l.dx*t+l.ds*z*(l.w+.56),s=l.s+l.ds*t-l.dx*z*(l.w+.56);
      if(dmKey(x,s)!==k||dmRoad(x,s)<.5||dmHome(x,s)||dmClearPath(x,s)||
        !dmIndex.cross.some(([X,S])=>Math.hypot(X-x,S-s)<82)||
        dmIndex.cross.some(([X,S,r])=>Math.hypot(X-x,S-s)<r+7))continue;
      const y=dmHeight(x,s),a=l.yaw-Fe/2,c=new Le(0x505357);
      const bar=(at,h,len,H,rot=0)=>boxes.push([_n(x-ox+at*l.dx,y+h,os-s-at*l.ds,-a,len,H,.046,0,rot),c]);
      bar(-w/2,.435,.063,.95);bar(0,.84,w,.052);bar(0,.14,w,.045);
      for(const r of [-1,1])bar(0,.49,2.62,.032,r*.268);
    }
  }
}
