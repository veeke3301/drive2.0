// Centimetres would hide normal wheel travel. Encode springs in mm, steering
// in mrad and wheel velocities in tenths of a radian per second.
function netChassis(c,on){
  const axles=Array.from(c.spring,s=>Math.round(s*1000));
  for(let i=0;i<2;i++)axles.push(Math.round(c.frontAngles[i]*1000));
  for(let i=0;i<4;i++)axles.push(on?Math.round(c.omega[i]*10):0);
  const worn=c.panels&&(c.brokenParts||c.shards||c.panels.some(v=>v>.015));
  const dents=worn?[c.brokenParts|(c.shards<<6),...c.panels.map(x=>Math.round(R(x)*32)),
    ...c.contacts.map(x=>Math.round(x*50))]:undefined;
  return {axles,dents,lostLamps:(c.lightsOut?.[0]?1:0)|(c.lightsOut?.[1]?2:0)};
}
function readChassis(f,src){
  const a=src.axles,d=src.dents;
  if(Array.isArray(a)&&a.length===10&&a.every((v,i)=>Number.isInteger(v)&&Math.abs(v)<=(i<4?300:i<6?950:3200)))f.axles=a;
  if(Array.isArray(d)&&d.length===12&&d.every((v,i)=>Number.isInteger(v)&&
    (i===0?v>=0&&v<=255:i<8?v>=0&&v<=32:Math.abs(v)<=150)))f.dents=d;
  f.fog=src.fog===true;
  f.lostLamps=Number.isInteger(src.lostLamps)?src.lostLamps&3:0;
}
// Reuse the local panel profiles. A remote wreck has no physical debris and
// cannot change the viewer's mesh or the ground contact field.
function netPanels(view,root,shell){
  let key='',panels,at=-1;
  return (d,range)=>{
    if(!d){
      if(panels)for(const p of panels)p.restore();
      key='';panels=null;return;
    }
    const now=hr();
    if(range>85||now-at<.16||key===d.join('/'))return;
    key=d.join('/');at=now;
    if(!panels){
      panels=[];
      root.updateWorldMatrix(true,true);
      shell.traverse(m=>{
        if(!m.isMesh)return;
        const p=makePanel(view,root,m);
        if(p)panels.push(p);
      });
    }
    const wear=d.slice(1,8).map(x=>x/32),impact=d.slice(8).map(x=>x/50);
    for(const panel of panels)panel.deform(wear,d[0],null,impact);
  };
}
function netDriver(root){
  const driver=be(root,-.37,.89,.16),cloth=K(0x263344),skin=K(0x93644e);
  Ln(driver,cloth,0,-.093,0,.235,.266,.143);
  const head=be(driver,0,.15,-.04);
  Ln(head,skin,0,0,0,.092,.125,.11);
  Ln(head,K(0x221f1c),0,.05,.024,.099,.094,.109);
  const arms=[];
  for(const sign of [-1,1]){
    const shoulder=W(sign*.171,.009,-.058),hand=W(sign*.15,.034,-.416);
    const sleeve=rt(driver,cloth,shoulder,hand,.051,.035);
    const grip=Ln(driver,skin,...hand.toArray(),.041,.051,.039);
    arms.push({sign,shoulder,hand,sleeve,grip});
  }
  return (pose,range)=>{
    driver.visible=range<48;
    if(!driver.visible)return;
    const turn=R(-pose.steer*2.35,-1.15,1.15);
    head.rotation.y=turn*.26;
    head.rotation.z=R(pose.roll*-.6,-.12,.12);
    for(const {sign,shoulder,hand,sleeve,grip} of arms){
      hand.set(sign*.15*Math.cos(turn),.034+sign*.15*Math.sin(turn),-.416);
      grip.position.copy(hand);
      sleeve.position.copy(shoulder).lerp(hand,.5);
      sleeve.scale.y=shoulder.distanceTo(hand)/.36;
      sleeve.quaternion.setFromUnitVectors(W(0,1,0),W().subVectors(hand,shoulder).normalize());
    }
  };
}
function netTrails(view,model,peer,m,dt,origin,distance){
  if(distance>100||!m.active||Math.abs(m.flip)>.35||m.lift>.1){
    model.driver=null;
    return;
  }
  const wet=view.weather.wet;
  const soil=wheelSurface(m.x,m.s,m.x-we(m.s),m.h)!==ROAD_TAR;
  if(!model.tracks){
    if(!Ce&&!soil&&wet<.05&&m.skid<.14)return;
    model.trailRoot=be(view.scene);
    model.tracks=new Yf(model.trailRoot);
  }
  if(model.driver!==peer||model.motion.warp!==m.warp||
    Math.hypot(model.motion.s-m.s,model.motion.x-m.x)>12){
    model.driver=peer;
    model.motion={};
  }
  Object.assign(model.motion,m,{throttle:m.bogged?1:0,rough:soil?1:0});
  const quality=Math.max(view.plan.level,3-Math.round((view.p.particles??100)*.03));
  model.tracks.update(dt,model.motion,origin,wet,true,quality,.85);
  model.trailRoot.visible=model.tracks.plume.mesh.visible||model.tracks.traces.visible;
}
