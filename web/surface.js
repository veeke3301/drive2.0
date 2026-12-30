// One linear, wrap-safe texture shared by all road and ground materials.
// R = moisture field, G = crushed rock relief, B = tar seams, A = fine grain.
let terrainPack;
function terrainDetailTexture(){
  if(terrainPack)return terrainPack;
  const n=512, pixels=new Uint8Array(n*n*4), rand=ct(742781);
  const at=(x,y)=>4*((x&511)+512*(y&511));
  for(let k=0;k<pixels.length;k+=4){
    pixels[k]=128;
    pixels[k+1]=106+rand()*39;
    pixels[k+3]=255*rand();
  }
  for(const [size,strength] of [[4,72],[8,44],[16,34],[32,19],[64,14],[128,10]]){
    const grid=Float32Array.from({length:size*size},()=>strength*(rand()*2-1));
    for(let y=0;y<n;y++){
      const v=y*size/n,row=v|0,a=row*size,b=((row+1)%size)*size;
      const t=(v-row)**2*(3-2*(v-row));
      for(let x=0;x<n;x++){
        const u=x*size/n,j=u|0,h=(j+1)%size,l=(u-j)**2*(3-2*(u-j)),k=at(x,y);
        pixels[k]=R(Math.round(pixels[k]+He(He(grid[a+j],grid[a+h],l),He(grid[b+j],grid[b+h],l),t)),0,255);
      }
    }
  }
  for(let i=0;i<9600;i++){
    const x=rand()*n|0,y=rand()*n|0,r=1.1+3.4*rand()**3,wide=1+rand(),tone=rand()*97;
    for(let h=-5;h<=5;h++)for(let j=-5;j<=5;j++){
      const q=(j*j+wide*h*h)/(r*r);
      if(q>1)continue;
      pixels[at(x+j,y+h)+1]=R(Math.round(q>.72?62+tone*.28:130+tone-(j+h)*16/r),0,255);
    }
  }
  function seam(x,y,angle,len,branch){
    let drift=angle;
    for(let j=0;j<len;j++){
      if(j%8===0)drift=angle+rand()*1.7-.85;
      x+=Math.cos(drift)+rand()*.65-.325;
      y+=Math.sin(drift)+rand()*.65-.325;
      const width=(branch?1.12:2.1)*Math.min(1,(len-j)*.06);
      for(let h=-2;h<=2;h++)for(let k=-2;k<=2;k++){
        const px=Math.round(x)+h,py=Math.round(y)+k,index=at(px,py)+2;
        const alpha=R(width-Math.hypot(x-px,y-py));
        pixels[index]=Math.max(pixels[index],alpha*248);
      }
      if(!branch&&rand()<.025)seam(x,y,drift+(rand()<.5?-1:1),22+rand()*62,true);
    }
  }
  for(let k=0;k<8;k++)seam(rand()*n,rand()*n,rand()*6.28,78+rand()*159,false);
  terrainPack=Fx(pixels,n);
  terrainPack.anisotropy=2;
  terrainPack.name="Road aggregate, soil and sealant";
  return terrainPack;
}
function enhanceSurface(material,kind){
  const packed=terrainDetailTexture();
  const prior=material.onBeforeCompile,key=material.customProgramCacheKey();
  const asphalt=kind==="asphalt",street=kind==="street",snow=kind==="snow",dirt=kind==="dirt",hill=kind==="mountain";
  material.customProgramCacheKey=()=>key+"-geology-"+kind;
  material.onBeforeCompile=function(shader,renderer){
    prior.call(this,shader,renderer);
    shader.uniforms.aggregatePack={value:packed};
    // Keep the masks in metres along the route, independent of the moving origin.
    const common=`
    vec2 soilUV=${street?'local':hill?'vMapUv*7.':'station'};
    vec4 strata=texture2D(aggregatePack,soilUV*vec2(.071,.058));
    vec4 chips=texture2D(aggregatePack,mat2(.31,-.17,.17,.31)*soilUV);
    vec4 soilField=texture2D(aggregatePack,soilUV*vec2(.106,.022));
    float speck=chips.g-.5;
    float earthNoise=(strata.r-.5)*.8+(soilField.r-.5)*.85;
    float dirtHeight=.0;
    float surfaceWet=1.-smoothstep(.29,.83,roughness);
    `;
    const shoulder=`
      // Bridge the road / bank mesh seam with continuous soil.
      float edgeDist=abs(soilUV.x)+earthNoise*.83+.42*speck+.18*(chips.r-.5);
      float shoulder=smoothstep(${asphalt?'mix(4.12,3.15,specialRoad)':dirt?'3.38':'3.68'},4.52,edgeDist);
      float roots=smoothstep(4.31,5.46,edgeDist+earthNoise*1.83);
      float mineral=clamp(.85+.91*earthNoise+speck*1.4+(strata.g-.5)*.58,.29,1.98);
      vec3 dust=vec3(.105,.078,.049)*mineral;
      dust=mix(dust,vec3(.139,.128,.097)*mineral,smoothstep(.54,.91,chips.g));
      dust*=1.-.44*surfaceWet;
      vec3 humus=mix(vec3(.048,.038,.023),vec3(.100,.112,.040),smoothstep(-.19,.25,earthNoise));
      humus*=mineral*(.68+strata.g*.54);
      vec3 vergeBase=mix(dust,humus,roots);
      vergeBase=mix(vergeBase,diffuseColor.rgb*(.96+speck+.79*earthNoise),roots*.52);
      diffuseColor.rgb=mix(diffuseColor.rgb,vergeBase,shoulder);
      dirtHeight=mix(dirtHeight,speck*.009+(strata.g-.5)*.018,shoulder);
      roughnessFactor=mix(roughnessFactor,.88-.27*surfaceWet,shoulder);
    `;
    const detail=asphalt||street?`
      float joint=strata.b*smoothstep(.18,.63,soilField.r);
      float binder=smoothstep(.48,.69,soilField.r+strata.r*.16);
      float tarDark=.86+.28*earthNoise+.32*speck+.37*(strata.a-.5)-.16*binder;
      float coat=${asphalt?'paint':'0.'};
      diffuseColor.rgb*=mix(vec3(.92,.966,1.01)*tarDark*(1.-joint*.65),vec3(.94+.26*speck),coat);
      float wetTrack=surfaceWet*(1.-coat)*smoothstep(.26,.64,strata.r+.3*earthNoise);
      diffuseColor.rgb*=1.-.35*wetTrack;
      roughnessFactor-=.06*binder+.14*joint+.18*wetTrack;
      dirtHeight=.0018*speck-.005*joint+.0014*(strata.a-.5);
      ${street?'':shoulder}
    `:dirt?`
      float rutDistance=abs(abs(soilUV.x+.19*(soilField.r-.5)+.06*(strata.r-.5))-.83);
      float rut=(1.-smoothstep(.09,.36,rutDistance))*(.71+.28*strata.r);
      float lip=1.-smoothstep(.0,.13,abs(rutDistance-.36));
      float gravelLuma=clamp(.98+.71*earthNoise+speck*.84+(strata.g-.5)*.68,.37,1.7);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.154,.104,.062),.22)*gravelLuma;
      diffuseColor.rgb*=1.-.44*rut+.19*lip-.24*surfaceWet;
      roughnessFactor-=rut*(.12+surfaceWet*.14);
      dirtHeight=(strata.g-.5)*.013+speck*.006-.021*rut+.011*lip;
      ${shoulder}
    `:snow?`
      float laneShift=.15*sin(.124*soilUV.y)+.085*sin(.37*soilUV.y);
      float laneDist=min(abs(abs(soilUV.x-laneShift)-.76),abs(abs(soilUV.x+laneShift)-2.91));
      float iceTrail=1.-smoothstep(.07,.22,laneDist+.04*speck);
      float flakeRim=1.-smoothstep(.01,.12,abs(laneDist-.24));
      float glaze=smoothstep(.29,.74,soilField.r+.46*strata.r);
      diffuseColor.rgb*=vec3(.96,.982,1.)*(1.+.21*earthNoise+.13*speck+.14*flakeRim-.23*iceTrail*glaze);
      roughnessFactor=mix(roughnessFactor,.19+.087*chips.r,iceTrail*glaze);
      dirtHeight=.004*speck+.014*flakeRim-.019*iceTrail;
    `:hill?`
      float moss=(1.-stoneMask)*(1.-frost)*smoothstep(.24,.69,soilField.r+.43*earthNoise);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.079,.095,.044),.39*moss);
      diffuseColor.rgb*=1.+(.68*earthNoise+.69*speck)*(1.-frost*.84);
      dirtHeight=.011*speck+.038*(strata.g-.5);
    `:shoulder;
    shader.fragmentShader='uniform sampler2D aggregatePack;\n'+shader.fragmentShader
      .replace('#include <metalnessmap_fragment>',common+detail+`
      roughnessFactor=clamp(roughnessFactor,.155,1.);
      #include <metalnessmap_fragment>`)
      .replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 reliefX=dFdx(-vViewPosition),reliefY=dFdy(-vViewPosition);
      vec3 reliefU=cross(reliefY,normal), reliefV=cross(normal,reliefX);
      float area=dot(reliefX,reliefU);
      vec3 slope=reliefU*dFdx(dirtHeight)+reliefV*dFdy(dirtHeight);
      normal=normalize(normal-slope*sign(area)/max(abs(area),.000025));
      `);
  };
}
