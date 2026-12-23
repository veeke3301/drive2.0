import * as T from 'three'
import {group,V,pi,flat,put,canvas} from './mesh.js'
import {Forest} from './forest.js'
import {Weather} from './weather.js'
import {outer} from './body.js'
import {cockpit} from './cockpit.js'
import {Driver} from './driver.js'
import {clamp,ground,heading,center,mix} from './route.js'
import {Lens,Tracks} from './effects.js'
import {assets} from './assets.js'

export class View{
 async init(p){
  const renderer=this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true})
  const scene=this.scene=new T.Scene(),tex=this.tex=await assets()
  document.body.prepend(renderer.domElement)
  renderer.domElement.id='world'
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.shadowMap.type=T.PCFSoftShadowMap
  scene.environment=tex.env;scene.background=new T.Color()
  scene.fog=new T.FogExp2(0x9ca5a5,.021)
  const sun=this.sun=put(scene,new T.DirectionalLight(0xffe6c6,1.35),-6,9,3)
  scene.add(sun.target);sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-21,right:21,top:21,bottom:-21,near:1,far:78})
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.019;sun.shadow.bias=-.00023
  this.hemi=put(scene,new T.HemisphereLight(0xfff6e5,0xb7b4bd,.91))
  this.camera=new T.PerspectiveCamera(63,1,.022,420)
  const car=this.car=group(scene)
  this.lens=new Lens();this.tracks=new Tracks(scene);this.body=outer(car);this.cp=cockpit(car);this.arms=new Driver(car,this.cp)
  this.weather=new Weather(scene,car);this.body.paint.bumpMap=this.weather.map;this.body.paint.bumpScale=.00023;this.world=new Forest(scene,tex)
  this.traffic=outer(scene,true,0x823c2a);this.traffic.root.visible=false;this.next=152
  this.rear=new T.PerspectiveCamera(31,3.8,.15,110)
  this.mirrorTarget=new T.WebGLRenderTarget(640,170)
  this.mirrorTarget.texture.repeat.x=-1;this.mirrorTarget.texture.offset.x=1
  const rearMat=flat(0xadbdc7,{map:this.mirrorTarget.texture})
  this.cp.mirror.material=rearMat
  this.sideTargets=this.body.mirrors.map(mirror=>{
    const target=new T.WebGLRenderTarget(280,124)
    target.texture.repeat.x=-1;target.texture.offset.x=1
    mirror.material=flat(0xadbdc7,{map:target.texture})
    return target
  })
  this.sideCam=new T.PerspectiveCamera(35,2.25,.12,100);this.sideIndex=0
  this.look=[0,0];this.angle=0;this.lastMirror=-10
  this.configure(p)
 }
 configure(p){
  this.p=p
  const w=innerWidth,h=innerHeight,ratio=Math.min(devicePixelRatio,2.4)
  const pixels=(+p.resolution||h*ratio)*p.scale/100
  this.renderer.setSize(Math.round(w/h*pixels),Math.round(pixels),false)
  this.camera.aspect=w/h
  this.renderer.shadowMap.enabled=!!p.shadow
  if(p.shadow&&this.sun.shadow.mapSize.x!==p.shadow){
    this.sun.shadow.mapSize.set(p.shadow,p.shadow)
    this.sun.shadow.map?.dispose();this.sun.shadow.map=null
  }
  for(const k in this.tex){
    const t=this.tex[k];if(k==='env')continue
    t.anisotropy=p.texture;t.needsUpdate=true
  }
  this.scene.environmentIntensity=.5
  this.world.puddle.envMapIntensity=p.reflection/100*1.7
  this.camera.far=p.view+44
 }
 update(dt,c,v,i,mode,sprint,photo){
  const {p,scene,car,camera,body:b,renderer:r,weather:w}=this
  const menu=mode==='home',inside=!menu&&!photo
  const origin=Math.floor(c.s/240)*240
  if(menu)this.angle+=dt*.118
  this.world.update(c.s,origin,p,w.time,sprint)
  car.position.set(c.x,c.h+.036,origin-c.s)
  car.rotation.set(c.pitch,-c.yaw,-c.roll,'YXZ')
  this.cp.update(c,i,v);this.arms.root.visible=!menu
  this.arms.update(dt,c,i,p.smoke)
  w.update(dt,c,v,inside)
  b.frontGlass.visible=!inside;b.glass.opacity=inside?.089:.47
  b.sides[0].position.y=mix(b.sides[0].position.y,v.window?-.53:0,clamp(dt*4))
  b.front.scale.z=1-.045*c.damage;b.front.rotation.z=.048*c.damage
  b.paint.roughness=.205+c.dirt*.52
  b.paint.color.set(0x354854).lerp(new T.Color(0x645039),c.dirt*.54)
  b.red.emissiveIntensity=i.brake||c.park?3:.43
  b.indicators.emissive.set(v.hazard&&Math.floor(w.time*2.4)%2?0xff6600:0)
  b.lens.emissiveIntensity=v.lights?1.86:0;b.pupil.color.set(v.lights?0xfff4db:0x938878)
  for(const light of b.lamps){
    light.intensity=[0,38,103][v.lights]+(v.fogLights?26:0)
    light.angle=v.fogLights?.72:v.lights===2?.32:.48
    light.distance=v.lights===2?98:57
  }
  b.wheels.forEach(({joint,roll,d,z},idx)=>{
    joint.rotation.y=(d>0?0:pi)-(z<0?c.steer:0)
    joint.position.y=.319+clamp(c.spring[(z>0?2:0)+(d>0?1:0)],-.045,.045)
    roll.rotation.x=-c.spin*d
  })
  if(p.traffic&&!menu){
    if(this.next<c.s-32||this.next>c.s+540)this.next=c.s+340+Math.random()*168
    const s=this.next-=dt*12
    this.traffic.root.visible=Math.abs(s-c.s)<p.view
    const x=center(s)-1.78
    this.traffic.root.position.set(x,ground(s,-1.78)+.04,origin-s)
    this.traffic.root.rotation.set(-Math.atan((ground(s+1,-1.78)-ground(s-1,-1.78))*.5),pi-heading(s),0,'YXZ')
    if(dt&&Math.abs(c.x-x)<1.53&&Math.abs(s-c.s)<3.54){c.crash(12+Math.abs(c.u));this.next=c.s+430}
  }else this.traffic.root.visible=false
  const time=p.day===4?(w.time/165)%4:p.day
  const phase=Math.floor(time),blend=time-phase
  const colors=[0xc9bcb4,0xc0cbd2,0xa0a5ae,0x243348,0xc9bcb4]
  const strength=[.86,1.24,.71,.14,.86],brightness=mix(strength[phase],strength[phase+1],blend)
  scene.background.set(colors[phase]).lerp(new T.Color(colors[phase+1]),blend)
  scene.fog.color.copy(scene.background)
  scene.fog.density=(p.fog/100*.025+.005+.004*w.wet)*Math.min(1.6,160/p.view)
  this.sun.position.copy(car.position).add(V(-18,24,7))
  this.sun.target.position.copy(car.position).add(V(0,0,-6))
  for(const lamp of b.lamps){
    lamp.intensity*=1+clamp(1-brightness*1.45)*2.65
  }
  this.sun.intensity=brightness*1.74;this.hemi.intensity=brightness*.8
  scene.environmentIntensity=brightness*.53
  r.toneMappingExposure=p.exposure/100*1.08
  car.updateMatrixWorld(true)
  if(inside){
    const jitter=p.shake?clamp(Math.abs(c.heave)*.003,0,.008)*Math.sin(w.time*57):0
    const seat=V(-.372-clamp(c.ay*.004,-.034,.034),1.126+p.height*.001+jitter,.218+p.seat*.001+clamp(c.ax*.004,-.033,.036))
    camera.position.copy(car.localToWorld(seat))
    camera.quaternion.copy(car.quaternion).multiply(new T.Quaternion().setFromEuler(new T.Euler(-.198+this.look[1],this.look[0]-.065-c.slip*.19,-c.ay*.003,'YXZ')))
    camera.fov=Math.min(105,p.fov+Math.max(0,1.5-camera.aspect)*37)
    if(w.time-this.lastMirror>.096||w.time<this.lastMirror){
      this.lastMirror=w.time
      this.rear.position.copy(car.localToWorld(V(0,1.11,.03)))
      this.rear.quaternion.copy(car.quaternion).multiply(new T.Quaternion().setFromAxisAngle(V(0,1,0),pi))
      car.visible=false
      const shadowAuto=r.shadowMap.autoUpdate
      r.shadowMap.autoUpdate=false
      r.setRenderTarget(this.mirrorTarget);r.render(scene,this.rear)
      // Alternate the small side views while keeping the main mirror full-rate.
      for(let j=0;j<2;j++){
        if(this.sideIndex>0&&this.sideIndex%2!==j)continue
        const d=2*j-1
        this.sideCam.position.copy(car.localToWorld(V(d*.96,.91,-.76)))
        this.sideCam.quaternion.copy(car.quaternion).multiply(new T.Quaternion().setFromEuler(new T.Euler(-.065,pi+d*.32,0,'YXZ')))
        r.setRenderTarget(this.sideTargets[j]);r.render(scene,this.sideCam)
      }
      this.sideIndex++
      r.shadowMap.autoUpdate=shadowAuto
      r.setRenderTarget(null);car.visible=true
    }
  }else{
    const a=photo?photo.angle:.76+Math.sin(this.angle)*.38
    const dist=photo?photo.dist:6.62+Math.max(0,1.65-camera.aspect)*2.1
    camera.position.copy(car.localToWorld(V(-Math.sin(a)*dist,photo?photo.y:1.04+Math.cos(this.angle)*.23,-Math.cos(a)*dist)))
    camera.lookAt(car.localToWorld(V(0,photo?.target??.57,0)))
    camera.fov=photo?photo.fov:32+Math.max(0,1.58-camera.aspect)*29
  }
  camera.updateProjectionMatrix()
  this.tracks.update(dt,c,origin,w.wet,!menu)
  this.lens.draw(r,scene,camera,p,c,photo,inside)
 }
}
