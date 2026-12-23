import test from 'node:test'
import assert from 'node:assert/strict'
import {Car,DT} from '../src/physics.js'
import {center,ground,heading,surface,FINISH,formatTime} from '../src/route.js'
const p={assist:46,sensitivity:60,score:true,fuel:true}
function run(c,seconds,controls={},prefs=p,wet=.65){
 for(let n=0;n<seconds/DT;n++)c.step(DT,{gas:0,brake:0,steer:0,...controls},prefs,wet)
}
test('Start on a hill stays fixed until launch, including after resetting',()=>{
 const c=new Car()
 for(const s of [0,80,440,2500,99001]){
   c.reset(s);run(c,10);assert.ok(Math.abs(c.s-s)<.02)
 }
})
test('Rear drive accelerates, shifts, brakes and engages reverse after holding S',()=>{
 const c=new Car()
 run(c,4.2,{gas:1});assert.ok(c.u>10);assert.equal(c.gear,2)
 const v=c.u;run(c,1,{brake:1});assert.ok(c.u<v)
 run(c,4,{brake:1});assert.equal(c.gear,-1);assert.ok(c.u<0)
})
test('Manual clutch opens drive and a handbrake locks the rear wheels',()=>{
 const c=new Car()
 run(c,1.5,{gas:1,clutch:true},{...p,manual:true});assert.ok(c.u<.3)
 run(c,2.1,{gas:1});run(c,.2,{hand:true,steer:.6});assert.deepEqual(c.omega.slice(2),[0,0])
 assert.ok(c.u>2&&c.w>0);assert.ok(c.fuel<80)
})
test('Wet surface loses grip in standing water and off-road',()=>{
 const x=2.6*Math.sin(2)
 assert.ok(surface(12,x,1,37)<surface(12,x,1,10))
 assert.ok(surface(50,5,.3,18)<surface(50,0,.3,18))
})
test('Same route and height at each seam, even after long trips',()=>{
 for(let i=-1000;i<1000;i++){
   const s=i*48
   assert.ok(Math.abs(ground(s+.001,1)-ground(s-.001,1))<.01)
   assert.ok(Math.abs(heading(s+.001)-heading(s-.001))<.01)
   assert.ok(Math.abs(center(s+.001)-center(s-.001))<.01)
 }
})
test('Complete a sprint under closed-loop control without leaving the road',()=>{
 const c=new Car()
 for(let n=0;n<40000&&c.s<FINISH;n++){
   const aim=Math.atan((center(c.s+10)+1.4-c.x)/10)
   c.step(DT,{gas:c.u<13?.59:0,brake:c.u>14?.16:0,steer:Math.max(-1,Math.min(1,(aim-c.yaw)*3.1))},p,.7)
   assert.ok(Number.isFinite(c.rpm)&&Number.isFinite(c.yaw))
 }
 assert.ok(c.s>=FINISH);assert.equal(c.damage,0)
 assert.ok(c.meters>=FINISH);assert.equal(formatTime(61.125),'1:01.125')
})
