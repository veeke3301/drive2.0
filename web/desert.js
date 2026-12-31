// Dry Wells. Road positions are in metres, independent of the floating camera origin.
function desertEase(t){t=R(t);return t*t*(3-2*t)}
function desertX(s){
  const u=Math.max(0,Math.abs(s)-1220);
  return Math.sign(s)*(153*(1-Math.cos(u/508))+43*(1-Math.cos(u/231)));
}
function desertPad(s,x){return x>=3.9 && x<34 && Math.abs(s)<24}
function desertY(s,x){
  const a=Math.abs(x), d=Math.max(0,a-4);
  const road=(11*Math.sin(s/394)-7*Math.sin(s/182)-2.4*Math.sin(s/113))*desertEase((Math.abs(s)-28)/100);
  if(!d)return road;
  const bank=1-(x>0?(1-desertEase((Math.abs(s)-25)/18))*(1-desertEase((a-35)/14)):0);
  let y=road+bank*(-.055*Math.min(6,d)+desertEase(d/8)*(.15*Math.sin(.28*x+.15*s)+.13*Math.sin(.5*x-.088*s))
      +desertEase(d/46)*(1.7*Math.sin(x*.082+s*.019)+1.2*Math.sin(s*.044+x*.152)));
  if(a<48)return y;
  const u=x+35*Math.sin(.008*s), v=s+20*Math.sin(.019*x+s*.005);
  const base=desertEase((a-48)/385);
  const ridge=.52+.19*Math.sin(u/94+v/175)+.16*Math.sin(u/57-v/88)+.13*Math.cos(v/50+.018*u);
  const spurs=1-Math.abs(Math.sin(v*.032+.061*u+.56*Math.sin(.052*v)));
  return y+base*(12+ridge*(72+34*Math.cos(s/367+x*.002))+spurs*13+5*Math.sin(.128*v+x*.086)
    +3*Math.sin(.24*u-.31*v))+desertEase((a-48)/85)*(4+4*Math.sin(x/34+s/57));
}
function desertAssets(world){
  const tar=world.mats[1].clone(), sand=world.mats[0].clone();
  tar.color.set(0xb6aea7);tar.roughness=.84;
  sand.color.set(0xffe6c6);sand.roughness=.96;
  sand.normalScale.set(.27,.27);
  sand.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 mineral=texture2D(map,vMapUv*0.154).rgb;
      float dust=dot(diffuseColor.rgb,vec3(.27,.62,.11));
      diffuseColor.rgb=vec3(.25,.171,.09)*(.69+mineral.r*.67)+dust*vec3(1.09,.973,.89);
      // A coarse mineral layer breaks up the repeating fine sand on eroded faces.
      float rockFace=smoothstep(.13,.74,1.-vColor.r);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.48,.55,.68)*(.59+mineral.r*1.67),rockFace);`);
  };
  tar.onBeforeCompile=shader=>{
    shader.vertexShader='varying float lateral;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlateral=uv.x*6.;');
    shader.fragmentShader='varying float lateral;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float ax=abs(lateral), aa=max(.002,fwidth(lateral)*.65);
      float worn=clamp(.53+diffuseColor.g*1.35,.47,1.);
      float stripe=1.-smoothstep(.059-aa,.059+aa,abs(ax-.104));
      float edge=1.-smoothstep(.066-aa,.066+aa,abs(ax-3.68));
      diffuseColor.rgb*=1.-.14*exp(-16.*pow(abs(abs(ax-1.86)-.77),2.));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.43,.009),stripe*worn);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.91,.89,.82),edge*worn);`);
  };
  const sage=je(256,192,(c,w,h)=>{
    const rand=ct(887);
    c.lineCap='round';
    for(let i=0;i<64;i++){
      const a=rand()*2.6-1.3, length=.37+.61*rand(),x=128+Math.sin(a)*122*length,y=190-177*Math.cos(a)*length;
      c.strokeStyle=i%2?'#73604c':'#594331';c.lineWidth=1+rand()*2;
      c.beginPath();c.moveTo(122+rand()*12,h);c.quadraticCurveTo(120+rand()*16,y+25,x,y);c.stroke();
      for(let j=0;j<20;j++){
        const r=rand(),u=x+(rand()-.5)*36,v=y+(rand()-.5)*36;
        c.fillStyle=['#7b7440','#b9ac70','#d1ba7b','#8c8a55','#a49966'][i%5];
        c.beginPath();c.ellipse(u,v,1+r*1.5,2+r*4,rand()*3,0,Math.PI*2);c.fill();
      }
    }
  });
  const stone=K(0xffffff,.94),box=K(0xffffff,.84),scrub=new ys({map:sage,side:Vt,alphaTest:.33});
  for(const [mat,start,end] of [[scrub,268,380],[stone,320,460],[box,585,830]]){
    mat.customProgramCacheKey=()=>'dry'+start;
    mat.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        #ifdef USE_INSTANCING
        transformed*=1.-smoothstep(${start}.,${end}.,length((modelViewMatrix*instanceMatrix[3]).xyz));
        #endif`);
    };
  }
  return {tar,sand,stone,box,plane:new ln(1,1),scrub,signs:new Map()};
}
function desertGround(tile,start,mats){
  const row=[4,4.32,5,6.6,8,10,12,15,19,23,28,34,41,48,57,70,86,103,127,149,170,193,213,233,251,273,295,316,338,358,380,404,429,456,483,510,540,580,630,686,750,850,1020,1240];
  function surface(columns,mat,step){
    const xyz=[],uv=[],rgb=[],idx=[],len=columns.length;
    for(let i=0;i<=48;i+=step){
      const s=start+i;
      for(let j=0;j<len;j++){
        const x=columns[j],a=Math.abs(x),h=desertY(s,x);
        const k=xyz.length/3;
        xyz.push(desertX(s)+x,h,-i);
        if(mat===mats.tar){
          uv.push(x/6,(start%480+i)/6);rgb.push(1,1,1);
        }else{
          const shade=.97+.06*Math.sin(.31*x+.22*s)+.085*Math.sin(.51*x-.09*s);
          const ridge=desertEase((a-57)/188)*(.84+.13*Math.cos(.53*h+.036*s));
          const shoulder=.46+.54*desertEase((a-4)/.67);
          const tone=shade*shoulder;
          rgb.push(tone*(1-.79*ridge),tone*(1-.748*ridge),tone*(1-.63*ridge));
          uv.push((x+Math.sin(s*.12)*.18)/5,(start%500+i)/5);
        }
        if(i&&j&&!(mat===mats.sand&&x===4))idx.push(k-len-1,k-len,k,k-len-1,k,k-1);
      }
    }
    const geo=new ht();
    geo.setAttribute('position',new Ye(xyz,3));geo.setAttribute('color',new Ye(rgb,3));
    geo.setAttribute('uv',new Ye(uv,2));geo.setIndex(idx);geo.computeVertexNormals();
    geo.userData.owned=true;
    const mesh=_t(tile,geo,mat);mesh.castShadow=false;mesh.userData.land=true;
  }
  surface([-4,0,4],mats.tar,2);
  surface([...row.map(x=>-x).reverse(),...row],mats.sand,4);
}
function desertBeam(boxes,a,b,width,color){
  const delta=b.clone().sub(a),mid=a.clone().lerp(b,.5);
  boxes.push([new at().compose(mid,new On().setFromUnitVectors(W(0,1,0),delta.clone().normalize()),W(width,a.distanceTo(b),width)),new Le(color)]);
}
function desertTile(world,k,mats){
  const tile=be(world.root),start=48*k,rand=ct(k*397+61177),boxes=[],rocks=[],bushes=[];
  const data=tile.userData,solid=data.colliders=[];
  data.parts=[];data.lamps=[];
  desertGround(tile,start,mats);
  function box(x,y,z,w,h,d,c){boxes.push([_n(x,y,z,0,w,h,d),new Le(c)])}
  function point(s,side,up){return W(desertX(s)+side,desertY(s,side)+up,start-s)}
  for(const sign of [-1,1]){
    for(let j=0;j<101;j++){
      const s=start+rand()*48;
      const side=sign*(4.15+rand()**1.6*91);
      if(side>0&&Math.abs(s)<44&&side<40)continue;
      const {x,y,z}=point(s,side,0),r=rand(),a=Math.abs(side);
      if(j%3===0){
        const scale=a<10?.04+r*.13:a<40?.09+r**4*.61:.13+r**4*1.72;
        rocks.push([_n(x,y+.13*scale,z,j,scale,scale*.79,scale*1.19,.25*r),new Le(j%2?0x796457:0x906e53)]);
        if(scale>.54)solid.push(Xn(x,s,.86*scale,'tree'));
      }else{
        const h=(a<10?.57:1)*(.39+r*r*.99);
        for(let l=0;l<2;l++)bushes.push([_n(x,y+.41*h,z,j+l*1.57,h*1.46,h,1),new Le(j%3?0xffffec:0xe9ddb7)]);
      }
    }
    const fence=sign*10;
    for(let i=0;i<48;i+=4){
      const s=start+i;
      if((sign>0&&s>=-48&&s<52)||Math.sin((s+sign*427)/208)<-.57)continue;
      const p=point(s,fence,.49);
      box(p.x,p.y,p.z,.115,1.35,.115,0x645044);
      solid.push(Xn(p.x,s,.085,'tree'));
      for(const h of [.44,1])desertBeam(boxes,point(s,fence,h),point(s+4,fence,h),.034,0x51483c);
    }
  }
  const station=start+17,side=-7.55,pole=point(station,side,0);
  box(pole.x,pole.y+4.18,-17,.21,8.65,.21,0x64462f);
  box(pole.x,pole.y+7.86,-17,2.38,.13,.15,0x62452e);
  solid.push(Xn(pole.x,station,.16,'tree'));
  for(const offset of [-1,0,1]){
    const up=offset?8.05:8.66;
    box(pole.x+offset,pole.y+up-.05,-17,.104,.28,.112,0xa6a399);
    const a=point(station,side,up),b=point(station+48,side,up);
    a.x+=offset;b.x+=offset;
    function cable(t){const p=a.clone().lerp(b,t);p.y-=3.1*t*(1-t);return p}
    for(let j=0;j<8;j++)desertBeam(boxes,cable(j/8),cable((j+1)/8),.025,0x302a2a);
  }
  if(k===0)desertStation(tile,world,mats,boxes,box,solid);
  data.structure=ui(tile,world.post,mats.box,boxes);
  data.stones=ui(tile,world.stone,mats.stone,rocks);
  data.scrub=ui(tile,mats.plane,mats.scrub,bushes);
  return tile;
}
function desertWorld(world,station,origin,settings,time){
  const mats=world.desertAssets??=desertAssets(world),here=Math.floor(station/48);
  world.wind.value=time;world.gate.visible=false;
  mats.tar.roughness=world.mats[1].roughness;
  for(const k of world.tiles.keys())if(Math.abs(k-here)>32)world.clear(k);
  for(let k=here-32;k<=here+32;k++){
    if(!world.tiles.has(k))world.tiles.set(k,desertTile(world,k,mats));
    const tile=world.tiles.get(k),d=tile.userData,dist=Math.abs(station-k*48-24);
    tile.position.z=origin-k*48;
    if(d.service)d.service.visible=dist<285;
    d.scrub.visible=dist<420;d.stones.visible=dist<495;d.structure.visible=dist<880;
    d.scrub.castShadow=d.stones.castShadow=d.structure.castShadow=dist<86;
  }
}

// All four bays open north toward a wide merge. Solid objects share the driving collision grid.
function desertBay(car,slot=0){
  car.s=slot>=2?-8:0;car.x=slot%2?20:14;
  car.yaw=slot>=2?0:-.21;
  Lo(car);
}
function desertStation(tile,world,mats,boxes,box,solid){
  const red=0xb33316,orange=0xff9227,bone=0xf5ebd7,ink=0x203138,metal=0xa89780;
  function label(x,y,z,w,h,text,bg,fg,angle=0){
    const key=text+bg+fg;
    if(!mats.signs.has(key)){
      const map=je(512,128,(c,W,H)=>{
        c.fillStyle=bg;c.fillRect(0,0,W,H);c.textAlign='center';c.textBaseline='middle';
        c.font='900 83px sans-serif';c.fillStyle=fg;c.fillText(text,W/2,H*.53,W-28);
      });
      mats.signs.set(key,ot(0xffffff,{map}));
    }
    const sign=un(tile,new Wt(mats.plane,mats.signs.get(key)),x,y,z);
    sign.scale.set(w,h,1);sign.rotation.y=angle;
  }
  function block(x,z,w,d){
    const hit=tn(x,-z,0,w/2,d/2,'wall');
    solid.push(hit);
  }
  if(!mats.paving){
    const map=world.mats[1].map.clone();
    map.repeat.set(5,8);map.needsUpdate=true;
    mats.paving=K(0xb7af9e,.94,0,{map});
  }
  const pavement=un(tile,new Wt(mats.plane,mats.paving),19,.008,0);
  pavement.scale.set(30,48,1);pavement.rotation.x=-Math.PI/2;pavement.receiveShadow=true;
  dryWellsDetail(tile,mats,box,block,boxes,label);
  // Concrete expansion joints, pump bay markings and a painted exit arrow.
  for(let i=0;i<8;i++)box(19,.012,i*6-24,30,.005,.028,0x514c45);
  for(let i=0;i<6;i++)box(4+i*6,.012,0,.026,.005,48,0x514c45);
  for(const x of [11,17]){
    for(const d of [-1,1])box(x+d*1.11,.018,4,.09,.006,15,0xe6bc57);
    box(x,.02,-3.45,2.25,.006,.09,0xe6bc57);
  }
  for(const x of [13,20]){
    const tip=W(x-1,.024,-12);
    desertBeam(boxes,W(x,.024,-9),tip,.048,bone);
    for(const d of [-1,1])desertBeam(boxes,tip,W(x-.6+d*.72,.024,-11+d*.23),.048,bone);
  }
  // Canopy, warm fascia, soffit lights, ribbed columns and dispensers.
  box(15,4.84,4,15,.53,18,red);
  box(15,4.61,4,15.1,.12,18.1,orange);
  box(15,4.49,4,15,.15,18,bone);
  box(15,5.14,4,15.1,.13,18.1,bone);
  for(const z of [-5.01,13.01])label(15,4.93,z,3.8,.4,'DRY  WELLS','#a52e14','#fff1d2',z<0?Math.PI:0);
  label(7.49,4.93,4,4,.4,'DRY  WELLS','#a52e14','#fff1d2',-Math.PI/2);
  mats.lamp??=ot(0xfff1d8);
  for(let i=0;i<4;i++){
    const x=i%2?17:11,z=i>1?8:0;
    box(x,.09,z,1.3,.16,4.7,metal);block(x,z,1.23,4.65);
    box(x,2.29,z+1,.49,4.5,.51,bone);
    box(x,4.23,z+1,.62,.36,.63,metal);
    box(x,1.34,z+1,.52,.085,.54,orange);
    box(x,3.8,z+1,.52,.105,.54,red);
    for(const d of [-1,1]){
      label(x+d*.25,2.54,z+1,.42,.49,'0'+(i+1),'#293d41','#fff8e0',d*Math.PI/2);
      box(x+d*.251,2.02,z+1,.021,.17,.41,red);
    }
    box(x,.62,z+1,.55,1.12,.55,red);
    for(const dir of [-1,1]){
      const light=un(tile,new Wt(world.post,mats.lamp),x+dir*2.35,4.4,z);
      light.scale.set(.32,.055,2.7);
    }
    box(x,1,z-.47,.65,1.71,1.12,bone);
    box(x,.56,z-.47,.68,.78,1.14,red);
    box(x,1.82,z-.47,.78,.23,1.32,orange);
    label(x,1.44,z-1.04,.58,.34,'0'+(i+1),'#1a3030','#ffffff',Math.PI);
    for(const dir of [-1,1]){
      const b=x+dir*.343;
      box(b,1.32,z-.46,.04,.48,.84,ink);

      label(b+dir*.014,.63,z-.47,.89,.26,'DRY WELLS','#9d2a12','#fff3d4',dir*Math.PI/2);

    }
  }
  // Mini-market and glazed entry facing the pumps.
  box(28.3,1.87,2,7,3.73,15,0xd3b692);block(28.3,2,7,15);
  box(28.15,3.75,2,7.6,.39,15.5,red);
  box(28.15,3.46,2,7.6,.17,15.5,orange);
  label(24.34,3.74,2,4.9,.38,'M A R K E T','#922910','#fff3dc',-Math.PI/2);
  for(let j=-3;j<=3;j++){
    const z=2+1.87*j;
    box(24.76,1.64,z,.14,2.49,1.87,ink);
    box(24.67,1.65,z,.07,2.29,1.72,0x436172);
    box(24.68,2.48,z,.12,.50,1.72,0x68828e);
    box(24.59,2.21,z,.07,.07,1.78,ink);
    box(24.6,1.04,z+.79,.11,1.99,.062,ink);
    if(!j){box(24.62,.29,z,.08,.58,1.71,ink);box(24.54,1.24,z-.55,.08,.55,.054,bone)}
    else if(j%2)label(24.59,1.8,z,.96,.54,j>0?'COFFEE':'ICE','#dca035','#252b31',-Math.PI/2);
    box(24.61,1.34,z,.06,.12,1.76,bone);
    if(j===0)label(24.515,1.95,z,1,.41,'OPEN','#da361b','#fff7cc',-Math.PI/2);
  }
  label(28.1,2.1,-5.51,4.7,1.21,'ROUTE  79','#384851','#fff2da',Math.PI);
  for(let j=0;j<4;j++)box(28.3,.24+.11*j,-5.51,7,.046,.026,j===3?red:metal);
  for(const z of [-2,1.2,5])box(29,4.25,z,2,.81,2,metal);
  for(const z of [-17,19]){
    box(6.1,2.7,z,.24,5.45,.24,ink);block(6.1,z,.29,.29);
    box(6.1,4.7,z,3,2,.26,red);
    for(let d of [-1,1]){
      label(6.1,5.28,z+d*.14,2.94,.76,'DRY WELLS','#b33113','#fff1cc',d>0?0:Math.PI);
      label(6.1,4.55,z+d*.14,2.94,.6,'95   3.49','#192831','#ffb74c',d>0?0:Math.PI);
      label(6.1,3.99,z+d*.14,2.94,.48,'24h • MART','#192831','#ffefcc',d>0?0:Math.PI);
    }
  }
}

// Analytic trajectories indexed in road space. Speed perturbation is bounded
// so even at maximum density the order never changes. No respawn near a car.
function desertTraffic(car,range,visit){
  const density=st?.stage?.map==='desert'?st.stage.density:ve.desertDensity;
  const gap=[0,295,178,106][density];
  if(!gap || st?.drivingRace)return;
  const time=car.clock;
  for(const dir of [1,-1]){
    const cruise=dir>0?22:26, lead=(dir>0?53:76)+dir*cruise*time;
    for(let k=Math.ceil((car.s-range-gap*.4-lead)/gap);k<=(car.s+range+gap*.4-lead)/gap;k++){
      const id=k*17+dir*37,phase=An(id)*6.283+.174*time;
      const s=lead+k*gap+gap*.16*(An(id+5)*2-1)+dir*20*Math.sin(phase);
      if(Math.abs(s-car.s)>range)continue;
      const side=dir*(1.85+.08*Math.sin(s*.013+id)),yaw=ft(s)+(dir<0?Math.PI:0);
      visit({active:true,s,x:we(s)+side,yaw,u:(cruise+3.48*Math.cos(phase))/Math.cos(ft(s)),
        h:desertY(s,side),kind:((k+dir)%3+3)%3,tint:Math.floor(An(id+3)*8),dir});
    }
  }
}
function desertPhysics(car){
  car.traffic.active=false;car.flow=null;
  desertTraffic(car,6,other=>GT(car,other,0,0));
}
function desertVehicle(view,kind){
  const root=be(view.scene),parts=new Map(),paint=[],rubber=[];
  skipDormant(root);
  const model=[null,view.desertJzx,view.desertSti][kind];
  const paints=model?.paint||new Set([view.body.paint]);
  const materials=new Map();
  function material(m){
    if(materials.has(m))return materials.get(m);
    const copy=m.clone();
    if(paints.has(m))paint.push(copy);
    if(m===view.body.glass){copy.opacity=.81;copy.color.set(0x243442)}
    if(m===view.body.red)copy.emissiveIntensity=.47;
    if(m===view.body.indicators)copy.emissiveIntensity=0;
    if(!m.transparent){
      copy.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
          #include <clipping_planes_fragment>
          if(gl_FragCoord.w<.005 && fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))<smoothstep(200.,285.,1./gl_FragCoord.w))discard;`);
      };
    }
    materials.set(m,copy);return copy;
  }
  function clone(src,parent){
    if(src.isLight||src.isSprite||src.layers.mask===4||src.driveReflector)return;
    const dest=src.isMesh?new Wt(src.geometry,Array.isArray(src.material)?src.material.map(material):material(src.material)):new wn();
    parent.add(dest);parts.set(src,dest);
    dest.position.copy(src.position);dest.quaternion.copy(src.quaternion);dest.scale.copy(src.scale);
    dest.receiveShadow=true;dest.castShadow=src.castShadow;
    for(const child of src.children)clone(child,dest);
    return dest;
  }
  if(kind===0){
    clone(view.body.exterior,root);
    for(const w of view.body.wheels){
      const axis=clone(w.joint,root);axis.rotation.y=w.d<0?Math.PI:0;axis.position.y=.319;
      rubber.push([parts.get(w.roll),-w.d]);
    }
  }else{
    if(kind===1)clone(model.root,root);
    else clone(model.shell,root);
    for(const w of model.hubs){
      const joint=parts.get(w.joint)||clone(w.joint,root);
      joint.quaternion.identity();
      if(kind===1)joint.position.z=w.z;
      else joint.position.y=.309;
      rubber.push([parts.get(w.roll||w.spin),kind===1?1:-1]);
    }
  }
  const shadow=Po(view.scene);
  return {root,shadow,paint,rubber};
}
const desertColors=[0xd4c9bd,0x243d56,0x9b2622,0x34615b,0x463648,0xc38932,0xc5cbd6,0x343338];
function desertDrawCars(view,car,origin,active){
  if(!desert&&!view.desertPool)return;
  const pool=view.desertPool??=[[],[],[]];
  for(const row of pool)for(const obj of row)obj.root.visible=obj.shadow.visible=false;
  if(!desert||!active)return;
  const used=[0,0,0];
  desertTraffic(car,285,other=>{
    const row=pool[other.kind],i=used[other.kind]++;
    const {root,shadow,paint,rubber}=row[i]??=desertVehicle(view,other.kind);
    root.visible=true;
    const {s,x,h,yaw,dir}=other;
    root.position.set(x,h+.013,origin-s);
    root.rotation.set(Math.atan((desertY(s+1,0)-desertY(s-1,0))*.5*dir),-yaw,0,'YXZ');
    for(const mat of paint)mat.color.set(desertColors[other.tint]);
    for(const [hub,factor] of rubber)hub.rotation.x=factor*dir*s/.317;
    shadow.visible=true;Kg(shadow,other,origin);
    shadow.material.opacity*=R((285-Math.abs(s-car.s))/85);
  });
}

// Service area detailing. Keep the extra round metalwork and the small fittings
// in batches and cache all sign artwork for return visits.
function dryWellsDetail(tile,mats,box,block,boxes,label) {
  const orange=0xff9227,cream=0xf2e5ce,lead=0x303233,chrome=0x998e7c,black=0x171818,red=0xb83214;
  const pipes=[],trim=[],rand=ct(939);
  const local=be(tile);tile.userData.service=local;
  function pipe(x,y,z,r,h,c,roll=0,pitch=0){
    pipes.push([_n(x,y,z,0,r,h,r,pitch,roll),new Le(c)]);
  }
  function line(a,b,w,c){desertBeam(trim,W(...a),W(...b),w,c)}
  function face(id,x,y,z,w,h,ang,draw,flat=false){
    if(!mats.signs.has(id)){
      const map=je(flat?1024:512,flat?1536:512,draw);
      const mat=flat?ot(0xffffff,{map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}):
        K(0xffffff,.48,.05,{map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.23});
      mats.signs.set(id,mat);
    }
    const p=un(local,new Wt(mats.plane,mats.signs.get(id)),x,y,z);
    p.scale.set(w,h,1);p.rotation.y=ang;
    if(flat)p.rotation.x=-Math.PI/2;
    else p.receiveShadow=true;
  }
  function text(c,x,y,size,color,word){
    c.fillStyle=color;c.font='900 '+size+'px sans-serif';c.fillText(word,x,y);
  }
  function display(c){
    c.fillStyle='#252a2d';c.fillRect(0,0,512,512);
    c.fillStyle='#babdb1';c.fillRect(23,21,294,263);
    for(let i=0;i<3;i++){
      text(c,34,52+81*i,21,'#293631',['SALE  $','GALLONS','UNIT PRICE'][i]);
      text(c,118,94+81*i,54,'#132223',['00.00','0.000','3.490'][i]);
    }
    c.fillStyle='#151a1c';c.fillRect(329,18,161,263);
    for(let i=0;i<12;i++){
      const x=340+48*(i%3),y=29+41*Math.floor(i/3);
      c.fillStyle=i===9?'#b33318':i===11?'#50985c':'#d0cdc1';c.fillRect(x,y,42,33);
      text(c,x+12,y+25,23,'#141619','123456789×0✓'[i]);
    }
    text(c,340,224,20,'#f5c168','INSERT CARD');
    c.fillStyle='#726d63';c.fillRect(345,241,129,12);
    text(c,26,331,24,'#efddba','SELECT  GRADE   /   UNLEADED');
    for(let i=0;i<3;i++){
      const x=24+i*158;
      c.fillStyle=['#e9b23a','#eb7124','#f2d578'][i];c.fillRect(x,351,148,140);
      text(c,x+19,438,87,'#242325',['87','91','95'][i]);
      text(c,x+21,472,19,'#262426',['REGULAR','PLUS','PREMIUM'][i]);
    }
  }
  function safety(c){
    c.fillStyle='#e2d9bf';c.fillRect(0,0,512,512);
    c.fillStyle='#ae2b15';c.fillRect(0,0,512,95);
    text(c,25,72,65,'#fff5dc','WARNING');
    for(let j=0;j<2;j++){
      const y=206+j*185;
      c.lineWidth=15;c.strokeStyle='#c23218';c.beginPath();c.arc(108,y,75,0,6.29);c.stroke();
      c.fillStyle='#1b2629';c.fillRect(53,y-11,105,23);
      if(j)c.fillRect(73,y-44,69,76);
      c.beginPath();c.moveTo(54,y-54);c.lineTo(162,y+54);c.stroke();
      text(c,215,y-10,46,'#231e1a',j?'STOP':'NO');
      text(c,215,y+46,46,'#231e1a',j?'ENGINE':'SMOKING');
    }
  }
  function goods(c){
    c.fillStyle='#20272a';c.fillRect(0,0,512,512);
    for(let i=0;i<3;i++){
      const x=56+149*i;
      c.fillStyle='#fff2c5';c.fillRect(x,42,105,7);
      const g=c.createRadialGradient(x+50,70,2,x+50,70,122);
      g.addColorStop(0,'rgba(255,230,174,.42)');g.addColorStop(1,'rgba(255,224,175,0)');
      c.fillStyle=g;c.fillRect(x-65,0,237,204);
    }
    for(let i=0;i<5;i++){
      const y=167+i*70;
      c.fillStyle='#776a55';c.fillRect(10,y,490,9);
      for(let j=0;j<18;j++){
        const x=15+j*27,h=26+rand()*19;
        c.fillStyle=['#9e3026','#216955','#e5923a','#dad2a9','#367196'][Math.floor(j/3+i*1.6)%5];
        c.fillRect(x,y-h,21,h);c.fillRect(x+6,y-h-8,9,10);
        c.fillStyle='#ddd0ac';c.fillRect(x+1,y-h+7,19,10);
        c.fillStyle='#ece2c0';c.fillRect(x,y+3,16,5);
      }
    }
    const g=c.createLinearGradient(0,0,140,512);
    g.addColorStop(0,'rgba(108,158,188,.50)');g.addColorStop(.52,'rgba(145,188,198,.34)');g.addColorStop(.54,'rgba(61,67,65,.58)');g.addColorStop(1,'rgba(24,46,54,.36)');
    c.fillStyle=g;c.fillRect(0,0,512,512);
    for(const x of [22,65,461]){c.fillStyle='#d5efff1f';c.beginPath();c.moveTo(x,0);c.lineTo(x+29,0);c.lineTo(x-72,512);c.lineTo(x-97,512);c.fill()}
  }
  face('forecourt',19,.016,0,30,48,0,(c,w,h)=>{
    c.scale(w/30,h/48);c.translate(-4,24);
    for(const x of [11,17,25]){
      for(const z of [0,8]){
        c.save();c.translate(x,z);c.scale(1.7,3.8);
        const g=c.createRadialGradient(0,0,.24,0,0,1.1);g.addColorStop(0,'#1b1005b0');g.addColorStop(1,'#21160a00');
        c.fillStyle=g;c.fillRect(-1.2,-1.2,2.4,2.4);c.restore();
      }
    }
    for(let j=0;j<84;j++){
      const x=8+rand()*14,z=rand()*18-5;
      c.fillStyle='rgba(25,21,15,'+(.03+.16*rand())+')';
      for(let k=0;k<22;k++){c.beginPath();c.arc(x+rand()*.65,z+rand(),.025+rand()**3*.25,0,6.29);c.fill()}
    }
    for(let i=0;i<16;i++){
      const x=(i%2?14:20)+rand()*.8-.4;
      for(const d of [-.78,.78]){
        c.strokeStyle='rgba(20,18,15,.07)';c.lineWidth=.21;c.beginPath();c.moveTo(4,-16+d);c.bezierCurveTo(x+d,-12,x+d,-8,x+d,0);
        c.lineTo(x+d,9);c.quadraticCurveTo(x+d,16,4,20+d);c.stroke();
      }
    }
  },true);
  // Pressed metal fascia, rain gutters, canopy ribs, column gussets.
  for(let i=0;i<=24;i++)box(15,4.41,-5+i*.75,14.98,.025,.02,chrome);
  for(const z of [-5.063,13.063]){
    box(15,5.17,z,15.21,.074,.083,lead);
    box(15,4.54,z,15.2,.049,.048,lead);
    for(let j=0;j<13;j++)if(j<5||j>7)box(7.5+j*1.25,4.89,z,.022,.39,.04,0x783323);
  }
  for(const x of [7.43,22.57]){
    box(x,5.17,4,.075,.08,18.19,lead);
    for(let j=0;j<13;j++)if(j<5||j>7)box(x,4.89,-5+j*1.5,.015,.39,.025,0x783323);
  }
  for(const x of [11,17])for(const z of [0,8]){
    if(!z)box(x,4.31,4,.16,.17,18,chrome);
    for(const d of [-1,1]){
      line([x,3.66,z+1],[x+1.29*d,4.39,z+1],.097,lead);
      line([x,3.61,z+1],[x,4.29,z+1+d*1.09],.087,chrome);
      for(const dz of [-.21,.21])box(x+d*.252,2.67,z+1+dz,.032,2.61,.045,chrome);
      face('warning',x+d*.269,1.83,z+1,.35,.42,d*Math.PI/2,safety);
      const x0=x+d*.366;
      face('display',x0,1.355,z-.47,.71,.606,d*Math.PI/2,display);
      if(d>0)for(const y of [.23,.93,1.68,1.94])box(x,y,z-.47,.74,.052,1.22,y===1.94?chrome:lead);
      for(let j=0;j<6;j++)box(x+d*.347,.291+j*.031,z-.49,.018,.011,.64,lead);
      for(const dz of [-.46,.46])box(x+d*.353,.594,z-.47+dz,.022,.69,.018,chrome);
      const zz=z-1.11;
      // Framed holster with angled grip, trigger and silver spout.
      box(x+d*.21,1.33,zz,.173,.52,.094,black);
      const c=d>0?0x14815a:0xbf4321,side=x+d*.233;
      line([side,1.15,zz-.145],[side,1.43,zz-.25],.087,c);
      line([side,1.43,zz-.25],[side,1.52,zz-.125],.109,c);
      line([side,1.52,zz-.125],[side,1.46,zz+.05],.051,chrome);
      line([side,1.22,zz-.14],[side,1.4,zz-.101],.02,cream);
      pipe(side,1.114,zz-.14,.052,.10,lead);
      pipe(x+d*.3,1.64,z-1.082,.054,.107,chrome,0,1.57);
      const hose=qi(local,mats.hose??=K(0x171818,.64),[
        [x+d*.3,1.64,z-1.095],[x+d*.415,1.54,z-1.29],[x+d*.45,.67,z-1.55],
        [x+d*.256,.35,z-1.58],[side,.45,z-1.39],[side,1.1,zz-.15]],.023,28);
      hose.geometry.userData.owned=true;
      for(const edge of [-1,1])box(x+d*.61,.157,z+edge*1.5,.041,.045,1.49,orange);
      pipe(x,.632,z+2*d,.084,.945,orange);
      for(const y of [.56,.79,.93])pipe(x,y,z+2*d,.086,.073,lead);
      pipe(x,.19,z+2*d,.129,.054,chrome);
    }
    // Extinguisher, gauge, bracket and hose.
    pipe(x,.75,z+1.42,.125,.64,0xce240f);pipe(x,1.08,z+1.42,.071,.15,lead);
    pipe(x,.78,z+1.42,.127,.21,cream);box(x,1.18,z+1.42,.26,.055,.09,black);
    box(x+.16,.91,z+1.43,.036,.42,.04,black);
    for(let i=0;i<4;i++)box(x-.51+i*.34,.195,z-2.33,.16,.053,.08,orange);
  }
  for(let j=-3;j<=3;j++){
    const z=2+1.87*j;
    if(j)face('shelves'+(Math.abs(j)%2),24.615,1.64,z,1.71,2.25,-Math.PI/2,goods);
    else {
      box(24.58,1.31,z,.06,2.57,.052,lead);
      for(const d of [-1,1])box(24.49,1.21,z+d*.135,.077,.69,.041,cream);
    }
    box(24.75,3.04,z,.25,.13,1.86,chrome);
    line([24.62,2.92,z],[23.58,3.26,z],.05,lead);
  }
  // Sunshade with ribbing and a pair of steel guards by the ice merchandiser.
  for(let i=0;i<41;i++){
    const z=-5.4+i*.37,c=i%2?0xb73a1c:cream;
    box(24.06,3.27,z,1.3,.089,.37,c);box(23.41,3.16,z,.06,.22,.37,c);
  }
  for(const z of [-5.35,9.33])pipe(24.64,1.78,z,.065,3.55,lead);
  for(let i=0;i<16;i++)box(28.3,.72+i*.177,-5.506,6.98,.012,.024,0x988474);
  for(const x of [25.39,26.92]){
    pipe(x,.55,-7.12,.071,1.10,orange);pipe(x,.87,-7.12,.073,.12,lead);
  }
  box(26.13,.77,-6.12,2.32,1.54,1.15,cream);
  box(26.13,1.53,-6.12,2.42,.11,1.2,chrome);
  label(26.13,1.21,-6.707,2.24,.49,'I C E','#d1e6e9','#12497a',Math.PI);
  for(let i=0;i<2;i++){
    box(25.57+1.11*i,.53,-6.712,1.02,.751,.05,chrome);
    box(25.57+1.11*i,.53,-6.755,.93,.657,.05,cream);
    box(25.76+.74*i,.56,-6.814,.09,.23,.09,lead);
  }
  block(26.13,-6.43,2.45,1.61);
  for(let j=0;j<2;j++){
    const x=30.37+j*.57;
    pipe(x,.59,-6.13,.268,1.18,lead);
    for(const y of [.22,.88,1.18])pipe(x,y,-6.13,.278,.043,chrome);
    pipe(x,1.21,-6.13,.27,.11,red);
  }
  block(30.65,-6.13,1.18,.59);
  for(const z of [-2,1.2,5]){
    for(let j=0;j<7;j++)box(27.988,4.04+j*.075,z,.058,.033,1.82,lead);
    pipe(29,4.67,z,.694,.14,lead);
  }
  pipe(30.5,4.52,8.35,.17,1.53,chrome);pipe(30.5,5.3,8.35,.33,.13,lead);
  ui(local,mats.cylinder??=new Ei(1,1,1,12),mats.metal??=K(0xffffff,.53,.27),pipes);
  ui(local,mats.trim??=new Ci(),mats.metal,trim);
}
