import './style.css'
import {Car,DT} from './physics.js'
import {clamp,FINISH} from './route.js'
import {Sound} from './sound.js'
import {Input,load,save} from './input.js'
import {View} from './render.js'
import {UI} from './ui.js'

const p=load(),view=new View(),sound=new Sound()
const state={mode:'load',sprint:false,elapsed:0,photo:null}
let car=new Car(),controls={},previous='home',dirty=true,last=0,acc=0,checkpoint=0
const input=new Input(p,fire,(x,y)=>{
 if(state.photo){state.photo.angle-=x*.007;state.photo.y=clamp(state.photo.y+y*.009,.32,4);dirty=true}
 if(state.mode==='drive'){view.look[0]=clamp(view.look[0]-x*.004,-1.47,1.47);view.look[1]=clamp(view.look[1]-y*.004,-.76,.46)}
})
const ui=new UI(p,fire,input)
const mist=document.createElement('div');mist.id='defrost';document.body.append(mist)
const defaults=()=>({wiper:1,lights:1,window:false,heater:false,hazard:false,fogLights:false,radio:false,cabin:false})
function persist(){
 if(!state.sprint&&state.mode!=='home'&&state.mode!=='load'){
   p.resume=Math.max(0,car.s);p.litres=car.fuel;p.distance=car.meters
 }
 save(p)
}
function show(mode){
 state.mode=mode;dirty=true;input.held={};view.look=[0,0]
 if(mode!=='photo')state.photo=null
 if(mode==='settings')ui.settings()
 else ui.show(mode,state)
 last=performance.now();acc=0
}
function start(sprint,restart=false){
 state.sprint=sprint;state.elapsed=0;checkpoint=0
 const resume=!sprint&&!restart&&p.resume>30
 car=new Car(resume?p.resume:0)
 if(resume){car.fuel=p.litres||80;car.meters=p.distance||0}
 view.traffic.root.visible=false;view.next=car.s+158;view.lastMirror=-10;view.sideIndex=0
 view.arms.action='';view.arms.lastShift=0;controls=defaults()
 show('drive')
 if(restart)persist()
 if(!ui.root.classList.contains('mobile'))ui.message('Газ · '+p.bindings.gas.replace('Key','')+'　　 Тормоз · '+p.bindings.brake.replace('Key','')+'　　 Пауза · '+p.bindings.pause.replace('Escape','Esc'))
}
function fire(k){
 const mode=state.mode
 if(mode==='load')return
 if(k==='blur'){if(mode==='drive')fire('pause');return}
 if(k==='save'){save(p);sound.volume=p.ui/100;return}
 if(k==='rebound'){ui.settings('Клавиши');return}
 sound.start().catch(console.warn)
 if(k==='full'){
   if(document.fullscreenElement)document.exitFullscreen()
   else document.documentElement.requestFullscreen?.().catch(()=>{})
   return
 }
 if(k==='exit'){window.driveDesktop?.exit();return}
 if(k==='pause'){
   if(mode==='settings')k='back'
   else if(mode==='drive'){persist();show('pause');return}
   else if(mode==='photo'||mode==='pause')k='resume'
 }
 if(k==='settings'){previous=mode;show('settings');return}
 if(k==='back'){view.configure(p);show(previous);return}
 if(k==='home'){persist();car=new Car();controls=defaults();state.sprint=false;show('home');return}
 if(k==='free'||k==='sprint'||k==='retry'){start(k==='retry'?state.sprint:k==='sprint',k==='retry');return}
 if(k==='recover'){car.reset();if(!car.fuel){car.fuel=80;car.running=true}show('drive');return}
 if(k==='resume'){show('drive');return}
 if(k==='photo'&&['pause','drive','photo'].includes(mode)){
   if(mode==='photo'){show('drive');return}
   state.photo={angle:.78,dist:6.5,fov:36,y:1.28,target:.65};show('photo');return
 }
 if(k==='snap'){
   const a=document.createElement('a');a.href=view.renderer.domElement.toDataURL('image/png');a.download='Drive2-'+Date.now()+'.png';a.click();return
 }
 if(mode!=='drive')return
 const toggle={window:'Окно',hazard:'Аварийка',radio:'Радио',fogLights:'Противотуманные фары',heater:'Обогрев стекла',cabin:'Свет в салоне'}
 if(k in toggle){controls[k]=!controls[k];ui.message(toggle[k]+(controls[k]?' · Вкл':' · Выкл'));view.arms.act(k);sound.hit()}
 else if(k==='lights'||k==='wiper'){
   controls[k]=(controls[k]+1)%3;view.arms.act(k);sound.hit()
   ui.message((k==='lights'?['Фары выключены','Ближний свет','Дальний свет']:['Дворники выключены','Дворники · I','Дворники · II'])[controls[k]])
 }
 else if(k==='center')view.look=[0,0]
 else if(k==='up'||k==='down'){if(p.manual)car.shift(car.gear+(k==='up'?1:-1));else ui.message('Включён автомат · МКПП в настройках')}
 else if(k==='reset'){car.reset();view.look=[0,0];if(!car.fuel){car.fuel=80;car.running=true}ui.message('Автомобиль возвращён на трассу')}
 else if(k==='hud'){p.hud=!p.hud;save(p)}
 else if(k==='park'){car.park=!car.park;ui.message(car.park?'Парковка':'Ручник отпущен')}
 else if(k==='ignition'){car.running=!!car.fuel&&!car.running;view.arms.act('ignition');sound.hit(94,.45);ui.message(car.running?'Двигатель запущен':'Двигатель заглушён')}
 else if(k==='smoke'&&p.smoke){view.arms.act('smoke');controls.window=true}
}
function frame(now){
 requestAnimationFrame(frame)
 const delta=Math.max(0,(now-last)/1000)
 if(!dirty&&p.fps&&delta<1/p.fps-.0005)return
 last=now
 const i=input.pad(),drive=state.mode==='drive',active=drive||state.mode==='home'
 if(!active&&!dirty&&state.mode!=='photo')return
 const dt=active?Math.min(delta,.125):0
 if(drive){
   acc+=dt
   while(acc>=DT){
     car.step(DT,i,p,view.weather.wet)
     if(state.sprint&&(state.elapsed>0||i.gas||car.s>.25))state.elapsed+=DT
     acc-=DT
     if(state.sprint&&car.s>=FINISH){
       p.best=Math.min(state.elapsed,p.best||Infinity);save(p);show('finish');break
     }
   }
   if(!state.sprint&&car.clock-checkpoint>5){checkpoint=car.clock;persist()}
   ui.hud(car,controls,i,state)
 }
 sound.update(car,i,controls,p,view.weather.wet,state.mode)
 view.update(dt,car,controls,i,state.mode,state.sprint,state.photo)
 mist.style.opacity=drive?view.weather.fog:0
 dirty=false
}
window.addEventListener('resize',()=>{if(state.mode!=='load'){view.configure(p);dirty=true}})
window.addEventListener('pagehide',persist)
window.addEventListener('wheel',e=>{if(state.photo){state.photo.dist=clamp(state.photo.dist+e.deltaY*.005,3.8,11);dirty=true}})
async function run(){
 await view.init(p);controls=defaults();show('home')
 if(location.hash==='#qa')window.qa={view,get car(){return car},get controls(){return controls},state,p,input,fire}
 requestAnimationFrame(frame)
}
run().catch(e=>{console.error(e);ui.root.querySelector('small').textContent='Не удалось загрузить 3D. Проверь поддержку WebGL 2 и аппаратное ускорение. '+e.message})
