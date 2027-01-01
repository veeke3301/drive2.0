// One localised voice for the most audible police car. The HUD is transient
// (#ui is rebuilt on every menu transition), the game owns the audio context.
let dispatchPanel, dispatchVoice;

function dispatchSound(unit,car,settings,range){
  const ctx=Li.ctx;
  const audible=unit && range<235 && settings.ambient>0 && !document.hidden &&
      Li.master && ctx?.state==='running';
  if(!audible || dispatchVoice && dispatchVoice.ctx!==ctx){
    if(dispatchVoice){
      const {ctx,gain,tone,sweep}=dispatchVoice, t=ctx.currentTime;
      gain.gain.setTargetAtTime(0,t,.016);
      sweep.stop(t+.09);tone.stop(t+.09);
      dispatchVoice=null;
    }
    if(!audible)return;
  }
  const time=ctx.currentTime;
  if(!dispatchVoice){
    const tone=ctx.createOscillator(), sweep=ctx.createOscillator();
    const depth=ctx.createGain(),gain=ctx.createGain(),low=ctx.createBiquadFilter();
    const pan=ctx.createStereoPanner();
    // A rising and falling horn sweep with a slightly brassy third harmonic.
    tone.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(6),new Float32Array([0,1,.23,.33,.06,.12])));
    tone.frequency.value=945;
    depth.gain.value=326;sweep.frequency.value=.31;
    sweep.connect(depth).connect(tone.frequency);
    gain.gain.value=0;
    tone.connect(low).connect(pan).connect(gain).connect(Li.master);
    tone.onended=()=>{
      for(const node of [tone,sweep,depth,low,pan,gain])node.disconnect();
    };
    sweep.start();tone.start();
    dispatchVoice={ctx,tone,sweep,depth,gain,low,pan,next:0};
  }
  const v=dispatchVoice;
  if(time<v.next)return;
  v.next=time+.05;
  const own=unit===car;
  const dx=unit.x-car.x,ds=unit.s-car.s;
  const side=dx*Math.cos(car.yaw)-ds*Math.sin(car.yaw);
  // Only derive Doppler motion from consecutive observations of one unit.
  const closing=unit.id===v.id && v.last && time>v.last ? (v.range-range)/(time-v.last) : 0;
  v.last=time;v.id=unit.id;v.range=range;
  const shift=1+R(closing/343,-.15,.18);
  const weight=own ? .54 : R((235-range)/85)/(1+range/41);
  const amp=.103*weight*settings.ambient*.01*(settings.chase?1 : .74);
  v.gain.gain.setTargetAtTime(amp,time,.055);
  v.tone.frequency.setTargetAtTime(945*shift,time,.095);
  v.depth.gain.setTargetAtTime(326*shift,time,.095);
  v.pan.pan.setTargetAtTime(.8*side/Math.max(6,range),time,.09);
  v.low.frequency.setTargetAtTime((settings.chase?5100:2050)/(1+range/170),time,.12);
  const yelp=(own||range<45) && time%7.5>4.8;
  v.sweep.frequency.setTargetAtTime(yelp?2.9:.31,time,.09);
}

function makeDispatchPanel(){
  const el=document.createElement("section");
  el.id="dispatch";
  el.innerHTML=`<style>
#ui>#dispatch{--signal:#ff707b;position:absolute;z-index:3;top:max(env(safe-area-inset-top),2.3vh);left:50%;translate:-50% 0;display:flex;align-items:center;gap:7px;pointer-events:none;color:#f5f9ff;font:700 clamp(11px,1.15vw,15px)/1.15 Manrope,system-ui,sans-serif;font-variant-numeric:tabular-nums}
#dispatch .dispatchReadout,#dispatch .dispatchSiren{background:linear-gradient(160deg,#223149ec,#080f1ee6);border:1px solid #d5ebff40;border-radius:15px;box-shadow:0 3px 14px #0003,inset 0 1px #fff1}
#dispatch .dispatchReadout{box-sizing:border-box;position:relative;overflow:hidden;padding:.57em .98em .67em;width:min(17em,32vw)}
#dispatch .dispatchTop{display:flex;align-items:center;justify-content:space-between;gap:.45em;font-size:.85em;letter-spacing:.085em;color:var(--signal)}
#dispatch .dispatchTop svg{width:7.7em;height:1.28em;flex-shrink:0;fill:#d7e5ff45}
#dispatch .dispatchTop svg .lit{fill:var(--signal)}
#dispatch .dispatchText{margin-top:.31em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#dispatch .dispatchBar{position:absolute;height:3px;bottom:0;left:2%;width:96%;transform-origin:0 50%;background:var(--signal)}
#dispatch .dispatchSiren{padding:0 9px;min-height:44px;min-width:55px;display:grid;place-content:center;justify-items:center;gap:2px;pointer-events:auto;font:inherit;font-size:.86em;touch-action:manipulation;color:#dfebfc}
#dispatch .dispatchSiren[aria-pressed=true]{color:white;background:linear-gradient(125deg,#194892,#263157 52%,#af2241);border-color:#b9daffae}
#dispatch .dispatchSiren svg{height:1.9em;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
#dispatch .dispatchSiren[aria-pressed=false] svg path:last-child{display:none}
#ui>#dispatch [hidden]{display:none}
@media (max-width:740px){#ui>#dispatch{font-size:10px;gap:4px}#dispatch .dispatchReadout{padding:.49em .77em .61em}#dispatch .dispatchSiren{padding:0 5px}}
@media (max-width:600px) and (orientation:landscape){#dispatch .dispatchReadout{width:26vw}#dispatch .dispatchTop svg{width:6.7em}#ui>#dispatch{left:47%}}
@media (orientation:portrait){#ui>#dispatch{top:max(86px,14vh)}#dispatch .dispatchReadout{width:min(17em,50vw)}}
</style><div class="dispatchReadout"><div class="dispatchTop"><span></span>
<svg viewBox="0 0 94 16" aria-hidden="true">${[0,1,2,3,4].map(i=>'<path transform="translate('+19*i+' 0)" d="M8 0L10.4 5.2 16 6 12 10 13 16 8 13 3 16 4 10 0 6 5.6 5.2Z"/>').join('')}</svg>
</div><div class="dispatchText"></div><div class="dispatchBar"></div></div>
<button type="button" class="dispatchSiren" aria-label="Сирена" hidden>
<svg viewBox="0 0 26 24" aria-hidden="true"><path d="M4 21H22M6 17H20L19 12A6 6 0 0 0 7 12Z"/><path d="M13 1V3M4 4L6 6M22 4L20 6M1 12H3M25 12H23"/></svg>
<span></span></button>`;
  const find=s=>el.querySelector(s),button=find("button");
  button.onclick=e=>{e.stopPropagation();togglePatrolSiren();button.blur()};
  ze.root.append(el);
  return {el,button,switchText:find("button span"),readout:find(".dispatchReadout"),label:find(".dispatchTop span"),
    text:find(".dispatchText"),bar:find(".dispatchBar"),stars:el.querySelectorAll(".dispatchTop path")};
}

function updateDispatch(car,settings){
  const p=car?.police;
  let unit=null, range=Infinity;
  if(p){
    if(p.officer && p.siren){unit=car;range=0}
    else if(car.patrols){
      for(const n of car.patrols){
        if(!n.flashing)continue;
        const d=Math.hypot(n.s-car.s,n.x-car.x);
        if(d<range){unit=n;range=d}
      }
    }
  }
  if(unit || dispatchVoice)dispatchSound(unit,car,settings,range);

  // The siren switch remains operable even when the gauges have been hidden.
  if(!p || !p.officer && (!settings.hud || !(p.level||p.caught||p.escaped))){
    if(dispatchPanel){dispatchPanel.el.remove();dispatchPanel=null}
    return;
  }
  if(!dispatchPanel?.el.isConnected)dispatchPanel=makeDispatchPanel();
  const ui=dispatchPanel;
  const set=(el,text)=>{if(el.textContent!==text)el.textContent=text};
  if(ui.officer!==!!p.officer){
    ui.officer=!!p.officer;
    ui.button.hidden=!p.officer;
    ui.started=car.clock;
  }
  if(p.officer && ui.siren!==!!p.siren){
    ui.siren=!!p.siren;
    ui.button.setAttribute("aria-pressed",String(ui.siren));
    set(ui.switchText,p.siren?"ВКЛ":"ВЫКЛ");
  }
  const hideReadout=!settings.hud;
  if(ui.readout.hidden!==hideReadout)ui.readout.hidden=hideReadout;
  if(!settings.hud)return;
  const level=(p.officer?p.targetLevel:p.level)||0;
  let color="#ff7584",title="РОЗЫСК",detail="",progress=0;
  if(p.officer){
    color="#80c7ff";
    title=level?"ПОГОНЯ":"ПАТРУЛЬ";
    detail=p.target?(p.targetAhead?"↑ ":"↓ ")+Math.round(p.distance)+" м · "+p.target:"Нет целей";
    progress=p.arrest||0;
    if(p.detained&&!level){title="ЗАДЕРЖАН";detail=p.detained;color="#81efc6"}
  }else if(p.caught>0){
    title="ЗАДЕРЖАН";
    detail="До старта · "+Math.ceil(p.caught)+" с";
  }else if(p.escaped>0 && !level){
    title="ОТРЫВ";
    detail="Погоня окончена";
    color="#81efc6";
  }else if(p.arrest>0){
    detail="Задержание";
    progress=p.arrest;
  }else if(p.escape>0){
    detail="Уход от погони";
    color="#81efc6";
    progress=p.escape;
  }else if(p.cause && car.clock-ui.started<2.4){
    detail=p.cause;
  }else{
    detail=unit?"Патруль · "+Math.round(range)+" м":"Идёт поиск";
  }
  if(ui.level!==level){
    ui.level=level;
    ui.stars.forEach((star,i)=>star.classList.toggle("lit",i<level));
  }
  if(ui.color!==color){
    ui.color=color;
    ui.el.style.setProperty("--signal",color);
  }
  const percent=Math.round(100*R(progress));
  if(ui.percent!==percent){
    ui.percent=percent;
    ui.bar.style.transform="scaleX("+percent*.01+")";
  }
  set(ui.label,title);set(ui.text,detail);
}
