"""Microseconds per simulated step including metrics. Off, smooth legacy, adaptive. No GPU."""
from pathlib import Path
import sys
import physics
physics.script=Path(__file__).with_name('assist-runs.js').read_text()
with physics.sync_playwright() as pw:
 b,t=physics.browser(pw,sys.argv[1])
 print(t.evaluate("""()=>{
 const timings=[[],[],[]];
 for(let k=0;k<36;k++)for(let m=0;m<3;m++){
   const j=(m+k)%3;
   const opts=[{aidMode:0},{legacyAids:true},{aidMode:2}][j];
   let ms=0;
   for(let i=0;i<4;i++)ms+=exercise({model:i,kmh:120,steps:[[44,1,.4],[30,1,0,0,true],[170,1,.72],[180,0]],options:opts}).ms;
   if(k>=6)timings[j].push(ms*1000/(424*4))
 }
 return timings.map(a=>a.sort((x,y)=>x-y)[15]);
}"""))
 b.close()
