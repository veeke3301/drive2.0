// Inserted inside the game closure only in a Pages build. Maps are procedural.
// Roadside wrecks use the traffic pack even with moving traffic disabled.
driveSite = (() => {
  const packs = /*PACKS*/;
  const root = new URL('./',location.href);
  const routes = ['stage','airfield','rally','winter','free','pass','desert','ridge','dimitrov'];
  const online = ['create','createLan','join','directGuest','directHost'];
  const state = {ready:false, busy:false, gate, preview};
  let storage = null;
  try {
    storage = window.caches?.open('drive-resources-'+root.pathname).catch(()=>null);
    navigator.serviceWorker?.register('./worker.js',{scope:'./',updateViaCache:'none'})
      .catch(()=>console.warn('DRIVE: меню доступно только с сетью'));
  } catch {} // Private mode may deny persistence. The game still works online.

  async function valid(bytes,pack){
    if(bytes.byteLength!==pack.size)return false;
    if(!crypto.subtle)return true;
    const hash=await crypto.subtle.digest('SHA-256',bytes);
    return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')===pack.sha;
  }
  async function unpack(name,signal,progress){
    const pack=packs[name], url=new URL(pack.url,root).href;
    const cache=await storage;
    const stored=await cache?.match(url).catch(()=>null);
    let bytes=stored && await stored.arrayBuffer().catch(()=>null);
    if(!bytes || !await valid(bytes,pack)){
      if(stored)await cache.delete(url).catch(()=>{});
      signal.throwIfAborted();
      const response=await fetch(url,{signal,cache:'no-store'});
      if(!response.ok)throw Error('HTTP '+response.status);
      const reader=response.body.getReader();
      bytes=new Uint8Array(pack.size);
      let offset=0;
      for(;;){
        const {done,value}=await reader.read();
        if(done)break;
        bytes.set(value,offset);
        offset+=value.length;
        progress(value.length);
      }
      if(offset!==pack.size || !await valid(bytes,pack))throw Error('Incomplete '+name);
      if(cache){
        try {
          await cache.put(url,new Response(bytes));
          // Retire only old revisions of this same successfully stored pack.
          const prefix=new URL('packs/'+name+'-',root).href;
          for(const key of await cache.keys())
            if(key.url.startsWith(prefix)&&key.url!==url)await cache.delete(key);
        } catch { console.warn('DRIVE: недостаточно места для кэша'); }
      }
    } else progress(bytes.byteLength);
    signal.throwIfAborted();
    const raw=new Uint8Array(await new Response(new Blob([bytes]).stream()
      .pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    let offset=0;
    const result={};
    for(const [key,length] of pack.entries){
      const chunk=raw.slice(offset,offset+length);
      result[key]=chunk;
      offset+=length;
    }
    if(offset!==raw.length)throw Error('Invalid pack '+name);
    return result;
  }

  const previews=new Map();
  function preview(element,route){
    const name='preview-'+route;
    if(!packs[name])return;
    if(!previews.has(name)){
      const loaded=unpack(name,AbortSignal.timeout(20000),()=>{})
        .then(data=>URL.createObjectURL(new Blob([data[name]],{type:'image/webp'})))
        .catch(()=>{previews.delete(name);return null;});
      previews.set(name,loaded);
    }
    previews.get(name).then(url=>{
      if(url && element.isConnected)element.style.backgroundImage='url("'+url+'")';
    });
  }

  function required(action){
    const need=[];
    if(ve.x5&&action!=="stage"&&!online.includes(action)&&!qe.showX5)need.push("X5");
    if(action==="ridge"&&!ridgeImages.road)need.push("ridge");
    if(!state.ready)need.push('world','sound');
    const cars=online.includes(action)?['e34','sti','chaser']:
      [action==='stage'?'sti':ve.x5?'x5':ve.volvex?'sti':ve.chaser?'chaser':'e34'];
    for(const key of cars){
      const pack=motorPacks[key];
      if(!pack.data())need.push('motor'+pack.asset.slice(3));
    }
    if(['desert','ridge','dimitrov','join'].includes(action)||online.includes(action)&&['desert','ridge','dimitrov'].includes(document.querySelector('#roomMap')?.value)){
      if(!qe.showSubaru)need.push('Subaru');
      if(!qe.setChaser)need.push('Chaser');
      if(action!=='join')return need;
    }
    if(!qe.traffic && !['stage','airfield'].includes(action))need.push('traffic');
    if(!online.includes(action)){
      if(action==='stage'||ve.volvex){
        if(!qe.showSubaru)need.push('Subaru');
      }else if(ve.chaser&&!qe.setChaser)need.push('Chaser');
    }
    return need;
  }

  async function install(data,report){
    pcmE34??=data.pcmE34;pcmJZX??=data.pcmJZX;pcmSTI??=data.pcmSTI;pcmX5??=data.pcmX5;
    if(!state.ready){
      for(const group of ['world','sound']){
        for(const [key,,mime] of packs[group].entries){
          if(mime)data[key]=URL.createObjectURL(new Blob([data[key]],{type:mime}));
        }
      }
      ({g5,US,bS,wS,vS,yS,MS,TS,xS,SS,LS,OS,RS,PS,DS,Bd,v4,y4,M4,T4,x4,Zx,pcmRubber}=data);
      await qe.init(ve,(n,msg)=>report(.74+n*.0016,msg),E1);
      for(const [key,,mime] of packs.world.entries)if(mime)URL.revokeObjectURL(data[key]);
      g5=null;
      state.ready=true;
    }
    if(data.road){
      const images=await Promise.all(['rock','grass','road'].map(async key=>{
        const url=URL.createObjectURL(new Blob([data[key]],{type:'image/webp'}));
        try{const img=new Image();img.src=url;await img.decode();return [key,img]}
        finally{URL.revokeObjectURL(url)}
      }));
      Object.assign(ridgeImages,Object.fromEntries(images));
    }
    report(.91,'Подготовка трассы');
    if(data.U5)await loadTraffic(qe,data.U5,data._5);
    report(.96,'Автомобиль и зеркала');
    if(data.Subaru){
      qe.showSubaru=await d5(qe.body,qe,data.Subaru);
      qe.stiMirrors.forEach(face=>face.layers.set(2));
    }
    if(data.X5)qe.showX5=await loadX5(qe,data.X5);
    if(data.Chaser){
      qe.setChaser=await loadChaser(qe,data.Chaser);
      qe.jzxMirrors.forEach(face=>face.layers.set(2));
    }
  }

  function gate(action,mode){
    if(state.busy)return true;
    if(!(mode==='home'&&routes.includes(action) || mode==='online'&&online.includes(action)))return false;
    const need=required(action==='directGuest'?'join':action==='directHost'?'create':action);
    if(!need.length)return false;
    Li.unlock();
    state.busy=true;
    prepare(action,mode,need);
    return true;
  }
  async function prepare(action,mode,need){
    const dlg=document.createElement('dialog');
    dlg.id='drivePacks';
    dlg.setAttribute('aria-labelledby','packTitle');
    dlg.innerHTML='<style>#drivePacks{margin:auto;box-sizing:border-box;width:min(410px,88vw);padding:24px;color:#fff;background:#101b2beF;border:1px solid #ffffff3b;border-radius:26px;box-shadow:0 12px 64px #0008;font:600 14px Manrope,sans-serif}#drivePacks::backdrop{background:#060d19aa;backdrop-filter:blur(9px)}#drivePacks h2{margin:0 0 12px;font-size:23px}#drivePacks p{display:flex;justify-content:space-between;color:#c7d7ea;gap:6px;margin:12px 0}#drivePacks progress{width:100%;height:8px;accent-color:#43a4ff}#drivePacks footer{display:flex;gap:10px;margin-top:18px}#drivePacks button{border:0;border-radius:22px;min-height:44px;background:#ffffff19;color:white;padding:0 20px;font:inherit}#drivePacks button:last-child{background:#1674ef}#drivePacks button[hidden]{display:none}</style><h2 id="packTitle"></h2><p role="status"><span></span><b></b></p><progress max="100"></progress><footer><button>Отмена</button><button hidden>Повторить</button></footer>';
    dlg.querySelector('h2').textContent=Kf.find(row=>row[0]===action)?.[1]||'Мультиплеер';
    const [back,retry]=dlg.querySelectorAll('button');
    const controller=new AbortController();
    const report=(fraction,text)=>{
      const pct=Math.min(100,Math.round(100*fraction));
      dlg.querySelector('span').textContent=text;
      dlg.querySelector('b').textContent=pct+'%';
      dlg.querySelector('progress').value=pct;
    };
    const close=()=>{dlg.close();dlg.remove();state.busy=false;};
    document.body.appendChild(dlg);
    dlg.showModal();
    back.onclick=()=>controller.abort();
    dlg.oncancel=e=>{e.preventDefault();if(!back.hidden)back.click();};
    let received=0, installing=false;
    const total=need.reduce((a,k)=>a+packs[k].size,0);
    const progress=n=>{
      if(controller.signal.aborted)return;
      received+=n;
      report(.73*received/total,'Ресурсы заезда');
    };
    try {
      progress(0);
      const timer=setTimeout(()=>controller.abort('timeout'),120000);
      let data;
      try {
        data=Object.assign({},...await Promise.all(need.map(k=>unpack(k,controller.signal,progress))));
      } finally {clearTimeout(timer);}
      controller.signal.throwIfAborted();
      installing=true;
      back.hidden=true;
      await install(data,report);
      report(1,'Готово');
      await E1();
    } catch(err){
      const cancelled=controller.signal.reason?.name==='AbortError';
      controller.abort();
      if(cancelled){close();return;}
      console.warn('DRIVE pack',err?.message || err);
      dlg.querySelector('span').textContent=installing?'Ошибка запуска 3D. Обнови страницу.':
        navigator.onLine?'Не удалось загрузить ресурсы. Проверь сеть и повтори.':
        'Для этого заезда нужны ещё файлы. Подключись к сети или выбери уже загруженный заезд.';
      dlg.querySelector('b').textContent='';
      dlg.querySelector('progress').hidden=true;
      back.hidden=installing;
      back.onclick=close;
      retry.hidden=false;
      retry.textContent=installing?'Обновить':'Повторить';
      retry.onclick=()=>{close();if(installing)location.reload();else _r(action);};
      return;
    }
    close();
    if(ue.mode===mode&&!document.hidden)_r(action);
  }
  return state;
})();
