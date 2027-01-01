// Home screen car chooser. The photos are lightweight, so browsing the
// collection doesn't instantiate WebGL or preload any driving packages.
function openGarage(id,choose,stageOnly=false) {
  if(document.getElementById("carGarage"))return;
  const cars=[
    ["e34","BMW","E34","Седан","Задний","RWD"],
    ["chaser","Toyota","Chaser","Седан","Задний","RWD"],
    ["sti","Subaru","Impreza WRX STI","Ралли","Полный","AWD"],
    ["x5","BMW","X5 E53","Внедорожник","Полный","AWD"]
  ];
  const modal=document.createElement("dialog");
  modal.id="carGarage";
  modal.setAttribute("aria-labelledby","garageTitle");
  const vector=(path,w=1.8)=>`<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
  const check=vector("M5 12l5 5L20 7",2.5);
  modal.innerHTML=`<style>
#carGarage{--ice:#7fe3ff;--muted:#aec1d6;--gap:clamp(10px,1.65vw,24px);--round:clamp(15px,2.4vw,27px);position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;box-sizing:border-box;margin:0;padding:max(2.4vh,env(safe-area-inset-top)) max(2.8vw,env(safe-area-inset-right)) max(3vh,env(safe-area-inset-bottom)) max(2.8vw,env(safe-area-inset-left));border:none;color:#f8fbff;background:radial-gradient(ellipse at 32% -30%,#28527c69,transparent 64%),linear-gradient(125deg,#0d1622ee,#060b12ef);font:500 clamp(13px,1.55vw,19px)/1.16 Manrope,system-ui,sans-serif;overflow:auto;overscroll-behavior:contain;color-scheme:dark;user-select:none;-webkit-tap-highlight-color:transparent}
#carGarage[open]{display:flex}
#carGarage::backdrop{background:#010710d4;backdrop-filter:blur(18px)}
#carGarage *{box-sizing:border-box}
#carGarage [data-model=e34]{--photo:url(data:image/webp;base64,@@garage-e34.webp@@)}
#carGarage [data-model=chaser]{--photo:url(data:image/webp;base64,@@garage-chaser.webp@@)}
#carGarage [data-model=sti]{--photo:url(data:image/webp;base64,@@garage-sti.webp@@)}
#carGarage [data-model=x5]{--photo:url(data:image/webp;base64,@@garage-x5.webp@@)}
#carGarage button{display:flex;align-items:center;justify-content:center;position:relative;cursor:pointer;margin:0;font:inherit;color:inherit;padding:0;letter-spacing:inherit;text-transform:none;text-shadow:none;background:#d7eaff0b;border:1px solid #d5ecff24;box-shadow:inset 0 1px 0 #f4fdff0a;transition:background .18s,border-color .2s,transform .15s;touch-action:manipulation}
#carGarage button:focus-visible{outline:2px solid white;outline-offset:3px}
#carGarage button:active{transform:scale(.97)}
#carGarage .gGrid{margin:auto;display:grid;grid-template-columns:minmax(0,1fr) clamp(215px,29vw,430px);grid-template-rows:auto minmax(0,1fr);gap:var(--gap);width:min(100%,1500px);height:min(100%,940px);min-height:274px}
#carGarage .gHead{grid-column:1/-1;display:flex;align-items:center;gap:14px}
#carGarage .gHead svg{width:60%;height:60%}
#carGarage #garageTitle{font-size:clamp(23px,min(3.35vw,6.6vh),46px);font-weight:780;letter-spacing:-.045em}
#carGarage .gCount{font-size:.77em;color:var(--muted);font-weight:600;letter-spacing:.03em;padding:.35em .8em;border-radius:20px;background:#a5c9ef16}
#carGarage .gExit{border-radius:100%;width:clamp(38px,7vh,54px);aspect-ratio:1;margin-left:auto}
#carGarage .gStage{position:relative;touch-action:pan-y;overflow:hidden;border-radius:var(--round);isolation:isolate;border:1px solid #b1dbff27;box-shadow:0 12px 40px #0004;background:#06121e}
#carGarage .gStage:before,#carGarage .gStage:after,#carGarage .gScene{position:absolute;inset:0;content:""}
#carGarage .gStage:before{background:var(--photo) center/cover no-repeat;opacity:.5;filter:blur(22px);transform:scale(1.2)}
#carGarage .gScene{display:grid;place-items:center;container-type:size;bottom:11%}
#carGarage .gPhoto{width:100%;width:min(100%,177.78cqh);aspect-ratio:16/9;background:var(--photo) center/cover no-repeat;mask-image:linear-gradient(transparent,#000 9%,#000 83%,transparent),linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent);mask-composite:intersect}
#carGarage .gStage:after{background:linear-gradient(0deg,#020812fa,#040c17b0 18%,transparent 38%,transparent 87%,#09152555);pointer-events:none}
#carGarage .gCaption{position:absolute;inset:auto 5% 5%;display:flex;align-items:flex-end;justify-content:space-between;gap:10px;z-index:1;text-shadow:0 2px 6px #0007}
#carGarage .gLabel{color:var(--ice);font-size:.78em;font-weight:740;text-transform:uppercase;letter-spacing:.22em}
#carGarage .gName{font-weight:800;font-size:clamp(25px,min(4.5vw,7.8vh),72px);letter-spacing:-.05em;line-height:1.04;margin-top:.11em}
#carGarage .gSpecs{text-align:right;font-size:.81em;color:#d3dce8;white-space:nowrap;line-height:1.5}
#carGarage .gSpecs b{display:block;color:white;font-weight:680}
#carGarage .gRail{min-height:0;display:grid;grid-template-rows:repeat(4,1fr) auto;gap:clamp(5px,1.4vh,16px)}
#carGarage .gCar{min-height:0;overflow:hidden;justify-content:flex-start;gap:5%;border-radius:calc(var(--round)*.76);padding-right:7px;text-align:left}
#carGarage .gCar[aria-pressed=true]{background:linear-gradient(110deg,#4175a178,#026aa754);border-color:#77dfff;box-shadow:0 2px 22px #109bfa20,inset 0 1px 0 #9de3ff40}
#carGarage .gThumb{height:100%;width:37%;flex-shrink:0;background:var(--photo) center/cover no-repeat;mask-image:linear-gradient(90deg,black 80%,transparent)}
#carGarage .gCar span{flex:1;font-size:clamp(13px,min(1.65vw,3.8vh),23px);font-weight:700;letter-spacing:-.025em}
#carGarage .gCar small{display:block;font-size:.69em;font-weight:620;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin-bottom:.31em}
#carGarage .gCar[aria-pressed=true] small{color:var(--ice)}
#carGarage .gCar svg{color:var(--ice);width:clamp(15px,1.6vw,23px)}
#carGarage .gCar[aria-pressed=false] svg{visibility:hidden}
#carGarage .gApply{height:clamp(42px,9vh,70px);gap:.65em;border-radius:999px;background:linear-gradient(148deg,#a1eeff,#5acbff);font-weight:750;color:#05182c;margin-top:1vh;box-shadow:0 8px 24px #259bee29,inset 0 1px 1px #fff9}
#carGarage .gApply svg{height:1.2em;width:1.2em}
@media (max-width:590px) and (min-aspect-ratio:11/10) and (max-height:449px){
#carGarage .gCaption{display:block}
#carGarage .gName{font-size:4.15vw}
#carGarage .gSpecs{text-align:left;margin-top:3px}
#carGarage .gSpecs b{display:inline;margin-left:8px}
#carGarage .gGrid{grid-template-columns:minmax(0,1fr) clamp(160px,36vw,210px)}
#carGarage .gCar{gap:4%}
#carGarage .gCar svg{display:none}
}
@media (hover:hover){#carGarage button:hover{border-color:#a6eaff;filter:brightness(1.12)}}
@media (max-aspect-ratio:11/10),(max-width:530px) and (min-height:402px){
#carGarage{--gap:12px;padding-inline:4vw}
#carGarage .gGrid{grid-template-columns:1fr;grid-template-rows:auto minmax(130px,1fr) auto;min-height:402px}
#carGarage .gRail{grid-template-columns:1fr 1fr;grid-template-rows:repeat(2,clamp(56px,10vh,110px)) auto;gap:9px}
#carGarage .gName{font-size:clamp(21px,5.65vw,50px)}
#carGarage .gExit{width:41px}
#carGarage .gApply{grid-column:1/-1;height:clamp(44px,7vh,62px)}
#carGarage .gCar{gap:4%;padding:0 3px 0 0}
#carGarage .gCar span{font-size:clamp(12px,3vw,19px)}
#carGarage .gCar svg{display:none}
#carGarage .gCar .gThumb{width:35%}
#carGarage .gCaption{inset:auto 4% 5%}
}
</style>
<div class="gGrid">
  <div class="gHead"><strong id="garageTitle">Гараж</strong><span class="gCount">${cars.length} авто</span>
    <button class="gExit" type="button" aria-label="Закрыть без выбора">${vector("M6 6l12 12M6 18L18 6")}</button>
  </div>
  <div class="gStage">
    <div class="gScene"><div class="gPhoto"></div></div>
    <div class="gCaption" aria-live="polite">
      <div><div class="gLabel"></div><div class="gName"></div></div>
      <div class="gSpecs"></div>
    </div>
  </div>
  <div class="gRail" role="group" aria-label="Мои машины">
    ${cars.map(([key,make,name])=>`<button class="gCar" data-model="${key}" type="button"><i class="gThumb"></i><span><small>${make}</small>${key==="sti"?"WRX STI":name}</span>${check}</button>`).join("")}
    <button class="gApply" type="button"><span></span>${vector("M5 12h14M13 6l6 6-6 6",2.2)}</button>
  </div>
</div>`;
  const el=q=>modal.querySelector(q);
  const stage=el(".gStage"),buttons=[...modal.querySelectorAll(".gCar")];
  const initial=Math.max(0,cars.findIndex(c=>c[0]===id));
  let index=initial,start;
  function show(next){
    index=(next+cars.length)%cars.length;
    const [key,make,name,body,drive,axle]=cars[index];
    stage.dataset.model=key;
    el(".gLabel").textContent=make;
    el(".gName").textContent=name;
    el(".gSpecs").innerHTML=body+"<b>"+drive+" привод · "+axle+"</b>";
    el(".gApply span").textContent=stageOnly&&key!=="sti"?"Выбрать для серпантина":index===initial?"Готово":"Выбрать";
    buttons.forEach((b,i)=>b.setAttribute("aria-pressed",i===index));
    if(!matchMedia("(prefers-reduced-motion: reduce)").matches){
      el(".gPhoto").animate([{opacity:.25,transform:"scale(1.04)"},{opacity:1,transform:"scale(1)"}],{duration:280,easing:"ease-out"});
    }
  }
  function finish(apply){
    if(!modal.isConnected)return;
    modal.close();modal.remove();
    if(apply)choose(cars[index][0]);
  }
  buttons.forEach((button,i)=>button.onclick=()=>show(i));
  el(".gExit").onclick=()=>finish(false);
  el(".gApply").onclick=()=>finish(true);
  modal.oncancel=e=>{e.preventDefault();finish(false)};
  stage.onpointerdown=e=>{
    if(!e.isPrimary)return;
    stage.setPointerCapture(e.pointerId);
    start=e.clientX;
  };
  stage.onpointerup=e=>{
    if(!e.isPrimary||start==null)return;
    const dx=e.clientX-start;start=null;
    if(Math.abs(dx)>40)show(index-Math.sign(dx));
  };
  modal.onkeydown=e=>{
    e.stopPropagation();
    if(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key)){
      e.preventDefault();
      show(index+(/Right|Down/.test(e.key)?1:-1));buttons[index].focus();
    }
  };
  for(const name of ["keyup","click","pointerdown","pointerup","pointermove","touchstart","touchmove","touchend"]){
    modal.addEventListener(name,e=>e.stopPropagation());
  }
  (document.fullscreenElement||document.body).append(modal);
  buttons[initial].autofocus=true;
  modal.showModal();
  show(initial);
}
