import * as T from 'three'
import {V,pi,group,mat,flat,box,mesh,put,surface,canvas,rod} from './mesh.js'
import {clamp,random,mix} from './route.js'
import {rubber,trim} from './body.js'
function dropMap(){
 return canvas(1024,512,(c,w,h)=>{
   const r=random(348)
   for(let j=0;j<3200;j++){
     let x=w*r(),y=h*r(),a=.35+2.7*r()**4
     c.fillStyle='#06132240';c.beginPath();c.ellipse(x,y,a,a*1.25,0,0,2*pi);c.fill()
     c.fillStyle='#ffffffaa';c.beginPath();c.arc(x+.23*a,y-.4*a,.42*a,0,2*pi);c.fill()
   }
 })
}
export class Weather{
 constructor(scene,parent){
   this.time=0;this.wet=.57;this.phase=0;this.smear=0;this.fog=0
   this.parent=parent
   this.map=dropMap()
   const film=this.film=flat(0xffffff,{transparent:true,map:this.map,depthWrite:false,side:T.DoubleSide})
   this.pane=surface(parent,film,[[-.806,.81,-1.024],[.806,.81,-1.024],[.664,1.392,-.449],[-.664,1.392,-.449]])
   this.pane.renderOrder=2
   const frame=group(parent,0,.802,-1.045);frame.rotation.x=.787
   this.arms=[-.105,.59].map(x=>{
     const g=group(frame,x,.018,.002)
     rod(g,rubber,V(),V(-.328,.043,.015),.007)
     box(g,trim,-.399,.047,.015,.499,.013,.013,.005)
     box(g,rubber,-.393,.056,.019,.542,.012,.014,.005)
     return g
   })
   const geo=new T.BufferGeometry(),lines=new Float32Array(2*3*1700)
   geo.setAttribute('position',new T.BufferAttribute(lines,3))
   this.rain=put(scene,new T.LineSegments(geo,new T.LineBasicMaterial({transparent:true,opacity:.22,color:0xc2d5d9,depthWrite:false})))
   this.rain.frustumCulled=false;this.lines=lines
   const leaves=put(scene,new T.InstancedMesh(new T.CircleGeometry(.069,6),mat(0xffffff,.82,0,{side:T.DoubleSide}),164))
   const r=random(870)
   this.seeds=Array.from({length:1700},()=>[r()*36-18,r()*15,r()*54-32,r()*4])
   for(let j=0;j<leaves.count;j++)leaves.setColorAt(j,new T.Color().setHSL(.04+.1*r(),.65,.42))
   this.leaves=leaves;leaves.frustumCulled=false
   this.obj=new T.Object3D()
 }
 update(dt,c,v,inside){
   const t=this.time+=dt
   this.wet=clamp(.53+.26*Math.sin(t*.071)+.2*Math.sin(t*.19),.16,.99)
   const f=this.rain
   f.position.copy(this.parent.position);this.leaves.position.copy(f.position)
   f.geometry.setDrawRange(0,Math.floor(this.wet*1700)*2)
   f.material.opacity=.13+.12*this.wet
   for(let j=0;j<this.seeds.length;j++){
     const [a,b,h,k]=this.seeds[j],n=j*6
     const x=((a+t*.64+180)%36)-18,y=15-((b+t*13)%15)-2,z=((h+c.s+54000)%54)-34
     this.lines[n]=x;this.lines[n+1]=y;this.lines[n+2]=z
     this.lines[n+3]=x+.018;this.lines[n+4]=y-.22;this.lines[n+5]=z+.012
     if(j<this.leaves.count){
       const o=this.obj
       o.position.set(x+Math.cos(t*2+k),13-(b+t*(.72+k*.18))%14,z)
       o.rotation.set(t*1.8+k,b+t,Math.sin(t+k));o.scale.set(1,.64,1);o.updateMatrix()
       this.leaves.setMatrixAt(j,o.matrix)
     }
   }
   f.geometry.attributes.position.needsUpdate=true;this.leaves.instanceMatrix.needsUpdate=true
   if(v.wiper||this.phase>0){
     this.phase+=dt*[4,3.8,6.6][v.wiper]
     if(this.phase>=2*pi)this.phase=0
   }
   const sweep=(1-Math.cos(this.phase))*.80
   const ctx=this.map.image.getContext('2d')
   const count=dt*this.wet*840
   this.smear+=count
   while(this.smear>=1){
     this.smear--
     let x=Math.random()*1024,y=Math.random()*512,a=.45+Math.random()**3*2.7
     ctx.fillStyle='#10213144';ctx.beginPath();ctx.ellipse(x,y,a,a*1.28,0,0,2*pi);ctx.fill()
     ctx.fillStyle='#efffffbd';ctx.beginPath();ctx.arc(x+.16*a,y-.4*a,a*.41,0,pi*2);ctx.fill()
     if(a>2.7){ctx.fillStyle='#d5efff24';ctx.fillRect(x,y,1,7+Math.random()*26)}
   }
   ctx.save();ctx.globalCompositeOperation='destination-out'
   ctx.fillStyle='rgba(0,0,0,'+clamp(dt*.045)+')';ctx.fillRect(0,0,1024,512)
   this.arms.forEach((g,j)=>{
     if(this.phase){
       const x=512+g.position.x*642
       ctx.beginPath();ctx.moveTo(x,510);ctx.arc(x,510,436,pi+Math.min(sweep,-g.rotation.z)-.036,pi+Math.max(sweep,-g.rotation.z)+.054)
       ctx.fillStyle='#000';ctx.fill()
     }
     g.rotation.z=-sweep
   })
   ctx.restore()
   this.fog=clamp(this.fog+dt*(v.heater||v.window?-.088:.0014*this.wet),0,.23)
   this.map.needsUpdate=true
   this.film.opacity=inside?.93:.54
 }
}
