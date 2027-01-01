// Dry Wells Highway Patrol. Only the traffic clone gets a new paint shader.
// The officer's own kit is a separate child so changing roles restores the car.
function patrolStripe(){
  return je(1024,256,(g,w,h)=>{
    const navy='#0a1a31',gold='#ecb759',paper='#f2f5f4';
    const band=(y,height,color)=>{g.fillStyle=color;g.fillRect(0,y,w,height)};
    const lettering=(txt,font,x,y,width,color)=>{
      g.textAlign='center';g.fillStyle=color;g.font=font;g.fillText(txt,x,y,width);
    };
    band(0,h,navy);
    band(17,4,gold);
    band(24,113,paper);
    band(139,5,gold);
    band(150,3,'#587690');
    band(218,4,gold);
    // Gold-edged six-point county badge, with a round enamel centre.
    function badge(x){
      g.save();g.translate(x,81);
      for(const [r,color] of [[53,navy],[48,gold],[39,navy]]){
        g.fillStyle=color;g.beginPath();
        for(let i=0;i<12;i++){
          const a=Math.PI*i/6,l=i%2?r*.62:r;g.lineTo(l*Math.sin(a),l*Math.cos(a));
        }
        g.fill();
      }
      g.strokeStyle=gold;g.lineWidth=3;g.beginPath();g.arc(0,0,20,0,2*Math.PI);g.stroke();
      lettering('17','bold 23px sans-serif',0,8,28,paper);g.restore();
    }
    badge(335);
    lettering('POLICE','italic 900 95px sans-serif',564,114,327,navy);
    lettering('H I G H W A Y    P A T R O L','bold 37px sans-serif',530,201,364,paper);
    for(const x of [122,902]){
      lettering('911','italic 900 49px sans-serif',x,88,96,navy);
      lettering('EMERGENCY','bold 14px sans-serif',x,109,91,navy);
    }
  });
}
function patrolPaint(vehicle,resources){
  // A scene may have Subaru axle offsets and a rotated front wheel at clone time.
  for(const [hub,factor] of vehicle.rubber){
    const axle=hub.parent;
    axle.position.set(-factor*Cg,.319,axle.position.z<0?-lw:-fw);
    axle.rotation.set(0,factor>0?Math.PI:0,0);
  }
  vehicle.shell.traverse(m=>{
    if(Array.isArray(m.material))for(const lens of m.material){
      lens.emissive?.set(0xffe6ce);lens.emissiveIntensity=2.2;
      lens.color.set(0xfff9f1);
    }
  });
  const stripe=resources.stripe??=patrolStripe();
  for(const mat of vehicle.paint){
    mat.color.set(0x102039);mat.roughness=.32;mat.metalness=.34;
    const compile=mat.onBeforeCompile;
    mat.customProgramCacheKey=()=> 'dry-wells-cruiser-1';
    mat.onBeforeCompile=function(shader,renderer){
      compile.call(this,shader,renderer);
      shader.uniforms.unitLivery={value:stripe};
      shader.vertexShader='varying vec3 patrolPos;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\npatrolPos=position;');
      shader.fragmentShader='uniform sampler2D unitLivery; varying vec3 patrolPos;\n'+shader.fragmentShader.replace(
        '#include <map_fragment>',`#include <map_fragment>
        vec2 sideUV=vec2(.5-sign(patrolPos.x)*patrolPos.z/4.55,(patrolPos.y-.19)/.72);
        vec3 stripe=texture2D(unitLivery,sideUV).rgb;
        if(abs(patrolPos.x)>.67 && patrolPos.y<.92 && patrolPos.z>-1.21) diffuseColor.rgb=stripe;
        if(patrolPos.y>1.34) diffuseColor.rgb=vec3(.86,.89,.92);`);
    };
  }
}
// Bake the brackets, LEDs and push bumper once. All units share these buffers.
function patrolHardware(){
  const shell=new wn(),bar=new wn(),rubber=K(0x11161d,.58,.21),alloy=K(0xa6b5c5,.28,.84);
  const lens=[0xff1025,0x1967ff].map(c=>ot(c,{toneMapped:false}));
  const glass=ot(0xfff9df,{toneMapped:false});
  for(const side of [-1,1]){
    const x=.38*side;
    C(shell,rubber,x,.515,-2.389,.074,.574,.126,.026);
    C(shell,rubber,x,.441,-2.304,.063,.133,.207);
    C(shell,alloy,x,.558,-2.456,.042,.355,.009);
    Ne(shell,rubber,side*.723,.997,-.796,.088,.128,'z',12,.067);
    Ne(shell,alloy,side*.723,.997,-.871,.087,.033,'z',12);
    Ne(shell,glass,side*.723,.997,-.89,.072,.013,'z',12);
    rt(shell,rubber,W(side*.72,.953,-.813),W(side*.692,.864,-.649),.021);
    C(bar,rubber,.47*side,-.01,0,.108,.107,.166);
    C(bar,alloy,.47*side,.026,0,.116,.015,.19);
    const color=lens[+(side>0)];
    for(let i=0;i<5;i++){
      C(bar,color,side*(.167+i*.108),.09,0,.097,.075,.233);
    }
    C(shell,color,side*.255,.677,-2.421,.176,.05,.058);
    C(shell,color,side*.51,.838,2.222,.139,.043,.071);
  }
  Ne(shell,rubber,.299,.951,1.959,.044,.08,'y',10);
  rt(shell,rubber,W(.299,.944,1.959),W(.299,1.652,2.096),.006,.002);
  for(const y of [.365,.668])Ne(shell,rubber,0,y,-2.389,.033,.78,'x',10);
  C(shell,rubber,0,.67,-2.372,.744,.097,.077);
  for(const y of [.037,.144])C(bar,rubber,0,y,0,1.33,.034,.25,.016);
  C(bar,alloy,0,.09,0,.23,.077,.221);
  C(bar,glass,0,.09,0,.199,.051,.23);
  function bake(root){
    const groups=new Map();
    for(const m of root.children){
      m.updateMatrix();
      const geo=m.geometry.index?m.geometry.toNonIndexed():m.geometry;
      if(!groups.has(m.material))groups.set(m.material,[]);
      groups.get(m.material).push(geo.applyMatrix4(m.matrix));
    }
    const result=[];
    for(const [mat,parts] of groups)result.push([mat,iT(parts)]);
    return result;
  }
  const glow=je(128,128,g=>{
    const f=g.createRadialGradient(64,64,0,64,64,64);
    for(const [t,col] of [[0,'#fff'],[.11,'#ffffffaa'],[.33,'#ffffff3c'],[1,'#ffffff00']])f.addColorStop(t,col);
    g.fillStyle=f;g.fillRect(0,0,128,128);
  });
  const sign=je(512,96,g=>{
    g.fillStyle='#06132a';g.fillRect(0,0,512,96);
    g.strokeStyle='#e7ae4b';g.lineWidth=6;g.strokeRect(4,4,504,88);
    g.fillStyle='#fff';g.textAlign='center';g.font='italic 900 73px sans-serif';g.fillText('P O L I C E',256,74,459);
  });
  return {shell:bake(shell),bar:bake(bar),lens,glow,sign:K(0xffffff,.5,.13,{map:sign})};
}
function patrolKit(owner,resources){
  const hw=resources.hardware??=patrolHardware(),root=be(owner),roof=be(root),body=be(root);
  skipDormant(root);
  const led=hw.lens.map(m=>m.clone()),flares=[];
  for(const [group,items] of [[body,hw.shell],[roof,hw.bar]]){
    for(const [material,geometry] of items){
      const index=hw.lens.indexOf(material);
      const mesh=_t(group,geometry,index<0?material:led[index]);
      mesh.castShadow=false;
    }
  }
  for(const side of [-1,1]){
    Kt(roof,hw.sign,0,.09,side*.129,.385,.074).rotation.y=side<0?Math.PI:0;
    const f=un(roof,new zs(new ws({map:hw.glow,blending:jr,transparent:true,depthWrite:false,toneMapped:false})),side*.45,.168,0);
    flares.push(f);
  }
  Kt(body,hw.sign,0,.681,2.323,.51,.108);
  Kt(body,hw.sign,0,.395,-2.438,.51,.108).rotation.y=Math.PI;
  return {root,roof,body,led,flares};
}
function patrolBlink(kit,kind,phase,distance){
  kit.root.visible=true;
  kit.roof.position.set(0,[1.435,1.358,1.427][kind],.177);
  kit.body.visible=kind===0 && distance<99;
  for(let i=0;i<2;i++){
    const on=phase===i,led=kit.led[i],flare=kit.flares[i];
    led.color.set(i?0x1762ff:0xff1027).multiplyScalar(on?3:.25);
    flare.visible=on;
    if(on){
      flare.material.color.set(i?0x145aff:0xff0a15);
      const width=1.96+R(distance/105)*3;
      flare.scale.set(width,.68*width,1);
    }
  }
}
function patrolDraw(view,car,origin,active,vehicles,localOfficer,peerOfficer){
  const enabled=active&&desert;
  if(!view.patrolArt&&(!enabled||(!vehicles?.length&&!localOfficer&&!view.room?.connected)))return;
  const state=view.patrolArt??={pool:[],remote:new Map()};
  if(state.local)state.local.root.visible=false;
  for(const kit of state.remote.values())kit.root.visible=false;
  for(const v of state.pool)v.root.visible=v.shadow.visible=false;
  if(state.spill)state.spill.intensity=0;
  if(!enabled){
    // Avoid carrying a second point light onto other maps.
    state.spill?.removeFromParent();
    return;
  }
  if(state.spill && !state.spill.parent)view.scene.add(state.spill);
  // Alternating pulses and a brief dark interval. One nearest dynamic light
  // is shared by the entire fleet; no additional shadow maps.
  const tick=Math.floor(car.clock*10)%6;
  const flash=tick%3===2?-1:tick<3?0:1;
  let nearest=44;
  function illuminate(kit,kind,distance,on,x,y,z){
    patrolBlink(kit,kind,on?flash:-1,distance);
    if(!on||flash<0||distance>=nearest)return;
    nearest=distance;
    const lamp=state.spill??=un(view.scene,new ss(0xff2222,0,9,1.7));
    lamp.position.set(x,y+1.995,z);
    lamp.color.set(flash===0?0xff1525:0x1558ff);lamp.intensity=24;
  }
  if(localOfficer){
    state.local??=patrolKit(view.car,state);
    illuminate(state.local,car.chaser?1:car.volvex?2:0,0,localOfficer===2,car.x,car.h,origin-car.s);
  }
  if(view.room?.connected&&view.friends&&peerOfficer){
    view.room.peers.forEach((g,i)=>{
      const mode=peerOfficer(g),root=view.friends.models[i]?.root;
      if(!mode||!root?.visible)return;
      if(!state.remote.has(root))state.remote.set(root,patrolKit(root,state));
      const p=root.position;
      illuminate(state.remote.get(root),0,Math.abs(g.visual.s-car.s),mode===2,p.x,p.y,p.z);
    });
  }
  let used=0;
  for(const n of vehicles||[]){
    const dist=Math.abs(n.s-car.s);
    if(dist>=280)continue;
    let v=state.pool[used++];
    if(!v){
      v=desertVehicle(view,0);
      patrolPaint(v,state);
      v.kit=patrolKit(v.root,state);
      state.pool.push(v);
    }
    v.root.visible=v.shadow.visible=true;
    v.amber.visible=v.frontAmber.visible=false;
    v.stop.visible=!!n.braking;
    v.head.visible=false;
    const h=n.h??desertY(n.s,n.x-we(n.s));
    v.root.position.set(n.x,h+.013,origin-n.s);
    v.root.rotation.set(Math.atan((desertY(n.s+1,0)-desertY(n.s-1,0))*.5*Math.cos(n.yaw)),-n.yaw,0,'YXZ');
    for(const [hub,factor] of v.rubber)hub.rotation.x=factor*(n.dir??1)*n.s/.317;
    Kg(v.shadow,{x:n.x,s:n.s,h,yaw:n.yaw},origin);
    v.shadow.material.opacity*=R((280-dist)/80);
    illuminate(v.kit,0,dist,n.flashing,n.x,h,origin-n.s);
  }
}
