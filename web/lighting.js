// The projection is linear in slope, not in angle. Negative y is below
// the lamp. Keep a little more height on the right in right-hand traffic.
const headlampProfiles=new Map();
const scrubLight={value:0};
function beamProfile(mode,fog){
  const key=mode+(fog?3:0);
  if(headlampProfiles.has(key))return headlampProfiles.get(key);
  const w=256,h=512,data=new Uint8Array(w*h*4);
  const gauss=x=>Math.exp(-x*x);
  for(let i=0;i<w;i++){
    const x=(2*(i+.5)/w-1)*.86;
    const edge=-.0125+.0085*R((x+.006)/.112);
    const spot=gauss(x/.086),lane=gauss((x-.017)/.165),wide=gauss(x/.55);
    for(let j=0;j<h;j++){
      const y=(2*(j+.5)/h-1)*.86;
      const t=R(.5+(edge-y)/.011),cut=t*t*(3-2*t);
      const near=gauss(x/(.255+1.55*Math.max(0,-y)));
      // Offset the grazing incidence of light on the pavement, while
      // leaving a shallow pool just beyond the bumper for manoeuvring.
      const road=.89*lane*gauss((y+.015)/.026)+.64*near*gauss((y+.05)/.068);
      const spill=.24*wide*gauss((y+.085)/.09)+.056*wide*gauss((y+.22)/.17);
      const dipped=mode?(road+spill)*cut+.003*wide*gauss(y/.1):0;
      const far=mode===2?3.92*spot*gauss((y+.004)/.016)
        +.51*lane*gauss((y+.014)/.041)+.048*wide*gauss(y/.075):0;
      const bank=fog?.57*gauss(x/.74)*gauss((y+.087)/.086)*R((-y-.018)*53):0;
      const k=(j*w+i)*4;
      data[k]=Math.round(255*R((dipped+far+bank)/6));
      data[k+1]=Math.round(255*R((dipped+far+.83*bank)/6));
      data[k+2]=Math.round(255*R((dipped+far+.59*bank)/6));
      data[k+3]=255;
    }
  }
  const map=new Zr(data,w,h,Gi);
  map.magFilter=map.minFilter=vn;map.needsUpdate=true;
  headlampProfiles.set(key,map);
  return map;
}
function driveBeams(view,car,input,night){
  const mode=input.lights||0,fog=!!input.fogLights,lamps=view.body.lamps;
  if(Bt){
    for(const light of lamps){
      light.map=null;light.decay=1.25;light.penumbra=.68;
      light.target.position.set(Math.sign(light.position.x)*1.15,-.45,-17);
    }
    return;
  }
  const profile=beamProfile(!mode&&!fog?1:mode,fog);
  const output=(mode||fog)?(39+night*373)*(Ce?.61:1)*(1+.21*view.weather.wet):0;
  scrubLight.value=output && (!car.lightsOut[0]||!car.lightsOut[1]) ? night : 0;
  // Counter part of the suspension dive, never the grade of the road.
  const level=car.airTime || !Number.isFinite(car.grade) || !Number.isFinite(car.pitch)
    ? 0 : R((Math.atan(car.grade)-car.pitch)*.57,-.015,.015);
  const state=view.car.userData;
  state.beamLevel=level;
  state.beamY=lamps[0].position.y;
  state.beamZ=lamps[0].position.z;
  for(const light of lamps){
    const side=light.position.x>0?1:0;
    light.map=profile;
    light.intensity=car.lightsOut[side]?0:output;
    light.angle=Math.atan(.86);light.penumbra=.51;
    light.distance=mode===2?212:mode?96:43;
    light.decay=.49;
    light.color.set(car.x5?0xfff8ef:car.chaser?0xfff6e9:car.volvex?0xfffaf1:0xffeed7);
    light.target.position.set(light.position.x+(side?.34:-.24),light.position.y+level*(18+light.position.z),-18);
  }
}

// Feed the existing mist pass with the same pose and failures as the spots.
// Sample the pair at one depth. No extra light, shadow map or scene pass.
function beamMist(u,body,car,input,origin,night){
  if(Bt){
    u.beamKind.value=-1;
    u.lampForward.value.set(Math.sin(car.yaw),Math.sin(car.pitch||0)-.022,-Math.cos(car.yaw)).normalize();
    u.lightOrigin.value.set(car.x,car.h+.66,origin-car.s).addScaledVector(u.lampForward.value,1.96);
    u.lampStrength.value=(input.lights===2?.86:input.lights?.44:0)*(night+.17);
    return;
  }
  const mode=input.lights, fog=input.fogLights, state=body.userData;
  const left=+!car.lightsOut[0],right=+!car.lightsOut[1];
  u.beamKind.value=mode||0;
  u.lampSides.value.set(left,right);
  u.lampStrength.value=(left||right)?((mode===2?.56:mode?.29:0)+(fog?.14:0))*(night+.17):0;
  if(!u.lampStrength.value)return;
  u.lampForward.value.set(0,state.beamLevel,-1).transformDirection(body.matrixWorld);
  u.lampRight.value.set(1,0,0).transformDirection(body.matrixWorld);
  u.lightOrigin.value.set(0,state.beamY,state.beamZ).applyMatrix4(body.matrixWorld);
}

// One batch for depth-tested lamp halos, nearby light pools and rain glints.
// World-space emitters work in the main view, mirror cameras and recordings.
class RoadOptics {
  constructor(scene){
    const geometry=new ht(), capacity=3072;
    const channel=(key,n)=>{
      const buffer=new Zt(new Float32Array(capacity*n),n).setUsage(Ms);
      geometry.setAttribute(key,buffer);
      return buffer;
    };
    this.xyz=channel('position',3);
    this.source=channel('emitter',3);
    this.axis=channel('axis',2);
    this.params=channel('optics',4);
    const indices=new Uint16Array(capacity/4*6);
    for(let i=0,j=0;i<capacity;i+=4,j+=6)indices.set([i,i+1,i+2,i+2,i+1,i+3],j);
    geometry.setIndex(new Zt(indices,1));
    this.wet={value:0};
    const material=new Fn({
      uniforms:{wet:this.wet,grain:{value:terrainDetailTexture()}},
      transparent:true,blending:jr,depthWrite:false,side:Vt,
      vertexShader:`
        attribute vec3 emitter;
        attribute vec2 axis;
        attribute vec4 optics;
        varying vec4 shape;
        varying vec3 ground,src;
        uniform float wet;
        void main(){
          vec3 toEye=cameraPosition-emitter;
          float d=length(toEye);
          float angle=dot(toEye.xz,axis)/max(d,.05);
          vec4 eye=viewMatrix*vec4(position,1.);
          shape=optics;
          src=emitter;
          ground=position;
          if(abs(optics.z)<1.5){
            float aim=smoothstep(.04,1.,angle);
            float front=step(0.,optics.z);
            float haze=mix(.72,1.15,front)+wet*.27;
            float size=haze*(1.+min(d,150.)*.028);
            eye.xy+=optics.xy*size*vec2(1.,.72);
            // Shift depth without moving the projected centre. The bumper
            // should not slice the halo but other cars still occlude it.
            eye.xyz*=1.-min(.19,.42/max(.01,-eye.z));
            shape.w*=smoothstep(.06,.68,angle)*(.34+.66*aim*aim);
          }
          gl_Position=projectionMatrix*eye;
        }`,
      fragmentShader:`
        varying vec4 shape;
        varying vec3 ground,src;
        uniform float wet;
        uniform sampler2D grain;
        void main(){
          vec2 uv=shape.xy;
          bool front=shape.z>0.;
          vec3 hue=front?vec3(1.,.87,.69):vec3(1.,.016,.005);
          float power;
          if(abs(shape.z)<1.5){
            float r2=dot(uv,uv);
            float halo=.17*exp(-10.*r2)+.033*exp(-3.7*r2);
            float core=exp(-dot(uv*uv,vec2(131.,235.)));
            float streak=exp(-abs(uv.y)*46.-abs(uv.x)*4.5);
            power=(halo+core*.45+streak*.19)*(1.-smoothstep(.65,1.,r2));
          }else{
            // The strongest return is where the view and light directions
            // meet at equal angles. Rain broadens the streak over rough tar.
            vec3 V=normalize(cameraPosition-ground);
            vec3 L=normalize(src-ground);
            vec3 halfRay=V+L;
            float a=dot(halfRay.xz,halfRay.xz);
            float textureNoise=texture2D(grain,ground.xz*vec2(.12,.25)).a;
            float reflection=wet*wet*(.21+1.6*textureNoise)*(.05/(.05+95.*a));
            float edge=1.-smoothstep(.5,1.,abs(uv.x));
            float spill=front?.056:.072;
            float diffuse=spill*(1.-uv.y)*exp(-4.5*uv.x*uv.x);
            power=(diffuse+reflection*.63)*edge*smoothstep(0.,.09,uv.y)*(1.-smoothstep(.67,1.,uv.y));
          }
          gl_FragColor=vec4(hue*power*shape.w,1.);
          #include <colorspace_fragment>
        }`
    });
    material.forceSinglePass=true;
    const mesh=this.mesh=un(scene,new Wt(geometry,material));
    mesh.name='Road lighting';mesh.renderOrder=2;mesh.frustumCulled=false;
  }
  quad(start,end,width){
    if(this.used+4>this.xyz.count)return;
    for(let i=0;i<4;i++){
      const index=this.used++,sign=(i&1)?1:-1,d=i<2?start:end;
      let x=this.x,y=this.y,z=this.z;
      if(width){
        const lateral=sign*width;
        x+=this.dx*d-this.dz*lateral;
        z+=this.dz*d+this.dx*lateral;
        const s=this.origin-z;
        y=vt(s,x-we(s))+.015;
      }
      this.xyz.setXYZ(index,x,y,z);
      this.source.setXYZ(index,this.x,this.y,this.z);
      this.axis.setXY(index,this.dx,this.dz);
      this.params.setXYZW(index,sign,width?d/this.length:i<2?-1:1,
        (width?2:1)*this.facing,this.energy);
    }
  }
  vehicle(root,kind,lights,brake,damage,local=false){
    if(!root.visible||kind<0||kind>7||!Number.isInteger(kind))return;
    const m=root.matrixWorld.elements,dist=Math.hypot(m[12]-this.car.x,m[14]+this.car.s-this.origin);
    if(dist>180||m[5]<.35)return;
    const fade=R((180-dist)/66);
    const front=[2.225,1.985,2.18,2.5,2.06,3.8,4.7,2.1][kind];
    const rear=[2.312,2.38,2.19,2.54,2.08,3.84,4.74,2.312][kind];
    for(let k=0;k<4;k++){
      const head=k<2,side=k&1;
      if(head&&(!lights||damage?.[side]))continue;
      if(!head&&!lights&&!brake)continue;
      this.facing=head?1:-1;
      const x=(side?1:-1)*(kind===7?(head?.61:.718):kind>=5?.84:head?(kind===1?.609:kind===0?(lights===2?.486:.565):.578):kind===0?.55:.656);
      const y=kind===7?(head?.84:.96):kind>=5?.89:head?(kind===1?.617:kind===0?.67:.70):.73;
      const z=head?-front:rear;
      this.x=m[12]+m[0]*x+m[4]*y+m[8]*z;
      this.y=m[13]+m[1]*x+m[5]*y+m[9]*z;
      this.z=m[14]+m[2]*x+m[6]*y+m[10]*z;
      this.dx=-m[8]*this.facing;this.dz=-m[10]*this.facing;
      this.energy=fade*(head?(lights===2?1.38:.93):brake?.74:.18)*(.068+.932*this.night);
      this.quad(0,0,0);
      if(dist>65||this.night<.05||head&&local||Math.abs(m[5]-1)>.08)continue;
      this.length=head?17:this.wet.value>.12?9:3.1;
      const width=head?2.45:1.55,segments=head?6:3;
      for(let j=0;j<segments;j++)this.quad(j*this.length/segments,(j+1)*this.length/segments,width);
    }
  }
  update(view,car,input,origin,night){
    this.car=car;this.origin=origin;this.used=0;
    this.wet.value=Ce?0:view.weather.wet;
    this.night=night;
    this.vehicle(view.car,car.x5?7:car.chaser?1:(he||car.volvex)?2:0,input.lights,car.brake>.05||car.park,car.lightsOut,true);
    if(view.room?.connected)view.room.peers.forEach((g,i)=>{
      const peer=view.friends?.models[i],f=g.visual;
      if(peer?.root.visible&&f)this.vehicle(peer.root,0,f.lights,f.brake);
    });
    if(desert||dmCity){
      const on=night>.12||view.weather.wet>.12;
      view.desertPool?.forEach((row,k)=>{
        for(const v of row)if(v.root.visible)this.vehicle(v.root,k,on||v.head.visible||v.lenses[0]?.emissiveIntensity>0,v.stop.visible);
      });
      for(const v of view.patrolArt?.pool||[])if(v.root.visible)this.vehicle(v.root,0,true,v.stop.visible);
    }else if(view.traffic){
      this.vehicle(view.traffic.root,3+car.traffic.model,true,false);
      for(const v of view.convoyLights||[])if(v.visible)this.vehicle(v,3+v.roadKind,true,v.braking);
    }
    this.mesh.visible=this.used>0;
    this.mesh.geometry.setDrawRange(0,this.used/4*6);
    for(const a of [this.xyz,this.source,this.axis,this.params]){
      a.clearUpdateRanges();a.addUpdateRange(0,this.used*a.itemSize);a.needsUpdate=true;
    }
  }
}

// Both round lenses share one material per side
// in the E34 asset. Classify them in undeformed model space, without extra draws.
function separateE34Lenses(left,right){
  const mode={value:0};
  for(const mat of [left,right]){
    mat.customProgramCacheKey=()=> 'e34-lenses-v1';
    mat.onBeforeCompile=shader=>{
      shader.uniforms.lensMode=mode;
      shader.vertexShader='uniform float lensMode; varying float lampOn;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>',`#include <begin_vertex>
        lampOn=abs(position.x)<.485?step(1.5,lensMode):step(.5,lensMode);`);
      shader.fragmentShader='varying float lampOn;\n'+shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        totalEmissiveRadiance*=lampOn;
        diffuseColor.rgb*=mix(.22,1.,lampOn);`);
    };
  }
  return mode;
}


// The two E34 fog lenses share a draw. Switch emission per side like the
// paired spots, including the case where a single front corner is broken.
function separateFogLenses(mat){
  const sides={value:new xe(1,1)};
  mat.customProgramCacheKey=()=> 'e34-fog-sides';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.fogSides=sides;
    shader.vertexShader='uniform vec2 fogSides; varying float fogOn;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
      fogOn=position.x>0.?fogSides.y:fogSides.x;`);
    shader.fragmentShader='varying float fogOn;\n'+shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      totalEmissiveRadiance*=fogOn;`);
  };
  return sides.value;
}
