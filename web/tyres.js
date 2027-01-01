// DRIVE 0.7.8. Positions in this file are absolute (x, station). Only the
// rendering pages use the floating origin. Preserve the airfield's own tracks.
const ROAD_TAR=1, ROAD_GRAVEL=0, ROAD_SOIL=2, ROAD_SNOW=3;
function wheelSurface(x,s,side,height) {
  if(dmCity)return dmRoad(x,s)<.28?ROAD_TAR:ROAD_SOIL;
  if(desert)return desertPad(s,side) || Math.abs(side)<3.98 ? ROAD_TAR : ROAD_GRAVEL;
  if(Ce || (Ie && la(height)>.5))return ROAD_SNOW;
  if(Ie)return sd(x,s);
  if(Gn(s))return pl(side,It(s)) || side>=-7 ? ROAD_TAR : ROAD_GRAVEL;
  const type=Vs(s), width=he?(type===1?3.26:3.72):Mt;
  if(Es(s,side)<=width)return type;
  if(!he){
    const deck=Pi(Math.floor(s/Bi));
    if(deck==="bridge"||deck==="tunnel")return ROAD_TAR;
  }
  return ROAD_SOIL;
}
function wheelShear(car,w,axle,offset){
  const turn=w<2 ? car.frontAngles[w] : 0;
  const sn=Math.sin(turn), cs=Math.cos(turn);
  const a=car.u-car.w*offset,b=car.v+car.w*axle;
  const longitudinal=Math.abs(car.omega[w]*(car.x5?.37:Ws)-(a*cs+b*sn));
  const lateral=Math.abs(b*cs-a*sn);
  return R(Math.max((longitudinal-.9)/5,(lateral-.84)/4.3));
}

// Sparse 8 cm pressure samples. A wheel may deepen an existing channel, but
// resting on a stationary contact must not excavate the whole depth over time.
class RutField {
  constructor(){
    this.cells=new Map();
    this.last=Array(4).fill(null);
    this.nextSweep=0;
  }
  cell(i,j,write){
    const tx=i>>6,ts=j>>6,key=tx*1048576+ts;
    let tile=this.cells.get(key);
    if(!tile && write){
      if(this.cells.size>=512)this.cells.delete(this.cells.keys().next().value);
      tile={x:tx*5.12+2.56,s:ts*5.12+2.56,data:new Uint8Array(4096)};
      this.cells.set(key,tile);
    }
    return tile?.data;
  }
  read(i,j){
    return this.cell(i,j,false)?.[((j&63)<<6)+(i&63)]||0;
  }
  depth(x,s){
    const u=x*12.5,v=s*12.5,i=Math.floor(u),j=Math.floor(v);
    return .001*He(He(this.read(i,j),this.read(i+1,j),u-i),
      He(this.read(i,j+1),this.read(i+1,j+1),u-i),v-j);
  }
  stamp(x,s,depth){
    const u=x*12.5,v=s*12.5,cx=Math.round(u),cy=Math.round(v);
    for(let i=cx-2;i<=cx+2;i++)for(let j=cy-2;j<=cy+2;j++){
      const d=(i-u)**2+(j-v)**2;
      if(d>3.6)continue;
      const data=this.cell(i,j,true),index=((j&63)<<6)+(i&63);
      data[index]=Math.max(data[index],Math.round(depth*1000*R((3.6-d)/2.4)));
    }
  }
  press(car,w,x,s,soft,slip){
    if(car.meters>=this.nextSweep){
      this.nextSweep=car.meters+24;
      for(const [key,t] of this.cells)
        if((t.x-x)**2+(t.s-s)**2>460*460)this.cells.delete(key);
    }
    const last=this.last[w],travel=last?Math.hypot(x-last.x,s-last.s):0;
    const existing=this.depth(x,s);
    const load=R(car.load[w]/4000,.45,1.3);
    const cut=.02+soft*(.018*load+.024*slip);
    const depth=Math.min(.07,Math.max(existing,cut)+soft*existing*(.10+.12*slip));
    if(!last || travel>.075 || (slip>.3 && car.clock-last.at>.12)){
      const n=last && travel<1 ? Math.max(1,Math.ceil(travel/.075)) : 1;
      for(let j=1;j<n;j++)this.stamp(He(last.x,x,j/n),He(last.s,s,j/n),depth);
      this.stamp(x,s,depth);
      const mark=this.last[w]??={};
      mark.x=x;mark.s=s;mark.at=car.clock;mark.depth=depth;
      return depth;
    }
    return last.depth;
  }
}
function wheelCompression(car,w,x,s,side,height,dt,axle,offset){
  const kind=wheelSurface(x,s,side,height);
  const wet=car.rutWet, slip=wheelShear(car,w,axle,offset);
  const pressure=car.contact[w];
  const soft=kind===ROAD_SOIL ? .36+.64*wet :
             kind===ROAD_GRAVEL ? R((wet-.16)/.84)*.84 : 0;
  let depth=0;
  if(soft>0 && pressure>.1 && !car.airborne){
    const field=car.ruts??=new RutField();
    depth=field.press(car,w,x,s,soft,slip)*pressure;
    car.mudDrag+=soft*pressure*(.25+.07*slip);
    car.splash+=soft*pressure*(Math.min(32,Math.hypot(car.u,car.v))*.00032+slip*.008);
  }else if(car.ruts)car.ruts.last[w]=null;
  car.sink[w]=kg(car.sink[w],depth,dt,depth>0?.038:.065);
  return car.sink[w];
}

// Procedural grooves, staggered shoulder blocks and a scuffed centre. The
// widthwise relief is mesh geometry. Fade fine detail before it aliases.
function tyreMaterial(){
  return new Fn({
    uniforms:{ambientPrint:{value:1},printWet:{value:0}},side:Vt,transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,
    vertexShader:`
      attribute vec4 stamp;
      varying vec4 tyre;
      varying float rangeFade;
      varying float grazing;
      void main(){
        tyre=stamp;
        vec4 mv=modelViewMatrix*vec4(position,1.);
        // World up in camera space also works for the rear and side cameras.
        float facing=abs(dot(viewMatrix[1].xyz,mv.xyz))*inversesqrt(max(.001,dot(mv.xyz,mv.xyz)));
        grazing=1.-smoothstep(.06,.68,facing);
        rangeFade=1.-smoothstep(180.,400.,-mv.z);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      uniform float ambientPrint,printWet;
      varying vec4 tyre;
      varying float rangeFade;
      varying float grazing;
      void main(){
        float x=tyre.x,y=tyre.y,a=abs(x);
        float snow=step(2.5,tyre.z);
        float road=step(.5,tyre.z)*(1.-step(1.5,tyre.z));
        float mud=step(1.5,tyre.z)*(1.-snow);
        float soft=1.-road;
        float detail=1.-smoothstep(.15,.83,fwidth(y)*8.);
        float hash=fract(52.982*fract(dot(floor(vec2(x*19.,y*65.)),vec2(.06711056,.00583715))));
        float grain=(hash-.5)*detail;
        float tread=abs(fract(y*8.6+.47*a+.17*step(0.,x))-.5);
        float bars=smoothstep(.058,.125,tread);
        float ribs=smoothstep(.026,.075,abs(a-.335));
        float blocks=mix(.75,bars*ribs,detail);
        // Keep the dry tread and snow. Damp earth crumbles in patches along
        // the wheel path, never in screen space or as a function of time.
        float damp=printWet*(1.-snow);
        float earth=damp*soft;
        float clods=sin(y*11.+x*3.)*.57+sin(y*27.3-x*4.6)*.43;
        clods*=1.-smoothstep(.04,.18,fwidth(y));
        float edge=a+grain*.115+earth*(.078*clods+.088*grain);
        float band=1.-smoothstep(.62,.80,edge);
        float ridge=smoothstep(.60,.78,edge)*(1.-smoothstep(.81,1.,edge))*soft;
        vec3 base=mix(vec3(.053,.030,.013),vec3(.018,.009,.004),mud);
        base=mix(base,vec3(.005,.005,.006),road);
        base=mix(base,vec3(.17,.234,.315),snow);
        float light=mix(.42,1.,ambientPrint);
        // No daylight floor on dark earth or asphalt. Local light, shadow
        // and surface texture remain visible through the translucent print.
        float daylight=smoothstep(.04,.75,ambientPrint);
        light*=mix(daylight,1.,snow);
        vec3 rim=mix(vec3(.17,.105,.052),vec3(.83,.91,1.),snow);
        rim*=mix(.53,1.22,step(0.,x))*(1.+grain*.61);
        vec3 tint=mix(base*(.76+grain*.27),rim,ridge);
        float rubber=mix(.94,.68+.32*blocks,detail);
        float alpha=(band*mix(.56+.44*blocks,rubber,road)+.57*ridge)*tyre.w;
        // Rain darkens packed dirt. Leave broken gaps over the raised lip
        // for the underlying terrain instead of painting a bright outline.
        float relief=smoothstep(.45,.71,edge)*(1.-smoothstep(.71,.96,edge));
        float glint=grazing*smoothstep(.26,.86,clods+grain*.42)*(1.-blocks*.68);
        vec3 pressed=vec3(.009,.006,.0035)*(.87+grain*.32+clods*.16);
        pressed+=vec3(.008,.010,.012)*glint*band;
        vec3 bank=vec3(.019,.013,.008)*(.78+clods*.33+grain*.32);
        vec3 wetInk=mix(mix(pressed,bank,relief),base*.58,road);
        float wetAlpha=(band*(.45+.45*blocks)+relief*(.23+.14*clods))*tyre.w;
        alpha=mix(alpha,wetAlpha,earth);
        vec3 color=mix(tint*light,wetInk*ambientPrint*daylight,damp);
        gl_FragColor=vec4(color,alpha*rangeFade*(1.+grain*.23));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}
const PRINT_BATCH=320, PRINT_WIDTH=[-1,-.8,-.56,.56,.8,1];
class TyrePage {
  constructor(root,mat){
    const n=PRINT_BATCH*12,geo=new ht(),indices=new Uint16Array(PRINT_BATCH*30);
    this.pos=new Zt(new Float32Array(n*3),3).setUsage(Ms);
    this.ink=new Zt(new Float32Array(n*4),4).setUsage(Ms);
    for(let i=0,k=0;i<PRINT_BATCH;i++)for(let j=0;j<5;j++){
      const a=i*12+j;
      indices.set([a,a+6,a+1,a+1,a+6,a+7],k);k+=6;
    }
    geo.setIndex(new Zt(indices,1));
    geo.setAttribute("position",this.pos);geo.setAttribute("stamp",this.ink);
    geo.boundingSphere=new $i();
    this.mesh=un(root,new Wt(geo,mat));this.mesh.name="Wheel imprints";
    this.mesh.renderOrder=1;this.mesh.matrixAutoUpdate=false;
  }
  start(p,origin){
    this.count=this.sent=0;this.x=p.x;this.s=p.s;
    const sphere=this.mesh.geometry.boundingSphere;
    sphere.center.set(p.x,p.h,-p.s);sphere.radius=1;
    this.mesh.visible=true;this.shift(origin);
  }
  shift(origin){
    this.mesh.position.z=origin;
    this.mesh.updateMatrix();this.mesh.updateMatrixWorld(true);
  }
  add(a,b,kind){
    const first=this.count*12;
    this.count++;
    const sphere=this.mesh.geometry.boundingSphere;
    for(let row=0;row<2;row++){
      const p=row?b:a;
      sphere.radius=Math.max(sphere.radius,Math.hypot(p.x-this.x,p.s-this.s,p.h-sphere.center.y)+.4);
      for(let i=0;i<6;i++){
        const at=first+row*6+i,u=PRINT_WIDTH[i],lip=i===1||i===4;
        this.pos.setXYZ(at,p.x+p.dx*u,p.h+p.slope*u+(lip?p.rise:0),-p.s-p.ds*u);
        this.ink.setXYZW(at,u,p.path,kind,p.opacity);
      }
    }
  }
  sync(){
    if(this.sent===this.count)return;
    for(const attr of [this.pos,this.ink]){
      // An off-screen page can miss many frames before WebGL uploads it.
      // Merge pending contiguous writes instead of queuing per-wheel updates.
      const offset=this.sent*12*attr.itemSize;
      const from=Math.min(offset,attr.updateRanges[0]?.start??offset);
      attr.clearUpdateRanges();
      attr.addUpdateRange(from,this.count*12*attr.itemSize-from);
      attr.needsUpdate=true;
    }
    this.mesh.geometry.setDrawRange(0,this.count*30);
    this.sent=this.count;
  }
}
class TyrePrints {
  constructor(root){
    this.root=root;this.material=tyreMaterial();
    this.pages=[];this.pool=[];this.last=[null,null,null,null];
    this.samples=Array.from({length:4},()=>({}));
  }
  clear(){
    for(const page of this.pages){page.mesh.visible=false;this.pool.push(page)}
    this.pages.length=0;this.last.fill(null);
  }
  push(a,b){
    let page=this.pages.at(-1);
    if(!page || page.count===PRINT_BATCH || (page.x-b.x)**2+(page.s-b.s)**2>38*38){
      if(this.pages.length>=72){
        // Saturation guard for extended donuts. Prefer distant pages.
        let far=0,best=-1;
        for(let i=0;i<this.pages.length;i++){
          const other=this.pages[i],d=(other.x-b.x)**2+(other.s-b.s)**2;
          if(d>best){best=d;far=i}
        }
        page=this.pages.splice(far,1)[0];
      }else page=this.pool.pop()||new TyrePage(this.root,this.material);
      page.start(a,this.origin);this.pages.push(page);
    }
    page.add(a,b,b.kind);
  }
  update(car,origin,wet,light){
    if(this.car!==car){this.clear();this.car=car}
    if(this.reset!==car.resetId || this.clock>car.clock)this.last.fill(null);
    this.reset=car.resetId;this.clock=car.clock;
    this.material.uniforms.ambientPrint.value=R(light);
    // Even drizzle darkens the loose rim. Use the same continuous wetness
    // as the road, including its drying interval after rain.
    this.material.uniforms.printWet.value=1-(1-R(wet*1.6))**4;
    const moved=this.origin!==origin;
    this.origin=origin;
    for(let i=this.pages.length-1;i>=0;i--){
      const page=this.pages[i];
      if((page.x-car.x)**2+(page.s-car.s)**2>470*470){
        page.mesh.visible=false;this.pages.splice(i,1);this.pool.push(page);
      }else if(moved)page.shift(origin);
    }
    if(car.airborne || car.overturned || Math.abs(car.rollAngle)>.25 || car.lift>.12){
      this.last.fill(null);return;
    }
    const cs=Math.cos(car.yaw),sn=Math.sin(car.yaw),subaru=usingR3();
    for(let w=0;w<4;w++){
      if(car.contact?.[w]<.1){this.last[w]=null;continue}
      const front=w<2,side=w%2?1:-1;
      const axle=car.x5?(front?1.435:-1.435):subaru?(front?In.front:In.rear):car.chaser?(front?1.365:-1.365):(front?lw:fw);
      const offset=side*(car.x5?.765:subaru?(front?In.frontTrack:In.rearTrack):car.chaser?(front?.755:.771):Cg);
      const x=car.x+sn*axle+cs*offset,s=car.s+cs*axle-sn*offset;
      let a=this.last[w];
      const distance=a?Math.hypot(x-a.x,s-a.s):0;
      if(a && distance<.28)continue;
      if(distance>9)a=null;
      const lateral=x-we(s),ground=vt(s,lateral),type=wheelSurface(x,s,lateral,ground);
      const shear=wheelShear(car,w,axle,offset),depth=car.sink?.[w]||0;
      const kind=type===ROAD_GRAVEL && depth>.012?ROAD_SOIL:type;
      const braking=R(((car.brake||0)-.59)*2.3)*R(Math.abs(car.u)/7);
      const amount=kind===ROAD_TAR ? R(shear*.83+braking*.29+R((wet-.5)*2)*.13) :
        kind===ROAD_SNOW ? .44+.26*shear :
        kind===ROAD_SOIL ? .42+depth*3.4+.16*shear : .23+shear*.32;
      const alpha=amount*(car.contact?.[w]??1);
      const radius=(car.x5?.157:subaru?.157:.148)*(1+.18*shear);
      const n=a?Math.max(1,Math.ceil(distance/.46)):1;
      const from=a||{x,s,path:0,opacity:alpha};
      const sign=car.u<0?-1:1;
      const span=a?distance:0;
      const tx=a?(s-a.s)*sign/distance:cs,ts=a?(a.x-x)*sign/distance:-sn;
      const turn=car.yaw+(front?car.frontAngles[w]:0);
      // Align tread with rolling wheels and blend toward the path on slides.
      const k=R(shear*1.35);
      const dx=He(Math.cos(turn),tx,k)*radius,ds=He(-Math.sin(turn),ts,k)*radius;
      let prev=a;
      for(let j=1;j<=n;j++){
        const mix=j/n,px=He(from.x,x,mix),ps=He(from.s,s,mix);
        const point=j===n?this.samples[w]:{};
        const h=j===n?ground:vt(ps,px-we(ps));
        const hi=vt(ps+ds,px+dx-we(ps+ds)),lo=vt(ps-ds,px-dx-we(ps-ds));
        point.x=px;point.s=ps;point.h=h+.022;point.slope=R((hi-lo)*.5,-.145,.145);
        point.dx=dx;point.ds=ds;point.path=from.path+span*sign*mix;
        point.rise=kind===ROAD_SNOW?.014:kind===ROAD_SOIL?.008+depth*.32:kind===ROAD_GRAVEL?.004:0;
        point.kind=kind;point.opacity=He(from.opacity,alpha,mix);
        if(prev && (prev.opacity>.015||point.opacity>.015) && Math.abs(h+.022-prev.h)<1.3)
          this.push(prev,point);
        prev=point;
      }
      this.samples[w]=this.last[w]||{};
      this.last[w]=prev;
    }
    for(const page of this.pages)page.sync();
  }
}

// World to body space keeps spatter attached to each model even when the
// source GLB has a different up axis, scale or origin.
const paintContact={value:new Float32Array(4)};
const paintWear={value:new Float32Array(7)};
const tyreSoilAmount={value:0},tyreBodyFrame={value:new at()},tyreEarth=new Le(0x705038);
function splashPaint(material){
  const key=material.customProgramCacheKey(),prior=material.onBeforeCompile;
  material.customProgramCacheKey=()=>key+"-wheel-spray";
  material.onBeforeCompile=function(shader,renderer){
    prior.call(this,shader,renderer);
    shader.uniforms.paintContact=paintContact;
    shader.uniforms.paintWear=paintWear;
    shader.uniforms.tyreSoilAmount=tyreSoilAmount;
    shader.uniforms.tyreBodyFrame=tyreBodyFrame;
    shader.vertexShader="uniform mat4 tyreBodyFrame; varying vec3 mudPanel;\n"+shader.vertexShader
      .replace("#include <project_vertex>",`#include <project_vertex>
      mudPanel=(tyreBodyFrame*modelMatrix*vec4(transformed,1.)).xyz;`);
    shader.fragmentShader="uniform float paintContact[4]; uniform float paintWear[7]; uniform float tyreSoilAmount; varying vec3 mudPanel;\n"+shader.fragmentShader
      .replace("#include <metalnessmap_fragment>",`#include <metalnessmap_fragment>
      float pressDepth=0.;
      if(paintWear[0]+paintWear[1]+paintWear[2]+paintWear[3]+paintWear[4]+paintWear[5]+paintWear[6]>.001){
        float flank=smoothstep(-.4,.4,mudPanel.x);
        float endPlate=smoothstep(.86,1.52,abs(mudPanel.z));
        float rearPlate=step(0.,mudPanel.z);
        float hit=mix(mix(paintWear[0],paintWear[1],flank),mix(paintWear[2],paintWear[3],flank),rearPlate);
        hit=mix(mix(paintWear[4],paintWear[5],flank),hit,endPlate);
        float dx=mudPanel.x-mix(paintContact[0],paintContact[1],rearPlate);
        float dz=mudPanel.z-mix(paintContact[2],paintContact[3],flank);
        float across=mix(dz,dx,endPlate);
        float height=mudPanel.y-.566;
        float bonnet=endPlate*smoothstep(.62,.85,mudPanel.y);
        float trace=mix(height,abs(mudPanel.z)-1.527,bonnet);
        float windowEdge=1.-smoothstep(.85,1.09,mudPanel.y);
        float weight=hit*windowEdge*(1.-smoothstep(.12,.77,abs(across)));
        // Asymmetric pinch lines change the reflected environment, not the paint colour.
        float ridge=abs(trace-.168*across+.091*abs(across)-.024);
        float valley=abs(trace+.23*across+.079);
        float pinched=max(0.,1.-ridge*15.)-.48*max(0.,1.-valley*23.);
        pressDepth=weight*(pinched*.012-.024*(1.-smoothstep(0.,.26,abs(trace))));
        float edge=min(abs(trace-.016+.046*across),abs(trace+.023+.018*across));
        float fleck=fract(52.982*fract(dot(floor(vec2(across*165.,trace*750.)),vec2(.0671,.00584))));
        float scrape=(1.-smoothstep(.00045,.0023,edge))*smoothstep(.24,.91,weight)*smoothstep(.21,.82,fleck);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.21,.205,.19),scrape*.54);
        roughnessFactor=mix(roughnessFactor,.64,scrape);
      }
      if(tyreSoilAmount>.001){
        vec2 face=vec2(mudPanel.z+mudPanel.x*.79,mudPanel.y);
        float arch=1.-smoothstep(.2,1.1,abs(abs(mudPanel.z)-1.37));
        vec2 tile=face*vec2(54.,92.);
        vec2 cell=floor(tile);
        float grit=fract(52.982*fract(dot(cell,vec2(.0671,.00584))));
        float dotMask=1.-smoothstep(.13,.41,length(fract(tile)-.5));
        float low=1.-smoothstep(.13,.46+.33*arch+.16*grit,mudPanel.y);
        float flecks=dotMask*smoothstep(.62,.95,grit);
        float dirt=tyreSoilAmount*clamp(low*(.38+.42*grit)+
          flecks*(1.-smoothstep(.4,.96,mudPanel.y)),0.,1.);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.118,.071,.032)*(.64+.6*grit),dirt);
        roughnessFactor=mix(roughnessFactor,.81,dirt);
        metalnessFactor*=1.-dirt;
      }`).replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
      vec3 pxDamage=dFdx(-vViewPosition),pyDamage=dFdy(-vViewPosition);
      vec3 axDamage=cross(pyDamage,normal),ayDamage=cross(normal,pxDamage);
      float denDamage=dot(axDamage,pxDamage);
      vec3 dentGradient=axDamage*dFdx(pressDepth)+ayDamage*dFdy(pressDepth);
      if(abs(denDamage)>1.e-10)normal=normalize(normal-sign(denDamage)*dentGradient/max(abs(denDamage),1.e-10));
      `);
  };
}
