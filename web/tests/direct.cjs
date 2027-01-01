const vm=require('node:vm'),fs=require('node:fs'),wrtc=require('@roamhq/wrtc'),assert=require('node:assert/strict');
const env={...wrtc,RTCPeerConnection:class extends wrtc.RTCPeerConnection{constructor(){super({iceServers:[]})}},JT:{iceServers:[{},{urls:[]}]},setTimeout,clearTimeout,atob,btoa};
vm.runInNewContext(fs.readFileSync(__dirname+'/../net-link.js','utf8'),env);
const pair=[],open=[],got=[];
function start(i){
  const host=!i;
  const fail=m=>{throw Error(m)};
  const ui={status(){},wait(){},invalid:fail,input(fn){this.fn=fn},share(token){console.log(token.slice(0,7),token.length);pair[1-i].ui.fn(token)}};
  const link=env.directPair({host,error:fail,phase(){},open(){open.push(i);if(i)link.send('host',{op:'hello'})},receive(id,p){
    got.push(p.op);
    if(host)link.send('friend',{op:'world'});
    else {assert.equal(open.length,2);assert.deepEqual(got,['hello','world']);console.log('Direct OK');process.exit(0)}
  }},ui);
  pair[i]={link,ui}
}
start(0);start(1);setTimeout(()=>process.exit(1),20000)
