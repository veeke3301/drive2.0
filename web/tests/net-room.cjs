// node web/tests/net-room.cjs site/index.html. Requires @roamhq/wrtc.
// Real local WebRTC data channels, in-memory signalling, no external services.
const assert=require('node:assert/strict'), fs=require('node:fs'),vm=require('node:vm');
const wrtc=require('@roamhq/wrtc');
const src=fs.readFileSync(process.argv[2],'utf8');
function part(a,b){
  const start=src.indexOf(a),end=src.indexOf(b,start);
  assert(start>=0&&end>start,a);
  return src.slice(start,end)
}
const signals=new Map(), pcs=[], lanes=[];
let failNext=false;
class Socket {
  constructor(url){
    this.id=new URL(url).searchParams.get('id');
    this.readyState=0;
    signals.set(this.id,this);
    setImmediate(()=>{
      if(failNext){failNext=false;this.close();return}
      this.readyState=1;
      this.onopen?.();
      this.onmessage?.({data:'{"type":"OPEN"}'});
    })
  }
  send(data){
    const packet=JSON.parse(data);
    if(packet.type==='HEARTBEAT')return;
    const dest=signals.get(packet.dst);
    packet.src=this.id;
    setImmediate(()=>dest?.onmessage?.({data:JSON.stringify(packet)}));
  }
  close(){
    this.readyState=3;
    signals.delete(this.id);this.onclose?.({});
  }
}
let fast=0;
class PC extends wrtc.RTCPeerConnection{
  constructor(){super({iceServers:[]});pcs.push(this)}
  createDataChannel(name,opts){
    const lane=super.createDataChannel(name,opts);
    if(name==='drive-snapshots'){
      lanes.push(lane);
      const send=lane.send.bind(lane);
      lane.send=d=>{if(d.length>4)fast++;send(d)}
    }
    return lane
  }
}
const noop=()=>{};
const env={...wrtc,RTCPeerConnection:PC,WebSocket:Socket,URL,TextEncoder,TextDecoder,console,crypto,performance,
  setTimeout,setInterval,clearTimeout,clearInterval,location:{search:'',protocol:'https:'},document:{getElementById:noop},
  dmCity:false,desert:false,dmHost:noop,hostFlow:noop,hostPatrols:noop,H0:noop,YT:()=>crypto.randomUUID(),
  as:{CLOUD_HOST:'localhost',CLOUD_PORT:443,randomToken:()=>crypto.randomUUID(),supports:{data:true},validateId:()=>true,chunkedMTU:16300},
  JT:{iceServers:[{},{urls:[]}]},$g:class {release(){} close(){}},R:(n,a=0,b=1)=>Math.min(b,Math.max(a,n)),He:(a,b,t)=>a+(b-a)*t};
vm.runInNewContext([
  part('var hg = 9;', '  function dg('),
  'var P$="";',part('var qb = class','  var $g = class'),
  part('var { start: E$', '  var ax = W1(')
].join('\n'),env);
const sleep=t=>new Promise(r=>setTimeout(r,t));
async function until(pred){
  const start=Date.now();
  while(!pred()){await sleep(20);assert(Date.now()-start<5500,'timeout '+pred)}
}
let reports=[];
function session(){
  return new env.Eg({stage:{map:'world',seed:0,day:1,weather:0},joined:noop,
    capture(){return {...Object.fromEntries(Object.keys(env.jT).map(k=>[k,0])),s:performance.now()*.02,u:20,active:true}},
    lost:m=>reports.push(m),notice:m=>reports.push(m)})
}
(async()=>{
  const host=session(),guest=session();
  host.start('Ведущий','',null);
  await until(()=>host.connected);
  failNext=true;
  guest.start('Гость',host.code,null);
  await until(()=>guest.attempt===1&&!guest.run);
  await until(()=>guest.connected&&host.players.size===2);
  await until(()=>fast>6);
  for(const p of [host,guest]){p.update();assert.equal(p.peers.length,1);assert(p.peers[0].visual.active)}
  const seat=host.players.get(1);
  console.log('Retry, bidirectional snapshots',fast,host.players.size,guest.ping);
  lanes[0].close();
  const stamp=seat.stamp;
  await until(()=>seat.stamp-stamp>.2);
  console.log('Ordered fallback OK');
  pcs[0].close();
  await until(()=>guest.recovering);
  await until(()=>!guest.recovering&&seat.frame&&seat.id!==undefined);
  assert.equal(host.players.get(1),seat);assert.equal(host.players.size,2);
  assert.equal(guest.slot,1);
  assert.equal(guest.closed,false);
  const old=fast;
  await until(()=>fast>old+4);
  console.log('Guest resumed',reports);
  host.contact=false;
  await until(()=>guest.contact===false);
  const others=[session(),session()];
  for(const [i,p] of others.entries()){
    p.start('Друг'+i,host.code,null);
    await until(()=>p.connected);
  }
  await until(()=>[host,guest,...others].every(p=>{p.update();return p.peers.length===3}));
  const relayed=others[1].players.get(1);
  assert(relayed.stamp>0 && relayed.samples.length);
  assert(!relayed.ticket);
  const extra=session();
  extra.start('Пятый',host.code,null);
  await until(()=>extra.closed);
  assert(reports.includes('В комнате нет свободных мест'));
  for(const p of others)p.close();
  await until(()=>host.players.size===2);
  console.log('Four drivers, relay, capacity limit OK');
  guest.close();
  await until(()=>host.players.size===1);
  host.close();
  const stop=session();
  failNext=true;
  stop.start('Cancel','',null);
  await until(()=>!!stop.retryTimer);
  stop.close();await sleep(1100);assert.equal(signals.size,0);
  console.log('Leave, cancellation OK');process.exit(0)
})().catch(err=>{console.error(err,reports);process.exit(1)});
