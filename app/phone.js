// Open the paired home only after verifying the device on this origin.
function checkRelease(version){
  const label=document.getElementById('release');
  if(version&&version!==label.dataset.version){
    label.textContent='小窝有新版本 · 保存好手头的内容后点这里更新';
    label.disabled=false;label.onclick=()=>{
      const url=new URL(location.href);url.searchParams.set('v',version);
      location.replace(url.href);
    };
    if(!label.closest('footer'))return;
    document.getElementById('play-notice').before(label);
  }
}
async function phoneTools(token){
  const btn=document.getElementById('push-opt'),status=document.getElementById('push-info');
  if(location.protocol!=='file:'){
    async function version(){
      if(document.hidden)return;
      try{
        const r=await fetch('/api/version',{cache:'no-store'}),data=await r.json();
        const mode=document.getElementById('mode');
        if(data.dev&&!mode.textContent.includes('开发版'))mode.textContent+=' · 开发版';
        checkRelease(data.version);
      }catch{}
    }
    version();
    window.addEventListener('pageshow',e=>{if(e.persisted)version()});
    document.addEventListener('visibilitychange',version);
  }
  if(!token)return;
  let pending=['#chat','#status','#morning'].includes(location.hash)?location.hash.slice(1):'';
  function openAlert(){
    if(!pending)return;
    if(pending==='status'){
      if(document.getElementById('both-now').hidden||document.querySelector('dialog[open]'))return;
      pending='';
      if(location.hash==='#status')history.replaceState(null,'',location.pathname+location.search);
      document.querySelector('[data-page="home"]').click();
      window.scrollTo(0,0);
      return;
    }
    const b=document.getElementById('chat-open');
    if(b.disabled)return;
    if(document.querySelector('dialog[open]')&&!document.getElementById('chat').open)return;
    const paper=pending==='morning';
    if(paper&&document.querySelector('dialog[open]:not(#chat):not(#memory)'))return;
    pending=false;
    if(location.hash==='#chat'||location.hash==='#morning')history.replaceState(null,'',location.pathname+location.search);
    if(!document.querySelector('dialog[open]'))b.click();
    if(paper)window.dispatchEvent(new Event('open-morning'));
  }
  window.addEventListener('capp-ready',openAlert);
  document.addEventListener('close',openAlert,true);
  navigator.serviceWorker?.addEventListener('message',e=>{
    if(e.data==='open-chat'||e.data==='open-status'||e.data==='open-morning'){pending=e.data.slice(5);openAlert();}
  });
  if(location.protocol!=='https:'||!('PushManager' in window)||!('Notification' in window)||!navigator.serviceWorker){
    status.textContent='消息和状态提醒：请用 iOS 16.4 或更新版，从主屏幕打开 HTTPS 小窝。';return;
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
    let alerts={messages:false,actions:[]},busy=false;
    async function register(options){
      const data=await api({op:'subscribe',subscription:sub.toJSON(),alerts:options});
      if(!data.alerts)throw Error();
      alerts=data.alerts;
    }
    const bell=document.getElementById('chat-alerts'),opt=document.getElementById('status-opt');
    const dialog=document.getElementById('status-alerts'),save=dialog.querySelector('[data-save]');
    const result=dialog.querySelector('[data-result]'),grid=dialog.querySelector('.alert-grid');
    bell.onclick=()=>btn.click();
    function update(){
      window.morningAlert={enabled:!!alerts.morning,busy,toggle:()=>change({morning:!alerts.morning})};
      window.dispatchEvent(new Event('morning-alert'));
      for(const b of [bell,btn,opt]){b.hidden=false;b.disabled=busy;}
      btn.textContent=alerts.messages?'关闭消息提醒':'开启消息提醒';
      bell.setAttribute('aria-label',btn.textContent);
      for(const b of [bell,btn])b.setAttribute('aria-pressed',String(alerts.messages));
      opt.textContent='状态提醒 · '+(alerts.actions.length?alerts.actions.length+' 项':'未开启');
      for(const b of dialog.querySelectorAll('button'))b.disabled=busy;
    }
    if(sub)await register();
    update();
    async function change(options){
      if(busy)return;
      busy=true;update();status.textContent=result.textContent='';
      const next={...alerts,...options};
      const editing=Object.hasOwn(options,'actions');
      try{
        if(!next.messages&&!next.actions.length&&!next.morning){
          if(sub){
            await api({op:'unsubscribe',subscription:sub.toJSON()});
            await sub.unsubscribe();sub=null;
          }
          alerts=next;
        }else if(sub){
          await register(options);
        }else{
          if(await Notification.requestPermission()!=='granted'){
            status.textContent='请在系统设置中允许小窝发送通知。';return;
          }
          const {publicKey}=await api();
          const key=Uint8Array.from(atob(publicKey.replace(/-/g,'+').replace(/_/g,'/')),s=>s.charCodeAt(0));
          sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
          try{await register(next);}catch(e){await sub.unsubscribe();sub=null;throw e;}
        }
        if(Object.hasOwn(options,'morning')){
          status.textContent=alerts.morning?'已开启这台手机的早安小报提醒。':'已关闭这台手机的早安小报提醒。';
        }else if(editing){
          status.textContent=alerts.actions.length?`已开启 ${alerts.actions.length} 项状态提醒。`:'已关闭这台手机的状态提醒。';
          dialog.close();
        }else if(alerts.messages){
          status.textContent='已开启新消息和游戏邀请提醒，锁屏不展示正文。';
        }else status.textContent='已关闭新消息和游戏邀请提醒。';
      }catch{status.textContent='暂时没有设置成功，请稍后再试。';}
      finally{
        busy=false;update();
        if(Object.hasOwn(options,'morning')&&document.getElementById('memory').open){
          document.querySelector('#memory [data-alert]').textContent=status.textContent;
          return;
        }
        if(dialog.open)result.textContent=status.textContent;
        if(document.getElementById('chat').open){
          const hint=document.querySelector('[data-chat-error]');hint.textContent=status.textContent;
          const text=hint.textContent;setTimeout(()=>{if(hint.textContent===text)hint.textContent='';},3500);
        }
      }
    }
    btn.onclick=()=>change({messages:!alerts.messages});
    const chosen=()=>[...grid.querySelectorAll('[aria-pressed=true]')].map(b=>b.value);
    function count(){
      const n=chosen().length;
      dialog.querySelector('[data-count]').textContent=`已选 ${n} 项`;
      save.textContent=n?'保存状态提醒':'关闭状态提醒';
      save.disabled=!n&&!alerts.actions.length;
    }
    function select(ids){
      for(const b of grid.children)b.setAttribute('aria-pressed',String(ids.includes(b.value)));
      count();
    }
    for(const [id,label] of petActivities){
      const b=document.createElement('button');
      b.type='button';b.value=id;b.textContent=label;
      b.onclick=()=>{b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true'));count();};
      grid.append(b);
    }
    opt.onclick=()=>{
      result.textContent='';select(alerts.actions);
      dialog.showModal();dialog.scrollTop=0;
    };
    dialog.oncancel=e=>{if(busy)e.preventDefault()};
    dialog.querySelector('[data-cancel]').onclick=()=>dialog.close();
    dialog.querySelector('[data-all]').onclick=()=>select(petActivities.map(([id])=>id));
    dialog.querySelector('[data-none]').onclick=()=>select([]);
    save.onclick=()=>change({actions:chosen()});
  }catch{status.textContent='通知服务连接失败，重新打开小窝后再试。';}
}

async function phoneSession(ready) {
  const dialog=document.getElementById('phone'), form=dialog.querySelector('form');
  const input=form.querySelector('input'), error=form.querySelector('[data-error]');
  const help=document.getElementById('install-help'), guide=dialog.querySelector('section');
  const title=dialog.querySelector('h2'), standalone=navigator.standalone||matchMedia('(display-mode: standalone)').matches;
  const params=new URLSearchParams(location.hash.slice(1));
  const invite=params.get('pair');
  const preview=document.getElementById('preview-bar');
  const homeName=preview?'小窝测试版':'我们的小窝';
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
    title.textContent='回到'+homeName;
    error.textContent=message;form.hidden=false;
    if(!dialog.open)dialog.showModal();
  }
  dialog.oncancel=e=>{if(!form.hidden)e.preventDefault();};
  dialog.querySelector('[data-done]').onclick=()=>dialog.close();
  help.onclick=()=>dialog.showModal();
  const status=document.getElementById('connecting'),submit=form.querySelector('button');
  let timer,delay=1500,waiting;
  function retry(){if(waiting&&!document.hidden)waiting();}
  window.addEventListener('online',retry);
  window.addEventListener('pageshow',retry);
  document.addEventListener('visibilitychange',retry);
  async function open(code,fromLink=false){
    if(submit.disabled)return;
    clearTimeout(timer);waiting=null;
    submit.disabled=true;
    let role,paired=false;
    try {
      // A pinned link can outlive its install code. Prefer an existing Home
      // Screen session; Safari may still intentionally pair with a fresh link.
      if(!code||fromLink&&standalone)role=await check();
      if(!role&&code){
        const valid=/^[A-Z2-7]{12}$/.test(code);
        if(valid)role=await check(code);
        if(role){
          if((await check())!==role)return ask('无法保存身份，请使用 Safari 打开专属链接并允许 Cookie。');
          paired=true;
        }else if(fromLink)role=await check();
        if(!role)return ask(valid?(preview?'请使用最新的测试版配对码。':'配对码有误或已过期，请在 Mac 上重新打开手机测试。'):'配对链接不完整，请输入你的配对码。');
      }
      if(!role)return ask('');
    } catch {
      if(dialog.open)return ask('暂时没连上小窝。请检查 Tailscale 后再次点「进入小窝」。');
      const button=document.createElement('button');button.className='pw-button';button.textContent='立即重试';
      status.replaceChildren('正在等小窝连接，网络恢复后会自动重试。请确认 Tailscale 已连接。',button);
      waiting=()=>open(code,fromLink);button.onclick=retry;
      timer=setTimeout(retry,delay);delay=Math.min(delay*2,15000);
      return;
    } finally { submit.disabled=false; }
    form.hidden=true;
    dialog.close();
    status.textContent='正在同步小窝…';
    if(!standalone){
      help.hidden=false;guide.hidden=false;
      title.textContent='欢迎回到'+homeName;
      if(paired){
        const pin=document.createElement('strong');
        pin.textContent=code.match(/.{4}/g).join(' ');
        guide.querySelector('[data-code]').replaceChildren('如果从桌面打开时需要配对，请输入：',pin);
        dialog.showModal();
      }
    }
    if(preview){
      // Use per-tab state so Safari and the installed app can play opposite sides.
      const key='capp.preview.side',button=preview.querySelector('button');
      if(paired)sessionStorage.removeItem(key);
      const side=sessionStorage.getItem(key);
      if(side==='cat'||side==='dog')role=side;
      preview.hidden=false;
      button.onclick=()=>{
        sessionStorage.setItem(key,role==='cat'?'dog':'cat');
        location.reload();
      };
    }
    ready('phone-'+role);
  }
  form.onsubmit=e=>{
    e.preventDefault();
    const value=input.value.toUpperCase().replace(/[\s-]/g,'');
    if(!/^[A-Z2-7]{12}$/.test(value))return ask('请输入 12 位配对码，字母不分大小写。');
    open(value);
  };
  await open(invite,true);
}

// Only the one-time ticket goes into the copied script. Never export the paired browser token.
function widgetGuide(token) {
  const guide=document.getElementById('widget-guide'), open=document.getElementById('widget-open');
  const q=s=>guide.querySelector(s), sizes=guide.querySelectorAll('[data-size]');
  const issue=q('[data-create]'), copy=q('[data-copy]'), revoke=q('[data-revoke]'), tip=q('[data-tip]');
  const allowed=!!token && location.protocol==='https:';
  let pair, small=false, script='', expires=0, pending;
  q('[data-widget-actions]').hidden=!allowed;
  q('[data-install-hint]').hidden=allowed;
  function paint(){
    q('.wg-card').classList.toggle('small',small);
    q('.wg-card strong').textContent=small?'♥ 此刻':'♥ 我们此刻';
    for(const b of sizes)b.setAttribute('aria-pressed',String(small===(b.dataset.size==='small')));
    const roles=small?[pair.me==='cat'?'dog':'cat']:['cat','dog'];
    q('.wg-people').replaceChildren(...roles.map(role=>{
      const {pose,name}=pair[role], box=document.createElement('div'), img=new Image();
      const who=document.createElement('strong'), what=document.createElement('span');
      box.className=role;box.dataset.person=role;img.dataset.motion=pose+'-still';img.alt='';img.src=`light/${pose}.webp`;
      who.textContent=name;what.textContent=petProfiles[pose.split('-')[0]].find(([id])=>id===pose)[2];
      box.append(img,who,what);return box;
    }));
    Wardrobe.refresh();
  }
  for(const b of sizes)b.onclick=()=>{small=b.dataset.size==='small';paint();};
  open.onclick=()=>{paint();guide.showModal();guide.scrollTop=0;};
  q('[data-close]').onclick=()=>guide.close();
  function reset(){
    script='';tip.textContent='';q('textarea').value='';q('textarea').hidden=true;
    copy.hidden=true;issue.hidden=false;
  }
  guide.onclose=()=>{pending?.abort();reset();};
  async function manage(action){
    if(!allowed||pending)return;
    reset();issue.disabled=revoke.disabled=true;
    const controller=pending=new AbortController(), signal=controller.signal;
    const timeout=setTimeout(()=>controller.abort(),12000);
    try {
      let template;
      if(action==='issue'){
        const file=await fetch('/widget-script.js',{cache:'no-store',signal});
        if(!file.ok)throw Error();
        template=await file.text();
        if(!template.includes('__CAPP_TICKET__')||!template.includes('__CAPP_ORIGIN__'))throw Error();
      }
      const res=await fetch('/api/widget/'+action,{method:'POST',signal,cache:'no-store',headers:{Authorization:'Bearer '+token}});
      if(!res.ok)throw Error();
      const data=await res.json();
      if(!guide.open)return;
      if(action==='revoke'){
        tip.textContent='已停用。桌面可能保留上次画面，长按组件即可移除。';return;
      }
      if(!/^[\w-]{32}$/.test(data.ticket))throw Error();
      script=template.replace('__CAPP_ORIGIN__',location.origin).replace('__CAPP_TICKET__',data.ticket);
      expires=Date.now()+600000;
      copy.hidden=false;issue.hidden=true;copy.focus();tip.textContent='准备好了，复制后请在 10 分钟内运行。';
    } catch {if(guide.open)tip.textContent='暂时没能连接小窝，请检查网络再试。';}
    finally {clearTimeout(timeout);pending=null;issue.disabled=revoke.disabled=false;}
  }
  issue.onclick=()=>manage('issue');
  revoke.onclick=()=>{if(confirm('停用后，你的桌面组件将不再同步。另一位不受影响。'))manage('revoke');};
  copy.onclick=async()=>{
    if(Date.now()>=expires){reset();tip.textContent='安装脚本已过期，请重新生成。';return;}
    try {
      await navigator.clipboard.writeText(script);
      tip.textContent='已复制。在 Scriptable 替换原脚本或新建，保存并点 ▶︎。';
    }catch{
      const area=q('textarea');area.hidden=false;area.value=script;area.focus();area.select();
      tip.textContent='请长按上方脚本，全选并复制。';
    }
  };
  return next=>{pair=next;open.hidden=false;if(guide.open)paint();};
}
