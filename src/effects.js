import * as T from 'three'
import {V,flat,put,canvas} from './mesh.js'
import {center,clamp,ground,water} from './route.js'

// Depth-based focus and a speed-dependent radial shutter for the cockpit.
export class Lens{
 constructor(){
   this.target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1),samples:4})
   this.scene=new T.Scene()
   this.cam=new T.OrthographicCamera(-1,1,1,-1,0,1)
   const shader=new T.ShaderMaterial({
     uniforms:{image:{value:this.target.texture},depth:{value:this.target.depthTexture},near:{value:.02},far:{value:250},
       amount:{value:0},focus:{value:6},iris:{value:0},pixel:{value:new T.Vector2()}},
     vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
     fragmentShader:`
     varying vec2 coord;
     uniform sampler2D image,depth;
     uniform float near,far,amount,focus,iris;
     uniform vec2 pixel;
     void main(){
       float d=texture2D(depth,coord).x;
       float z=(near*far)/(far-d*(far-near));
       vec2 radial=coord-vec2(.5,.46);
       vec2 shift=amount*radial*smoothstep(1.7,5.,z);
       float defocus=iris*clamp(abs(z-focus)/max(.8,z),0.,1.);
       vec3 col=texture2D(image,coord).rgb;
       for(int j=1;j<=8;j++){
          float a=float(j)*2.39996;
          vec2 off=shift*(float(j)/8.)+vec2(cos(a),sin(a))*pixel*defocus*sqrt(float(j));
          col+=texture2D(image,coord+off).rgb;
       }
       gl_FragColor=vec4(col/9.*(1.-.24*dot(radial,radial)),1.);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }`
   })
   this.u=shader.uniforms;this.scene.add(new T.Mesh(new T.PlaneGeometry(2,2),shader))
 }
 draw(r,scene,cam,p,car,photo,inside){
   if(!p.blur&&!p.dof&&p.aa===4){r.render(scene,cam);return}
   const size=r.getDrawingBufferSize(new T.Vector2())
   const t=this.target,u=this.u
   if(t.samples!==p.aa){t.dispose();t.samples=p.aa}
   if(t.width!==size.x||t.height!==size.y)t.setSize(size.x,size.y)
   u.pixel.value.set(1/size.x,1/size.y);u.near.value=cam.near;u.far.value=cam.far
   u.iris.value=inside?0:p.dof*.018;u.focus.value=photo?.dist||6.5
   u.amount.value=inside?p.blur*.00049*clamp(Math.abs(car.u)/34):0
   r.setRenderTarget(t);r.render(scene,cam);r.setRenderTarget(null);r.render(this.scene,this.cam)
 }
}
export class Tracks{
 constructor(scene){
   const geo=this.geo=new T.BufferGeometry(),n=240
   const pos=this.pos=new Float32Array(n*18*2)
   geo.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage))
   this.traces=put(scene,new T.Mesh(geo,flat(0x231911,{side:T.DoubleSide,transparent:true,opacity:.46,depthWrite:false})))
   this.traces.frustumCulled=false;this.index=0;this.last=null;this.origin=0
   const plume=canvas(64,64,c=>{
     const g=c.createRadialGradient(32,32,1,32,32,31)
     g.addColorStop(0,'#ffffffaa');g.addColorStop(1,'#ffffff00')
     c.fillStyle=g;c.fillRect(0,0,64,64)
   })
   this.spray=Array.from({length:44},()=>put(scene,new T.Sprite(new T.SpriteMaterial({map:plume,transparent:true,depthWrite:false}))))
   this.particles=[]
 }
 update(dt,c,origin,wet,enabled){
   if(!enabled||this.origin!==origin||this.car!==c){
     this.pos.fill(0);this.geo.attributes.position.needsUpdate=true
     this.last=null;this.origin=origin;this.car=c;this.particles=[]
   }
   const off=c.x-center(c.s)
   const puddle=water(c.s,off)
   if(enabled&&Math.abs(c.u)>3){
     const wheels=[]
     for(const side of [-1,1]){
       for(const edge of [-.105,.105]){
         const x=c.x+(side*.75+edge)*Math.cos(c.yaw)-1.42*Math.sin(c.yaw)
         const s=c.s-(side*.75+edge)*Math.sin(c.yaw)-1.42*Math.cos(c.yaw)
         wheels.push([x,ground(s,x-center(s))+.024,origin-s])
       }
       if((c.skid>.15||puddle>.05)&&dt>0){
         const pos=V(...wheels.at(-1))
         this.particles.push({pos,dir:V(side*(.3+Math.random()),.65+Math.random(),c.u*.13),age:0,mud:puddle<.1&&wet>.35})
       }
     }
     if(!this.last)this.last=wheels
     if(Math.hypot(wheels[0][0]-this.last[0][0],wheels[0][2]-this.last[0][2])>.25){
       if(c.skid>.14||wet>.5){
         for(let j=0;j<=2;j+=2){
           const [a,b]=this.last.slice(j,j+2),[e,f]=wheels.slice(j,j+2)
           this.pos.set([...a,...b,...e,...b,...f,...e],this.index*36+j*9)
         }
         this.index=(this.index+1)%240;this.geo.attributes.position.needsUpdate=true
       }
       this.last=wheels
     }
   }else this.last=null
   this.particles=this.particles.filter(pt=>pt.age<.84).slice(-44)
   this.spray.forEach((s,j)=>{
     const pt=this.particles[j];s.visible=!!pt
     if(!pt)return
     pt.age+=dt;pt.pos.addScaledVector(pt.dir,dt);pt.dir.y-=1.85*dt
     s.position.copy(pt.pos);s.scale.setScalar(.14+pt.age*1.6)
     s.material.color.set(pt.mud?0x84694f:0xd9e4ed);s.material.opacity=.6*clamp(1-pt.age/.84)
   })
 }
}
