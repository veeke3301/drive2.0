// The pass is parameterised by station, like the highway. Sweep the landscape
// through the very same height field sampled by wheels and passing traffic.
function ridgeX(s){
  const u=s-200;
  return 26*(1-Math.cos(u/68))-5*(1-Math.cos(u/34))+45*(1-Math.cos(u/185))
    +10*Math.sin(u/47)*(1-Math.cos(u/123));
}
function ridgeY(s,x=0){
  const u=s-200,a=Math.abs(x),d=Math.max(0,a-4);
  const road=13*Math.sin(u/301)+3.6*Math.sin(u/141)-1.4*Math.sin(u/73);
  if(!d)return road;
  const lip=-.064*Math.min(d,2)+desertEase(d/2)*(.065*Math.sin(s*.81+x*2.7)+.043*Math.sin(s*3+x));
  if(d<1.6)return road+lip;
  const v=d-1.6,face=desertEase(v/3.5);
  const rib=Math.sin(s*.12+x*.75)+.35*Math.sin(1.34*x+.76*s)+.17*Math.sin(3.12*x+2.32*s);
  const cut=.7+.3*Math.cos(.032*u)+.18*Math.sin(.066*u);
  const h=x>0?cut*(Math.min(11,2.1*v)+.45*v)+face*(1.37*rib+.52*Math.sin(x*5+.82*s)):
    -v*(.83+.25*Math.sin(u*.017))+face*rib;
  if(a<38)return road+lip+h;
  const q=x+ridgeX(s),t=desertEase((a-38)/110);
  const peaks=Math.abs(Math.sin(.0073*q+.0043*s+.91*Math.sin(s/84)))+
    .55*Math.abs(Math.sin(.016*q-.012*s))+.24*Math.abs(Math.cos(.043*q+.018*s))+
    .085*Math.sin(.107*q-.043*s)+.04*Math.sin(.19*q+.1*s);
  const far=(x>0?33:-109)+desertEase((a-70)/525)*(295-132*peaks)+12*Math.sin(q/57+s/93);
  return (1-t)*(road+lip+h)+t*far;
}
function ridgeAssets(world){
  const road=world.mats[1].clone(),bank=world.mats[3].clone(),rock=world.granite.clone();
  const tar=ridgeTexture('road'),grass=ridgeTexture('grass'),stone=ridgeTexture('rock');
  if(tar)road.map=tar;
  if(grass)bank.map=grass;
  if(stone)rock.map=stone;
  road.color.set(tar?0x969899:0xcdccc6);
  bank.color.set(grass?0xe1dfc2:0xb6b972);
  rock.color.set(stone?0xf9f6ec:0xd9d3ca);
  road.normalScale.set(.39,.39);
  const grit=dryWearMap();
  road.customProgramCacheKey=()=>'ridge-pavement-v1';
  road.onBeforeCompile=shader=>{
    shader.uniforms.ridgeWear={value:grit};
    shader.vertexShader='attribute vec2 real; varying vec2 passXY;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\npassXY=real;');
    shader.fragmentShader='varying vec2 passXY; uniform sampler2D ridgeWear;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`
      #include <color_fragment>
      vec3 chip=texture2D(ridgeWear,passXY*vec2(.52,.22)).rgb;
      float grain=texture2D(ridgeWear,passXY*.043).r;
      float lateral=abs(passXY.x);
      float aa=max(.008,fwidth(passXY.x));
      float edge=1.-smoothstep(.056-aa,.056+aa,abs(lateral-3.66));
      float dash=(1.-smoothstep(.046-aa,.046+aa,lateral))*step(5.,mod(passXY.y,8.));
      float groove=abs(abs(lateral-1.86)-.77);
      diffuseColor.rgb*=(.73+.43*grain+.12*chip.b)*(1.-.19*exp(-9.*groove*groove));
      float worn=smoothstep(.04,.47,chip.r*.61+.47*chip.g);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.69,.66,.59),worn*max(edge,.68*dash));
      float dirt=smoothstep(3.73,4.14,lateral+.26*(chip.g-.4)+.34*(grain-.56));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.24,.18,.112)*(.5+chip.g),dirt);`);
  };
  const bend=je(256,256,(g,w,h)=>{
    g.fillStyle='#1b1b19';g.fillRect(0,0,w,h);
    g.fillStyle='#f9b914';g.fillRect(7,7,242,242);
    g.fillStyle='#18191c';g.beginPath();g.moveTo(45,21);
    for(const [x,y] of [[121,21],[216,128],[121,235],[45,235],[134,128]])g.lineTo(x,y);
    g.fill();
    g.fillStyle='#999';for(const y of [16,240]){g.beginPath();g.arc(128,y,4,0,Math.PI*2);g.fill()}
  });
  const sign=K(0xffffff,.59,.08,{map:bend,emissive:0xffffff,emissiveMap:bend,emissiveIntensity:.13});
  return {road,rock,bank,sign,plane:new ln(1,1),steel:K(0xffffff,.58,.36),stone:K(0xffffff,.94,0,{map:rock.map})};
}
function ridgeTerrain(tile,start,mat){
  function sheet(cols,material,kind,step){
    const pts=[],rgb=[],uv=[],real=[],idx=[],len=cols.length;
    for(let i=0;i<=48;i+=step){
      const s=start+i;
      for(let j=0;j<len;j++){
        const x=cols[j],a=Math.abs(x),k=pts.length/3;
        // Match each shared edge to its coarser neighbour, including on steep cuts.
        const stride=a===14||x===-18?4:x===5.63?2:1, rem=i%stride;
        const y=rem?ridgeY(s-rem,x)*(1-rem/stride)+ridgeY(s-rem+stride,x)*(rem/stride):ridgeY(s,x);
        const center=rem?ridgeX(s-rem)*(1-rem/stride)+ridgeX(s-rem+stride)*(rem/stride):ridgeX(s);
        pts.push(center+x,y,-i);
        const grain=.83+.11*Math.sin(s*.83+x*.45)+.06*Math.sin(5.3*x+.67*y);
        if(kind===0){
          uv.push(x/5,(start%480+i)/5);real.push(x,start%480+i);
          rgb.push(1,1,1);
        }else if(kind===1){
          const stripe=Math.sin(y*3.1-s*.47+Math.sin(.21*s)*1.3);
          const shade=(.74+.11*stripe+.12*Math.sin(y+1.24*x-s*.21))*grain;
          const moss=desertEase((a-10)/3);
          rgb.push(shade*(1-.53*moss),shade*(.98-.38*moss),shade*(.92-.68*moss));
          uv.push((x*.55+y*.76)/5,(start%480+i)/5);
        }else{
          const alpine=desertEase((a-92)/122),soil=1-desertEase((a-4.1)/1.45);
          const shade=grain*(.62+.23*Math.sin(.15*s+x*.5))*(1-.37*alpine);
          rgb.push(shade*(.64+.59*soil),shade*(.84+.03*soil),shade*(.48+.38*alpine));
          uv.push((x+y*.22)/6,(start%480+i)/6);
        }
        if(i&&j)idx.push(k-len-1,k-len,k,k-len-1,k,k-1);
      }
    }
    const geo=new ht();
    geo.setAttribute('position',new Ye(pts,3));geo.setAttribute('color',new Ye(rgb,3));
    if(!kind)geo.setAttribute('real',new Ye(real,2));
    geo.setAttribute('uv',new Ye(uv,2));geo.setIndex(idx);geo.computeVertexNormals();
    geo.userData.owned=true;
    const mesh=_t(tile,geo,material);mesh.userData.land=true;mesh.castShadow=false;mesh.receiveShadow=true;
  }
  const ridge=[18,22,28,34,41,53,70,91,117,148,185,223,272,318,369,420,480,550,630,720,820,940,1080,1290,1540];
  sheet([-4,0,4],mat.road,0,2);
  sheet([-18,-15,-12,-10,-8,-7,-6,-5.5,-4.95,-4.48,-4.22,-4],mat.bank,2,2);
  sheet([4,4.22,4.47,5,5.63],mat.bank,2,2);
  sheet([5.63,5.95,6.35,6.85,7.44,8.1,8.8,9.5,10.4,11.4,12.6,14],mat.rock,1,1);
  sheet([14,...ridge],mat.bank,2,4);
  sheet(ridge.map(x=>-x).reverse(),mat.bank,2,4);
}
function ridgeDetail(world,tile,k,mat,density){
  const start=k*48,r=ct(5831+k*13411),data=tile.userData,solid=data.colliders;
  const boxes=[],grass=[],debris=[],trees=[[],[],[]],signs=[];
  const point=(s,x,y)=>W(ridgeX(s)+x,ridgeY(s,x)+y,start-s);
  const place=(s,x,y,a,w,h=w,d=w)=>_n(ridgeX(s)+x,ridgeY(s,x)+y,start-s,a,w,h,d);
  const box=(s,x,y,a,w,h,d,c)=>boxes.push([place(s,x,y,a,w,h,d),new Le(c)]);
  const beam=(s,x,y,w,c)=>desertBeam(boxes,point(s,x,y),point(s+4,x,y),w,c);
  for(let i=0;i<48;i+=4){
    const s=start+i,f=ft(s+2),len=2/Math.cos(f)+.043;
    const x=(ridgeX(s)+ridgeX(s+4))/2;
    solid.push(tn(x-4.93,s+2,f,.11,len,'wall'),tn(x+6.03,s+2,f,.38,len,'bank'));
    box(s,-5.01,.36,-f,.12,1.08,.14,0x535955);
    box(s,-4.88,.8,-f,.052,.086,.14,0xffd66d);
    for(const y of [.51,.67])beam(s,-4.93,y,.148,0xa6afa9);
    beam(s,-4.856,.58,.055,0x727d7b);
    if(i%12===0){
      box(s,4.87,.42,-f,.14,1.03,.12,0xe5e2d7);
      box(s,4.87,.75,-f,.16,.24,.14,0x252931);
      box(s,4.87,.75,-f,.092,.13,.154,0xf7a43c);
      const bend=ft(s+6)-ft(s-6);
      if(Math.abs(bend)>.092){
        const left=bend<0,side=left?4.99:-5.28;
        box(s,side,.84,-f,.073,1.9,.073,0x777e81);
        const yaw=-ft(s-12)+(left?-.15:.15);
        signs.push([place(s,side,1.57,yaw,.86,.86,1)]);
        if(left)signs.at(-1)[0].multiply(new at().makeRotationZ(Math.PI));
      }
    }
  }
  // Utility line: two cross arms, paired porcelain insulators and catenary spans.
  const pole=start+27,arm=-5.85;
  box(pole,arm,4.03,0,.184,9.52,.194,0x695946);
  box(pole,arm,7.88,0,2.38,.14,.15,0x604e40);
  box(pole,arm,6.45,0,1.2,.1,.11,0x453e30);
  box(pole,arm,1.92,0,.212,.48,.21,0xc0ad83);
  for(const side of [-1,1]){
    const a=point(pole,arm,7.04),b=point(pole,arm,7.84);b.x+=side*.91;
    desertBeam(boxes,a,b,.045,0x57524b);
  }
  for(const offset of [-1,0,1,.43]){
    const height=offset===.43?6.68:offset?8.18:8.85;
    for(const y of [height-.09,height-.17]){
      const p=point(pole,arm,y);
      boxes.push([_n(p.x+offset,p.y,p.z,0,.14,.063,.14),new Le(0x697878)]);
    }
    const a=point(pole,arm,height),b=point(pole+48,arm,height);
    a.x+=offset;b.x+=offset;
    function cable(t){const p=a.clone().lerp(b,t);p.y-=3.9*t*(1-t);return p}
    for(let i=0;i<8;i++)desertBeam(boxes,cable(i/8),cable((i+1)/8),.025,0x262724);
  }
  for(let j=0;j<320*density;j++){
    const s=start+48*r(),x=(j%2?1:-1)*(4.15+1.6*r()**.68),size=.28+.38*r();
    grass.push([place(s,x,-.02,r()*6,size,.12+.38*r()*R((Math.abs(x)-4.17)*1.6),size),new Le(j%2?0x8b963e:0x819353)]);
  }
  for(let j=0;j<104;j++){
    const s=start+r()*48,edge=j%4!==0;
    const x=edge?(j%2?1:-1)*(4.01+r()*.83):5.64+r()*.62;
    const size=edge?.022+r()**3*.11:.19+r()*.46;
    debris.push([place(s,x,edge?.014:-.13,r()*6,size,size*(edge?.51:1.55),size*1.22),new Le(j%3?0xc6bfb2:0xb1a99e)]);
  }
  for(let j=0;j<32*density;j++){
    const s=start+r()*48,side=j%3?1:-1,x=side>0?12+28*r():-(8+9*r());
    if(side<0&&Math.sin(s*.024+1)<.25)continue;
    const kind=j%4===0?0:2,scale=.48+.68*r();
    trees[kind].push([place(s,x,-.87,r()*6.28,scale),new Le(kind===2?0x617854:0x94a159)]);
  }
  data.trees=[];
  for(const kind of [0,2]){
    const rows=trees[kind];
    if(!rows.length)continue;
    for(const part of world.types[kind].children){
      const geo=Z2.get(part.geometry)||part.geometry;
      data.trees.push(ui(tile,geo,part.material,part.material.alphaTest?rows:rows.map(([t])=>[t])));
    }
  }
  data.grass=ui(tile,world.blade,world.grass,grass,false);
  data.debris=ui(tile,world.stone,mat.stone,debris);
  data.hardware=ui(tile,world.post,mat.steel,boxes);
  data.signs=ui(tile,mat.plane,mat.sign,signs);
}
function ridgeWorld(world,station,origin,settings,time){
  const mat=world.ridgeAssets??=ridgeAssets(world),here=Math.floor(station/48);
  world.wind.value=time;world.gate.visible=false;
  mat.road.roughness=world.mats[1].roughness;
  const density=R(settings.forest/100,.35,1.25);
  for(const [k,tile] of world.tiles)if(!tile.userData.ridge||Math.abs(k-here)>23)world.clear(k);
  for(let k=here-23;k<=here+23;k++){
    let tile=world.tiles.get(k);
    if(!tile){
      tile=be(world.root);
      Object.assign(tile.userData,{ridge:true,parts:[],lamps:[],colliders:[]});
      ridgeTerrain(tile,k*48,mat);
      world.tiles.set(k,tile);
    }
    tile.position.z=origin-k*48;
    const d=tile.userData,dist=Math.abs(station-k*48-24);
    if(!d.hardware&&dist<420)ridgeDetail(world,tile,k,mat,density);
    if(!d.hardware)continue;
    if(d.grass)d.grass.visible=dist<128;
    d.debris.visible=dist<184;d.hardware.visible=dist<380;
    if(d.signs)d.signs.visible=dist<380;
    d.hardware.castShadow=d.debris.castShadow=dist<82;
    for(const tree of d.trees){
      tree.visible=dist<300;tree.castShadow=dist<95;
    }
  }
}
