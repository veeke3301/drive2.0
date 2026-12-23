import {clamp} from './route.js'
export const keys={
 gas:['KeyW','Газ'],brake:['KeyS','Тормоз / назад'],left:['KeyA','Влево'],right:['KeyD','Вправо'],hand:['Space','Ручник'],
 down:['KeyQ','Передача −'],up:['KeyE','Передача +'],clutch:['ShiftLeft','Сцепление'],lights:['KeyF','Фары'],wiper:['KeyV','Дворники'],
 window:['KeyO','Окно'],ignition:['KeyI','Зажигание'],horn:['KeyH','Сигнал'],smoke:['KeyC','Закурить'],reset:['KeyR','На трассу'],
 hud:['Tab','Приборы'],pause:['Escape','Пауза'],radio:['KeyM','Радио'],photo:['KeyP','Фоторежим'],hazard:['KeyB','Аварийка'],
 fogLights:['KeyG','Противотуманные фары'],heater:['KeyJ','Обогрев стекла'],cabin:['KeyL','Свет в салоне'],park:['KeyK','Парковка'],center:['KeyX','Взгляд вперёд']
}
export const defaults={fov:67,seat:32,height:0,texture:8,view:144,forest:87,fog:60,shadow:1024,reflection:87,scale:100,aa:4,blur:0,dof:0,
 resolution:0,fps:120,exposure:106,vsync:false,day:0,hud:true,assist:46,sensitivity:60,manual:false,score:true,
 traffic:false,fuel:false,smoke:true,shake:true,engine:78,rain:69,music:61,ui:50,ambient:72,steerAxis:0,throttleAxis:-1,brakeAxis:-1,dead:7,
 bindings:Object.fromEntries(Object.entries(keys).map(([k,v])=>[k,v[0]]))}
export const touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>1&&!matchMedia('(pointer:fine)').matches
export function load(){
 let profile={}
 try{profile=JSON.parse(localStorage.getItem('drive2-v1'))||{}}catch{}
 return {...defaults,...(touch?{shadow:0,view:96,forest:55,scale:82,fps:60}:{}),...profile,bindings:{...defaults.bindings,...profile.bindings}}
}
export function save(p){try{localStorage.setItem('drive2-v1',JSON.stringify(p))}catch{}}
export class Input{
 constructor(p,fire,look){
   this.held={};this.p=p;this.fire=fire;this.last={};this.rebind=''
   window.addEventListener('keydown',e=>{
     if(this.rebind){
       e.preventDefault()
       const old=Object.keys(p.bindings).find(k=>p.bindings[k]===e.code)
       if(old)p.bindings[old]=p.bindings[this.rebind]
       p.bindings[this.rebind]=e.code;this.rebind='';save(p);fire('rebound');return
     }
     let action=Object.keys(p.bindings).find(k=>p.bindings[k]===e.code)
     if(!action||e.repeat)return
     if(e.target.matches('input,select')&&action!=='pause')return
     e.preventDefault();this.press(action)
   })
   window.addEventListener('keyup',e=>{
     for(const k in p.bindings)if(p.bindings[k]===e.code)this.held[k]=false
   })
   window.addEventListener('blur',()=>{this.held={};fire('blur')})
   window.addEventListener('pointermove',e=>{if(e.buttons===1&&e.target.id==='world')look(e.movementX,e.movementY)})
 }
 press(k){this.held[k]=true;this.fire(k)}
 pad(){
   const p=this.p,pad=Array.from(navigator.getGamepads?.()||[]).find(Boolean)
   const button=j=>pad?.buttons[j]?.value??0
   const axis=j=>pad?.axes[j]??0
   const pedal=(idx,b)=>idx<0?button(b):pad?clamp((1-axis(idx))*.5):0
   if(pad)for(const [k,j] of Object.entries({up:5,down:4,pause:9,reset:3,wiper:2,lights:1})){
     if(button(j)>.5&&!this.last[k])this.fire(k)
     this.last[k]=button(j)>.5
   }
   const val=axis(p.steerAxis),dead=p.dead/100
   const stick=Math.sign(val)*clamp((Math.abs(val)-dead)/(1-dead))
   const h=this.held
   return {gas:h.gas?1:pedal(p.throttleAxis,7),brake:h.brake?1:pedal(p.brakeAxis,6),
     hand:!!h.hand||button(0)>.5,horn:!!h.horn,clutch:!!h.clutch,
     steer:h.left?-1:h.right?1:stick,wheel:!!pad&&(p.throttleAxis>=0||p.brakeAxis>=0)}
 }
}
