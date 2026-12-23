import * as T from 'three'
import {V,pi,group,mat,flat,box,mesh,disk,ring,rod,bake,canvas,decal,ellipse,put} from './mesh.js'
import {dark,rubber,trim,chrome,leather} from './body.js'
import {clamp} from './route.js'
const cloth=mat(0x29302c,.98),thread=mat(0xab8256,.68),glove=mat(0x251e1a,.64)
function hand(d){
 const g=new T.Group()
 ellipse(g,glove,0,0,.026,.046,.054,.03)
 ellipse(g,leather,0,0,.045,.039,.037,.014)
 for(let j=0;j<4;j++){
   const y=.035-j*.021,k=1-Math.abs(j-1)*.07
   ellipse(g,glove,.026*d,y,.021,.029*k,.012,.017)
   ellipse(g,dark,.043*d,y,-.002,.013,.011,.029*k).rotation.y=d*.3
   ellipse(g,glove,.028*d,y,-.023,.022,.011,.011)
   ellipse(g,rubber,.019*d,y,.052,.008,.006,.003)
 }
 ellipse(g,glove,-.032*d,.013,.014,.017,.031,.023).rotation.z=d*.43
 ellipse(g,glove,-.038*d,.031,-.003,.014,.014,.029).rotation.y=.24*d
 box(g,trim,0,-.041,.033,.074,.025,.05,.011)
 box(g,thread,0,-.049,.059,.058,.002,.001)
 return bake(g)
}
function bone(obj,a,b){
 const axis=b.clone().sub(a)
 obj.position.copy(a).lerp(b,.5)
 obj.scale.y=axis.length()+.017
 obj.quaternion.setFromUnitVectors(V(0,1,0),axis.normalize())
}
const actions={
 lights:[-1,-.595,.706,-.44],wiper:[1,-.15,.71,-.44],window:[-1,-.664,.592,-.162],ignition:[1,-.226,.626,-.407],
 hand:[1,-.11,.635,-.141],shift:[1,0,.69,-.232],radio:[1,.012,.647,-.477],smoke:[1,-.247,1.066,-.088]
}
export class Driver{
 constructor(p,cp){
   this.root=group(p);this.cp=cp;this.time=0;this.lastShift=0
   this.arms=[-1,1].map(d=>{
     const palm=hand(d);this.root.add(palm)
     const upper=mesh(this.root,new T.CylinderGeometry(.071,.083,1,14),cloth)
     const lower=mesh(this.root,new T.CylinderGeometry(.044,.067,1,16),cloth)
     const cuff=mesh(this.root,new T.CylinderGeometry(.044,.048,1,16),trim)
     const elbow=ellipse(this.root,cloth,0,0,0,.069,.069,.069)
     return {d,palm,upper,lower,cuff,elbow,angle:0}
   })
   const cigarette=this.cig=group(this.arms[1].palm,.044,.026,.01)
   rod(cigarette,mat(0xdacfb7),V(),V(0,0,-.087),.004)
   rod(cigarette,mat(0xb47737),V(),V(0,0,-.018),.0042)
   ellipse(cigarette,flat(0xff6524),0,0,-.087,.004,.004,.005)
   this.flame=put(cigarette,new T.PointLight(0xff7822,0,.54),0,0,-.09)
   const map=canvas(64,64,c=>{const f=c.createRadialGradient(32,32,1,32,32,32);f.addColorStop(0,'#ffffff3c');f.addColorStop(1,'#ffffff00');c.fillStyle=f;c.fillRect(0,0,64,64)})
   this.smoke=Array.from({length:28},()=>put(this.root,new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false}))))
 }
 act(id){
   if(!actions[id]||this.action==='smoke'&&this.time<4.2)return
   this.action=id;this.time=0
 }
 update(dt,c,i,enabled){
   this.time+=dt
   if(c.shiftId!==this.lastShift){this.act('shift');this.lastShift=c.shiftId}
   if(i.hand&&this.action!=='hand')this.act('hand')
   const t=this.time,smoking=this.action==='smoke'&&enabled
   this.cig.visible=smoking&&t>.3&&t<3.94
   this.flame.intensity=smoking&&t>1.17&&t<1.78?.096:0
   this.smoke.forEach((s,j)=>{
     const k=(t-1.6-j*.053)/1.87
     s.visible=smoking&&k>0&&k<1
     if(!s.visible)return
     s.position.set(-.33-k*.53,.99+k*.35+.013*Math.sin(j),-.18+Math.sin(k*8+j*.2)*.048+k*.14)
     s.scale.setScalar(.038+.16*k);s.material.opacity=.59*(1-k)
   })
   for(const a of this.arms){
     const {d,palm,upper,lower,cuff,elbow}=a
     const angle=this.cp.wheel.rotation.z,turn=angle/pi
     const grip=angle-pi*Math.floor(turn+(d===1?.4:.6))
     a.angle+=(grip-a.angle)*clamp(dt*18)
     const regrip=clamp(Math.abs(grip-a.angle)*.8)
     const local=V(d*.183*Math.cos(a.angle),d*.183*Math.sin(a.angle),.003+.069*regrip)
     local.applyQuaternion(this.cp.column.quaternion).add(this.cp.column.position)
     let reach=0
     const request=actions[this.action]
     if(request&&request[0]===d){
       let target=V(...request.slice(1))
       if(smoking){
         reach=clamp(t*3)*clamp((4.25-t)*2.5)
         if(t<1.12)target.lerp(V(-.06,.649,-.186),clamp((1.12-t)*1.5))
         if(t>2.41)target.lerp(V(-.631,.932,-.267),clamp((t-2.41)*1.66))
       }else{
         const duration=this.action==='shift'?.43:.77
         reach=clamp(t*6)*clamp((duration-t)*5)
         if(this.action==='hand'&&i.hand)reach=clamp(t*7)
         if(this.action==='shift')target.z+=.029*Math.sin(16*t)
       }
       local.lerp(target,reach);local.z+=.085*Math.sin(reach*pi)
     }
     palm.position.copy(local)
     palm.rotation.set(-.385+.24*reach,-d*(.43+.4*reach),a.angle*(1-reach)-d*.2*reach,'XYZ')
     // Two-link elbow solution with a low outward pole and wrist target.
     const wrist=V(0,-.038,.052).applyQuaternion(palm.quaternion).add(local)
     const shoulder=V(-.372+d*.191,.888,.353)
     const dir=wrist.clone().sub(shoulder),l=dir.length();dir.normalize()
     const mid=shoulder.clone().lerp(wrist,.5)
     const pole=V(.39*d,-1,.19);pole.addScaledVector(dir,-pole.dot(dir)).normalize()
     mid.addScaledVector(pole,Math.sqrt(Math.max(.003,.358**2-(l*.5)**2)))
     elbow.position.copy(mid)
     bone(upper,shoulder,mid);bone(lower,mid,wrist);bone(cuff,wrist.clone().lerp(mid,.11),wrist)
   }
 }
}
