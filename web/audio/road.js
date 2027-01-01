// Use the same road classification, hub velocities and wheel loads as the
// contact and track code. Do not feed any audio state back to the chassis.
class RoadAudio{
  constructor(mix){
    this.mix=mix;
    this.spring=[0,0,0,0];this.hole=[0,0,0,0];
    this.at=[0,0,0,0];this.axles=[];
    const c=mix.a;
    const rubber=mix.surfaceBank;
    for(let k=0;k<2;k++){
      const emitter=mix.spatial.emitter('rubber',0,k?-1.35:1.28,.18);
      const pan=c.createStereoPanner();
      const l=oo(c,pan),filter=Yl(c,l,4200);
      pan.connect(emitter);
      const src=x_(c,filter,monoClip(c,k?rubber.rear:rubber.front));src.loop=true;src.start();
      this.axles.push({src,filter,l,pan});
    }
    const mud=oo(c,mix.channels.road);
    this.mud=mud;
    const g=Yl(c,mud,380,'bandpass',1.7);
    this.water=x_(c,g,mix.noise);this.water.loop=true;this.water.start(0,1.31);
    this.inAir=false;
  }
  update(car,p,scene,t,walk,reset){
    const sn=Math.sin(car.yaw),cs=Math.cos(car.yaw),mix=this.mix;
    const speed=scene.speed,press=car.x5?5290:3680;
    let tar=0,loose=0,snow=0,mud=0,gravel=0,scrub=0,left=0,right=0,weight=0;
    if(reset){
      this.at.fill(t);this.inAir=false;this.drop=0;this.nextSplash=t;this.hitAt=t;
    }
    const mass=car.x5?1.13:1;
    if(!walk&&this.inAir&&!car.airborne){
      const size=R(.3+this.drop*.17+.34*car.shock);
      mix.play("thump",size*.72*mass,.68,0,.03,"susp");
      mix.play("bump",size*.54,.91,.045,-.21,"susp");
      mix.play("creak",size*.35,.87,.115,.26,"susp");
      this.at.fill(t+.17);
    }
    this.inAir=!!car.airborne;
    this.drop=this.inAir?Math.max(this.drop||0,-(car.heave||0)):0;
    for(let w=0;w<4;w++){
      const a=w>>1,side=w%2?1:-1;
      const chassis=rbFleet[car.x5?3:car.chaser?1:car.volvex||he?2:0];
      const axle=a?chassis.rear:chassis.front,offset=.76*side;
      const x=car.x+sn*axle+cs*offset,s=car.s+cs*axle-sn*offset;
      const lateral=x-we(s);
      const type=Bt?(Math.abs(lateral)<Ns?ROAD_TAR:ROAD_GRAVEL):wheelSurface(x,s,lateral,car.h);
      const touch=walk||car.airborne?0:R(car.contact[w]);
      const load=R((car.load[w]??press)/press,0,1.7)*touch;
      const shear=wheelShear(car,w,axle,offset);
      const slip=Math.abs(car.tyreSlip[w]||car.slip);
      const slide=Il((slip-.047)/.26)*Il(speed/9);
      const strain=Math.max(shear*.88,slide,R(car.skid-.06)*.83);
      const slipVolume=Math.sqrt(load)*strain*(.65+.35*R(speed/25));
      const hard=type===ROAD_TAR,soft=type===ROAD_SOIL;
      if(hard)tar+=touch;
      else if(type===ROAD_SNOW)snow+=touch+.41*slipVolume;
      else{
        loose+=touch+.49*slipVolume;
        if(soft)mud+=touch*R(scene.spray*.84+R(car.sink[w]*17)+car.splash*4);
        else gravel+=touch;
      }
      const squeal=hard?slipVolume*(1-.66*scene.spray):0;
      if(side<0)left=squeal;else right=squeal;
      weight+=load;
      if(side>0){
        const {src,filter,l,pan}=this.axles[a];
        const strength=R(.5*(left+right));
        scrub+=strength*.5;
        const level=strength*(.32+.30*scene.outside)*(p.tyres/78)*(p.ambient/72);
        Bn(l.gain,level,t,strength>.16?.034:.09);
        Bn(src.playbackRate,.85+.14*scene.move+.065*strength+.036*(weight*.5-1)+
          .018*Math.sin(13*t+a)+.012*Math.sin(24*t+3*a),t,.043);
        Bn(filter.frequency,1600+strength*3310+1400*scene.outside,t,.05);
        Bn(pan.pan,R((right-left)*.74,-.7,.7),t,.06);
        weight=0;
      }
      const compression=car.spring[w],hole=dmCity?dmUneven(x,s):0;
      if(!reset&&touch&&speed>2&&t>=this.at[w]&&t>=this.hitAt){
        const strike=R(Math.max(Math.abs(hole-this.hole[w])*29,
          (Math.abs(compression-this.spring[w])-.016)*21,car.shock-.29)*R(speed/8));
        if(strike>.17){
          mix.play("bump",(.072+strike*.27)*mass,.93-.26*strike+.07*a,0,.65*side,"susp");
          if(strike>.4)mix.play("thump",strike*.135,1.21,.029,.54*side,"susp");
          this.at[w]=t+.134;this.hitAt=t+.034;
        }
      }
      this.hole[w]=hole;this.spring[w]=compression;
    }
    const soil=R(mud*.25);
    Bn(this.mud.gain,soil*(.08+.32*scene.move),t,.083);
    Bn(this.water.playbackRate,.71+scene.move*.77,t,.063);
    if(soil>.12&&speed>4&&t>this.nextSplash){
      mix.play('powder',soil*.32,.75+.17*Math.sin(t*7),0,.6*Math.sin(t*17),'road');
      this.nextSplash=t+.17+.115*Math.abs(Math.sin(t*15));
    }
    const b=walk?0:scene.roll*(.66+.48*scene.outside);
    mix.loop('rumble',b*(.16+.26*tar*.25)*(1+.29*scene.air),.59+.69*scene.move+.21*scene.air);
    mix.loop('grit',b*(loose*.095+gravel*.024+scene.rough*.18),.69+.51*scene.move);
    mix.loop('spray',b*scene.spray*(.41+.12*scene.move),.75+.51*scene.move);
    mix.loop('powder',b*snow*.25*(.58-.21*scene.ice),.59+.64*scene.move);
    mix.loop('scrub',scrub*.39,.78+.14*scene.move+.13*scrub,.046);
    scene.loose=loose>0;scene.snow=R(snow*.25);
  }
}
class DashAudio{
  constructor(mix){
    this.mix=mix;
    const c=mix.a;
    this.fan=oo(c,mix.channels.cabin);
    const air=x_(c,Yl(c,this.fan,640,'lowpass'),mix.noise);
    air.loop=true;air.start(0,1.3);
    this.controls={lights:['lever',.13,1],fogLights:['tick',.13,1.12],heater:['button',.14,.91],
      hazard:['button',.15,1.13],radio:['button',.11,1.34],wiper:['lever',.125,1.16],
      cabin:['button',.12,1.04],park:['lever',.15,.88],clutch:['bump',.082,1.33],
      smoking:['lever',.09,1.42],finishing:['button',.071,1.2],wash:['button',.1,.94]};
    this.prev={};
  }
  update(car,input,v,t,reset){
    Bn(this.fan.gain,v.heater?.078:0,t,.35);
    for(const k in this.controls){
      const value=k==='park'?+car.park:k==='clutch'?+(input.clutch>.2||car.shiftTime>.09):
        (k==='lights'||k==='wiper')?+v[k]||0:+!!v[k];
      if(!reset&&this.prev[k]!==value){
        const [name,level,rate]=this.controls[k];
        this.mix.play(name,level,rate*(value?1:.87),0,car.chaser?-.2:.2);
        if(k==='wash'&&value)this.mix.play('motor',.07,1.76,.025,.1);
      }
      this.prev[k]=value;
    }
  }
}
