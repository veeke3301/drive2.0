// The pad holds friction constant and removes track walls. Strip and desert
// runs keep the map, obstacles, surface and tyre model completely intact.
const fixturePrefs={...ve};
window.exercise=({model=0,mode=0,kmh=100,route='pad',mu=1.09,wet=0,trace=0,options={},steps,cruise=false,wheel=false,start=200,offset=0})=>{
 jo(true,0,route==='snow',route==='pad'||route==='strip');desert=route==='desert';
 if(route==='soil'||route==='gravel'){
   const kind=route==='soil'?ROAD_SOIL:ROAD_GRAVEL;
   while(start<12000&&(Vs(start)!==kind||Vs(start+32)!==kind))start+=48;
   if(start>=12000)throw Error('surface not found');
 }
 Object.assign(ve,fixturePrefs,{physicsMode:mode,x5:model===3,volvex:model===2,chaser:model===1,magic:false,
   tourHandling:false,weave:0,traffic:false,police:false,desertDensity:0,boost:1,manual:false},options);
 const saved=[Gc,fb,vt];
 if(route==='pad'){Gc=()=>mu;fb=()=>{};vt=()=>0}
 try{
 const world={tiles:new Map()},c=de=new Ja(start),p=Ri.pad(false);
 Object.assign(c,{x:we(start)+offset+(desert?1.85:0),yaw:ft(start),u:kmh/3.6,v:0,gear:kmh<38?1:kmh<80?2:kmh<115?3:kmh<160?4:model===2?6:5,
                  x5:ve.x5,chaser:ve.chaser,volvex:ve.volvex,park:false,cruise});
 c.omega.fill(c.u/(c.x5?.37:Ws));Lo(c);
 let yaw=0,slip=0,drift=0,off=0,ticks=0,turn=0,esc=0,cut=0,reverse=0,jump=0,jerk=0,prev=0,started=false,lines=[];
 const D=180/Math.PI, ahead=new Set(),passed=new Set();
 let sink=0,slideRight=0,slideLeft=0,minGrip=2,maxGrip=0,hit=false,landing=0,correction=0;
 const t0=performance.now();
 for(const [count,direction,gas=0,brake=0,hand=false,command] of steps){
   Object.assign(p,{steer:direction,digital:!wheel,rimTouch:wheel,gas,brake,hand,wheel:false,clutch:false});
   if(command==='jump'){c.h+=.23;c.heave=2.2}
   if(command==='slick')mu=.38;
   if(command==='restore')mu=1.09;
   if(typeof command==='number')ve.cruiseKmh=command;
   for(let j=0;j<count;j++){
     c.step(Ts,p,ve,wet,world);ticks++;
     if(desert&&c.highway)for(const h of c.highway)if(h.dir===1){
       if(h.s>c.s+5)ahead.add(h.id);
       else if(h.s<c.s-5&&ahead.has(h.id))passed.add(h.id)
     }
     if(c.hitKind||c.impact)hit=true;
     if(ticks>24){minGrip=Math.min(minGrip,...c.grip);maxGrip=Math.max(maxGrip,...c.grip)}
     sink=Math.max(sink,...c.sink);
     slideLeft=Math.min(slideLeft,c.slip*D);slideRight=Math.max(slideRight,c.slip*D);
     landing=Math.max(landing,c.ada?.landing||0);
     correction=Math.max(correction,c.ada?.weight||0);
     if(!Number.isFinite(c.x+c.s+c.u+c.v+c.w+c.pitch+c.roll+c.steer+c.omega.reduce((a,b)=>a+b)))
       throw Error('nonfinite '+[model,mode,kmh,ticks]);
     const a=c.ada||{}, speed=Math.hypot(c.u,c.v);
     started=started||!!a.spin;
     if(c.u<0&&Math.abs(c.v)>1)reverse++;
     if(c.support<.5)jump++;
     yaw=Math.max(yaw,Math.abs(c.yaw)*D);slip=Math.max(slip,Math.abs(c.slip)*D);
     if(Math.abs(c.slip)*D>=10&&Math.abs(c.slip)*D<55&&c.u>5)drift++;
     off=Math.max(off,Math.abs(c.x-(route==="forest"?we(c.s):0)));turn=Math.max(turn,Math.abs(c.w)*D);
     esc=Math.max(esc,a.esc||0);cut=Math.max(cut,a.cut||0);
     jerk=Math.max(jerk,Math.abs(c.steer-prev)*D);prev=c.steer;
     if(trace&&ticks%trace===0)lines.push([ticks/120,c.x,c.u*3.6,c.v*3.6,c.steer*D,c.yaw*D,c.slip*D,c.w*D,speed*3.6,a.spin||0,a.weight||0,a.cut||0,a.esc||0,c.support]);
     if(kmh>0&&brake&&speed<.14)break;
   }
 }
 return JSON.parse(JSON.stringify({started,landing,correction,hit,ms:performance.now()-t0,passed:passed.size,sink,minGrip,maxGrip,slideRight,slideLeft,m:c.meters,x:c.x,u:c.u*3.6,v:c.v*3.6,speed:Math.hypot(c.u,c.v)*3.6,
   sec:ticks/120,slip,yaw,turn,off,drift:drift/120,end:c.yaw*D,beta:c.slip*D,rate:c.w*D,reverse:reverse/120,
   jump:jump/120,jerk,cut,esc,cruise:c.cruise,damage:c.damage,lines},(_,x)=>typeof x==='number'?+x.toFixed(4):x));
 }finally{[Gc,fb,vt]=saved}
};
