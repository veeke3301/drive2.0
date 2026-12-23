import {center,heading,ground,surface,clamp,grade,water} from './route.js'
const mass=1520, inertia=2430, wheelbase=2.76, radius=.316, track=1.48
const ratios=[-3.89,0,4.23,2.52,1.66,1.22,1],finalDrive=3.23
const torque=[108,157,191,217,241,245,219,145]
export const DT=1/120
const approach=(a,b,k)=>a+(b-a)*clamp(k)
export class Car{
  constructor(s=0){
    Object.assign(this,{fuel:80,temp:22,damage:0,dirt:0,drift:0,meters:0,running:true,shiftId:0,clock:0,impact:0,park:false})
    this.reset(s)
  }
  reset(s=this.s){
    Object.assign(this,{s,x:center(s)+1.28,yaw:heading(s),u:0,v:0,w:0,gear:1,rpm:this.running?850:0,steer:0,
      ax:0,ay:0,pitch:0,roll:0,heave:0,shiftTime:0,spin:0,slip:0,skid:0,reverseHold:0,park:false,
      spring:[0,0,0,0],omega:[0,0,0,0]})
    this.h=ground(s,1.28);this.pitch=Math.atan((ground(s+1.4,1.28)-ground(s-1.4,1.28))/2.8)
  }
  shift(g){
    if(this.shiftTime>0||g===this.gear||g< -1||g>5||g<0&&this.u>1||g>0&&this.u< -1)return
    this.gear=g;this.shiftTime=.28;this.shiftId++
  }
  crash(strength){
    if(this.impact>0)return
    this.damage=clamp(this.damage+strength*.011)
    this.impact=.85;this.u*=-.14;this.v*=-.38;this.w*=-.44
    this.omega.fill(0)
  }
  step(dt,i,p,wet){
    const speed=Math.abs(this.u)
    this.clock+=dt;this.impact=Math.max(0,this.impact-dt);this.shiftTime=Math.max(0,this.shiftTime-dt)
    let throttle=i.gas,brake=i.brake
    if(!p.manual){
      if(this.gear>0 && speed<.45 && brake>.5 && !throttle){
        this.reverseHold+=dt
        if(this.reverseHold>.52)this.shift(-1)
      }else this.reverseHold=0
      if(this.gear<0){
        if(this.u>-.5&&throttle>.12)this.shift(1)
        else [brake,throttle]=[throttle,brake]
      }
      if(this.gear===0)this.shift(1)
      if(this.gear>0&&this.shiftTime===0){
        if(this.rpm>5700&&this.gear<5&&speed*ratios[this.gear+1]*finalDrive/radius*9.55>5000)this.shift(this.gear+1)
        else if(this.rpm<2040&&this.gear>1)this.shift(this.gear-1)
      }
    }
    if(this.park){throttle=0;brake=1}
    if(!this.running)throttle=0
    const ratio=ratios[this.gear+1]*finalDrive
    const clutch=this.shiftTime>0||i.clutch||!ratio?0:1
    const axle=(this.omega[2]+this.omega[3])*.5
    const coupled=Math.abs(axle*ratio*9.5493)
    const free=830+throttle*(clutch?1460:5750)
    this.rpm=approach(this.rpm,this.running?clamp(Math.max(coupled*clutch,free),800,6830):0,dt*11)
    const ti=Math.floor(this.rpm/1000)
    const engine=(torque[ti]+(torque[ti+1]-torque[ti])*(this.rpm/1000-ti))*(this.rpm>6630?0:throttle)
    const tc=1-clamp((Math.abs(axle*radius)-speed-1.6)*.18)*p.assist/60
    const drive=(engine*clamp(tc,.15,1)-(!throttle&&speed>2&&this.running?24*Math.sign(this.u*ratio):0))*ratio*clutch*.9*(1-.28*this.damage)
    this.slip=Math.atan2(this.v,Math.max(3,speed))
    const assist=p.assist/100*clamp((speed-4)/8)
    const range=i.wheel?.59:.58/(1+speed*.054)
    const cmd=i.steer*range+assist*(this.slip*.82-this.w*.16)
    this.steer=approach(this.steer,clamp(cmd,-.62,.62),dt*(i.wheel?24:p.sensitivity*.12+2.7))
    let Fx=0,Fy=0,moment=0
    const cs=Math.cos(this.yaw),sn=Math.sin(this.yaw)
    const heights=[],delta=clamp(this.ax*mass*.53/wheelbase,-2500,2500)
    const lock=clamp((this.omega[2]-this.omega[3])*16,-275,275)
    let skid=0
    for(let k=0;k<4;k++){
      const front=k<2,side=k%2?1:-1,z=front?1.32:-1.44,x=side*track*.5
      const station=this.s+z*cs-x*sn,offset=this.x+z*sn+x*cs-center(station)
      const h=ground(station,offset)
      heights.push(h)
      const bump=h-this.h-z*this.pitch+x*this.roll
      this.spring[k]=approach(this.spring[k],clamp(bump,-.13,.13),dt*21)
      const normal=Math.max(380,(mass*9.81*(front?.522:.478)+(front?-delta:delta))*.5
        -side*this.ay*mass*.51/(2*track)+this.spring[k]*9500)
      const limit=normal*surface(station,offset,wet,speed)
      const angle=front?this.steer:0,c=Math.cos(angle),s=Math.sin(angle)
      const longitudinal=(this.u-this.w*x)*c+(this.v+this.w*z)*s
      const lateral=(this.v+this.w*z)*c-(this.u-this.w*x)*s
      const hand=!front&&(i.hand||this.park)
      const motor=front?0:drive*.5+(k===2?-lock:lock)
      const stop=brake*(front?1670:1110)+(hand?4000:0)
      // Implicit longitudinal relaxation prevents low-speed tyre chatter.
      const target=longitudinal/radius
      const net=this.omega[k]+motor*dt/1.65
      const freeWheel=Math.sign(net)*Math.max(0,Math.abs(net)-stop*dt/1.65)
      const force=(freeWheel-target)*1.65/(radius*dt)
      const traction=clamp(force*.88,-limit,limit)
      const fy=-limit*Math.tanh(lateral*8.6/Math.max(3.2,Math.abs(longitudinal)))*
        Math.sqrt(Math.max(.04,1-(traction/limit)**2))*(hand?.36:1)
      this.omega[k]=hand?0:clamp(freeWheel-traction*radius*dt/1.65,-215,215)
      const fu=traction*c-fy*s,fv=traction*s+fy*c
      Fx+=fu;Fy+=fv;moment+=fv*z-fu*x
      skid=Math.max(skid,Math.abs(lateral),Math.abs(this.omega[k]*radius-longitudinal)*.21)
    }
    this.skid=clamp((skid-1.5)/7)
    const [fl,fr,rl,rr]=heights
    const slope=(fl+fr-rl-rr)/(2*wheelbase)
    const vertical=(fl+fr+rl+rr)*.25
    this.heave+=((vertical-this.h)*180-this.heave*21)*dt
    this.h+=this.heave*dt
    this.pitch=approach(this.pitch,slope+.003*this.ax,dt*8)
    this.roll=approach(this.roll,(fl-fr+rl-rr)/(track*2)+this.ay*.006,dt*7)
    Fx-=mass*9.81*slope+.435*this.u*speed+Math.tanh(this.u*5)*(Math.abs(this.x-center(this.s))>4?930:215)
    this.ax=approach(this.ax,Fx/mass,dt*12);this.ay=approach(this.ay,Fy/mass,dt*12)
    const u=this.u
    this.u+=(Fx/mass+this.w*this.v)*dt
    this.v+=(Fy/mass-this.w*u)*dt
    this.w+=(moment/inertia-this.w*(.14+assist*.7))*dt
    if(speed<.35&&(brake>.1||i.hand||this.park||speed<.025)&&(!throttle||i.clutch||!ratio)){
      this.u=this.v=this.w=0;this.omega.fill(0)
    }
    this.yaw+=this.w*dt
    this.s+=(this.u*cs-this.v*sn)*dt
    this.x+=(this.u*sn+this.v*cs)*dt
    this.spin+=this.u*dt/radius
    const off=this.x-center(this.s)
    if(Math.abs(off)>5.85){
      this.crash(Math.hypot(this.u,this.v))
      this.x=center(this.s)+Math.sign(off)*5.7
    }
    if(p.score&&speed>7&&Math.abs(this.slip)>.15&&Math.abs(this.slip)<1.17&&this.u>0)
      this.drift+=Math.abs(this.slip)*speed*dt*9
    this.meters+=Math.hypot(this.u,this.v)*dt
    this.dirt=clamp(this.dirt+speed*dt*(.00004+water(this.s,off)*.001)*wet)
    if(this.running&&p.fuel){this.fuel=Math.max(0,this.fuel-dt*(.00032+throttle*this.rpm*.0000019));if(!this.fuel)this.running=false}
    this.temp=approach(this.temp,this.running?88+throttle*5:12,dt*.012)
  }
}
