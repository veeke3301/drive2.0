import {keys,touch} from './input.js'
import {formatTime,FINISH} from './route.js'
const paths={
 road:'M7 3 2 21M17 3l5 18M12 3v3m0 4v4m0 4v3',
 infinity:'M12 12C9 7 8 6 6 6a6 6 0 0 0 0 12c5 0 7-12 12-12a6 6 0 0 1 0 12c-2 0-3-1-6-6Z',
 flag:'M5 22V3m0 1c6-5 8 4 15 0v11c-7 4-9-5-15 0m5-12v11m5-9v11M5 9c6-5 8 4 15 0',
 telegram:'M2 11 22 3l-4 18-8-6 7-7-10 6zM10 15l-1 5 4-3',
 settings:'M3 6h5m5 0h8M3 18h10m5 0h3M3 12h1m5 0h12M13 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M9 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M18 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0',
 rain:'M6 14a4 4 0 0 1 0-8A6 6 0 0 1 17 7a4 4 0 1 1 1 8M9 13l-2 5m7-5-3 8m6-4-1 3',
 full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',right:'M5 12h14m-6-6 6 6-6 6',pause:'M8 5v14m8-14v14'
}
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'
const settings={
 'Заезд':[['day','Время суток',['Утро','День','Вечер','Ночь','Смена суток']],['manual','Механическая коробка'],['assist','Помощь при заносе и пробуксовке',0,100],['sensitivity','Чувствительность руля',1,100],['traffic','Встречный трафик'],['score','Очки дрифта'],['fuel','Расход топлива'],['smoke','Действие «Закурить»']],
 'Камера':[['fov','Поле зрения, °',48,90],['height','Высота посадки, мм',-48,60],['seat','Сдвиг сиденья, мм',-50,95],['shake','Вибрации камеры'],['hud','Интерфейс в заезде']],
 'Графика':[['resolution','Высота рендера',{0:'По экрану',720:'720p',1080:'1080p',1440:'1440p',2160:'2160p'}],['scale','Масштаб рендера, %',50,150],['fps','Лимит FPS',{0:'Без лимита',30:30,60:60,90:90,120:120,144:144,240:240}],
 ...(window.driveDesktop?[['vsync','Вертикальная синхронизация после перезапуска']]:[]),
 ['aa','Сглаживание MSAA',{0:'Выкл.',2:'2×',4:'4×'}],['blur','Размытие в движении',0,100],['dof','Глубина резкости в меню и фото',0,100],['shadow','Тени',{0:'Выкл.',512:'Низкие',1024:'Средние',2048:'Высокие',4096:'Ультра'}],['view','Дальность обзора, м',96,336],['texture','Фильтрация текстур',{1:'1×',4:'4×',8:'8×',16:'16×'}],['forest','Густота леса, %',45,150],['reflection','Отражения в лужах',0,100],['exposure','Экспозиция',70,145],['fog','Плотность тумана',0,100]],
 'Звук':[['engine','Двигатель',0,100],['ambient','Окружение',0,100],['rain','Дождь',0,100],['music','Музыка',0,100],['ui','Интерфейс',0,100]],
 'Руль':[['steerAxis','Ось руля',0,15],['throttleAxis','Ось газа, −1 для триггера',-1,15],['brakeAxis','Ось тормоза, −1 для триггера',-1,15],['dead','Мёртвая зона, %',0,40]],
 'Клавиши':[]
}
const btn=(k,title,cls='pill')=>'<button class="'+cls+'" data-act="'+k+'">'+title+'</button>'
const logo='<div class="logo"><i class="stripe"></i>DRIVE<em>2.0</em></div>'
export class UI{
 constructor(p,fire,input){
   this.p=p;this.input=input
   this.root=document.createElement('main');this.root.id='ui';this.root.className=touch?'mobile':''
   document.body.append(this.root)
   this.root.innerHTML='<div class="load">'+logo+'<small>Загружаем осенний лес…</small></div>'
   this.root.onclick=e=>{const target=e.target.closest('[data-act]');if(!target)return
     const id=target.dataset.act
     if(id.startsWith('tab:'))this.settings(id.slice(4))
     else if(id.startsWith('key:')){input.rebind=id.slice(4);target.textContent='Нажми клавишу'}
     else if(!target.classList.contains('pad'))fire(id)
   }
   this.root.oninput=e=>{
     let el=e.target,k=el.dataset.setting;if(!k)return
     p[k]=el.type==='checkbox'?el.checked:+el.value
     if(el.type==='range')el.nextElementSibling.textContent=el.value
     if(k==='vsync')window.driveDesktop?.vsync(p[k])
     fire('save')
   }
 }
 show(mode,state){
   const p=this.p
   if(mode==='home'){
     this.root.innerHTML='<div class="veil"></div><header class="top">'+logo+'<nav><a target="_blank" rel="noopener" href="https://t.me/+EKJbblEFO5RkODE6" aria-label="Telegram автора">'+icon('telegram')+'<span>Канал автора</span></a>'+btn('settings',icon('settings')+'<span>Настройки</span>')+btn('full',icon('full'),'icon')+'</nav></header>'+
       '<section class="start">'+btn('free','<i class="tile">'+icon('infinity')+'</i><div><b>Бесконечный заезд</b><small>'+(p.resume>30?'Продолжить с '+(p.resume/1000).toFixed(2)+' км':'Свободная поездка')+'</small></div>'+icon('right'),'choice')+
       btn('sprint','<i class="tile">'+icon('flag')+'</i><div><b>Спринт</b><small>2,5 км · '+(p.best?'Рекорд '+formatTime(p.best):'На время')+'</small></div>'+icon('right'),'choice')+'</section>'+
       '<footer class="lower"><span>'+icon('rain')+'Северный лес　/　Октябрь</span>'+(window.driveDesktop?btn('exit','Выйти из игры',''):'<span>BMW E34　·　RWD</span>')+'</footer>'
   }else if(mode==='drive'){
     this.root.innerHTML='<div class="hud"><div><span class="speed"></span><span class="gear"></span><div class="rev"><i></i></div><small class="status"></small></div><div class="trip"></div></div><div class="toast"></div>'
     if(touch){
       const pad=(id,txt,cls='')=>btn(id,txt,'pad '+cls)
       this.root.innerHTML+=btn('pause',icon('pause'),'icon pauseIcon')+'<div class="pads"><div>'+pad('left',icon('right'),'tall left')+pad('right',icon('right'),'tall')+'</div><div>'+pad('down','−')+pad('up','+')+pad('hand','Ручник')+pad('brake','Тормоз','tall')+pad('gas','Газ','tall')+'</div></div>'
       for(const el of this.root.querySelectorAll('.pad')){
         el.setAttribute('aria-label',keys[el.dataset.act][1]);el.onpointerdown=e=>{e.preventDefault();el.setPointerCapture(e.pointerId);this.input.press(el.dataset.act);el.classList.add('down')}
         el.onlostpointercapture=()=>{el.classList.remove('down');this.input.held[el.dataset.act]=false}
       }
     }
   }else if(mode==='pause'||mode==='finish'){
     const end=mode==='finish'
     this.root.innerHTML='<div class="modal"><div class="panel"><div class="overline">DRIVE 2.0　 /　'+(state.sprint?'Спринт':'Свободный заезд')+'</div><h1>'+(end?'Финиш　'+formatTime(state.elapsed):'Пауза')+'</h1>'+
       (end?'<p>Лучшее время　'+formatTime(p.best)+'</p>':'<small>Тяни мышью для обзора. Клавиши можно поменять в настройках.</small>')+
       '<div class="stack">'+(end?'':btn('resume','Продолжить','pill primary'))+btn('retry','Начать заново')+
       (end?'':btn('photo','Фоторежим')+btn('recover','Вернуть машину на дорогу'))+btn('settings','Настройки')+btn('home','В главное меню')+'</div></div></div>'
   }else if(mode==='photo'){
     this.root.innerHTML='<div class="photoBar"><span>Тяни для обзора</span><label>Зум<input type="range" min="18" max="74" value="36" id="zoom"></label>'+btn('snap','Сохранить кадр','pill primary')+btn('resume','Назад')+'</div>'
     this.root.querySelector('#zoom').oninput=e=>state.photo.fov=+e.target.value
   }
   for(const el of this.root.querySelectorAll('.icon'))el.setAttribute('aria-label',el.dataset.act==='full'?'На весь экран':'Пауза')
 }
 settings(tab='Заезд'){
   this.tab=tab;this.input.rebind=''
   let body=''
   for(const [k,name,a,b] of settings[tab]){
     const v=this.p[k],attr='data-setting="'+k+'"'
     if(typeof a==='object')body+='<label>'+name+'<select '+attr+'>'+Object.entries(a).map(([id,t])=>'<option value="'+id+'" '+(+id===v?'selected':'')+'>'+t+'</option>').join('')+'</select></label>'
     else if(typeof a==='number')body+='<label>'+name+'<span><input '+attr+' type="range" min="'+a+'" max="'+b+'" value="'+v+'"><output>'+v+'</output></span></label>'
     else body+='<label>'+name+'<input '+attr+' type="checkbox" '+(v?'checked':'')+'></label>'
   }
   if(tab==='Клавиши')for(const [id,[code,label]] of Object.entries(keys))body+='<label>'+label+btn('key:'+id,this.p.bindings[id].replace('Key',''),'key')+'</label>'
   this.root.innerHTML='<div class="modal"><div class="panel wide"><h1>Настройки</h1><div class="tabs">'+Object.keys(settings).map(k=>btn('tab:'+k,k,k===tab?'on':'')).join('')+'</div>'+body+'<div class="stack">'+btn('back','Готово','pill primary')+'</div></div></div>'
 }
 message(str){
   const el=this.root.querySelector('.toast');if(!el)return
   el.textContent=str;clearTimeout(this.timeout);this.timeout=setTimeout(()=>el.textContent='',2100)
 }
 hud(c,v,i,state){
   const find=k=>this.root.querySelector('.'+k)
   const hud=find('hud');if(!hud)return
   hud.hidden=!this.p.hud;hud.style.display=this.p.hud?'flex':'none'
   if(!this.p.hud)return
   find('speed').textContent=Math.round(Math.abs(c.u)*3.6)
   find('gear').textContent=c.park?'P':c.gear<0?'R':c.gear||'N'
   find('rev i').style.width=c.rpm/68.5+'%'
   find('status').textContent='КМ/Ч'+(i.hand?' · РУЧНИК':'')+(v.lights?' · '+(v.lights===1?'БЛИЖНИЙ':'ДАЛЬНИЙ'):'')+(v.wiper?' · ≋ '+v.wiper:'')
   find('trip').innerHTML=(state.sprint?formatTime(state.elapsed):(c.meters/1000).toFixed(2)+' KM')+'<small>'+
     (state.sprint?Math.max(0,Math.round(FINISH-c.s))+' М ДО ФИНИША':'')+(c.drift>1&&this.p.score?'　ДРИФТ '+Math.floor(c.drift):'')+'</small>'
 }
}
