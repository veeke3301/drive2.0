import * as T from 'three'
import {V,pi,group,mat,flat,box,mesh,disk,ring,rod,pipe,bake,canvas,decal,surface,ellipse,put} from './mesh.js'
import {dark,rubber,trim,chrome,leather,steel,emblem} from './body.js'
import {clamp,mix} from './route.js'
const orange=flat(0xff9d44),line=mat(0x585457),wood=mat(0x522d1b,.25,.13)
const seat=mat(0x382f2a,.68)
function label(p,txt,x,y,z,w,h,col='#ff9f54',bg='#14110f'){
 const map=canvas(512,96,(ctx,W,H)=>{
    ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);ctx.fillStyle=col;ctx.textAlign='center'
    ctx.font='600 64px monospace';ctx.fillText(txt,W/2,70)
 })
 return decal(p,flat(0xffffff,{map}),x,y,z,w,h)
}
function dial(p,x,y,r,steps,unit,mult,small=false){
 const map=canvas(512,512,c=>{
   c.fillStyle='#101115';c.fillRect(0,0,512,512);c.translate(256,256)
   c.textAlign='center';c.textBaseline='middle'
   c.shadowBlur=6;c.shadowColor='#fb7e29'
   const n=small?8:steps*5
   for(let i=0;i<=n;i++){
     const a=(i/n-.5)*(small?2.45:4.54)
     c.save();c.rotate(a)
     c.fillStyle=i/n>.84&&unit!=='km/h'?'#ff3e1a':'#ffe3bd'
     c.fillRect(-2,-229,i%5?3:6,i%5?14:28)
     c.restore()
     if(i%5===0&&!small){
       c.fillStyle='#ffd2a3';c.font='bold 34px sans-serif';c.fillText(i/5*mult,Math.sin(a)*169,-Math.cos(a)*169)
     }
   }
   c.fillStyle='#ffae70';c.font=small?'54px sans-serif':'bold 25px sans-serif'
   c.fillText(unit,0,small?67:89)
 })
 disk(p,trim,x,y,0,r,.01)
 ring(p,line,x,y,.007,r,.0018)
 mesh(p,new T.CircleGeometry(r*.968,56),flat(0xffffff,{map}),x,y,.007)
 const pointer=group(p,x,y,.01)
 box(pointer,orange,0,r*.38,0,.00185,r*.97,.0012)
 disk(pointer,rubber,0,0,.001,r*.124,.004)
 return val=>pointer.rotation.z=(.5-clamp(val))*(small?2.45:4.54)
}
function seatAt(base,x,z){
 const p=group(base,x,0,z)
 box(p,seat,0,.39,0,.57,.194,.56,.08)
 box(p,seat,0,.685,.225,.566,.66,.156,.073).rotation.x=.17
 box(p,seat,0,1.114,.308,.32,.184,.128,.059)
 for(const d of [-1,1]){
   rod(p,chrome,V(.088*d,.957,.26),V(.088*d,1.08,.277),.011)
   ellipse(p,seat,d*.214,.711,.155,.073,.293,.111).rotation.x=.21
 }
 for(let i=-3;i<=3;i++)box(p,line,.047*i,.702,.137,.002,.495,.009).rotation.x=.17
}
export function cockpit(parent){
 const p=group(parent),body=group(p),cx=-.372
 box(body,dark,0,.277,.17,1.56,.082,2.77,.028)
 box(body,dark,0,.542,-.903,1.58,.489,.38,.064)
 box(body,trim,0,.743,-.801,1.566,.128,.436,.06)
 box(body,leather,0,.54,-.751,1.528,.214,.304,.049)
 box(body,wood,0,.649,-.587,1.53,.048,.043,.018)
 box(body,steel,0,.685,-.588,1.51,.006,.02)
 box(body,rubber,.436,.526,-.588,.492,.144,.039,.018)
 box(body,steel,.436,.564,-.561,.074,.014,.006)
 box(body,leather,0,.398,-.212,.301,.251,1.28,.071)
 box(body,wood,0,.513,-.137,.275,.047,.622,.022)
 box(body,leather,0,.568,.385,.251,.161,.46,.05)
 for(const d of [-1,1]){
   seatAt(body,d*.37,.285);seatAt(body,d*.37,1.044)
   box(body,leather,d*.786,.571,.214,.104,.489,2.527,.044)
   box(body,wood,d*.733,.734,-.153,.024,.043,1.21,.009)
   box(body,trim,d*.704,.585,-.108,.104,.081,.692,.033)
   box(body,chrome,d*.713,.689,-.324,.031,.023,.131,.011)
   box(body,rubber,d*.764,.805,-.246,.065,.044,1.454,.015)
   rod(body,dark,V(d*.756,.781,-1.03),V(d*.625,1.373,-.431),.047)
 }
 for(const x of [-.535,-.416,-.291])box(body,rubber,x,.387,-.724,.071,.133,.032,.011).rotation.x=-.24
 // Binnacle, driver's instrument panel and separate analogue needles
 const cluster=group(body,cx,.766,-.553)
 cluster.rotation.x=-.18
 box(cluster,rubber,0,0,-.045,.477,.202,.164,.054)
 box(cluster,dark,0,.097,-.011,.437,.035,.228,.017)
 box(cluster,dark,0,0,.034,.45,.175,.017,.008)
 const dials=group(p,cx,.766,-.553);dials.rotation.x=-.18
 const dialPlate=group(dials,0,.009,.045)
 const speed=dial(dialPlate,-.071,0,.068,12,'km/h',20)
 const rpm=dial(dialPlate,.071,0,.068,7,'1/min x1000',1)
 const fuel=dial(dialPlate,-.173,0,.032,5,'L',1,true)
 const temp=dial(dialPlate,.173,0,.032,5,'°C',1,true)
 label(cluster,'E34    CHECK',0,-.068,.046,.128,.014)
 for(let i=0;i<7;i++)box(cluster,i<5?flat(0x60b85c):orange,-.034+i*.011,-.053,.046,.008,.003,.001)
 function vent(x,y,w){
   box(body,rubber,x,y,-.566,w,.082,.08,.019)
   for(let i=-3;i<=3;i++)box(body,line,x,y+i*.009,-.523,w*.91,.003,.011)
   box(body,trim,x,y,-.516,.013,.067,.013,.004)
 }
 vent(.007,.744,.142);vent(.166,.744,.142);vent(.676,.739,.124);vent(-.678,.723,.112)
 const consolePanel=group(body,.052,.599,-.537)
 consolePanel.rotation.set(-.19,-.17,0)
 box(consolePanel,dark,0,0,0,.288,.195,.093,.017)
 label(consolePanel,'BAVARIA   C  BUSINESS',0,.068,.048,.222,.018,'#d7c8b7')
 label(consolePanel,'FM    89.4    STEREO',.009,.035,.048,.171,.028)
 for(let i=0;i<9;i++)box(consolePanel,trim,-.1+i*.025,.006,.05,.021,.015,.013,.004)
 for(let i=-1;i<=1;i++){
   disk(consolePanel,rubber,i*.084,-.055,.052,.033,.019)
   ring(consolePanel,line,i*.084,-.055,.063,.029,.0018)
   box(consolePanel,orange,i*.084,-.037,.066,.002,.012,.003)
 }
 for(let i of [-1,1])disk(consolePanel,line,i*.119,.036,.055,.018,.021)
 const centerMirror=group(p,.023,1.262,-.593)
 rod(centerMirror,dark,V(0,0,0),V(0,.093,-.059),.011)
 centerMirror.rotation.set(.068,-.16,0)
 box(centerMirror,dark,0,0,0,.263,.077,.037,.017)
 const mirror=decal(centerMirror,flat(0x909597),0,0,.02,.245,.063)
 const knob=group(p,-.012,.542,-.242)
 disk(knob,rubber,0,.028,0,.025,.069,'y',20,.063)
 rod(knob,steel,V(0,.054,0),V(0,.135,0),.01)
 ellipse(knob,dark,0,.146,0,.04,.05,.037)
 label(knob,'1 3 5',0,.189,.011,.049,.016).rotation.x=-1.05
 const brake=group(p,-.105,.529,.105)
 box(brake,dark,0,.033,-.116,.038,.038,.28,.016)
 disk(brake,chrome,0,.032,-.26,.011,.02)
 for(let i=0;i<4;i++)box(body,trim,.091,.545,-.197+i*.047,.032,.014,.04,.005)
 for(let i of [-1,1]){
   rod(body,dark,V(cx,.688,-.465),V(cx+.222*i,.702,-.45),.009)
   box(body,dark,cx+.224*i,.709,-.452,.059,.03,.044,.014)
 }
 const column=group(p,cx,.731,-.354);column.rotation.x=-.385
 disk(column,rubber,0,0,-.095,.071,.19)
 const wheel=group(column)
 ring(wheel,dark,0,0,0,.183,.017)
 ring(wheel,line,0,0,.007,.17,.0014)
 for(let i=0;i<104;i++){
   const a=pi*i/52
   rod(wheel,steel,V(.17*Math.cos(a),.17*Math.sin(a),.01),V(.17*Math.cos(a+.024),.17*Math.sin(a+.024),.01),.00065)
 }
 for(const d of [-1,1]){
   box(wheel,dark,d*.117,.007,0,.128,.053,.041,.016).rotation.z=d*.077
   box(wheel,trim,d*.113,.012,.022,.088,.023,.004,.002).rotation.z=d*.077
   box(wheel,dark,d*.042,-.109,0,.035,.138,.042,.016).rotation.z=d*.22
 }
 box(wheel,dark,0,0,.012,.182,.134,.061,.03)
 box(wheel,leather,0,0,.042,.149,.106,.017,.008)
 emblem(wheel,0,.012,.054,.027)
 label(wheel,'S R S',0,-.034,.052,.037,.008,'#93918b','#222124')
 bake(wheel);bake(body)
 const light=put(p,new T.PointLight(0xffbf89,0,1.7),0,1.27,.14)
 const glow=put(p,new T.PointLight(0xff7223,.039,.62),-.36,.818,-.428)
 return {p,mirror,column,wheel,knob,brake,update(c,i,controls){
   wheel.rotation.z=-c.steer*12.8
   knob.rotation.z=-.29*(Math.floor((c.gear-1)/2)-1)*Number(c.gear>0)
   knob.rotation.x=(c.gear?c.gear%2?-.21:.21:0)*Math.cos(c.shiftTime*12)
   brake.rotation.x=(i.hand||c.park)?.48:.065
   speed(Math.abs(c.u)*3.6/240);rpm(c.rpm/7000);fuel(c.fuel/80);temp(c.temp/125)
   light.intensity=controls.cabin?.31:0;glow.intensity=controls.lights?.044:.007
 }}
}
