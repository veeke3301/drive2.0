// Fast regression for the angular maps and aim. Render tests live in night.py.
const assert=require('node:assert/strict');
const source=require('node:fs').readFileSync(__dirname+'/../lighting.js','utf8');
class Texture {
  constructor(data,w,h){Object.assign(this,{data,w,h})}
  sample(x,y,c=0){
    const col=Math.floor((1+x/.86)*this.w/2),row=Math.floor((1+y/.86)*this.h/2);
    return this.data[4*(row*this.w+col)+c];
  }
}
const clamp=(x,min=0,max=1)=>Math.min(max,Math.max(min,x));
const {beamProfile,driveBeams}=new Function('R','Zr','Gi','vn','Bt','Ce',
  source+'\nreturn {beamProfile,driveBeams}')(clamp,Texture,0,0,false,false);
const low=beamProfile(1,false),high=beamProfile(2,false),fog=beamProfile(0,true);
assert.equal(beamProfile(2,false),high);
assert(low.sample(.12,-.009)>low.sample(-.12,-.009));
assert(low.sample(0,.01)<2);
assert(high.sample(0,-.004)>low.sample(0,-.004)+160);
assert(high.sample(0,-.004)>high.sample(.19,-.004));
assert(fog.sample(.35,-.1)>low.sample(.35,-.1));
assert(fog.sample(.35,-.1)>fog.sample(.35,-.1,2));
assert.equal(fog.sample(0,0),0);
const lamps=[-.58,.58].map(x=>({position:{x,y:.64,z:-2.44},color:{set(){}},target:{position:{set(x,y,z){Object.assign(this,{x,y,z})}}}}));
const view={body:{lamps},weather:{wet:0},car:{userData:{}}};
const car={lightsOut:[false,false],grade:Math.tan(.09),pitch:.09};
function aim(){
  driveBeams(view,car,{lights:1},1);
  return (lamps[0].target.position.y-.64)/(18-2.44);
}
assert(Math.abs(aim())<1e-8);
car.pitch=.06;
assert(aim()>0&&aim()<=.01501);
car.pitch=.12;
assert(aim()<0&&aim()>=-.01501);
car.airTime=.1;
assert.equal(aim(),0);
delete car.airTime;delete car.grade;
assert.equal(aim(),0);
for(const lights of [0,1,2])for(const fogLights of [false,true])for(let n=0;n<4;n++){
  car.lightsOut=[n&1,n&2];
  driveBeams(view,car,{lights,fogLights},1);
  for(const [i,lamp] of lamps.entries())assert.equal(lamp.intensity>0,!!(lights||fogLights)&&!car.lightsOut[i]);
}
console.log('Optics, aim, 24 combinations OK');
