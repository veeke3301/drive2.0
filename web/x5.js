// X5 E53. The GLB is in car coordinates (+Y up, -Z forward), in metres.
// The original lamp housings retain the facelift outline. The two masks below
// address the clear/reverse and amber sections of the donor's optical atlas.
function x5Optics(mat) {
  const values={value:W()};
  mat.onBeforeCompile=shader=>{
    shader.uniforms.x5Lamps=values;
    shader.fragmentShader='uniform vec3 x5Lamps;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      vec2 px=vMapUv*1024.;
      float reversing=step(179.,px.x)*step(px.x,262.)*step(105.,px.y)*step(px.y,136.);
      float indicator=step(px.y,86.)*step(px.x,107.);
      float ruby=1.-max(indicator,reversing);
      totalEmissiveRadiance=vec3(1.,.017,.006)*ruby*x5Lamps.x*(.32+diffuseColor.r)
        +vec3(1.,.28,.012)*indicator*x5Lamps.y*(.47+diffuseColor.g)
        +vec3(.91,.97,1.)*reversing*x5Lamps.z*(.25+diffuseColor.g);
    `);
  };
  return values.value;
}

async function loadX5(view,bytes) {
  const model=await Tk(bytes),root=be(view.car),hubs=[],lamps=[],glass=[],rims=[];
  root.name="BMW X5 E53";root.visible=false;skipDormant(root);
  for(const light of view.body.lamps)view.car.add(light,light.target);
  for(let k=0;k<4;k++){
    const x=k%2?.765:-.765,y=k<2?.370:.375,z=k<2?-1.435:1.435;
    const joint=be(root,x,y,z),roll=be(joint);
    // Axle normals from the GLB disc faces, including baked camber.
    const tilt=(k%2?1:-1)*(k<2?.8:2)*Math.PI/180;
    const axis=W(Math.cos(tilt),Math.sin(tilt),0);
    hubs.push({joint,roll,anchor:be(roll,-x,-y,-z),y,axis});
  }
  function pivot(x,y,z,angle){
    const mount=be(root,x,y,z),drum=be(mount),anchor=be(drum);
    mount.rotation.x=angle;anchor.rotation.x=-angle;
    anchor.position.copy(mount.position).multiplyScalar(-1).applyQuaternion(anchor.quaternion);
    return {drum,anchor};
  }
  const wheel=pivot(-.375,1.04,-.382,-.306);
  const rpm=pivot(-.315,1.119,-.619,-.21),speed=pivot(-.433,1.119,-.619,-.21);
  const parts=[];
  view.x5Mirrors=[];
  model.traverse(o=>{if(o.isMesh)parts.push(o)});
  let optics,paint,cluster;
  for(const mesh of parts){
    const [role,tag]=mesh.name.split('_'),m=mesh.material=mesh.material.clone();
    const id=+tag,k=+role.slice(-1);
    const parent=role.startsWith('hub')?hubs[k].anchor:({wheel,rpm,speed})[role]?.anchor||root;
    parent.add(mesh);
    mesh.castShadow=!m.transparent;mesh.receiveShadow=true;
    if(m.map)m.map.anisotropy=4;
    if(m.transparent){m.depthWrite=false;m.forceSinglePass=true}
    if(role.startsWith('mirror')){
      mesh.material=ot(0xe4e9ef,{side:Vt});mesh.layers.set(2);mesh.castShadow=false;
      view.x5Mirrors[k]=mesh;continue;
    }
    if(id===34){
      paint=m;m.color.set(0x15171b);m.roughness=.235;m.metalness=.54;splashPaint(m);
    }else if(id===41){rims.push(m);m.metalness=.37;m.roughness=.29}
    else if(id===15||id===19||id===16){m.color.set(0xd0d3d5);m.roughness=.22;m.metalness=.75}
    else if(id===21){cluster=m;m.emissiveMap=m.map;m.emissive.set(0xffc49c);m.color.set(0xffffff)}
    else if(id===36){
      glass.push({m,window:role==='glass'});m.color.set(0x3c5269);m.roughness=.105;m.metalness=.18;
    }else if(id===8||id===9){m.emissive.set(0xff3212);m.emissiveIntensity=.36}
    if(role==='lens')optics=x5Optics(m);
    if(role==='centerStop'||/^(front|turn|fog)/.test(role)){
      const mode=role.replace(/[01]$/,'');
      m.emissive.set(mode==='centerStop'?0xff1406:mode==='turn'?0xff890e:0xfff3d9);
      lamps.push({m,mode,k,id});
    }
  }
  if(!paint||!optics||view.x5Mirrors.filter(Boolean).length!==3)throw Error('Неполная модель BMW X5');
  view.x5Model={root,hubs};
  return (car,p,input,inside)=>{
    root.visible=!!car.x5;
    if(!root.visible)return;
    view.body.root.visible=view.cp.p.visible=false;
    view.arms.root.position.set(-.003,.289,-.060);
    view.cp.legs.root.position.set(0,.176,-.051);
    for(const light of view.body.lamps)light.position.set(Math.sign(light.position.x)*.605,.84,-2.16);
    wheel.drum.rotation.z=view.cp.wheel.rotation.z;
    rpm.drum.rotation.z=-R(car.rpm/8000)*4.35;
    speed.drum.rotation.z=-R(Math.hypot(car.u,car.v)*3.6/260)*4.35;
    for(const [k,h] of hubs.entries()){
      h.joint.position.y=h.y+car.spring[k]-p.ride*.001;
      h.joint.rotation.y=k<2?-car.frontAngles[k]:0;
      h.roll.quaternion.setFromAxisAngle(h.axis,-car.rotation[k]);
    }
    paint.color.set(Mk[p.x5Paint]??Mk[3]).lerp(tyreEarth,(car.mudCoat||0)*.62);
    paint.roughness=(p.realism?.295:.236)+car.dirt*.36-.046*view.weather.wet;
    paint.envMapIntensity=p.reflection/(p.realism?125:100);
    for(const m of rims)m.color.set([0xffffff,0x64666a,0xd1a775][p.rims]).lerp(tyreEarth,(car.mudCoat||0)*.72);
    for(const item of glass)item.m.opacity=item.window?(inside?.028:.22+p.tint*.004):.088;
    const stop=car.brake>.03||car.park;
    optics.set(stop?2.45:input.lights?.59:.024,input.flash?3.7:0,car.gear<0?2.15:0);
    cluster.emissiveIntensity=input.lights?.63:.26;
    for(const {m,mode,k,id} of lamps){
      m.emissiveIntensity=mode==='centerStop'?(stop?2.1:0):mode==='turn'?(input.flash?2.5:0):
        car.lightsOut[k]?0:mode==='fog'?(input.fogLights?1.5:0):
        input.lights?(id===16?.33:input.lights===2?3.5:1.92):0;
    }
  };
}
