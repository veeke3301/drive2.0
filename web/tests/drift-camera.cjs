const assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const ctx={dmCity:false,desert:false,vt:()=>0,we:()=>0,He:(a,b,t)=>a+(b-a)*t,
  R:(v,a=0,b=1)=>Math.min(b,Math.max(a,v))};
vm.runInNewContext(fs.readFileSync(__dirname+"/../drift-camera.js","utf8"),ctx);
for(const hz of [30,60,120]){
 const car={x:0,s:0,h:0,plane:0,pitch:0,yaw:3.13,u:20,v:0,resetId:0};
 const view={camera:{aspect:1.6,position:{set(...xyz){assert(xyz.every(Number.isFinite));assert(xyz[1]>.55)}},lookAt(){},rotateZ(){}},look:[0,0],world:{}};
 const f={fov:67,camHeight:196,camSwing:90,camSmooth:49,camDistance:62,camLevel:85,speedFX:true};
 const step=()=>ctx.driftCamera(view,car,f,1/hz,0,0);
 step();
 for(let i=0;i<4*hz;i++){
   car.yaw=-3.13;car.v=i<hz?26:i<2*hz?-26:0;
   if(i>=2*hz)car.u=-12;
   const last=view.driftRig.yaw;step();
   assert(Math.abs(view.driftRig.yaw-last)<4.91/hz);
   if(i===hz-1)assert(view.driftRig.yaw>3.9);
   if(i===2*hz-1)assert(view.driftRig.yaw<2.4);
 }
 assert(Math.abs(view.driftRig.yaw-Math.PI)<.02);
 car.resetId++;car.yaw=0;step();
 assert(view.driftRig.yaw===0);
 const box={kind:"wall",w:5,l:.1,x:0,s:-3,rx:1,rs:0,fx:0,fs:1,bound:6};
 view.world.tiles=new Map([[0,{userData:{colliders:[box]}}]]);
 step();assert(Math.abs(view.driftRig.arm-2.66)<.001);
 view.world.tiles.clear();step();assert(view.driftRig.arm>2.66&&view.driftRig.arm<4);
 console.log(hz,"Hz OK");
}

// Both rotation directions, interruption at 180°, replay-style numeric phases.
for (const hz of [30,60,120,165]) for (const direction of [-1,1]) {
 const car={x:0,s:0,h:0,plane:0,pitch:0,yaw:3.12,u:27,v:0,resetId:0,spinView:0};
 const view={camera:{aspect:1.6,position:{set(x,y,z){this.dx=x-car.x;this.ds=-z-car.s}},lookAt(){},rotateZ(){}},look:[0,0],world:{}};
 const f={fov:67,camHeight:196,camSwing:90,camSmooth:49,camDistance:62,camLevel:85,speedFX:true};
 const step=()=>ctx.driftCamera(view,car,f,1/hz,0,0);
 step();
 const {dx,ds}=view.camera.position;
 for(let i=1;i<=2*hz;i++){
   car.spinView=i<hz*.4?1:2;
   car.s-=27/hz;
   const theta=i*Math.PI/hz*direction;
   car.yaw=3.12+theta;car.u=27*Math.cos(theta);car.v=-27*Math.sin(theta);
   step();
   assert(Math.abs(view.camera.position.dx-dx)<1e-8 && Math.abs(view.camera.position.ds-ds)<1e-8);
 }
 car.spinView=0;
 for(let i=0;i<hz;i++)step();
 assert(Math.abs(view.driftRig.yaw-3.12)<1e-7);
 car.spinView=2;car.yaw+=direction*3;car.u=-12;step();
 car.spinView=0;
 for(let i=0;i<4*hz;i++){
   const prev=view.driftRig.yaw;step();
   assert(Math.abs(view.driftRig.yaw-prev)<2/hz);
 }
 assert(Math.abs(view.driftRig.yaw-3.12-direction*3)<.01);
 car.spinView=2;step();car.resetId++;car.yaw=0;car.spinView=0;step();
 assert(view.driftRig.yaw===0&&!view.driftRig.hold);
 console.log(hz,direction,"spin and brake OK");
}
