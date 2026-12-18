// Local preview and a paired session share the same UI. Only the server assigns a paired identity.
const statusKey='capp.presence.v1', localRole='capp.preview.role', deviceKey='capp.pair.token';
const defaultPair = {cat:{name:'土松',pose:'tusong-idle',position:[3,33,79]}, dog:{name:'猪猪',pose:'pig-idle',position:[3,67,79]}};
function localPair(){
  const pair=structuredClone(defaultPair);
  // Keep the saved activity and custom nickname when upgrading the local demo.
  try {
    if(!localStorage.getItem('capp.tusong-pig')){
      for(const role of ['cat','dog']){
        const key=statusKey+'.'+role,data=JSON.parse(localStorage.getItem(key));
        if(!validPetPose(role,data?.pose))continue;
        data.pose=defaultPair[role].pose.split('-')[0]+'-'+data.pose.split('-')[1];
        if(data.name===(role==='cat'?'三花':'萨摩耶'))data.name=defaultPair[role].name;
        localStorage.setItem(key,JSON.stringify(data));
      }
      localStorage.setItem('capp.tusong-pig','1');
    }
  }catch{}
  for(const p of ['cat','dog']){
    try { const data=JSON.parse(localStorage.getItem(statusKey+'.'+p));
      if (validPetPose(p,data?.pose) && typeof data.name==='string' && data.name.trim()) {
        pair[p]={pose:data.pose,name:data.name.trim().slice(0,8)};
        if(Array.isArray(data.position))pair[p].position=data.position;
      }
    }catch{}
  }
  return pair;
}
function localSession(){
  let me='cat', render;try {if (sessionStorage.getItem(localRole)==='dog') me='dog';}catch{}
  const readKey=v=>`${statusKey}.release.${me}.${v}`;
  const snapshot=()=>{
    let readReleases=[];
    try{readReleases=releaseNotes.map(n=>n.version).filter(v=>localStorage.getItem(readKey(v))==='1')}catch{}
    let duet;
    try{duet=JSON.parse(localStorage.getItem(statusKey+'.duet'))}catch{}
    const trails={};
    for(const role of ['cat','dog'])try{trails[role]=JSON.parse(localStorage.getItem(statusKey+'.trail.'+role));}catch{}
    return {...localPair(),me,trails,readReleases,duet,duetAge:duet?Math.max(0,Date.now()-duet.at):0};
  };
  return {canSwitch:true, listen(fn){ render=fn;fn(snapshot()); window.addEventListener('storage',e=>{if(e.key?.startsWith(statusKey))render(snapshot())}) },
    async trail(point){
      localStorage.setItem(statusKey+'.trail.'+me,JSON.stringify(point&&[...point,Date.now()]));
    },
    async markReleases(versions){
      for(const v of versions)localStorage.setItem(readKey(v),'1');
      render(snapshot());
    },
    switchTo(role){me=role;try{sessionStorage.setItem(localRole,role)}catch{}const state=snapshot();render(state);return state;},
    async save(role,data){
      if(role!==me)throw Error('role');
      const choice='duet' in data?data:null,prior=snapshot();
      if(!choice)localStorage.setItem(statusKey+'.'+me,JSON.stringify(data));
      const event=Together.next(localPair(),prior.duet,me,choice,Date.now());
      if(choice&&!event)throw Error('409');
      if(event!==prior.duet)localStorage.setItem(statusKey+'.duet',JSON.stringify(event));
      const state=snapshot();render(state);return state;
    }
  };
}
function pairedSession(token){
  let render, current, serial=0, saving=false;
  let cursor='',watcher,timer;
  async function watch(){
    clearTimeout(timer);
    watcher?.abort();
    if(document.hidden)return;
    const ctrl=watcher=new AbortController(),before=serial;
    const expiry=setTimeout(()=>ctrl.abort(),29000);
    let delay=0,boardOnly=false,snapshot;
    try{
      const response=await fetch('/api/changes',{cache:'no-store',signal:ctrl.signal,
        headers:{Authorization:'Bearer '+token,'X-Cursor':cursor,'X-Mine-Updates':'1','X-With-Status':'1'}});
      if(!response.ok)throw Error();
      const next=await response.json();
      if(watcher!==ctrl)return;
      checkRelease(next.version);
      // A concurrent save can make this snapshot stale. Replay from the
      // previous cursor instead of losing the partner's intervening change.
      if(saving||serial!==before){delay=100;return;}
      snapshot=next.status;
      // Only skip status if this exact change follows the last seen cursor.
      // A gap could hide a chat message, role update or move in another game.
      if(current&&next.mine&&next.mine.previous===cursor){
        boardOnly=!window.dispatchEvent(new CustomEvent('mine-frame',{detail:next.mine,cancelable:true}));
      }
      cursor=next.cursor;
    }catch{
      delay=3200;
    }finally{
      clearTimeout(expiry);
      if(watcher===ctrl&&!document.hidden){
        if(!boardOnly&&before===serial)await refresh(snapshot);
        if(watcher===ctrl)timer=setTimeout(watch,delay);
      }
    }
  }
  const session={canSwitch:false,connection:'连接中',listen(fn){
    render=fn;watch();
    for(const event of ['visibilitychange','online','pageshow']){
      (event==='visibilitychange'?document:window).addEventListener(event,e=>{
        if(event==='pageshow'&&!e.persisted)return;
        cursor='';watch();
      });
    }
  },
    async trail(point){
      const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),5000);
      try{
        const res=await fetch('/api/trail',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
          body:JSON.stringify(point),signal:ctrl.signal,keepalive:point===null});
        if(!res.ok)throw Error(String(res.status));
      }finally{clearTimeout(timer)}
    },
    async markReleases(versions){
      const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),6000);
      try{
        const res=await fetch('/api/releases/read',{method:'POST',signal:controller.signal,
          headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(versions)});
        if(!res.ok)throw Error(String(res.status));
      }finally{clearTimeout(timer)}
    },
    async save(role,data){
      if (saving||role!==current?.me) throw Error('role');
      saving=true;serial++;
      try { current=await request(data);session.connection='已同步';render(current);return current; }
      catch(e){if(e.message==='409')current=await request();else session.connection='等待重连';render(current);throw e;}
      finally{saving=false;}
    }};
  async function request(data){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),6000);
    try{
      const res=await fetch('/api/status',{method:data?'PUT':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},cache:'no-store',signal:controller.signal,body:data?JSON.stringify(data):undefined});
      if (!res.ok) throw Error(String(res.status));
      return normalize(await res.json());
    }finally{clearTimeout(timer)}
  }
  function normalize(pair){
    for(const role of ['cat','dog']){
      if(!validPetPose(role,pair[role].pose))pair[role].pose=defaultPair[role].pose;
    }
    return pair;
  }
  async function refresh(snapshot){
    if(saving || document.hidden)return;
    const id=++serial;
    try{const next=snapshot?normalize(snapshot):await request();if(id!==serial)return;current=next;session.connection='已同步';render(current)}
    catch{if(id!==serial)return;session.connection='等待重连';if(current)render(current);else document.getElementById('connecting').textContent='还没连上小窝，请检查专属链接和网络。'}
  }
  return session;
}
function launchPresence(onPair,token=''){
  const demo=location.hostname==='127.0.0.1'&&new URLSearchParams(location.search).has('preview');
  if(!token && !demo && location.protocol!=='file:'){
    const invite=new URLSearchParams(location.hash.slice(1)).get('join');
    if(invite){token=invite;try{sessionStorage.setItem(deviceKey,token);localStorage.setItem(deviceKey,token);history.replaceState(null,'',location.pathname);}catch{}}
    else try{token=sessionStorage.getItem(deviceKey)||localStorage.getItem(deviceKey)||'';if(token)sessionStorage.setItem(deviceKey,token)}catch{}
  }
  const store=token?pairedSession(token):localSession();
  document.getElementById('mode').textContent=token?'双人小窝':'本机体验';
  const chat=mountChat(token);
  phoneTools(token);
  const updateWidget=widgetGuide(token);
  const listen=store.listen;
  let people,connection,chatState;
  store.listen=fn=>listen(pair=>{
    const key=JSON.stringify([pair.me,pair.cat.name,pair.cat.pose,pair.dog.name,pair.dog.pose]);
    const changed=key!==people,chatKey=JSON.stringify(pair.chat);
    if(changed){
      const preview=document.querySelector('#preview-bar span');
      if(preview)preview.textContent=`测试版 · ${pair[pair.me].name}视角`;
      document.getElementById('both-now').hidden=false;
      updatePetAvatars(pair);
    }
    onPair(pair,token,store,changed);
    if(changed||!token||chatKey!==chatState)chat.setPair(pair);
    fn(pair,changed||connection!==store.connection);
    if(changed)updateWidget(pair);
    if(!people){
      document.getElementById('connecting').hidden=true;
      window.dispatchEvent(new Event('capp-ready'));
    }
    people=key;connection=store.connection;chatState=chatKey;
  });
  mountStatus(document.getElementById('both-now'),store,(id,still)=>still?`light/${id}.webp`:`motion/${id}.webp`);
}
