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
      const req = indexedDB.open('capp-chat', 1);
      req.onupgradeneeded = () => {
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
  return {
    async memoryPage(id) {
      const conn=await open();
      const items=await read(conn.transaction('messages').objectStore('messages').getAll(IDBKeyRange.lowerBound(id,true),501));
      return {items:items.slice(0,500),more:items.length>500};
    },
    async history(where,id) {
      const conn = await open();
      const next = where === 'after' && id > 0;
      const range = id ? (next ? IDBKeyRange.lowerBound(id,true) : IDBKeyRange.upperBound(id,true)) : null;
      const rows = [];
      return new Promise((resolve, reject) => {
        const req = conn.transaction('messages').objectStore('messages').openCursor(range, next ? 'next' : 'prev');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const cur = req.result;
          if (!cur || rows.length === 30) return resolve({items: next ? rows : rows.reverse(), more:!!cur});
          rows.push(cur.value); cur.continue();
        };
      });
    },
    async incoming(other) {
      const conn = await open();
      const cur = await read(conn.transaction('messages').objectStore('messages').index('sender').openKeyCursor(other,'prev'));
      return cur?.primaryKey || 0;
    },
    async image(id) {
      const conn = await open();
      return read(conn.transaction('images').objectStore('images').get(id));
    },
    async send(sender, {text, image}) {
      const conn = await open();
      const msg = {sender, text, hasImage:!!image, sentAt:Date.now()};
      return new Promise((resolve, reject) => {
        const tx = conn.transaction(['messages','images'], 'readwrite');
        tx.oncomplete = () => resolve(msg);
        tx.onabort = () => reject(tx.error);
        const req = tx.objectStore('messages').add(msg);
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
  const dot = open.querySelector('span');
  let me, other, pair, seen = 0, incoming = 0, first, last, session = 0;
  let draftImage = null, clientId, reading = false, saving = false, preparing = false, rerun = false;
  const urls = new Set();
  const nearEnd = () => history.scrollHeight - history.scrollTop - history.clientHeight < 64;
  const readKey = () => `capp.chat.${token ? 'pair' : 'local'}.${me}.seen`;
  const avatar = role => `../design/pet-states-v1/${role==='cat'?'cat':'samoyed'}-idle.png`;
  const notice = q('[data-chat-error]');
  const error = (text, source = '') => { notice.textContent = text; notice.dataset.source = source; };
  const showUnread = n => { incoming = Math.max(incoming, n); dot.hidden = incoming <= seen; };
  function markRead() {
    if (!chat.open || q('#memory').open || document.hidden || !last || !nearEnd()) return;
    latest.hidden = true;
    if (seen >= last.id) return;
    seen = last.id;
    try { localStorage.setItem(readKey(), String(seen)); } catch {}
    showUnread(0);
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
      incoming = seen = 0;
      try { seen = Number(localStorage.getItem(readKey())) || 0; } catch {}
      clearDraft();
      if (!token) {
        const role = me;
        store.incoming(other).then(n => { if (role===me) showUnread(n); }).catch(()=>{});
      }
    }
    showUnread(next.incoming || 0);
    q('#chat-title').textContent = pair[other].name;
    q('[data-chat-info]').textContent = token ? '我们的小窝' : `本机体验 · 我是${pair[me].name}`;
    open.disabled = false;
    if (chat.open && incoming > (last?.id || 0)) refresh();
  }
  function preview(url) {
    view.querySelector('img').src = url;
    view.showModal();
  }
  view.onclick = () => view.close();
  view.onclose = () => view.querySelector('img').removeAttribute('src');
  function photoButton(id, inMemory) {
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'chat-image'; btn.textContent = '照片加载中…';
    const epoch = session;
    async function load() {
      btn.disabled = true;
      try {
        const blob = await store.image(id);
        if (!chat.open || epoch !== session) return;
        const url = URL.createObjectURL(blob); urls.add(url);
        const img = new Image(); img.alt = '聊天照片，点开大图'; img.src = url;
        await img.decode();
        btn.replaceChildren(img); btn.onclick = () => preview(url);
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
  function row(item, inMemory=false) {
    const node = document.createElement('div'), bubble = document.createElement('div'), img = new Image();
    node.className = 'chat-row'+(item.sender === me ? ' mine' : '');
    img.className = 'chat-avatar '+item.sender; img.src = avatar(item.sender);
    img.alt = item.sender === me ? '我' : pair[other].name;
    bubble.className = 'bubble';
    if (item.hasImage) {bubble.classList.add('picture');bubble.append(photoButton(item.id,inMemory));}
    if (item.text) {
      const text = document.createElement('span'); writeMessage(text,item.text);
      if (!item.hasImage && text.childNodes.length===1 && text.firstElementChild) bubble.classList.add('single');
      bubble.append(text);
    }
    node.append(img,bubble);
    if(!inMemory) {
      const action=document.createElement('button');
      action.className='mem-save';action.textContent='···';action.setAttribute('aria-label','查看或收藏这条消息');
      action.onclick=()=>memory.open(item.id);node.append(action);
    }
    return node;
  }
  function renderPage(items, prepend) {
    const fragment = document.createDocumentFragment();
    let prev = prepend ? null : last;
    for (const message of items) {
      if (!prev || message.sentAt-prev.sentAt > 300000) fragment.append(timestamp(message));
      fragment.append(row(message)); prev=message;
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
        const page = await store.history('after',last?.id);
        if (epoch!==session) return;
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
  function toggleFaces(show) {
    const end = nearEnd();
    tray.hidden = !show; faces.setAttribute('aria-expanded',String(show));
    if (show) input.blur();
    if (end) bottom();
  }
  // The native editor keeps IME composition intact. Only inserted faces are atomic;
  // the wire format is plain text, including line breaks and [表情] labels.
  let draftText = '', caret;
  function editorText(node) {
    if (node.nodeType === Node.TEXT_NODE) return node.data;
    if (node.classList?.contains('face')) return `[${node.getAttribute('aria-label')}]`;
    if (node.tagName === 'BR') return node.nextSibling ? '\n' : '';
    let value = '';
    for (const child of node.childNodes) {
      if (child.previousSibling && child.nodeName === 'DIV') value += '\n';
      value += editorText(child);
    }
    return value;
  }
  function rememberCaret() {
    const selection = window.getSelection();
    if (selection.rangeCount && input.contains(selection.anchorNode) && input.contains(selection.focusNode)) {
      caret = selection.getRangeAt(0).cloneRange();
    }
  }
  input.addEventListener('blur',rememberCaret);
  document.addEventListener('selectionchange',()=>{if(document.activeElement===input) rememberCaret();});
  function insertFace(i) {
    if (saving) return;
    if (!caret || !input.contains(caret.commonAncestorContainer)) {
      caret = document.createRange();caret.selectNodeContents(input);caret.collapse(false);
    }
    const face = chatFace(i);
    face.contentEditable = 'false';
    caret.deleteContents();caret.insertNode(face);
    caret.setStartAfter(face);caret.collapse(true);
    face.scrollIntoView({block:'nearest'});changed();
  }
  function updateSend() {
    send.disabled = saving || preparing || draftText.length > 2000 || !(draftText.trim() || draftImage);
    send.textContent = saving ? '发送中' : '发送';
    input.setAttribute('aria-readonly',String(saving));
    q('[data-photo]').disabled = saving || preparing;
    attachment.querySelector('button').disabled = saving;
  }
  function clearAttachment() {
    const img = attachment.querySelector('img');
    if (draftImage) URL.revokeObjectURL(img.src);
    img.removeAttribute('src'); attachment.hidden=true;
    draftImage = null; clientId = null; updateSend();
  }
  function clearDraft() {
    input.replaceChildren();caret=null;draftText='';clearAttachment();toggleFaces(false);error('');
  }
  function changed() {
    draftText=editorText(input);
    if (nearEnd()) bottom();
    clientId=null;error(draftText.length>2000 ? '消息太长了，请分开发送。' : '');updateSend();
  }
  input.onbeforeinput=e=>{if(saving) e.preventDefault();};
  input.oninput=e=>{
    if (!e.isComposing && !input.textContent && !input.querySelector('.face') && input.childNodes.length===1 && input.firstChild.nodeName==='BR') input.replaceChildren();
    changed();
  };
  input.onfocus=()=>toggleFaces(false);
  input.onkeydown=e=>{
    if (e.key==='Enter' && !e.isComposing && !e.shiftKey && !matchMedia('(pointer:coarse)').matches) {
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
      attachment.hidden=false;error('');bottom();
    } catch {error('这张照片无法打开，请换一张 32 MB 以内的图片。');}
    finally {preparing=false;updateSend();}
  }
  picker.onchange=()=>{attach(picker.files[0]);picker.value='';};
  input.onpaste=e=>{
    const image=Array.from(e.clipboardData?.files || []).find(f=>f.type.startsWith('image/'));
    if (image) { e.preventDefault();attach(image); }
  };
  form.onsubmit=async e=>{
    e.preventDefault();if(send.disabled) return;
    const sender=me;
    saving=true;updateSend();error('');
    clientId ||= Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
    try {
      await store.send(sender,{clientId,text:draftText.trim(),image:draftImage});
      if (me===sender) {clearDraft();bottom();await refresh(true);}
    } catch {if(me===sender)error('没有发出去，内容已保留，请再试一次。');}
    finally {saving=false;updateSend();}
  };
  const memory=mountMemory({token,store,avatar,pair:()=>pair,row:item=>row(item,true)});
  q('#memory').addEventListener('close',markRead);
  q('[data-memory]').onclick=()=>memory.open();
  open.onclick=()=>{
    chat.showModal();resize();refresh(true);
  };
  q('[data-close]').onclick=()=>chat.close();
  chat.onclose=()=>{
    memory.close();
    session++;first=last=undefined;reading=rerun=false;
    log.replaceChildren();older.hidden=latest.hidden=q('.chat-empty').hidden=true;
    toggleFaces(false);urls.forEach(url=>URL.revokeObjectURL(url));urls.clear();
  };
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
  setInterval(()=>{
    if (document.hidden || !me) return;
    if (chat.open) refresh();
    else if (!token) {
      const role=me;store.incoming(other).then(n=>{if(role===me)showUnread(n);}).catch(()=>{});
    }
  },token?15000:2500);
  return {setPair};
}
