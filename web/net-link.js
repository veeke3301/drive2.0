// The ordered channel handles admission, race commands, voice and keyframes.
// An optional negotiated channel only carries replaceable snapshots. Old
// clients never acknowledge it, so they keep the original ordered transport.
function netLane(conn,receive){
  let lane, remote=false, lastKey=-Infinity, lastProof=-Infinity,lastUpdate=-Infinity;
  function enable(){
    try{
      lane=conn.peerConnection.createDataChannel('drive-snapshots',{
        negotiated:true,id:60,ordered:false,maxRetransmits:0
      });
      lane.onmessage=({data})=>{
        if(typeof data!=='string'||data.length>16000)return;
        if(data==='?'){if(lane.readyState==='open')lane.send('!');return}
        if(data==='!'){lastProof=hr();return}
        let p;
        try{p=JSON.parse(data)}catch{return}
        if(p?.op==='world'||p?.op==='frame')receive(p);
      };
      lane.onopen=()=>{if(conn.open)conn.send({op:'lane'})};
      if(lane.readyState==='open')lane.onopen();
      lane.onerror=()=>{remote=false};
    }catch{lane=null}
  }
  return {
    enable,
    confirm(){remote=true},
    send(packet){
      const snap=packet.op==='frame'||packet.op==='world';
      if(snap){
        const now=hr();
        // A paused lobby only needs 10 Hz. Resume immediately on movement.
        const idle=packet.op==='frame'?!packet.f.active:
          !packet.race&&packet.list.every(p=>!p.frame?.active);
        if(idle&&now-lastUpdate<.09)return;
        lastUpdate=now;
        if(remote&&lane?.readyState==='open'){
          try{
            if(now-lastKey>=1)lane.send('?');
            else if(now-lastProof<2.8){
              if(lane.bufferedAmount<12288)lane.send(JSON.stringify(packet));
              return;
            }
          }catch{remote=false}
        }
        // Never accumulate a queue of old poses on a congested uplink.
        if(conn.dataChannel?.bufferedAmount>16384)return;
        lastKey=now;
      }
      if(conn.dataChannel?.bufferedAmount<98304)conn.send(packet);
    }
  };
}
function netPeer({code,host,attempt,open,phase,receive,gone,error,notice}){
  const room='drive208-'+code, links=new Map();
  const turn=JT.iceServers[1];
  const config={...JT,iceServers:[JT.iceServers[0],{...turn,urls:[
    ...turn.urls,...turn.urls.map(url=>url+'?transport=tcp')
  ]}]};
  const peer=new Dg(host?room:'drive208-g-'+ow(16),{secure:true,debug:0,config});
  let leaving=false, closed=false, joined=false, retry, lostSignal=false, retries=0;
  function fail(msg,temporary=true){
    if(!closed)error(msg,temporary);
  }
  function attach(conn,id){
    if(closed||links.has(id)||links.size>=6){conn.close();return}
    const current=()=>!closed&&links.get(id)===conn;
    const deliver=data=>{if(current())receive(id,data)};
    links.set(id,conn);
    const lane=conn.motion=netLane(conn,deliver);
    function end(){
      clearTimeout(conn.connectTimer);
      if(!current())return;
      links.delete(id);
      if(host)gone(id);
      else if(joined)fail('Связь с ведущим прервалась.');
      else if(conn.peerConnection?.iceGatheringState==='complete'&&!conn.peerConnection.localDescription?.sdp?.includes('a=candidate:'))
        fail('Браузер не нашёл доступного пути WebRTC. Попробуй другую сеть или браузер.');
      else if(!conn.peerConnection?.remoteDescription)
        fail('Нет ответа от ведущего. Попроси его открыть игру и проверь код.');
      else fail('Комната найдена, но WebRTC не соединяет устройства. Попробуй другую сеть.');
    }
    const expire=()=>{if(current()&&!conn.open){end();conn.close()}};
    conn.connectTimer=setTimeout(expire,11000);
    // If gathering completed without a local candidate, waiting for the
    // full ICE timeout on this transport cannot establish a connection.
    const pc=conn.peerConnection;
    pc.addEventListener('icegatheringstatechange',()=>{
      if(current()&&!conn.open&&pc.iceGatheringState==='complete'&&
         pc.localDescription&&!pc.localDescription.sdp.includes('a=candidate:')){
        clearTimeout(conn.connectTimer);
        conn.connectTimer=setTimeout(expire,1800);
      }
    });
    conn.on('open',()=>{
      clearTimeout(conn.connectTimer);
      if(!current())return;
      if(!host||conn.metadata?.motion===1)lane.enable();
      if(!host){joined=true;open()}
    });
    conn.on('data',data=>{
      if(!current())return;
      if(data?.op==='lane')lane.confirm();else deliver(data);
    });
    conn.on('close',end);
    conn.on('error',end);
  }
  peer.on('open',()=>{
    if(closed)return;
    clearTimeout(retry);
    if(lostSignal&&host)notice('Комната снова доступна по коду');
    retries=0;lostSignal=false;
    if(joined)return;
    if(host){joined=true;open();return}
    phase('Соединяемся с ведущим',14000);
    try{
      attach(peer.connect(room,{serialization:'json',reliable:true,label:'drive208',metadata:{motion:1}}),'host');
    }catch{fail('Не удалось создать канал WebRTC.')}
  });
  peer.on('connection',conn=>{
    if(host&&conn.label==='drive208'&&/^drive208-g-[A-Z2-9]{16}$/.test(conn.peer))attach(conn,conn.peer);
    else conn.close();
  });
  peer.on('call',call=>call.close());
  peer.on('disconnected',()=>{
    if(closed||!joined)return;
    // Keep established data channels alive while the signalling server returns.
    if(!lostSignal&&host)notice('Вход по коду временно недоступен. Восстанавливаем связь…');
    lostSignal=true;
    clearTimeout(retry);
    retry=setTimeout(()=>{
      if(closed||!peer.disconnected||peer.destroyed)return;
      try{peer.reconnect()}catch{if(!links.size)fail('Не удалось вернуть комнату в сеть.')}
    },Math.min(12000,1200*2**Math.min(4,retries++)));
  });
  peer.on('error',err=>{
    if(closed)return;
    if(err.type==='browser-incompatible')return fail('Этот браузер не поддерживает WebRTC. Открой игру в Chrome.',false);
    if(err.type==='unavailable-id'){
      if(joined&&host)return;
      return fail('Этот код занят. Создай комнату заново.',false);
    }
    if(!host&&err.type==='peer-unavailable')
      return fail('Комната не найдена. Проверь код и уточни, открыт ли экран игры у друга.',attempt<2);
    if(joined)return;
    fail(err.type==='webrtc'?'Браузер не смог открыть WebRTC.':'Нет ответа от сервера PeerJS. Попробуй другую сеть.');
  });
  return {
    send(id,packet){
      const conn=links.get(id);
      if(conn?.open)try{
        conn.motion.send(packet);
        if(packet.op==='bye')leaving=true;
      }catch{conn.close()}
    },
    drop(id){
      const conn=links.get(id);
      if(conn){clearTimeout(conn.connectTimer);links.delete(id);conn.close()}
    },
    close(){
      closed=true;clearTimeout(retry);
      for(const conn of links.values())clearTimeout(conn.connectTimer);
      links.clear();
      // Closing RTCPeerConnection immediately can discard the final ordered
      // goodbye. Stop callbacks now, but let the channel flush on normal exit.
      if(leaving)setTimeout(()=>peer.destroy(),500);
      else peer.destroy();
    }
  };
}

// Private two-way exchange for networks where the signalling WebSocket fails.
// Never send invitations to analytics, URLs or storage.
function directPair({host,open,receive,error,phase},ui){
  const turn=JT.iceServers[1];
  const pc=new RTCPeerConnection({iceServers:[JT.iceServers[0],{...turn,urls:[
    ...turn.urls,...turn.urls.map(url=>url+'?transport=tcp')
  ]}]});
  const ch=pc.createDataChannel('drive-direct',{id:4,negotiated:true,ordered:true});
  let closed=false,online=false;
  const fail=msg=>{if(!closed)error(msg,false)};
  const id=host?'friend':'host';
  ch.onopen=()=>{if(!closed){online=true;open()}};
  ch.onmessage=e=>{
    if(closed||typeof e.data!=='string'||e.data.length>20000)return;
    let packet;
    try{packet=JSON.parse(e.data)}catch{return}
    receive(id,packet);
  };
  ch.onclose=()=>fail('Прямая связь закрыта. Создайте новое приглашение.');
  pc.onconnectionstatechange=()=>{
    if(pc.connectionState==='failed')fail('Нет прямого маршрута WebRTC. Попробуйте другую сеть или общий Wi-Fi.');
  };
  async function local(){
    ui.status('Собираем адреса устройств…');
    await pc.setLocalDescription(host?await pc.createOffer():await pc.createAnswer());
    await new Promise(resolve=>{
      const timer=setTimeout(resolve,6500);
      pc.onicegatheringstatechange=()=>{
        if(pc.iceGatheringState==='complete'){clearTimeout(timer);resolve()}
      };
      pc.onicegatheringstatechange();
    });
    if(closed||online)return;
    const sdp=pc.localDescription.sdp;
    if(!sdp.includes('a=candidate:'))return fail('Браузер не нашёл маршрутов WebRTC. Попробуй Chrome и другую сеть.');
    ui.share((host?'DRIVE1-':'DRIVE2-')+btoa(sdp));
  }
  const problem=()=>fail('Не удалось установить прямую связь. Проверьте приглашение и создайте новую пару.');
  ui.input(async value=>{
    const token=value.replace(/\s/g,'');
    if(!token.startsWith(host?'DRIVE2-':'DRIVE1-')||token.length>18000)
      return ui.invalid(host?'Вставь ответ DRIVE2-…':'Вставь приглашение DRIVE1-…');
    try{
      const sdp=atob(token.slice(7));
      if(!/^v=0\r?\n/.test(sdp)||!/^m=application /m.test(sdp)||/^m=(?!application )/m.test(sdp))
        return ui.invalid('Скопируй текст целиком');
      ui.wait();
      await pc.setRemoteDescription({type:host?'answer':'offer',sdp});
      if(!host)await local();
      else if(!online&&!closed)phase('Соединяемся напрямую',30000);
    }catch{problem()}
  });
  if(host)local().catch(problem);
  return {
    send(to,p){if(to===id&&ch.readyState==='open'&&ch.bufferedAmount<65536)ch.send(JSON.stringify(p))},
    drop(){fail('Друг отключился. Создайте новую пару.')},
    close(){closed=true;pc.close()}
  };
}
function directScreen(host){
  const msg=document.getElementById('netProgress');
  const box=document.createElement('div');
  box.className='controls';
  box.innerHTML='<small>Только для двоих. Текст содержит сетевые адреса. Отправляй его только другу в личку. Не закрывай вкладку.</small>'+
    '<textarea readonly hidden aria-label="Текст для друга"></textarea><button type="button" class="pill primary" hidden>Скопировать</button>'+
    '<textarea maxlength="18000" aria-label="Текст от друга"></textarea><button type="button" class="pill soft">Подключить</button>';
  const [out,copy,field,go]=box.querySelectorAll('textarea,button');
  for(const el of [out,field])el.style.cssText='width:100%;height:55px;box-sizing:border-box;user-select:text;touch-action:auto;color:white;background:#091322;border:1px solid #617389;border-radius:12px;padding:10px';
  field.placeholder=host?'Вставь ответ друга DRIVE2-…':'Вставь приглашение DRIVE1-…';
  field.hidden=go.hidden=host;
  go.textContent=host?'Соединиться':'Получить ответ для друга';
  msg.after(box);
  msg.parentElement.querySelector('h1').textContent='Прямая игра';
  msg.textContent=host?'Подготовка…':'Вставь текст от ведущего';
  copy.onclick=async()=>{
    try{await navigator.clipboard.writeText(out.value);copy.textContent='Скопировано'}
    catch{out.focus();out.select();copy.textContent='Выделено · скопируй вручную'}
  };
  return {
    status:s=>msg.textContent=s,
    input:fn=>{go.onclick=()=>fn(field.value)},
    invalid:s=>msg.textContent=s,
    wait(){field.hidden=go.hidden=out.hidden=copy.hidden=true},
    share(token){
      out.hidden=copy.hidden=false;out.value=token;
      msg.textContent=host?'Отправь приглашение другу, затем вставь его ответ':'Отправь ответ ведущему и дождись подключения';
      if(host)field.hidden=go.hidden=false;
    }
  };
}
