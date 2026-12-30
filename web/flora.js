  // Roadside meadow. All clumps share one indexed mesh, with a second
  // index buffer for distant / low quality batches. Bases stay fixed in wind.
  function meadowBlade(){
    const pos=[],rgb=[],norm=[],ix=[],far=[],rng=ct(360218);
    for(let b=0;b<8;b++){
      const a=2.39996*b+rng()*.52,cs=Math.cos(a),sn=Math.sin(a);
      const radius=.03+rng()*.38, lean=.24+rng()*.46, h=.53+rng()*.6;
      const x=radius*cs,z=radius*sn,width=.016+rng()*.017,light=.48+rng()*.27;
      const base=pos.length/3, bronzed=b===1||b===6;
      function vertex(y,w,d,tone){
        pos.push(x+cs*d-sn*w,h*y,z+sn*d+cs*w);
        norm.push(cs*.46,.88,sn*.46);
        rgb.push(light*tone*(bronzed?1.52:1),light*tone,light*tone*(bronzed?.66:.87));
      }
      vertex(-.055,-width,0,.24);vertex(-.055,width,0,.28);
      vertex(.56,-width*.59,lean*.22,.83);vertex(.56,width*.59,lean*.22,1.08);
      vertex(1,0,lean,1.48);
      ix.push(base,base+1,base+2,base+1,base+3,base+2,base+2,base+3,base+4);
      if(b<4)far.push(base,base+1,base+4);
    }
    const geo=new ht();
    geo.setAttribute("position",new Ye(pos,3));
    geo.setAttribute("color",new Ye(rgb,3));
    geo.setAttribute("normal",new Ye(norm,3));
    geo.setIndex(ix); Y5(geo,far);
    return geo;
  }
  function meadowMaterial(world){
    const material=new ys({side:Vt,vertexColors:true});
    material.customProgramCacheKey=()=>'drive-meadow-v2';
    material.onBeforeCompile=shader=>{
      shader.uniforms.meadowWind=world.wind;
      shader.uniforms.meadowLight=world.light;
      shader.vertexShader='uniform float meadowWind; varying float bladeTip;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>',`#include <begin_vertex>
        bladeTip=max(position.y,0.);
        #ifdef USE_INSTANCING
          vec3 rootPos=instanceMatrix[3].xyz;
          float gust=sin(dot(rootPos.xz,vec2(.89,.523599))+meadowWind*1.86);
          float drift=sin(rootPos.z*1.309+rootPos.x*2.7-meadowWind*3.1);
          transformed.xz+=vec2(.127*gust+.052*drift,.078*drift)*bladeTip*bladeTip;
        #endif`);
      shader.fragmentShader='uniform float meadowLight; varying float bladeTip;\n'+shader.fragmentShader
        .replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
          if(!gl_FrontFacing)normal=-normal;`)
        .replace('#include <opaque_fragment>',`
          outgoingLight += diffuseColor.rgb*vec3(.21,.17,.09)*meadowLight*bladeTip;
          #include <opaque_fragment>`);
    };
    return material;
  }
  // Separate seed stream so adding vegetation cannot change track layout or hits.
  function edgeMeadow(tile,seed,density,put,blocked,instances,stones,winter){
    const rand=ct(86421+seed+tile*9311),sideColors=winter?
      [0x827c6b,0x998e77,0x776b54]:
      [0x77793c,0x96914d,0x7d8038,0x9b8240,0x656835,0x626e3c];
    const count=Math.floor((winter?95:830)*density);
    for(let k=0;k<count;k++){
      const side=k%2?-1:1,dist=tile*48+rand()*48;
      const band=jt(dist*.16+side*7,876),offset=(winter?.36:.02)+rand()**1.68*(winter?6.6:3.85);
      const x=side*(Mt+offset+.17*band);
      if(blocked(x)||Es(dist,x)<Mt-.05||Math.abs(x)<Mt-.11)continue;
      const height=(.165+.31*rand())*R(.68+.39*band+offset*.22,.48,1.27);
      const tint=new Le(sideColors[Math.floor(rand()*sideColors.length)]).multiplyScalar(.45+.43*rand());
      const size=.41+rand()*.46;
      instances.push([put(dist,x,-.046,rand()*6.28,size,winter?height*.81:height,size),tint]);
      if(!winter&&offset<1.6&&rand()<.36){
        const rad=.026+rand()**2*.087;
        stones.push([put(dist,side*(Mt-.13+rand()*.48),-.003,rand()*6,rad,rad*.48,rad*.71),new Le(rand()>.54?0x958779:0x665c4b)]);
      }
    }
  }
  // Soften the billboard look by weighting normals out from the crown
  // and shaping each branch-tip fan independently. UVs remain unchanged.
  function crownVolume(tree,bark,kind){
    for(const child of tree.children){
      if(child.material===bark)continue;
      const g=child.geometry,p=g.attributes.position,n=g.attributes.normal;
      const dir=W(),rng=ct(4482+kind);
      for(let j=0;j<p.count;j+=6){
        const bend=.045+rng()*.195;
        for(let v=j;v<j+6;v++){
          const x=p.getX(v),y=p.getY(v),z=p.getZ(v);
          const edge=g.attributes.uv.getY(v);
          p.setY(v,y-bend*edge*(kind===2?1.9:1));
          dir.set(x,.7+(y-4)*.35,z).normalize();
          dir.x+=n.getX(v)*.36;dir.z+=n.getZ(v)*.36;
          dir.normalize();n.setXYZ(v,dir.x,dir.y,dir.z);
        }
      }
      g.computeBoundingSphere();
    }
    return tree;
  }
  function needleShade(mat,world){
    mat.customProgramCacheKey=()=>'drive-fir-frost';
    mat.onBeforeCompile=s=>{
      s.uniforms.snowWind=world.wind;
      s.vertexShader='uniform float snowWind; varying vec2 frost;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        frost=vec2(uv.y,clamp(position.y*.078,0.,1.));
        transformed.x+=.049*frost.x*frost.y*sin(snowWind*1.35+position.y*1.8+position.x);`);
      s.fragmentShader='varying vec2 frost;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
        float powder=smoothstep(.22,.72,diffuseColor.g+frost.x*.16);
        outgoingLight*=mix(vec3(.48,.66,.63),vec3(1.09,1.12,1.14),powder)*(.77+.36*frost.y);
        #include <opaque_fragment>`);
    };
    return mat;
  }
  function scree(){
    const geo=new La(1,1),p=geo.attributes.position;
    for(let k=0;k<p.count;k++){
      const x=p.getX(k),y=p.getY(k),z=p.getZ(k);
      const size=.89+.16*Math.sin(5*x+3*y-1.6*z)+.08*Math.sin(z*12-7*y);
      p.setXYZ(k,x*size,Math.sign(y)*Math.pow(Math.abs(y),.78)*size,z*size);
    }
    geo.computeVertexNormals();
    return geo;
  }
  function woodlandLeaves(original,world,kind){
    const leaves=original.clone();
    leaves.customProgramCacheKey=()=>'drive-crown-'+kind;
    leaves.alphaTest=kind===2?.37:.405;
    leaves.onBeforeCompile=shader=>{
      shader.uniforms.windTime=world.wind;
      shader.uniforms.leafSun=world.light;
      shader.vertexShader='varying vec3 crownData;uniform float windTime;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>',`#include <begin_vertex>
        float treePhase=position.y*.75;
        #ifdef USE_INSTANCING
          treePhase+=dot(instanceMatrix[3].xz,vec2(1.33,.392699));
        #endif
        float sway=sin(windTime*1.72+treePhase)+.4*sin(windTime*3.1+position.z);
        float top=smoothstep(.15,1.,position.y/13.);
        float edge=clamp(length(position.xz)*.34,0.,1.);
        transformed.x+=.052*top*sway+.046*uv.y*sin(position.x*1.7+treePhase+2.35*windTime);
        crownData=vec3(top,edge,.5+.5*sin(treePhase*3.22+position.x*2.7));`);
      shader.fragmentShader='varying vec3 crownData;uniform float leafSun;\n'+shader.fragmentShader
        .replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
           if(!gl_FrontFacing)normal=-normal;`)
        .replace('#include <color_fragment>',`#include <color_fragment>
          float leafLum=dot(diffuseColor.rgb,vec3(.23,.66,.11));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(leafLum),.16);
          diffuseColor.rgb*=mix(vec3(.76,.87,.79),vec3(1.16,1.08,.87),crownData.z);`)
        .replace('#include <opaque_fragment>',`
          float opening=.42*crownData.x+.38*crownData.y+.20*vMapUv.y;
          outgoingLight*=.45+.73*opening;
          outgoingLight+=diffuseColor.rgb*leafSun*(.085+.26*opening)*vec3(1.,.89,.59);
          #include <opaque_fragment>`);
    };
    return leaves;
  }
  function landscapeRange(p){
    return Bt||p.perf===2?p.view:p.view+ (p.perf===6?72:p.perf===5?72:p.perf===4?48:p.view>=144?24:0);
  }
  // Understory between the individual blades. Three different plant
  // silhouettes share a procedurally painted atlas, including dry seed spikes.
  function wildBanks(world){
    const random=ct(31758);
    const atlas=je(768,256,ctx=>{
      for(let type=0;type<3;type++){
        ctx.save();ctx.translate(type*256,0);
        const hue=[78,59,90][type];
        for(let i=0;i<196;i++){
          const base=36+184*random(),h=(type===2?113:149)*(.24+.78*random())*(1-Math.abs(base-128)/285);
          const lean=(base-128)*.31+random()*54-27;
          const stalk=i%17===0;
          const x=R(base+lean,3,253),y=254-h*(stalk?1.38:1);
          const cx=base+lean*.19,cy=251-h*.65;
          const light=22+random()*24;
          const col=ctx.createLinearGradient(base,256,x,y);
          col.addColorStop(0,'#1c2010');
          col.addColorStop(.6,'hsl('+(hue-5+random()*10)+',32%,'+light+'%)');
          col.addColorStop(1,'hsl('+(hue-11)+',42%,'+(light+11)+'%)');
          ctx.fillStyle=col;
          const w=stalk?1.4:type===2?3+random()*5:1.6+random()*2;
          ctx.beginPath();ctx.moveTo(base-w*.5,256);
          ctx.quadraticCurveTo(cx-w,cy,x,y);ctx.quadraticCurveTo(cx+w,cy,base+w*.5,256);ctx.fill();
          if(stalk){
            ctx.fillStyle=type===1?'#c29852':'#b0a974';
            for(let f=0;f<7;f++){
              ctx.beginPath();ctx.ellipse(x+(f%2?1:-1)*1.3,y-2.45*f,1.3,3.8,(f%2?1:-1)*.44,0,6.284);ctx.fill();
            }
          }
        }
        wildflowers(ctx,random,type);ctx.restore();
      }
    });
    atlas.anisotropy=2;
    const material=new ys({map:atlas,alphaTest:.385,side:Vt});
    material.customProgramCacheKey=()=>'drive-wild-banks';
    material.onBeforeCompile=s=>{
      s.uniforms.gusts=world.wind;
      s.vertexShader='uniform float gusts;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 roots=instanceMatrix[3].xyz;
          vMapUv.x=(.01+.98*uv.x+floor(fract(roots.z*3.1+roots.x*5.2)*3.))/3.;
          transformed.x+=.069*uv.y*sin(gusts*1.72+roots.z*.7854+roots.x*1.1);
        #endif`);
      s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',`
        #include <normal_fragment_begin>
        if(!gl_FrontFacing)normal=-normal;`);
    };
    const geo=new ln(1,1);
    geo.translate(0,.5,0);
    for(let i=0;i<4;i++)geo.attributes.normal.setXYZ(i,0,.98,.2);
    return {geo,material};
  }
  function scatterBanks(world,group,tile,seed,put,blocked,density){
    const instances=[],rand=ct(113771+seed+tile*9627);
    for(let j=0;j<Math.ceil((world.lighter?440:world.extreme?1590:1130)*density);j++){
      const side=j%2?1:-1,s=tile*48+48*rand();
      const p=jt(.135*s+side*7,876);
      const margin=.28+rand()**1.25*7.7,x=side*(Mt+margin);
      if(blocked(x)||Es(s,x)<Mt+.17)continue;
      const size=(1.03+.74*rand())*R(.91+.25*p,.6,1.25);
      const y=size*R(margin*.71,.5,1)*(.51+.37*rand());
      const tint=new Le(0xf4f3df).multiplyScalar(.48+.24*rand());
      const yaw=rand()*Math.PI;
      for(let k=0;k<2;k++)
        instances.push([put(s,x,-.085,yaw+k*1.58,size,y,1,.08,.15*rand()),tint]);
    }
    const bank=ui(group,world.banks.geo,world.banks.material,instances,false);
    if(bank)bank.layers.set(1);
  }
  // Flower and seed-head clusters on the dry grass atlas; built once at startup.
  function wildflowers(ctx,rng,type){
    if(type===2)return;
    const heads=type===1?10:4;
    for(let i=0;i<heads;i++){
      const x=31+188*rng(),y=24+rng()*95;
      ctx.strokeStyle='#80823d';ctx.lineWidth=1.65;
      ctx.beginPath();ctx.moveTo(x-25+rng()*50,256);ctx.quadraticCurveTo(x-9,y+49,x,y);ctx.stroke();
      const florets=type===1?5:12;
      for(let j=0;j<florets;j++){
        const angle=j*2.4,r=Math.sqrt(j)*(type===1?1.67:2.56);
        ctx.fillStyle=type===1?(j%2?'#e7b32c':'#f2cd3a'):(j%2?'#f7efd4':'#ccc7a7');
        ctx.beginPath();ctx.ellipse(x+r*Math.sin(angle),y+.63*r*Math.cos(angle),type===1?3:2,2,angle,0,6.284);ctx.fill();
      }
    }
  }
