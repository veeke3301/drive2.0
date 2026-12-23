import motor from '../assets/motor.ogg'
import rain from '../assets/rain.ogg'
import radio from '../assets/radio.ogg'
import {clamp} from './route.js'
export class Sound{
 async start(){
   if(this.ctx){this.ctx.resume();return}
   const a=this.ctx=new AudioContext()
   const master=this.master=a.createDynamicsCompressor();master.connect(a.destination)
   this.buses={}
   for(const name of ['motor','road','wind','rain','gravel','radio','skid','horn','exhaust']){
     const g=a.createGain();g.gain.value=0;g.connect(master);this.buses[name]=g
   }
   const buf=this.noise=a.createBuffer(1,a.sampleRate*3,a.sampleRate)
   const data=buf.getChannelData(0)
   for(let j=0;j<data.length;j++)data[j]=Math.random()*2-1
   for(const [name,type,freq] of [['road','lowpass',310],['wind','lowpass',780],['skid','bandpass',1190],['gravel','highpass',2200]]){
     const n=a.createBufferSource(),filter=a.createBiquadFilter()
     n.buffer=buf;n.loop=true;filter.type=type;filter.frequency.value=freq
     n.connect(filter).connect(this.buses[name]);n.start()
   }
   for(const f of [335,402]){
     const osc=a.createOscillator();osc.frequency.value=f;osc.type='sawtooth';osc.connect(this.buses.horn);osc.start()
   }
   this.exhaust=a.createOscillator();this.exhaust.type='triangle';this.exhaust.connect(this.buses.exhaust);this.exhaust.start()
   await Promise.all(Object.entries({motor,rain,radio}).map(async([name,src])=>{
     const clip=a.createBufferSource()
     clip.buffer=await a.decodeAudioData(await (await fetch(src)).arrayBuffer())
     clip.loop=true;clip.connect(this.buses[name]);clip.start();this[name]=clip
   }))
 }
 hit(freq=125,d=.09,v=.22,noise=false){
   const a=this.ctx;if(!a)return
   const node=noise?a.createBufferSource():a.createOscillator(),g=a.createGain()
   if(noise)node.buffer=this.noise
   else{node.frequency.value=freq;node.frequency.exponentialRampToValueAtTime(freq*.41,a.currentTime+d)}
   node.connect(g).connect(this.master);g.gain.value=v*(this.volume??.64)
   g.gain.exponentialRampToValueAtTime(.0001,a.currentTime+d)
   node.start();node.stop(a.currentTime+d)
 }
 update(c,s,v,p,wet,mode){
   if(!this.ctx)return
   this.volume=p.ui/100
   const a=this.ctx,active=mode==='drive',outside=v.window?1:.48
   const speed=clamp(Math.abs(c.u)/33),amb=p.ambient/100
   const gains={motor:c.running?p.engine/100*(.19+s.gas*.4):0,exhaust:c.running?p.engine/100*(.042+s.gas*.056):0,
     road:speed*.58*amb,wind:outside*(.065+speed*.33)*amb,skid:c.skid*.133*amb,gravel:speed*wet*.032*amb,
     rain:(.29+wet*.57)*p.rain/100*(1+outside*.3),radio:v.radio?p.music/100*.54:0,horn:s.horn?.12:0}
   for(const k in gains)this.buses[k].gain.setTargetAtTime(gains[k]*(active?1:k==='rain'?.53:0),a.currentTime,.048)
   this.motor?.playbackRate.setTargetAtTime(Math.max(.43,c.rpm/2400),a.currentTime,.047)
   this.exhaust.frequency.setTargetAtTime(Math.max(34,c.rpm/20),a.currentTime,.032)
   if(this.shift!==c.shiftId&&active)this.hit(173,.14)
   if(this.hand!==s.hand&&active)this.hit(250,.092,.13,true)
   if(c.impact>0&&!this.impact)this.hit(91,.53,.73)
   this.shift=c.shiftId;this.hand=s.hand;this.impact=c.impact
   if(active&&c.clock>(this.sweep||0)&&v.wiper){this.sweep=c.clock+(v.wiper===1?.83:.48);this.hit(0,.27,.026,true)}
 }
}
