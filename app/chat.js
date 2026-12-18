// Row-major 11 × 10 sprite; keep the original bracket labels in message history.
const chatFaces = `微笑 撇嘴 色 发呆 得意 流泪 害羞 闭嘴 睡 大哭 尴尬
发怒 调皮 呲牙 惊讶 难过 囧 抓狂 吐 偷笑 愉快 白眼
傲慢 困 惊恐 憨笑 悠闲 咒骂 疑问 嘘 晕 衰 骷髅
敲打 再见 擦汗 抠鼻 鼓掌 坏笑 右哼哼 鄙视 快哭了 委屈 阴险
亲亲 可怜 笑脸 生病 脸红 破涕为笑 恐惧 失望 无语 嘿哈 捂脸
奸笑 机智 皱眉 耶 吃瓜 加油 汗 天啊 Emm 社会社会 旺柴
好的 打脸 哇 翻白眼 666 让我看看 叹气 苦涩 裂开 嘴唇 爱心
心碎 拥抱 强 弱 握手 胜利 抱拳 勾引 拳头 OK 合十
啤酒 咖啡 蛋糕 玫瑰 凋谢 菜刀 炸弹 便便 月亮 太阳 庆祝
礼物 红包 發 福 烟花 爆竹 猪头 跳跳 发抖 转圈`.split(/\s+/);
const faceIndex = new Map(chatFaces.map((name, i) => [name, i]));
for (const [alias, name] of Object.entries({发:'發',emm:'Emm',ok:'OK',囧脸:'囧'})) {
  faceIndex.set(alias, faceIndex.get(name));
}

function chatFace(index) {
  const el = document.createElement('i');
  el.className = 'face';
  el.setAttribute('role','img');
  el.setAttribute('aria-label',chatFaces[index]);
  el.style.backgroundPosition = `${index % 11 * 10}% ${Math.floor(index / 11) * 100 / 9}%`;
  return el;
}
function writeMessage(el, text) {
  for (const piece of text.split(/(\[[^\[\]\n]{1,10}\])/g)) {
    if (!piece) continue;
    const index = piece.startsWith('[') && piece.endsWith(']') ? faceIndex.get(piece.slice(1,-1)) : undefined;
    el.append(index === undefined ? document.createTextNode(piece) : chatFace(index));
  }
}

function onlineChat(token) {
  async function request(url, body, image = false) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 18000);
    try {
      const res = await fetch('/api/messages'+url, {
        method:body ? 'POST' : 'GET', signal:controller.signal, cache:'no-store',
        headers:{Authorization:`Bearer ${token}`, 'Content-Type':'application/json'},
        body:body && JSON.stringify(body)
      });
      if (!res.ok) throw Error(String(res.status));
      return await (image ? res.blob() : res.json());
    } finally { clearTimeout(timer); }
  }
  return {
    history: (where, id) => request(id ? `?${where}=${id}` : ''),
    seen: (_,id) => request('/read',{id}),
    recall: (_,id) => request('/recall',{id}),
    recalled: after => request(`/recalled?after=${after}`),
    thumb: id => request(`/${id}/thumb`, undefined, true),
    image: id => request(`/${id}/image`, undefined, true),
    send: async (_, draft) => request('', {
      ...draft, image: draft.image ? (await asDataURL(draft.image)).split(',')[1] : null
    })
  };
}

// This database belongs to the offline demo only. The paired thread is never copied here.
function offlineChat() {
  let db;
  function open() {
    if (!db) db = new Promise((resolve, reject) => {
      const req = indexedDB.open('capp-chat', 2);
      req.onupgradeneeded = e => {
        req.result.createObjectStore('reads');
        req.result.createObjectStore('recalls',{autoIncrement:true});
        if(e.oldVersion>=1)return;
        const messages = req.result.createObjectStore('messages', {keyPath:'id', autoIncrement:true});
        messages.createIndex('sender','sender');
        req.result.createObjectStore('images');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return db;
  }
  const read = req => new Promise((resolve,reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  const complete = tx => new Promise((resolve,reject)=>{
    tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  });
  async function summary(me) {
    const tx=(await open()).transaction(['messages','reads','recalls']);
    const msgs=tx.objectStore('messages'),reads=tx.objectStore('reads');
    const peer=me==='cat'?'dog':'cat';
    const day=Living.day(Date.now());
    const today=new Promise((resolve,reject)=>{
      const cursor=msgs.openCursor(null,'prev');let count=0;
      cursor.onerror=()=>reject(cursor.error);
      cursor.onsuccess=()=>{
        const c=cursor.result;
        if(!c||Living.day(c.value.sentAt)!==day)return resolve(count);
        if(!c.value.recalled&&++count===15)return resolve(count);
        c.continue();
      };
    });
    const [seen=0,peerSeen=0,revision,latest,count]=await Promise.all([
      read(reads.get(me)),read(reads.get(peer)),read(tx.objectStore('recalls').count()),
      read(msgs.openKeyCursor(null,'prev')),today]);
    let unread=0;
    if(latest?.key>seen){
      const rows=await read(msgs.getAll(IDBKeyRange.lowerBound(seen,true)));
      unread=rows.filter(m=>m.sender===peer&&!m.recalled).length;
    }
    return {seen,peerSeen,revision,unread,latest:latest?.key||0,talk:{day,count}};
  }
  return {
    summary,
    async seen(me,id){
      const tx=(await open()).transaction('reads','readwrite'),reads=tx.objectStore('reads');
      reads.put(Math.max(id,await read(reads.get(me))||0),me);
      await complete(tx);return summary(me);
    },
    async recalled(after){
      const tx=(await open()).transaction('recalls');
      return (await read(tx.objectStore('recalls').getAll(IDBKeyRange.lowerBound(after,true)))).map((id,i)=>[after+i+1,id]);
    },
    async recall(me,id){
      const tx=(await open()).transaction(['messages','images','recalls'],'readwrite');
      const messages=tx.objectStore('messages'),m=await read(messages.get(id));
      if(!m||m.sender!==me||Date.now()-m.sentAt>120000)throw Error('409');
      if(!m.recalled){
        messages.put({...m,text:'',hasImage:false,recalled:true,replyTo:null});
        tx.objectStore('images').delete(id);tx.objectStore('recalls').add(id);
      }
      await complete(tx);return summary(me);
    },
    async memoryPage(id) {
      const conn=await open();
      const items=await read(conn.transaction('messages').objectStore('messages').getAll(IDBKeyRange.lowerBound(id,true),501));
      return {items:items.slice(0,500),more:items.length>500};
    },
    async history(where,id) {
      const conn=await open(),next=where==='after'&&id>0;
      const range=id?(next?IDBKeyRange.lowerBound(id,true):IDBKeyRange.upperBound(id,true)):null;
      const rows=[],messages=conn.transaction('messages').objectStore('messages');
      const more=await new Promise((resolve,reject)=>{
        const req=messages.openCursor(range,next?'next':'prev');
        req.onerror=()=>reject(req.error);
        req.onsuccess=()=>{
          const cur=req.result;
          if(!cur||rows.length===30)return resolve(!!cur);
          rows.push(cur.value);cur.continue();
        };
      });
      await Promise.all(rows.filter(m=>m.replyTo).map(async m=>{m.quote=await read(messages.get(m.replyTo));}));
      return {items:next?rows:rows.reverse(),more};
    },
    async image(id) {
      const conn = await open();
      return read(conn.transaction('images').objectStore('images').get(id));
    },
    async send(sender, {text, image, replyTo}) {
      const conn = await open();
      const msg = {sender, text, replyTo, hasImage:!!image, sentAt:Date.now()};
      return new Promise((resolve, reject) => {
        const tx = conn.transaction(['messages','images'], 'readwrite');
        tx.oncomplete = () => resolve(msg);
        tx.onabort = () => reject(tx.error);
        const messages=tx.objectStore('messages');
        if(replyTo){
          const check=messages.get(replyTo);
          check.onsuccess=()=>{if(!check.result||check.result.recalled)tx.abort();};
        }
        const req = messages.add(msg);
        req.onsuccess = () => {
          msg.id = req.result;
          if (image) tx.objectStore('images').add(image, msg.id);
        };
      });
    }
  };
}
function asDataURL(blob) {
  return new Promise((resolve,reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
async function chatPhoto(file) {
  if (file.size > 32 * 1024 * 1024 || file.type === 'image/svg+xml') throw Error('format');
  const img = new Image();
  img.src = URL.createObjectURL(file);
  try {
    await img.decode();
    const canvas = document.createElement('canvas');
    for (const size of [1600,1200,900]) {
      const scale = Math.min(1,size/Math.max(img.naturalWidth,img.naturalHeight));
      canvas.width = Math.max(1,Math.round(img.naturalWidth*scale));
      canvas.height = Math.max(1,Math.round(img.naturalHeight*scale));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(img,0,0,canvas.width,canvas.height);
      const jpeg = await new Promise(resolve => canvas.toBlob(resolve,'image/jpeg',.85));
      if (jpeg && jpeg.size <= 1500000) return jpeg;
    }
    throw Error('size');
  } finally { URL.revokeObjectURL(img.src); }
}

function mountChat(token) {
  const chat = document.getElementById('chat'), open = document.getElementById('chat-open');
  const view = document.getElementById('photo-view'), store = token ? onlineChat(token) : offlineChat();
  const q = selector => chat.querySelector(selector);
  const history = q('.chat-history'), log = q('[data-log]'), older = q('[data-older]'), latest = q('[data-latest]');
  const form = q('form'), input = q('.chat-input'), picker = q('input'), tray = q('#face-tray');
  const attachment = q('.chat-attachment'), send = q('[type=submit]'), faces = q('[data-faces]');
  const quick=document.getElementById('quick-chat'),home=document.querySelector('[data-page=home]');
  const actions=q('#message-actions'),reply=q('.chat-reply');
  let me, other, pair, first, last, session = 0;
  let draftImage = null, clientId, reading = false, saving = false, preparing = false, rerun = false;
  const urls = new Map(),removed=new Set();
  let quote=null,selected=null,summary=null,revision=0,acknowledging=false,updating=false;
  const nearEnd = () => history.scrollHeight - history.scrollTop - history.clientHeight < 64;
  const notice = q('[data-chat-error]');
  const error = (text, source = '') => { notice.textContent = text; notice.dataset.source = source; };
  function badges(count){
    for(const button of [open,quick]){
      const dot=button.querySelector('[data-unread]');dot.hidden=!count;
      dot.textContent=count>99?'99+':String(count);
      button.setAttribute('aria-label',count?`聊天，${count} 条未读消息`:'聊天');
    }
    home.classList.toggle('has-message',count>0);
    if(!token)return;
    if(count)navigator.setAppBadge?.(count).catch(()=>{});
    else {
      navigator.clearAppBadge?.().catch(()=>{});
      navigator.serviceWorker?.getRegistration().then(async reg=>{
        if(!reg?.getNotifications)return;
        const notices=await reg.getNotifications({tag:'little-home-chat'});
        if(!summary?.unread)notices.forEach(n=>n.close());
      }).catch(()=>{});
    }
  }
  function receipts(){
    for(const el of log.querySelectorAll('[data-receipt]:not(.read)')){
      if(Number(el.dataset.receipt)<=summary.peerSeen){
        el.textContent='已读';el.classList.add('read');
      }
    }
  }
  async function syncRecalls(){
    if(updating||!summary||revision>=summary.revision)return;
    updating=true;
    try{
      const rows=await store.recalled(revision);
      if(rows.length){
        revision=rows.at(-1)[0];
        for(const [,id] of rows)removeMessage(id);
        memory.invalidate(rows.map(([,id])=>id));
      }
    }catch{error('正在重新同步撤回记录…','refresh');}
    finally{updating=false;}
  }
  // Keep only a recent page and a bounded set of thumbnails in this tab.
  const thumbs=new Map();
  let warm, warmTimer, expiry;
  function clearWarm(){
    clearTimeout(warmTimer);clearTimeout(expiry);warm=null;thumbs.clear();
  }
  function recent(){
    if(!token||!summary||!summary.latest)return store.history('after');
    const key=`${me}:${summary.latest}:${summary.revision}`;
    if(warm?.key===key)return warm.page;
    const page=store.history('after');
    warm={key,page};
    page.catch(()=>{if(warm?.page===page)warm=null;});
    clearTimeout(expiry);expiry=setTimeout(clearWarm,30000);
    return page;
  }
  function applySummary(data){
    if(!data)return;
    if(summary&&(data.latest<summary.latest||data.revision<summary.revision||data.seen<summary.seen||data.peerSeen<summary.peerSeen))return;
    const old=summary;summary=data;
    if(data.talk&&JSON.stringify(data.talk)!==JSON.stringify(old?.talk))window.dispatchEvent(new CustomEvent('station-talk',{detail:data.talk}));
    if(token&&(!old||old.latest!==data.latest||old.revision!==data.revision)){
      if(!old||old.revision!==data.revision)clearWarm();
      else {warm=null;clearTimeout(warmTimer);}
      if(!chat.open&&data.latest&&!document.hidden&&!navigator.connection?.saveData){
        warmTimer=setTimeout(()=>{if(!chat.open&&!document.hidden)recent().catch(()=>{});},900);
      }
    }
    // Older clients only kept the last visible message on this device.
    if(!old&&data.latest&&!data.seen){
      const role=me;
      try{
        const id=Number(localStorage.getItem(`capp.chat.${token?'pair':'local'}.${me}.seen`));
        if(id>0&&id<=data.latest)store.seen(role,id).then(next=>{if(role===me)applySummary(next);}).catch(()=>{});
      }catch{}
    }
    if(!old||old.unread!==data.unread||old.seen!==data.seen)badges(data.unread);
    if(!old||old.peerSeen!==data.peerSeen)receipts();
    if(!old&&!chat.open)revision=data.revision;
    syncRecalls();
    if(chat.open&&!saving&&data.latest>(last?.id||0))refresh();
  }
  async function localSummary(){
    const role=me;
    try{const data=await store.summary(role);if(role===me)applySummary(data);}catch{}
  }
  function canRead(){
    return chat.open&&!document.getElementById('calico').open&&!q('#memory').open&&!actions.open&&!view.open&&!document.hidden&&last&&nearEnd();
  }
  async function markRead() {
    if(!canRead())return;
    latest.hidden=true;
    if(!summary||summary.seen>=last.id||acknowledging)return;
    const role=me,id=last.id;acknowledging=true;
    try{const data=await store.seen(role,id);if(me===role)applySummary(data);}
    catch{ /* Retry on the next visible history refresh. */ }
    finally{acknowledging=false;if(last&&last.id>id)markRead();}
  }
  function bottom() { history.scrollTop = history.scrollHeight; markRead(); }
  function resize() {
    if (!chat.open) return;
    const end = nearEnd();
    const viewport = window.visualViewport;
    chat.style.setProperty('--chat-height',(viewport?.height || innerHeight)+'px');
    chat.style.setProperty('--chat-top',(viewport?.offsetTop || 0)+'px');
    if (end) bottom();
  }
  window.visualViewport?.addEventListener('resize',resize);
  window.visualViewport?.addEventListener('scroll',resize);
  history.onscroll = markRead;
  latest.onclick = bottom;
  function setPair(next) {
    pair = next;
    if (me !== next.me) {
      me = next.me; other = me==='cat'?'dog':'cat';
      composing=mentionDismissed=false;setRetry(null);
      setWeb(false);clearWarm();summary=null;clearDraft();
    }
    if(token){stickers.sync(next.chat?.stickers);applySummary(next.chat)}else localSummary();
    calico.sync(next);
    q('#chat-title').textContent = pair[other].name;
    q('[data-chat-info]').textContent = token ? '我们的小窝' : `本机体验 · 我是${pair[me].name}`;
    open.disabled=quick.disabled=false;
  }
  function preview(url,id) {
    view.dataset.id=id;
    view.querySelector('img').src = url;
    view.showModal();
  }
  view.onclick = () => view.close();
  view.onclose = () => {view.querySelector('img').removeAttribute('src');markRead();};
  function photoButton(id, inMemory) {
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'chat-image'; btn.textContent = '照片加载中…';
    const epoch = session;
    async function load() {
      btn.disabled = true;
      try {
        const blob = thumbs.get(id) || await (store.thumb ? store.thumb(id) : store.image(id));
        if (!chat.open || epoch !== session || removed.has(id)) return;
        if(token&&blob.size<150000){
          if(!warm){clearTimeout(expiry);expiry=setTimeout(clearWarm,30000);}
          thumbs.set(id,blob);
          if(thumbs.size>24)thumbs.delete(thumbs.keys().next().value);
        }
        const url = URL.createObjectURL(blob); urls.set(url,id);
        const img = new Image(); img.alt = '聊天照片，点开大图'; img.src = url;
        await img.decode();
        if(epoch!==session||removed.has(id))return;
        let full;
        btn.replaceChildren(img);
        btn.onclick=async()=>{
          preview(full||url,id);
          if(full||!store.thumb)return;
          try{
            const original=await store.image(id);
            if(epoch!==session||removed.has(id)||!view.open||Number(view.dataset.id)!==id)return;
            full=URL.createObjectURL(original);urls.set(full,id);
            view.querySelector('img').src=full;
          }catch{if(epoch===session&&view.open&&Number(view.dataset.id)===id)error('大图未加载，点开照片可重试。','refresh');}
        };
      } catch { btn.textContent = '点此重新加载照片'; btn.onclick = load; }
      finally { btn.disabled = false; }
    }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(e=>e.isIntersecting)) {observer.disconnect();load();}
    }, {root:inMemory?q('.mem-scroll'):history,rootMargin:'220px'});
    observer.observe(btn);
    chat.addEventListener('close',()=>observer.disconnect(),{once:true});
    return btn;
  }
  function timestamp(item) {
    const date = new Date(item.sentAt), time = document.createElement('time');
    const today = new Date().toDateString() === date.toDateString();
    time.dateTime = date.toISOString();
    time.textContent = (today?'':date.toLocaleDateString('zh-CN')+' ') +
      date.toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false});
    return time;
  }
  function excerpt(item){
    if(item.recalled||removed.has(item.id))return '原消息已撤回';
    const who=item.sender===me?'我':pair[other].name;
    return `${who}：${item.sticker?'[表情包] ':item.hasImage?'[图片] ':''}${Array.from(item.text).slice(0,80).join('')}`;
  }
  function setQuote(item){
    quote=item;clientId=null;reply.hidden=!item;
    updatePhotoHint();
    const preview=reply.querySelector('div');preview.replaceChildren();
    if(item)writeMessage(preview,excerpt(item));
  }
  function tombstone(item){
    const node=document.createElement('div');node.className='chat-recalled';
    node.textContent=(item.sender===me?'你':pair[other].name)+'撤回了一条消息';
    return node;
  }
  function removeMessage(id){
    clearWarm();const end=nearEnd();removed.add(id);
    if(selected?.id===id)actions.close();
    if(quote?.id===id){setQuote(null);error('原消息已撤回，草稿已保留。');}
    const node=log.querySelector(`[data-message="${id}"]`);
    log.querySelector(`[data-calico="${id}"]`)?.remove();
    if(node)node.replaceWith(tombstone({sender:node.classList.contains('mine')?me:other}));
    for(const b of log.querySelectorAll(`[data-quote="${id}"]`)){
      b.disabled=true;b.textContent='原消息已撤回';
      if(b.dataset.vision)log.querySelector(`[data-calico="${b.dataset.vision}"]`)?.remove();
    }
    if(Number(view.dataset.id)===id)view.close();
    for(const [url,key] of urls)if(key===id){URL.revokeObjectURL(url);urls.delete(url);}
    if(end&&chat.open)bottom();
  }
  // This picker shares just an ID. The memory viewer always resolves the original again.
  const cardLink=document.createElement('button');cardLink.textContent='关联到纪念卡';cardLink.hidden=true;
  q('[data-collect]').after(cardLink);
  chat.addEventListener('world-pick',e=>{
    cardLink.hidden=false;const select=e.detail;
    cardLink.onclick=()=>{const id=selected.id;actions.close();chat.close();select(id);};
    chat.addEventListener('close',()=>{cardLink.hidden=true;cardLink.onclick=null;},{once:true});
  });
  chat.addEventListener('world-source',e=>memory.open(e.detail));
  function menu(item){
    if(actions.open||removed.has(item.id))return;
    selected=item;
    const label=actions.querySelector('p');label.replaceChildren();writeMessage(label,excerpt(item));
    actions.querySelector('[data-recall]').hidden=item.sender!==me||Date.now()-item.sentAt>120000;
    actions.querySelector('[data-copy]').hidden=!item.text;
    actions.querySelector('[data-confirm]').hidden=true;
    actions.querySelector('.message-options').hidden=false;
    actions.showModal();
  }
  actions.onclose=()=>{selected=null;actions.querySelector('p').replaceChildren();markRead();};
  q('[data-cancel]').onclick=()=>actions.close();
  q('[data-reply]').onclick=()=>{setQuote(selected);actions.close();input.focus();};
  reply.querySelector('button').onclick=()=>setQuote(null);
  q('[data-copy]').onclick=async()=>{
    try{await navigator.clipboard.writeText(selected.text);actions.close();}
    catch{actions.close();error('复制失败，请长按文字选择复制。');}
  };
  q('[data-collect]').onclick=()=>{const id=selected.id;actions.close();memory.open(id);};
  q('[data-recall]').onclick=()=>{q('.message-options').hidden=true;q('[data-confirm]').hidden=false;};
  q('[data-confirm]').onclick=async e=>{
    const btn=e.currentTarget,id=selected.id;btn.disabled=true;
    try{const data=await store.recall(me,id);actions.close();applySummary(data);}
    catch(err){actions.close();error(err.message==='409'?'已超过 2 分钟，不能撤回了。':'撤回失败，请重试。');}
    finally{btn.disabled=false;}
  };
  function jump(id){
    const target=log.querySelector(`[data-message="${id}"]`);
    if(!target){memory.open(id);return;}
    target.scrollIntoView({block:'center'});target.classList.add('origin');
    setTimeout(()=>target.classList.remove('origin'),1400);
  }
  // Style by sender, not by screen side. A partner can change their look while
  // this thread is open; keep the existing message nodes, selection and images.
  let bubbleSkins={};
  function styleBubble(bubble,role){
    const skin=bubbleSkins[role];
    if(skin)bubble.dataset.skin=skin;
    else delete bubble.dataset.skin;
  }
  window.addEventListener('chat-skins',({detail})=>{
    const end=chat.open&&nearEnd();
    bubbleSkins=detail;
    for(const b of chat.querySelectorAll('.chat-row>.bubble'))styleBubble(b,b.parentNode.dataset.sender);
    if(end)bottom();
  });
  function row(item, inMemory=false) {
    if(item.recalled||removed.has(item.id))return tombstone(item);
    const node = document.createElement('div'), bubble = document.createElement('div'), img = petAvatar(item.sender);
    node.className = 'chat-row'+(item.sender === me ? ' mine' : '');
    node.dataset.sender=item.sender;
    styleBubble(bubble,item.sender);
    img.className = 'chat-avatar '+item.sender;
    img.alt = item.sender === me ? '我' : pair[other].name;
    bubble.className = 'bubble';
    if(item.quote&&!inMemory){
      const b=document.createElement('button');b.className='quote';b.dataset.quote=item.quote.id;
      if(item.quote.hasImage&&!item.hasImage)b.dataset.vision=item.id;
      writeMessage(b,excerpt(item.quote));b.disabled=!!item.quote.recalled||removed.has(item.quote.id);
      b.onclick=()=>jump(item.quote.id);bubble.append(b);
    }
    if(item.sticker&&stickers){
      bubble.classList.add('st-message');
      bubble.append(stickers.picture(item.sticker,'[表情包]'));
    }
    if (item.hasImage) {bubble.classList.add('picture');bubble.append(photoButton(item.id,inMemory));}
    if (item.text) {
      const text = document.createElement('span'); writeMessage(text,item.text);
      if (!item.quote && !item.hasImage && text.childNodes.length===1 && text.firstElementChild) bubble.classList.add('single');
      bubble.append(text);
    }
    node.append(img,bubble);
    if(!inMemory) {
      const action=document.createElement('button');
      node.dataset.message=item.id;
      action.className='mem-save';action.textContent='···';action.setAttribute('aria-label','消息操作');
      action.onclick=()=>menu(item);node.append(action);
      if(item.sender===me){
        const state=document.createElement('small');state.dataset.receipt=item.id;
        const read=item.id<=summary?.peerSeen;
        state.textContent=read?'已读':'未读';state.classList.toggle('read',read);
        const avatar=document.createElement('div');avatar.className='chat-author';img.replaceWith(avatar);avatar.append(img,state);
      }
      let press;
      const cancel=()=>clearTimeout(press);
      bubble.onpointerdown=e=>{if(e.button===0)press=setTimeout(()=>menu(item),500);};
      for(const event of ['pointerup','pointercancel','pointermove','pointerleave'])bubble.addEventListener(event,cancel);
      bubble.oncontextmenu=e=>{e.preventDefault();cancel();menu(item);};
    }
    return node;
  }
  function renderPage(items, prepend) {
    const fragment = document.createDocumentFragment();
    let prev = prepend ? null : last;
    for (const message of items) {
      if (!prev || message.sentAt-prev.sentAt > 300000) fragment.append(timestamp(message));
      fragment.append(row(message));
      const lostPhoto=!message.hasImage&&message.quote?.hasImage&&removed.has(message.quote.id);
      if(message.calico&&!lostPhoto&&!removed.has(message.id))fragment.append(calico.reply(message.calico));
      prev=message;
    }
    if (prepend) {
      if (prev && first.sentAt-prev.sentAt<=300000 && log.firstElementChild?.matches('time')) log.firstElementChild.remove();
      log.prepend(fragment);
    } else log.append(fragment);
    if (items.length) {
      if (!first || prepend) first = items[0];
      if (!prepend) last = items[items.length-1];
    }
    q('.chat-empty').hidden = !!last;
  }
  async function refresh(goDown=false) {
    if (!chat.open || document.hidden) return;
    if (reading) {rerun = true; return;}
    const epoch = session;
    reading = true;
    try {
      do {
        rerun = false;
        const revBefore=summary?.revision;
        const page = await (last?store.history('after',last.id):recent());
        if (epoch!==session) return;
        if(revBefore!==summary?.revision){rerun=true;continue;}
        const scroll = !last || nearEnd() || goDown;
        if (!last) older.hidden = !page.more;
        else if (page.more) rerun = true;
        if (page.items.length || !last) {
          renderPage(page.items, false);
          if(last)memory.incoming(last.id);
          if (scroll) bottom(); else latest.hidden = false;
        }
        markRead();
        if (notice.dataset.source === 'refresh') error('');
      } while (rerun);
    } catch {
      if (epoch===session && !notice.textContent) {
        error('暂时读不到消息，正在重试…','refresh');
      }
    } finally { if (epoch===session) reading=false; }
  }
  older.onclick = async () => {
    if (!first) return;
    const epoch=session;older.disabled=true;
    try {
      const page = await store.history('before',first.id);
      if (epoch!==session) return;
      const before = history.scrollHeight;
      renderPage(page.items,true); older.hidden = !page.more;
      if (notice.dataset.source === 'older') error('');
      history.scrollTop += history.scrollHeight-before;
    } catch { if(epoch===session) error('更早的消息没有加载成功，请重试。','older'); }
    finally { older.disabled=false; }
  };
  const mention=q('#calico-mention'),web=q('#calico-web'),facePreview=q('.chat-face-preview');
  const retry=q('.chat-retry'),retryButton=retry.querySelector('[data-retry]'),dismiss=retry.querySelector('[data-dismiss]');
  let nickname=DEFAULT_CALICO;
  function mentionsBot(text,start=false){
    const prefix=start?'^':'(?:^|[^a-zA-Z0-9._%+-])';
    if(nickname===DEFAULT_CALICO)return (start?/^[@＠]三花/:/[@＠]三花/).test(text);
    // Names are limited to letters, digits and Chinese characters on the server.
    return new RegExp(prefix+'[@＠]'+nickname+'(?=$|[\\s,，:：、。！!？?；;])').test(text);
  }
  function rename(name){
    nickname=name;
    mention.setAttribute('aria-label','提及'+name);
    mention.querySelector('strong').textContent=name;
    mention.querySelector('strong').hidden=name.length>4;
    mention.querySelector('span').textContent='@'+name;
    if(!composing){updatePhotoHint();updateMention();updateSend();}
  }
  let composing=false,mentionDismissed=false,failedMessage=null;
  function showFacesInDraft(){
    facePreview.hidden=tray.hidden||!input.value.includes('[');
    facePreview.replaceChildren();
    if(!facePreview.hidden){
      writeMessage(facePreview,input.value);
      facePreview.scrollTop=facePreview.scrollHeight;
    }
  }
  function toggleFaces(show) {
    const end = chat.open&&nearEnd();
    tray.hidden = !show; faces.setAttribute('aria-expanded',String(show));
    if (show){input.blur();stickers?.open()}
    showFacesInDraft();
    if (end) bottom();
  }
  function updatePhotoHint(){
    const photo=draftImage||quote?.hasImage;
    const hint=token&&photo?`@${nickname} 问问这张图…`:'说点什么…';
    if(!composing&&input.placeholder!==hint)input.placeholder=hint;
    const label=web.querySelector('strong'),text=photo?'识图 · 联网搜索':'联网搜索';
    if(label.textContent!==text)label.textContent=text;
  }
  function setWeb(enabled){
    web.setAttribute('aria-checked',String(enabled));
    web.querySelector('small').textContent=enabled?'已开启':'已关闭';
  }
  web.onclick=()=>!composing&&setWeb(web.getAttribute('aria-checked')!=='true');
  function mentionRange(){
    if(!token||composing||document.activeElement!==input)return;
    const end=input.selectionEnd;
    if(input.selectionStart!==end)return;
    const match=input.value.slice(0,end).match(/[@＠]([^@＠\s]{0,7})$/);
    if(!match||!nickname.startsWith(match[1])||input.value.startsWith(nickname,match.index+1))return;
    if(nickname!==DEFAULT_CALICO&&match.index&&/[a-zA-Z0-9._%+-]/.test(input.value[match.index-1]))return;
    return [match.index,end];
  }
  function suggest(show){
    if(mention.hidden===!show)return;
    const end=nearEnd();mention.hidden=!show;
    if(end)bottom();
  }
  function updateMention(){
    if(composing)return;
    const available=!!mentionRange();
    if(!available)mentionDismissed=false;
    suggest(available&&!mentionDismissed);
  }
  function completeMention(){
    const range=mentionRange();
    if(!range)return;
    input.setRangeText(`@${nickname} `,...range,'end');changed();
  }
  // Candidate selection and the marked text belong to the system keyboard.
  // WebKit may report isComposing=false on the key that confirms a candidate.
  input.addEventListener('compositionstart',()=>{composing=true;suggest(false);});
  input.addEventListener('compositionend',()=>{composing=false;updatePhotoHint();changed();});
  input.addEventListener('blur',()=>{
    if(composing){composing=false;changed();}
    mentionDismissed=false;suggest(false);
  });
  document.addEventListener('selectionchange',()=>{
    if(document.activeElement===input&&!composing)updateMention();
  });
  for(const type of ['selectionchange','click','keyup'])input.addEventListener(type,updateMention);
  function insertFace(i){
    if(composing)return;
    input.setRangeText(`[${chatFaces[i]}]`,input.selectionStart,input.selectionEnd,'end');
    changed();showFacesInDraft();
  }
  function updateSend(){
    if(!composing){
      if(!input.value)suggest(false);
      web.hidden=!token||!mentionsBot(input.value);
    }
    send.disabled=saving||preparing||!!failedMessage||input.value.length>2000||!(input.value.trim()||draftImage);
    send.textContent=saving?'发送中':'发送';
    retryButton.disabled=saving||preparing;dismiss.disabled=saving;
    q('[data-photo]').disabled=saving||preparing;
    attachment.querySelector('button').disabled=saving;
    reply.querySelector('button').disabled=saving;q('[data-reply]').disabled=saving;
  }
  function clearAttachment() {
    const img = attachment.querySelector('img');
    if (draftImage) URL.revokeObjectURL(img.src);
    img.removeAttribute('src'); attachment.hidden=true;
    draftImage = null; clientId = null; updatePhotoHint();updateSend();
  }
  function fitInput(){
    if(composing||!chat.open||CSS.supports('field-sizing','content'))return;
    if(input.offsetHeight===44&&input.scrollHeight<=input.clientHeight)return;
    input.style.height='auto';
    input.style.height=Math.min(98,input.scrollHeight+2)+'px';
  }
  function clearDraft() {
    setQuote(null);input.value='';fitInput();clearAttachment();toggleFaces(false);error('');
  }
  function changed(){
    if(composing)return;
    const end=nearEnd();
    clientId=null;mentionDismissed=false;fitInput();
    error(input.value.length>2000?'消息太长了，请分开发送。':'');updateSend();updateMention();
    if(end)bottom();
  }
  input.onbeforeinput=e=>{
    if(composing||e.isComposing||!e.cancelable||e.inputType!=='deleteContentBackward')return;
    const end=input.selectionEnd;
    if(input.selectionStart!==end||input.value[end-1]!==']')return;
    const face=input.value.slice(0,end).match(/\[([^\[\]\n]{1,10})\]$/);
    if(face&&faceIndex.has(face[1])){
      e.preventDefault();input.setRangeText('',face.index,end,'end');changed();
    }
  };
  input.oninput=e=>{if(!e.isComposing&&!composing)changed();};
  input.onfocus=()=>{toggleFaces(false);updateMention();};
  // Keep the editor focused through the tap. iOS can't reliably reopen the
  // keyboard after an async send, and the user may have dismissed it by then.
  function keepTyping(e) {
    if (e.button===0 && document.activeElement===input) e.preventDefault();
  }
  for(const button of [send,mention,web,retryButton,dismiss]){
    button.addEventListener('pointerdown',keepTyping);
    button.addEventListener('mousedown',keepTyping);
  }
  mention.onclick=completeMention;
  input.onkeydown=e=>{
    if(composing||e.isComposing||e.keyCode===229)return;
    if(!mention.hidden){
      if(e.key==='Escape'){e.preventDefault();mentionDismissed=true;suggest(false);return;}
      if(e.key==='Tab'&&!e.shiftKey){e.preventDefault();completeMention();return;}
    }
    if (e.key==='Enter' && !e.shiftKey && !matchMedia('(pointer:coarse)').matches) {
      e.preventDefault();if (!send.disabled) form.requestSubmit();
    }
  };
  faces.onclick=()=>{if(tray.hidden)toggleFaces(true);else input.focus();};
  chatFaces.forEach((label,i)=>{
    const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',label);
    b.title = label; b.append(chatFace(i));
    b.onclick=()=>insertFace(i);
    tray.append(b);
  });
  let retrySticker;
  async function sendSticker(id){
    if(saving||preparing)return;
    saving=true;updateSend();error('');
    const sender=me,replyTo=quote?.id;
    if(!retrySticker||retrySticker.id!==id||retrySticker.replyTo!==replyTo||retrySticker.sender!==sender){
      retrySticker={id,sender,replyTo,nonce:Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')};
    }
    try{
      await store.send(sender,{clientId:retrySticker.nonce,text:'',image:null,sticker:id,replyTo});
      retrySticker=null;
      if(me===sender){warm=null;if(replyTo===quote?.id)setQuote(null);bottom();void refresh(true)}
    }catch{if(me===sender)error('表情没发出去，点同一张可以重试。')}
    finally{saving=false;updateSend()}
  }
  const stickers=token?mountStickers({token,tray,chat,bottom,send:sendSticker}):null;
  attachment.querySelector('button').onclick=clearAttachment;
  q('[data-photo]').onclick=()=>{toggleFaces(false);picker.click();};
  async function attach(file) {
    if (!file || saving || preparing) return;
    const role = me;
    preparing=true;updateSend();error('正在准备照片…');
    try {
      const blob=await chatPhoto(file);
      if (role!==me) return;
      clearAttachment();draftImage=blob;
      attachment.querySelector('img').src=URL.createObjectURL(blob);
      attachment.hidden=false;updatePhotoHint();error('');bottom();
    } catch {error('这张照片无法打开，请换一张 32 MB 以内的图片。');}
    finally {preparing=false;updateSend();}
  }
  picker.onchange=()=>{attach(picker.files[0]);picker.value='';};
  input.onpaste=e=>{
    const image=Array.from(e.clipboardData?.files || []).find(f=>f.type.startsWith('image/'));
    if (image) { e.preventDefault();attach(image); }
  };
  function setRetry(message){
    failedMessage=message;retry.hidden=!message;
    retry.querySelector('span').textContent=message?'未发送：'+(message.payload.text||'照片'):'';
    updateSend();
  }
  async function deliver(message){
    const {sender,payload}=message;
    saving=true;updateSend();
    try{
      const saved=await store.send(sender,payload);
      if(!token)localSummary();
      if(me===sender){
        if(failedMessage===message)setRetry(null);
        warm=null;
        // The server returns the committed row. Only append across a known
        // contiguous boundary; concurrent messages and bot cards need history.
        if(token&&chat.open&&!reading&&!document.hidden&&saved?.id===(last?.id||0)+1&&
            !payload.replyTo&&!/[@＠]/.test(payload.text)){
          renderPage([saved],false);memory.incoming(last.id);
        }
        bottom();
        if(!token||!last||saved.id>last.id)void refresh(true);
      }
    }catch{
      if(me!==sender)return;
      // Never overwrite a new draft or the keyboard's uncommitted input.
      if(composing||input.value||quote||draftImage||preparing){setRetry(message);return;}
      setRetry(null);input.value=message.raw;fitInput();showFacesInDraft();
      setQuote(removed.has(payload.replyTo)?null:message.quote);
      if(payload.image){
        draftImage=payload.image;attachment.hidden=false;
        attachment.querySelector('img').src=URL.createObjectURL(draftImage);updatePhotoHint();
      }
      if(mentionsBot(input.value))setWeb(!!payload.webSearch);
      clientId=payload.clientId;
      error('没有发出去，内容已保留，请再试一次。');
    }finally{
      saving=false;updateSend();
      if(!reading&&summary?.latest>(last?.id||0))void refresh();
    }
  }
  retryButton.onclick=()=>{if(failedMessage&&!saving&&!preparing)deliver(failedMessage);};
  dismiss.onclick=()=>{if(!saving)setRetry(null);};
  form.onsubmit=e=>{
    e.preventDefault();if(composing||send.disabled)return;
    clientId ||= Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
    const webSearch=!web.hidden&&web.getAttribute('aria-checked')==='true';
    const raw=input.value;
    const message={sender:me,quote,raw,payload:{clientId,text:raw.trim(),image:draftImage,replyTo:quote?.id,webSearch:webSearch||undefined}};
    // Clear on the tap, not when the server replies: the next composition may
    // already be in progress by then. Keep the same focused textarea alive.
    clearDraft();void deliver(message);
  };
  const calico=mountCalico({token,log,nearEnd,bottom,markRead,clearWarm,rename,mention(prefix){
    if(composing||preparing)return;
    if(!chat.open)open.click();
    if(!mentionsBot(input.value,true))input.setRangeText(`@${nickname} `+prefix,0,0,'end');
    input.focus();input.setSelectionRange(input.value.length,input.value.length);changed();
  }});
  const memory=mountMemory({token,store,avatar:petAvatar,pair:()=>pair,row:item=>row(item,true)});
  q('#memory').addEventListener('close',markRead);
  q('[data-memory]').onclick=()=>memory.open();
  window.addEventListener('open-morning',()=>memory.open(null,'morning'));
  window.addEventListener('open-memory-settings',()=>memory.open(null,'settings'));
  open.onclick=quick.onclick=()=>{
    if(chat.open)return;
    q('[data-close]').setAttribute('aria-label',document.querySelector('#pw-game').hidden?'关闭聊天':'返回游戏');
    chat.showModal();resize();fitInput();refresh(true);
  };
  q('[data-close]').onclick=()=>chat.close();
  chat.onclose=()=>{
    composing=mentionDismissed=false;suggest(false);
    stickers?.close();memory.close();
    session++;first=last=undefined;reading=rerun=false;
    log.replaceChildren();older.hidden=latest.hidden=q('.chat-empty').hidden=true;
    toggleFaces(false);urls.forEach((id,url)=>URL.revokeObjectURL(url));urls.clear();
  };
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)clearWarm();
    else {refresh();if(summary)badges(summary.unread);}
  });
  setInterval(()=>{
    if (document.hidden || !me) return;
    if (chat.open) refresh();
    if(!token)localSummary();
    syncRecalls();
  },token?15000:2500);
  return {setPair};
}
