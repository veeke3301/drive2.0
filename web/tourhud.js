// Shared driving instruments and touch controls.
let tourDeck;
function tourDial(max,count,caption){
  let ticks="";
  const at=(a,r)=>[60+r*Math.sin(a),60-r*Math.cos(a)];
  for(let n=0;n<=count*5;n++){
    const angle=(-129+258*n/(count*5))*Math.PI/180;
    const major=n%5===0,ink=n>=count*4?"#fa574c":"white";
    const [x,y]=at(angle,38);
    ticks+='<path stroke="'+ink+'" stroke-width="'+(major?1.4:.6)+'" d="M'+at(angle,major?44:48)+'L'+at(angle,51)+'"/>';
    if(major)ticks+='<text x="'+x+'" y="'+(y+3)+'">'+Math.round(n*max/(count*5))+'</text>';
  }
  return `<svg viewBox="0 0 120 108"><path d="M17 95A55 55 0 1 1 103 95" stroke="#fff9" stroke-width="1" fill="#06090d56"/>
  ${ticks}<text x="60" y="46" style="font-size:7px">${caption}</text>
  <g class="tourPointer"><path d="M58 67L59.5 9H60.5L62 67Z" fill="#ff372c"/><circle cx="60" cy="60" r="3" fill="#111" stroke="#a9acb4"/></g></svg>`;
}
function tourCreate(ui,settings){
  const host=document.createElement("section");
  host.id="tourDeck";
  const pad=(key,icon)=>'<button data-hold="'+key+'" aria-label="'+Jf[key][1]+'">'+icon+'</button>';
  host.innerHTML=`<style>
#ui:has(#tourDeck) .hud .trip,#ui:has(#tourDeck) .hud .status{position:absolute;inset:auto;left:var(--hudEdge,2vw);top:2vh;display:flex;gap:8px;align-items:center;font:600 12px system-ui;color:white;text-shadow:0 1px 3px #000;background:#080e1673;border-radius:10px;padding:5px 9px;max-width:39vw}
#ui:has(#tourDeck) .hud .trip>*{font:inherit}
#ui:has(#tourDeck) .hud .status{top:calc(2vh + 34px)}
#ui:has(#tourDeck) .hud .status:empty,#ui:has(#tourDeck) .hud .trip:has(span:empty){display:none}
#ui:has(#tourDeck)>.more,#ui:has(#tourDeck)>.pauseIcon{right:max(.8vw,env(safe-area-inset-right));width:clamp(34px,6.6vh,52px);height:clamp(34px,6.6vh,52px);min-height:0;top:2vh}
#ui:has(#tourDeck)>.more{top:calc(3.2vh + clamp(34px,6.6vh,52px))}
#ui:has(#tourDeck)>#quick{z-index:25}
#ui #tourDeck{--dial:min(27vh,17vw);--wheel:min(31vh,20vw);--btn:clamp(32px,6.4vh,58px);--edge:max(1.7vw,env(safe-area-inset-left));position:absolute;inset:0;pointer-events:none;color:white;font:600 14px/1 system-ui;user-select:none;touch-action:none}
#tourDeck [hidden]{display:none!important}
#tourDeck button{pointer-events:auto;background:none;display:grid;place-items:center;min-height:0;padding:0;touch-action:none;box-shadow:none;border:0;border-radius:0;color:white;line-height:1;font-family:inherit}
#tourDeck svg{display:block;width:100%;height:auto;overflow:visible}
#tourDeck button>*{pointer-events:none}
#tourDeck .tourRead{position:absolute;display:flex;align-items:flex-start;top:1.6vh;right:max(7vw,calc(var(--btn) + 2.6vw));text-shadow:0 1px 3px #000,0 0 6px #0008}
#tourDeck .tourNumbers{position:relative;isolation:isolate;min-width:1.75em;text-align:right;font:italic 800 calc(var(--dial)*.32)/.97 Barlow,system-ui;font-variant-numeric:tabular-nums;padding-top:.12em}
#tourDeck .tourNumbers:before{content:"";position:absolute;inset:.04em -.17em -.04em -.3em;transform:skewX(-6deg);border-radius:.12em;background:linear-gradient(90deg,transparent,#03050b80 65%,#03050b59);z-index:-1}
#tourDeck .tourNumbers i{font-size:.92em;font-weight:450}
#tourDeck .tourNumbers small{font-size:.23em;font-weight:650;letter-spacing:.07em;margin-left:.4em}
#tourDeck .tourNumbers b{display:block;font-weight:800}
#tourDeck .tourNumbers span{display:block;font:600 italic max(9px,calc(var(--dial)*.071))/1.4 system-ui;letter-spacing:.1em}
#tourDeck .tourDials{width:var(--dial);text-align:center;filter:drop-shadow(0 1px 1.4px #0009)}
#tourDeck .tourDials svg+svg{width:71%;margin:-8% auto 0}
#tourDeck .tourDials svg{stroke:none!important}#tourDeck text{stroke:none!important;text-anchor:middle;fill:white;font:600 9px system-ui}
#tourDeck .tourMap{position:absolute;top:26vh;left:var(--edge);width:min(28vh,20vw);opacity:.88;mask-image:radial-gradient(closest-side,black 68%,transparent)}
#tourDeck .tourWheel{position:absolute;bottom:max(11.5vh,calc(var(--btn) + 2vh));left:calc(var(--edge) + 3vw);width:var(--wheel);aspect-ratio:1;border-radius:50%;opacity:.74}
#tourDeck .tourWheel:active{opacity:.94}
#tourDeck .tourFoot{position:absolute;bottom:max(13vh,env(safe-area-inset-bottom));right:max(6vw,env(safe-area-inset-right));display:grid;grid-template-columns:repeat(2,min(11vh,8vw));gap:1.8vh 2.2vw}
#tourDeck .tourFoot button{position:relative;height:min(24vh,17vw);opacity:.79}
#tourDeck .tourFoot [data-hold=gas],#tourDeck .tourFoot [data-hold=brake]{background:radial-gradient(circle,#111721bc 29%,#acaeb675 34%,transparent 38%) 50% 12%/35% 20% repeat-y,radial-gradient(circle,#111721bc 29%,#acb7cb75 34%,transparent 38%) 24% 0%/32% 20% repeat-y,radial-gradient(circle,#111721bc 29%,#acb7cb75 34%,transparent 38%) 76% 0%/32% 20% repeat-y,linear-gradient(165deg,#070910ce,#0609138f);border:1px solid #fff6;border-radius:12% 12% 6% 6%;transform:perspective(260px) rotateX(10deg);box-shadow:inset 0 -2vh #11131d6b}
#tourDeck .tourFoot [data-hold=gas]{transform:perspective(260px) rotateX(10deg) skew(-4deg)}
#tourDeck .tourFoot button:active{opacity:1;color:#71ffc4}
#tourDeck .tourFoot [data-hold=hand]{height:min(10vh,8vw);width:145%;align-self:end}
#tourDeck .tourFoot [data-hold=hand]:active{transform:rotate(-14deg);transform-origin:bottom left}
#tourDeck .tourFoot button:after{content:"";position:absolute;inset:auto 0 0;height:var(--force,0);background:linear-gradient(0deg,#4cc8ff70,#4cc8ff18);border-radius:8%}
#tourDeck .tourFoot [data-hold=brake]:after{background:linear-gradient(0deg,#ff4b3b85,#ff241418)}
#tourDeck .tourFoot [data-hold=up],#tourDeck .tourFoot [data-hold=down],#tourDeck .tourFoot [data-hold=clutch]{height:var(--btn);width:var(--btn);align-self:center;justify-self:end;background:#0a1018bb;border:1px solid #fffa;border-radius:50%;font-size:calc(var(--btn)*.67)}
#tourDeck .tourFoot [data-hold=up]{color:#44ffad}
#tourDeck .tourFoot [data-hold=down]{position:absolute;right:110%;top:1vh}
#tourDeck .tourFoot [data-hold=clutch]{position:absolute;right:108%;bottom:0;font:700 12px system-ui}
#tourDeck .tourShortcuts{position:absolute;bottom:max(.7vh,env(safe-area-inset-bottom));left:var(--edge);display:flex;background:linear-gradient(90deg,#05070898,#0a0a124f);border-radius:15px}
#tourDeck .tourShortcuts button{width:var(--btn);height:var(--btn);color:#fff9}
#tourDeck .tourShortcuts svg{width:69%;stroke:currentColor;fill:none;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
#tourDeck .tourShortcuts [aria-pressed=true]{color:#64f6ae}
#tourDeck .tourShortcuts [data-act=hazard][aria-pressed=true]{color:#ff7152}
@media(orientation:portrait){#ui #tourDeck{--dial:24vw;--wheel:32vw}#tourDeck .tourFoot{grid-template-columns:repeat(2,12vw)}#tourDeck .tourFoot button{height:27vw}#tourDeck .tourWheel{bottom:15vh;left:var(--edge)}#tourDeck .tourRead{right:13vw}}
#tourDeck .tourArrows{position:absolute;display:flex;gap:min(1.45vw,2.4vh);bottom:max(9.8vh,calc(var(--btn) + max(.7vh,env(safe-area-inset-bottom)) + 8px));left:max(3.2vw,var(--edge))}
#tourDeck .tourArrows button{
  width:min(14.5vw,17vh);aspect-ratio:1;border-radius:32%;color:#f8fbff;
  background:linear-gradient(145deg,#ffffff26,transparent 52%),linear-gradient(165deg,#19263580,#060d18ac);
  border:1px solid #ffffff59;backdrop-filter:blur(5px);
  box-shadow:inset 0 1px 1px #ffffff66,inset 0 -2px 6px #0002,0 4px 12px #0002;
}
#tourDeck .tourArrows svg{
  width:47%;stroke:currentColor;fill:none;stroke-width:3.2;stroke-linecap:round;stroke-linejoin:round;
  filter:drop-shadow(0 2px 2px #0006);transition:transform 80ms ease-out
}
#tourDeck .tourArrows button:is(:active,.pressed){
  color:#afffe5;background:linear-gradient(145deg,#298a77be,#08252dd9);
  border-color:#95ffda;box-shadow:inset 0 1px 5px #93ffe966,0 0 12px #3bfbc933
}
#tourDeck .tourArrows button:is(:active,.pressed) svg{transform:translateX(-9%) scale(.94)}
#tourDeck .tourArrows [data-hold=right]:is(:active,.pressed) svg{transform:translateX(9%) scale(.94)}
#ui #tourDeck .tourFoot [data-hold=hand]{background:transparent!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;box-shadow:none!important;filter:none!important;opacity:1;color:#eef6ff}
#tourDeck [data-hold=hand] svg{width:100%;height:100%;filter:none;stroke-width:2}
#tourDeck [data-hold=hand] :is(path,circle){stroke:currentColor}
#ui #tourDeck .tourFoot [data-hold=hand]:active{color:#6de3ff}
#tourDeck [data-hold=hand]:after,#tourDeck [data-hold=hand]:before{display:none!important}
#ui #tourDeck{--cc-size:min(10.3vw,clamp(36px,8vh,64px));--cc-edge:max(1.6vh,env(safe-area-inset-bottom))}
#ui #tourDeck .tourCruise{
  position:absolute;display:flex;align-items:center;right:max(4.2vw,env(safe-area-inset-right));bottom:var(--cc-edge);
  border:1px solid #ffffff50;border-radius:100px;padding:2px;gap:2px;
  background:linear-gradient(155deg,#354452ab,#0b131fd6);backdrop-filter:blur(7px);
  box-shadow:inset 0 1px 1px #ffffff42,0 3px 10px #0003;color:white
}
#ui #tourDeck .tourCruise button{
  width:var(--cc-size);height:var(--cc-size);border-radius:100px;
  font:450 calc(var(--cc-size)*.58)/1 system-ui
}
#ui #tourDeck .tourCruise button:disabled{opacity:.35}
#ui #tourDeck .tourCruise [data-cc="0"]{
  width:calc(var(--cc-size)*2.12);background:#ffffff16;border:1px solid #fff3;
  grid-template-columns:38% auto;grid-template-rows:.55em 1em;align-content:center;
  font:750 calc(var(--cc-size)*.46)/1 system-ui;font-variant-numeric:tabular-nums
}
#ui #tourDeck .tourCruise svg{grid-row:1/3;width:65%;margin-left:18%;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round}
#ui #tourDeck .tourCruise small{color:inherit;opacity:1;font:700 clamp(8px,calc(var(--cc-size)*.19),12px)/1.2 system-ui;letter-spacing:.06em}
#ui #tourDeck .tourCruise button[aria-pressed=true]{color:#092b26;background:linear-gradient(150deg,#b2ffe5,#62dfc1);text-shadow:none;box-shadow:0 0 10px #57ffbc35}
#ui #tourDeck .tourCruise button:enabled:active{background:#ffffff40;color:white;transform:scale(.94)}
#tourDeck:has(.tourCruise:not([hidden])) .tourFoot{bottom:max(13vh,calc(var(--cc-edge) + var(--cc-size) + 13px))}
#tourDeck .tourManeuver{position:absolute;bottom:4vh;left:50%;transform:translateX(-50%);color:#afffe2;font:650 clamp(10px,1.8vh,16px)/1.3 system-ui;background:#081318bc;white-space:nowrap;border-radius:9px;padding:.42em .86em}
@media(max-aspect-ratio:13/10){
  #ui #tourDeck .tourCruise{right:max(2vw,env(safe-area-inset-right))}
  #tourDeck .tourShortcuts{--btn:min(9vw,6.4vh)}
  #tourDeck .tourManeuver{bottom:calc(var(--cc-edge) + var(--cc-size) + 12px);max-width:31vw;white-space:normal;text-align:center}
}
</style>
<div class="tourRead"><div class="tourNumbers"><i>N</i><small>${settings.manual?'MT':'AT'}</small><b>0</b><span>КМ/Ч</span></div><div class="tourDials">${tourDial(8,8,"RPM × 1000")}${tourDial(300,6,"КМ/Ч")}</div></div>
<canvas class="tourMap" width="300" height="300"></canvas>
<div class="tourArrows" ${settings.tourSteering===1?"":"hidden"}>${pad("left",'<svg viewBox="0 0 24 24"><path d="M16 3 7 12l9 9"/></svg>')}${pad("right",'<svg viewBox="0 0 24 24"><path d="m8 3 9 9-9 9"/></svg>')}</div>
<button ${settings.tourSteering===0?"":"hidden"} class="tourWheel" aria-label="Руль"><svg viewBox="0 0 120 120">
<circle cx="60" cy="60" r="54" stroke="#c3c4c963" stroke-width="10" fill="#14182040"/>
<circle cx="60" cy="60" r="54" stroke="#090b11" stroke-width="8" fill="none"/>
<path d="M5 53Q60 46 115 53V64C86 61 66 64 66 114H54C54 64 34 61 5 64Z" fill="#141518" stroke="#9997"/>
<circle cx="60" cy="60" r="15" fill="#1e1d22" stroke="#ffffff3a"/><path d="M53 59H65L62 63H57M55 56H67" fill="none" stroke="#d4d7db" stroke-width="1.5"/>
<path d="M57 6H63" stroke="#ef4951" stroke-width="8"/></svg></button>
<div class="tourFoot">${pad("hand",'<svg viewBox="0 0 95 60"><path d="M4 54V34L10 26 21 24 48 10 87 2Q96 2 92 14L52 22 27 34H45L50 40V55Z" fill="#0b0c11ce" stroke="#ccc9"/><circle cx="16" cy="40" r="4" fill="none" stroke="#eee9"/></svg>')}${pad("up","+")}${pad("brake","")}${pad("gas","")}${pad("down","−")}${settings.manual?pad("clutch","СЦ"):""}</div>
<div class="tourCruise" role="group" aria-label="Круиз-контроль" hidden>
<button data-cc="-10" aria-label="Снизить на 10 км/ч">−</button>
<button data-cc="0" aria-label="Включить круиз" aria-pressed="false">
<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19a10 10 0 1 1 16 0M5 13h1.5M7 8l1 1M12 6v1.5M18 8l-5 5M18 13h1.5"/><circle cx="12" cy="14" r="1.6"/></svg>
<small>КРУИЗ</small><span></span></button>
<button data-cc="10" aria-label="Добавить 10 км/ч">+</button></div><div class="tourManeuver" hidden></div>
<div class="tourShortcuts">${["lights","fogLights","wiper","hazard","chase"].map(key=>'<button aria-label="'+Jf[key][1]+'" data-act="'+key+'">'+K2(key)+'</button>').join("")}</div>`;
  if(!pi)for(const part of host.querySelectorAll(".tourFoot,.tourWheel,.tourArrows,.tourShortcuts"))part.style.display="none";
  ui.root.append(host);
  const el=s=>host.querySelector(s),wheel=el(".tourWheel"),input=ui.input;
  const cruise=el(".tourCruise"),set=el('[data-cc="0"]'),maneuver=el(".tourManeuver");
  cruise.onclick=e=>{
    const button=e.target.closest("[data-cc]");
    if(!button||!de||ue.mode!=="drive"||!adaAvailable(settings))return;
    e.stopPropagation();
    const delta=+button.dataset.cc;
    if(delta){settings.cruiseKmh=R(settings.cruiseKmh+delta,20,250);Ro(mi?{...settings,...mi}:settings)}
    else if(!de.cruise&&(de.park||!de.running||de.gear<=0||de.ada?.spin||de.u<-.5))ui.message("Круиз доступен при движении вперёд");
    else de.cruise=!de.cruise;
    tourAssist(cruise,set,maneuver,de,settings);
  };
  const cleanup=[];
  function hold(target,start,drag,release){
    let id=null;
    cleanup.push(()=>{if(id!==null){id=null;release()}});
    target.onpointerdown=e=>{
      if(id!==null||e.button!==0)return;
      e.preventDefault();id=e.pointerId;target.setPointerCapture(id);start(e);
    };
    target.onpointermove=e=>{if(id===e.pointerId)drag?.(e)};
    target.onpointerup=target.onpointercancel=target.onlostpointercapture=e=>{
      if(id===e.pointerId){id=null;release()}
    };
  }
  let cx,cy,radius,previous,axis,slide;
  hold(wheel,e=>{
    const rect=wheel.getBoundingClientRect();
    radius=rect.width/2;cx=rect.left+radius;cy=rect.top+radius;
    const x=e.clientX-cx,y=e.clientY-cy;
    slide=Math.hypot(x,y)<radius*.38;
    previous=slide?x:Math.atan2(y,x);
    input.held.tourAxis=axis=0;
  },e=>{
    const x=e.clientX-cx,y=e.clientY-cy;
    if(!slide&&Math.hypot(x,y)<radius*.2)return;
    const point=slide?x:Math.atan2(y,x),delta=point-previous;
    axis=R(axis+(slide?delta/radius:Math.atan2(Math.sin(delta),Math.cos(delta))/2.35),-1,1);
    previous=point;input.held.tourAxis=axis;
  },()=>{delete input.held.tourAxis});
  for(const button of host.querySelectorAll("[data-hold]")){
    const key=button.dataset.hold,pedal=key==="gas"||key==="brake";
    let down,height;
    hold(button,e=>{
      if(key==="left"||key==="right")button.classList.add("pressed");
      input.press(key);down=e.clientY;height=button.offsetHeight;
      if(pedal)button.style.setProperty("--force","100%");
    },pedal?e=>{
      const v=R(1-Math.max(0,down-e.clientY-4)/height);
      input.held[key]=v;button.style.setProperty("--force",v*100+"%");
    }:null,()=>{button.classList.remove("pressed");input.held[key]=false;button.style.removeProperty("--force")});
  }
  return {host,cruise,set,maneuver,steering:settings.tourSteering,dispose(){for(const f of cleanup)f();host.remove()},read:el(".tourRead"),map:el(".tourMap"),gear:el(".tourNumbers i"),speed:el(".tourNumbers b"),wheel:wheel.firstElementChild,needles:host.querySelectorAll(".tourPointer"),keys:host.querySelectorAll(".tourShortcuts button"),next:0};
}
function tourMapDraw(canvas,car){
  const g=canvas.getContext("2d");
  g.clearRect(0,0,300,300);
  const sin=Math.sin(car.yaw),cos=Math.cos(car.yaw);
  g.lineJoin=g.lineCap="round";
  g.beginPath();
  for(let k=-160;k<=160;k+=4){
    const dx=we(car.s+k)-car.x;
    g.lineTo(150+1.23*(cos*dx-sin*k),150-1.23*(sin*dx+cos*k));
  }
  g.lineWidth=16;g.strokeStyle="#05122077";g.stroke();
  g.lineWidth=10;g.strokeStyle="#ffffffcc";g.stroke();
  g.beginPath();g.moveTo(150,134);g.lineTo(161,162);g.lineTo(150,157);g.lineTo(139,162);
  g.closePath();g.fillStyle="#ff3457";g.fill();g.strokeStyle="#190913";g.lineWidth=3;g.stroke();
}
function tourAssist(panel,button,note,c,p){
  const show=adaAvailable(p)&&(p.hud||pi);
  if(panel.hidden===show)panel.hidden=!show;
  if(!show&&!(originalSpin(p)&&(p.hud||pi))){if(!note.hidden){note.hidden=true;note.textContent=""}return}
  if(show&&(panel.targetSpeed!==p.cruiseKmh||panel.on!==!!c.cruise)){
    panel.targetSpeed=p.cruiseKmh;panel.on=!!c.cruise;
    button.setAttribute("aria-pressed",String(panel.on));
    button.setAttribute("aria-label",(panel.on?"Отключить":"Включить")+" круиз "+panel.targetSpeed+" км/ч");
    button.lastElementChild.textContent=panel.targetSpeed;
    button.querySelector("small").textContent=panel.on?"КМ/Ч":"КРУИЗ";
    panel.firstElementChild.disabled=panel.targetSpeed<=20;
    panel.lastElementChild.disabled=panel.targetSpeed>=250;
  }
  const a=c.ada;
  const text=a?.spin?(a.reverse?"ВЫХОД":"360°")+" · "+(a.spin>0?"↻":"↺")+" "+Math.round(a.progress*180/Math.PI)+"°":
    a?.manual&&c.u< -5?"ВЫХОД · РУЧНИК + ПОВОРОТ":a?.slow?"360° · ОТ "+adaSpinKmh+" КМ/Ч":"";
  if(note.textContent!==text){note.textContent=text;note.hidden=!text}
}
function tourHud(ui,car,controls,settings){
  if(!car){
    if(tourDeck){tourDeck.dispose();tourDeck=null}
    return;
  }
  if(!tourDeck?.host.isConnected||tourDeck.steering!==settings.tourSteering){tourDeck?.dispose();tourDeck=tourCreate(ui,settings)}
  const d=tourDeck;
  tourAssist(d.cruise,d.set,d.maneuver,car,settings);
  d.read.hidden=!settings.hud;
  d.map.hidden=!settings.hud||Ie||dmCity||Bt;
  const tilt=settings.tourSteering===2&&ui.input.tilt?.state==="ready";
  const arrows=d.host.querySelector(".tourArrows");
  arrows.hidden=settings.tourSteering===0||tilt;
  const now=performance.now();
  if(!d.map.hidden&&now>=d.next){d.next=now+80;tourMapDraw(d.map,car)}
  const speed=Math.hypot(car.u,car.v)*3.6;
  const gear=car.park?"P":car.gear<0?"R":car.gear||"N";
  if(d.lastGear!==gear){d.gear.textContent=gear;d.lastGear=gear}
  if(d.lastSpeed!==Math.round(speed)){d.lastSpeed=Math.round(speed);d.speed.textContent=d.lastSpeed}
  d.needles[0].setAttribute("transform","rotate("+(-129+258*R(car.rpm/8000))+" 60 60)");
  d.needles[1].setAttribute("transform","rotate("+(-129+258*R(speed/300))+" 60 60)");
  d.wheel.style.transform="rotate("+(Number.isFinite(ui.input.held.tourAxis)?ui.input.held.tourAxis*2.35:-car.rim)+"rad)";
  for(const btn of d.keys){
    const key=btn.dataset.act,active=!!(key==="chase"?settings.chase:controls[key]);
    if(btn.illuminated!==active){btn.illuminated=active;btn.setAttribute("aria-pressed",String(active))}
  }
}

// Live camera editor uses the paused car and redraws only when a value changes.
function canTuneView(){
  return ue.mode==="settings"&&(tv==="pause"||tv==="drive")&&!!qe.renderer;
}
function openViewTune(ui){
  if(!canTuneView())return;
  const panel=document.createElement("section"),field=(...args)=>IC(ui.p,...args);
  panel.className="viewTune";
  panel.innerHTML=`<style>
#ui:has(.viewTune) .optionBg{display:none!important}
#ui .viewTune{position:absolute;bottom:max(12px,env(safe-area-inset-bottom));right:max(12px,env(safe-area-inset-right));width:min(330px,44vw);max-height:84vh;overflow:auto;pointer-events:auto;background:#101721ed;border:1px solid #ffffff42;box-sizing:border-box;border-radius:17px;padding:12px 15px;color:white;font:550 14px/1.3 system-ui;touch-action:pan-y}
#ui .viewTune header,#ui .viewTune label,#ui .viewTune label span{display:flex;align-items:center;justify-content:space-between;gap:8px}
#ui .viewTune header{position:sticky;top:-12px;background:#111922;z-index:2;padding:4px 0}
#ui .viewTune button{color:#10251c;background:#94f3d0;border:0;border-radius:18px;font:650 13px system-ui;min-height:34px;padding:5px 13px}
#ui .viewTune label{padding:7px 0;border-top:1px solid #fff2}
#ui .viewTune label:has(input[type=range]){display:block}
#ui .viewTune label span{margin-top:4px}
#ui .viewTune input{accent-color:#89edcc;pointer-events:auto}
#ui .viewTune input[type=range]{width:75%;height:28px;touch-action:none}
#ui .viewTune output{color:#98f3d4;font-variant-numeric:tabular-nums}
#ui .viewTune select{background:#283547;border:1px solid #fff3;border-radius:10px;padding:7px;color:white;max-width:62%}
#ui .viewTune [hidden]{display:none!important}
@media(orientation:portrait){#ui .viewTune{width:calc(100vw - 24px);max-height:34vh}}
</style><header>Камера${ju("cameraDone","Готово")}</header>
${field("chase","Вид",["Из салона","Сзади","DRIFT CAM"])}${BC(field)}`;
  ui.root.append(panel);
  refreshViewTune(ui);
}
function driftFields(root,p){
  for(const name of ["camDistance","camHeight","camSwing","camSmooth","camLevel"]){
    const field=root.querySelector('[data-setting="'+name+'"]');
    if(field)field.closest("label").hidden=p.chase!==2;
  }
}
function refreshViewTune(ui,key){
  const panel=ui.root.querySelector(".viewTune");
  if(!panel)return;
  driftFields(panel,ui.p);
  panel.querySelector('[data-setting=shake]').closest("label").hidden=ui.p.chase===1;
  for(const name of ["height","seat","head","horizon"]){
    panel.querySelector('[data-setting="'+name+'"]').closest("label").hidden=ui.p.chase;
  }
  if(key==="chase")qe.chaseCar=null;
  Ls=true;
}
function closeViewTune(ui){
  ui.root.querySelector(".viewTune")?.remove();
  ui.settings("Руль");
}
