// Open the paired home only after verifying the device on this origin.
function checkRelease(version){
  const label=document.getElementById('release');
  if(version&&version!==label.dataset.version){
    label.textContent='小窝有新版本 · 保存好手头的内容后点这里更新';
    label.disabled=false;label.onclick=()=>location.reload();
    if(!label.closest('footer'))return;
    document.getElementById('play-notice').before(label);
  }
}
async function phoneTools(token){
  const btn=document.getElementById('push-opt'),status=document.getElementById('push-info');
  if(location.protocol!=='file:'){
    fetch('/api/version',{cache:'no-store'}).then(r=>r.json()).then(data=>{
      if(data.dev)document.getElementById('mode').textContent+=' · 开发版';
      checkRelease(data.version);
    }).catch(()=>{});
  }
  if(!token)return;
  let pending=location.hash==='#chat';
  function openChat(){
    if(!pending)return;
    const b=document.getElementById('chat-open');
    if(b.disabled)return;
    pending=false;
    if(location.hash==='#chat')history.replaceState(null,'',location.pathname+location.search);
    if(!document.querySelector('dialog[open]'))b.click();
  }
  window.addEventListener('capp-ready',openChat);
  navigator.serviceWorker?.addEventListener('message',e=>{
    if(e.data==='open-chat'){pending=true;openChat();}
  });
  if(location.protocol!=='https:'||!('PushManager' in window)||!('Notification' in window)||!navigator.serviceWorker){
    status.textContent='消息提醒：请用 iOS 16.4 或更新版，从主屏幕打开 HTTPS 小窝。';return;
  }
  async function api(data){
    const r=await fetch('/api/push',{method:data?'POST':'GET',cache:'no-store',
      headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:data?JSON.stringify(data):undefined});
    if(!r.ok)throw Error();
    return r.json();
  }
  try{
    const reg=await navigator.serviceWorker.ready;
    let sub=await reg.pushManager.getSubscription();
    const register=async()=>api({op:'subscribe',subscription:sub.toJSON()});
    function update(){
      btn.hidden=false;btn.disabled=false;
      btn.textContent=sub?'关闭消息提醒':'开启消息提醒';
      btn.setAttribute('aria-pressed',String(!!sub));
    }
    if(sub)await register();
    update();
    btn.onclick=async()=>{
      btn.disabled=true;status.textContent='';
      try{
        if(sub){
          await api({op:'unsubscribe',subscription:sub.toJSON()});
          await sub.unsubscribe();sub=null;
        }else{
          if(await Notification.requestPermission()!=='granted'){
            status.textContent='请在系统设置中允许小窝发送通知。';return;
          }
          const {publicKey}=await api();
          const key=Uint8Array.from(atob(publicKey.replace(/-/g,'+').replace(/_/g,'/')),s=>s.charCodeAt(0));
          sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
          try{await register();}catch(e){await sub.unsubscribe();sub=null;throw e;}
          status.textContent='只提醒有新消息，锁屏不展示正文。';
        }
      }catch{status.textContent='暂时没有设置成功，请稍后再试。';}
      finally{update();}
    };
  }catch{status.textContent='通知服务连接失败，重新打开小窝后再试。';}
}

async function phoneSession(ready) {
  const dialog=document.getElementById('phone'), form=dialog.querySelector('form');
  const input=form.querySelector('input'), error=form.querySelector('[data-error]');
  const help=document.getElementById('install-help'), guide=dialog.querySelector('section');
  const title=dialog.querySelector('h2'), standalone=navigator.standalone||matchMedia('(display-mode: standalone)').matches;
  const params=new URLSearchParams(location.hash.slice(1));
  const invite=params.get('pair');
  if (invite) history.replaceState(null,'','/?app=1');
  if ('serviceWorker' in navigator && location.protocol==='https:') {
    navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).catch(()=>{});
  }
  if (params.has('join') || location.protocol==='file:' ||
      (!invite && !location.hostname.endsWith('.ts.net') && !new URLSearchParams(location.search).has('app'))) {
    return ready('');
  }
  const installHeaders={Authorization:'Bearer install'};
  async function check(code) {
    const abort=new AbortController(), timer=setTimeout(()=>abort.abort(),10000);
    try {
      const r=await fetch('/api/pair',{method:code?'POST':'GET',headers:installHeaders,body:code||undefined,
        cache:'no-store',signal:abort.signal});
      if(r.status===401) return null;
      if(!r.ok) throw Error();
      return (await r.json()).me;
    }finally{clearTimeout(timer);}
  }
  function ask(message){
    title.textContent='回到我们的小窝';
    error.textContent=message;form.hidden=false;
    if(!dialog.open)dialog.showModal();
  }
  dialog.oncancel=e=>{if(!form.hidden)e.preventDefault();};
  dialog.querySelector('[data-done]').onclick=()=>dialog.close();
  help.onclick=()=>dialog.showModal();
  async function open(code){
    const submit=form.querySelector('button');
    submit.disabled=true;
    try {
      const role=await check(code);
      if(!role)return ask(code?'配对码有误或已过期，请在 Mac 上重新打开手机测试。':'');
      if(code && (await check())!==role)return ask('无法保存身份，请使用 Safari 打开专属链接并允许 Cookie。');
      form.hidden=true;
      dialog.close();
      if(!standalone){
        help.hidden=false;guide.hidden=false;
        title.textContent=role==='cat'?'三花，欢迎回家':'萨摩耶，欢迎回家';
        if(code){
          const pin=document.createElement('strong');
          pin.textContent=code.match(/.{4}/g).join(' ');
          guide.querySelector('[data-code]').replaceChildren('如果从桌面打开时需要配对，请输入：',pin);
          dialog.showModal();
        }
      }
      ready('phone-'+role);
    } catch {
      ask('还没连上。请确认 Tailscale 已连接，Mac 上的小窝正在运行。');
    } finally { submit.disabled=false; }
  }
  form.onsubmit=e=>{
    e.preventDefault();
    const value=input.value.toUpperCase().replace(/[\s-]/g,'');
    if(!/^[A-Z2-7]{12}$/.test(value))return ask('请输入 12 位配对码，字母不分大小写。');
    open(value);
  };
  if(invite && !/^[A-Z2-7]{12}$/.test(invite))return ask('配对链接不完整，请输入你的配对码。');
  await open(invite);
}
