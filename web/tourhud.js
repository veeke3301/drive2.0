// Alternate driving overlay. Keep the existing dash alive for warnings, rally
// cues, navigation and settings. The style leaves the DOM with this overlay.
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
#ui:has(#tourDeck)>.pads,#ui:has(#tourDeck)>.hud>div:nth-child(2),#ui:has(#tourDeck)>.hud>.trip{display:none!important}
#ui:has(#tourDeck)>.more,#ui:has(#tourDeck)>.pauseIcon{right:max(.8vw,env(safe-area-inset-right));width:clamp(34px,6.6vh,52px);height:clamp(34px,6.6vh,52px);min-height:0;top:2vh}
#ui:has(#tourDeck)>.more{top:calc(3.2vh + clamp(34px,6.6vh,52px))}
#ui:has(#tourDeck)>#quick{z-index:25}
#ui #tourDeck{--dial:min(27vh,17vw);--wheel:min(31vh,20vw);--btn:clamp(32px,6.4vh,58px);--edge:max(1.7vw,env(safe-area-inset-left));position:absolute;inset:0;pointer-events:none;color:white;font:600 14px/1 system-ui;user-select:none;touch-action:none}
#tourDeck [hidden]{display:none!important}
#tourDeck button{pointer-events:auto;background:none;display:grid;place-items:center;min-height:0;padding:0;touch-action:none;box-shadow:none;border:0;border-radius:0;color:white;line-height:1;font-family:inherit}
#tourDeck svg{display:block;width:100%;height:auto;overflow:visible}
#tourDeck button>*{pointer-events:none}
#tourDeck .tourRead{position:absolute;display:flex;align-items:flex-start;top:1.6vh;right:max(7vw,calc(var(--btn) + 2.6vw));text-shadow:0 1px 3px #000,0 0 6px #0008}
#tourDeck .tourNumbers{position:relative;text-align:right;font:italic 800 calc(var(--dial)*.32)/.97 Barlow,system-ui;font-variant-numeric:tabular-nums;padding-top:.12em}
#tourDeck .tourNumbers:before{content:"";position:absolute;inset:7% -17% 21% -44%;clip-path:polygon(17% 0,100% 0,92% 38%,38% 38%,34% 43%,90% 43%,78% 100%,0 100%);background:linear-gradient(90deg,transparent,#03050b99);z-index:-1}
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
#tourDeck .tourArrows{position:absolute;display:flex;gap:2vw;bottom:13vh;left:var(--edge)}
#tourDeck .tourArrows button{width:min(16vw,20vh);height:min(19vw,24vh);border-radius:29%;background:#10182085;border:1px solid #fff6}
#tourDeck .tourArrows svg{width:44%;stroke:currentColor;fill:none;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
#tourDeck .tourArrows button:active{color:#7eeaff;background:#214861bd}
#ui #tourDeck .tourFoot [data-hold=hand]{background:transparent!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;box-shadow:none!important;filter:none!important;opacity:1;color:#eef6ff}
#tourDeck [data-hold=hand] svg{width:100%;height:100%;filter:none;stroke-width:2}
#tourDeck [data-hold=hand] :is(path,circle){stroke:currentColor}
#ui #tourDeck .tourFoot [data-hold=hand]:active{color:#6de3ff}
#tourDeck [data-hold=hand]:after,#tourDeck [data-hold=hand]:before{display:none!important}
</style>
<div class="tourRead"><div class="tourNumbers"><i>N</i><small>${settings.manual?'MT':'AT'}</small><b>0</b><span>КМ/Ч</span></div><div class="tourDials">${tourDial(8,8,"RPM × 1000")}${tourDial(300,6,"КМ/Ч")}</div></div>
<canvas class="tourMap" width="300" height="300"></canvas>
<div class="tourArrows" ${settings.tourSteering===1?"":"hidden"}>${pad("left",'<svg viewBox="0 0 24 24"><path d="M16 3 7 12l9 9"/></svg>')}${pad("right",'<svg viewBox="0 0 24 24"><path d="m8 3 9 9-9 9"/></svg>')}</div>
<button ${settings.tourSteering===1?"hidden":""} class="tourWheel" aria-label="Руль"><svg viewBox="0 0 120 120">
<circle cx="60" cy="60" r="54" stroke="#c3c4c963" stroke-width="10" fill="#14182040"/>
<circle cx="60" cy="60" r="54" stroke="#090b11" stroke-width="8" fill="none"/>
<path d="M5 53Q60 46 115 53V64C86 61 66 64 66 114H54C54 64 34 61 5 64Z" fill="#141518" stroke="#9997"/>
<circle cx="60" cy="60" r="15" fill="#1e1d22" stroke="#ffffff3a"/><path d="M53 59H65L62 63H57M55 56H67" fill="none" stroke="#d4d7db" stroke-width="1.5"/>
<path d="M57 6H63" stroke="#ef4951" stroke-width="8"/></svg></button>
<div class="tourFoot">${pad("hand",'<svg viewBox="0 0 95 60"><path d="M4 54V34L10 26 21 24 48 10 87 2Q96 2 92 14L52 22 27 34H45L50 40V55Z" fill="#0b0c11ce" stroke="#ccc9"/><circle cx="16" cy="40" r="4" fill="none" stroke="#eee9"/></svg>')}${pad("up","+")}${pad("brake","")}${pad("gas","")}${pad("down","−")}${settings.manual?pad("clutch","СЦ"):""}</div>
<div class="tourShortcuts">${["lights","fogLights","wiper","hazard","chase"].map(key=>'<button aria-label="'+Jf[key][1]+'" data-act="'+key+'">'+K2(key)+'</button>').join("")}</div>`;
  ui.root.append(host);
  const el=s=>host.querySelector(s),wheel=el(".tourWheel"),input=ui.input;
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
      input.press(key);down=e.clientY;height=button.offsetHeight;
      if(pedal)button.style.setProperty("--force","100%");
    },pedal?e=>{
      const v=R(1-Math.max(0,down-e.clientY-4)/height);
      input.held[key]=v;button.style.setProperty("--force",v*100+"%");
    }:null,()=>{input.held[key]=false;button.style.removeProperty("--force")});
  }
  return {host,steering:settings.tourSteering,dispose(){for(const f of cleanup)f();host.remove()},read:el(".tourRead"),map:el(".tourMap"),gear:el(".tourNumbers i"),speed:el(".tourNumbers b"),wheel:wheel.firstElementChild,needles:host.querySelectorAll(".tourPointer"),keys:host.querySelectorAll(".tourShortcuts button"),next:0};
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
function tourHud(ui,car,controls,settings){
  if(!car||!settings.tourHud||Bt){
    if(tourDeck){tourDeck.dispose();tourDeck=null}
    return;
  }
  if(!tourDeck?.host.isConnected||tourDeck.steering!==settings.tourSteering){tourDeck?.dispose();tourDeck=tourCreate(ui,settings)}
  const d=tourDeck;
  d.read.hidden=!settings.hud;
  d.map.hidden=!settings.hud||Ie||dmCity;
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
