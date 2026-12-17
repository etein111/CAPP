// Only the paired chat has a shared library. Images require the same identity as messages.
function mountStickers({token,tray,chat,send,bottom}){
  function el(tag,cls='',text=''){
    const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;
  }
  function button(label,cls,fn){
    const b=el('button',cls,label);b.type='button';b.onclick=fn;return b;
  }
  async function request(path='',url){
    const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),path==='/import'||path==='/upload'?95000:24000);
    try{
      const res=await fetch('/api/stickers'+path,{method:url?'POST':'GET',signal:ctrl.signal,
        headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:url?JSON.stringify(path==='/upload'?url:{url}):undefined});
      if(!res.ok)throw Error((await res.json().catch(()=>({}))).error||'加载失败，请稍后重试。');
      return await (res.headers.get('Content-Type')?.startsWith('image/')?res.blob():res.json());
    }catch(e){throw Error(e.name==='AbortError'?'连接超时，已导入的表情会保留。':e.message)}
    finally{clearTimeout(timer)}
  }
  const cache=new Map();
  function picture(id,label){
    const img=el('img','st-image');img.alt=label;img.draggable=false;
    const watcher=new IntersectionObserver(entries=>{
      if(!entries.some(e=>e.isIntersecting))return;
      watcher.disconnect();
      if(!cache.has(id)){
        if(cache.size>=48)cache.delete(cache.keys().next().value);
        cache.set(id,request('/'+id));
      }
      cache.get(id).then(blob=>{
        if(!img.isConnected)return;
        const url=URL.createObjectURL(blob);
        img.onload=img.onerror=()=>URL.revokeObjectURL(url);img.src=url;
      }).catch(()=>{cache.delete(id);img.alt='加载失败';img.onclick=e=>{e.stopPropagation();img.replaceWith(picture(id,label))}});
    },{rootMargin:'90px'});
    watcher.observe(img);return img;
  }
  let packs=[],active=null,revision,dirty=true,loading=false;
  const faces=el('div','st-faces'),bar=el('div','st-bar'),library=el('div','st-library');
  const normal=button('微信表情','',()=>tab(false)),shared=button('表情包','',()=>tab(true));
  const add=button('＋ 导入','st-add',()=>dialog.showModal());
  faces.append(...tray.children);bar.append(normal,shared,add);tray.append(bar,faces,library);tray.classList.add('st-tray');
  function tab(on){
    normal.setAttribute('aria-pressed',!on);shared.setAttribute('aria-pressed',on);
    faces.hidden=on;library.hidden=!on;
    if(on)load();bottom();
  }
  function issueName(info){
    if(!info.number)return info.title;
    const pair=info.title.match(/(?:系列|第|合集)\s*(\d+)\s*期?\s*[、和&＆/，,+及~～与-]\s*(?:系列|第)?\s*(\d+)/);
    return '第 '+(pair?pair[1]+'、'+pair[2]:info.number)+' 期';
  }
  function showPack(){
    const pack=packs.find(p=>p.id===active)||packs[0];if(!pack)return;
    active=pack.id;
    const row=el('div','st-selector'),select=el('select'),grid=el('div','st-grid');
    select.setAttribute('aria-label','按作者和系列选择表情');
    const groups=new Map();
    for(const p of packs){
      const key=p.author+' · '+p.series;
      if(!groups.has(key))groups.set(key,[]);groups.get(key).push(p);
    }
    for(const [key,items] of groups){
      const option=el('option','',key);option.value=items[0].id;
      option.selected=items.includes(pack);select.append(option);
    }
    select.onchange=()=>{active=Number(select.value);showPack()};
    const numbers=el('div','st-numbers');
    for(const p of groups.get(pack.author+' · '+pack.series)){
      const b=button(issueName(p),'',()=>{active=p.id;showPack()});
      b.title=p.title;b.setAttribute('aria-pressed',pack===p);numbers.append(b);
    }
    row.append(select,el('small','',`${pack.items.length} 张${pack.animated?' · 动图':''}`));
    pack.items.forEach((id,index)=>{
      const label=`${pack.title} · ${index+1}`,b=button('','st-send',()=>send(id));
      b.setAttribute('aria-label','发送'+label);b.append(picture(id,label));grid.append(b);
    });
    library.replaceChildren(row,numbers,grid);
    const selected=numbers.querySelector('[aria-pressed=true]');numbers.scrollLeft=selected.offsetLeft-numbers.offsetLeft-30;
  }
  async function load(){
    if(loading||!dirty)return;
    loading=true;dirty=false;
    if(!packs.length)library.textContent='打开两个人的表情库…';
    try{packs=await request();showPack()}
    catch{library.replaceChildren(button('加载失败，点此重试','',()=>{dirty=true;load()}))}
    finally{loading=false;if(dirty)load()}
  }
  const dialog=el('dialog','st-import'),top=el('div','st-head'),form=el('form','st-form');
  dialog.setAttribute('aria-label','导入表情包');chat.append(dialog);
  const close=button('完成','',()=>dialog.close());top.append(el('strong','','导入表情包'),close);
  const input=el('input');input.type='url';input.required=true;input.autocomplete='off';input.placeholder='粘贴公众号文章链接';input.setAttribute('aria-label',input.placeholder);
  const scan=el('button','st-primary','提取');scan.type='submit';form.append(input,scan);
  const list=el('div','st-issues'),note=el('p','st-note'),meter=el('progress'),footer=el('div','st-footer');
  note.setAttribute('role','status');meter.hidden=true;
  const more=button('查找更多往期','st-more',()=>discover(next)),all=button('全选','st-all',()=>{
    const on=choices.some(c=>!c.box.checked);choices.forEach(c=>c.box.checked=on);update();
  });
  const commit=button('加入共享库','st-primary',save);
  const articles=el('section'),tabs=el('div','st-bar');
  const shots=screenshotPanel({el,button,request,dialog,refresh(pack){active=pack;dirty=true;tab(true)}});
  const fromLink=button('公众号链接','',()=>mode(false)),fromShot=button('截图导入','',()=>mode(true));
  function mode(on){
    articles.hidden=on;shots.hidden=!on;
    fromLink.setAttribute('aria-pressed',!on);fromShot.setAttribute('aria-pressed',on);
  }
  tabs.append(fromLink,fromShot);dialog.append(top,tabs,articles,shots);mode(false);
  footer.append(all,commit);articles.append(el('p','st-info','自动寻找同系列往期。勾选想要的期数，添加后两个人都能发。'),form,note,meter,list,more,footer);
  let next,first,busy=false,choices=[],visited=new Set();
  function update(){
    const chosen=choices.filter(c=>c.box.checked);
    footer.hidden=!choices.length;more.hidden=!next||busy;
    scan.disabled=input.disabled=busy;commit.disabled=busy||!chosen.length;all.disabled=busy;
    all.textContent=chosen.length===choices.length?'取消全选':'全选';
    commit.textContent=chosen.length?'加入共享库 · '+chosen.reduce((n,c)=>n+c.info.count,0)+' 张':'选择要导入的期数';
  }
  function issue(info,selected){
    const row=el('label','st-issue'),box=el('input'),desc=el('div');
    box.type='checkbox';box.checked=selected&&!info.saved;box.disabled=info.saved;box.onchange=update;
    desc.append(el('strong','',info.number?info.series+' · '+issueName(info):info.title),el('small','',info.author+' · '+info.count+' 张'+(info.saved?' · 已处理':'')));
    row.append(box,desc);list.append(row);
    if(!info.saved)choices.push({box,info});
  }
  let stop=false;
  const halt=button('停止查找','st-more',()=>{stop=true;halt.disabled=true});note.after(halt);halt.hidden=true;
  async function discover(url){
    busy=true;stop=false;halt.hidden=false;halt.disabled=false;update();
    try{
      for(let i=0;i<6&&url&&!visited.has(url)&&!stop;i++){
        note.textContent=first?'正在查找同系列往期…':'正在识别文章和表情…';
        const info=await request('/scan',url);
        if(first&&(info.author!==first.author||info.series!==first.series)){next=null;break}
        if(visited.has(info.url)){next=null;break}
        visited.add(info.url);issue(info,!first);first??=info;
        next=url=visited.has(info.previous)?null:info.previous;update();
      }
      note.textContent=`找到 ${visited.size} 篇${choices.length?' · 相同图片只保存一次':' · 都已处理'}`;
    }catch(e){note.textContent=(first?'已找到 '+visited.size+' 篇。':'')+e.message}
    finally{busy=false;halt.hidden=true;update()}
  }
  form.onsubmit=e=>{
    e.preventDefault();if(busy)return;
    first=next=null;list.replaceChildren();choices=[];visited.clear();discover(input.value.trim());
  };
  async function save(){
    if(busy)return;
    const selected=choices.filter(c=>c.box.checked);if(!selected.length)return;
    busy=true;update();meter.max=selected.length;meter.value=0;meter.hidden=false;
    let added=0,duplicates=0,failed=0,pick,reason='';
    for(const c of choices)c.box.disabled=true;
    try{
      for(const {info,box} of selected){
        note.textContent=`正在导入 ${meter.value+1}/${selected.length} · ${info.title}`;
        try{
          const result=await request('/import',info.url);
          if(result.added)pick??=result.pack;
          added+=result.added;duplicates+=result.duplicates;failed+=result.failed;
          if(!result.failed){info.saved=true;box.checked=false;box.nextSibling.lastChild.textContent+=' · 已处理'}
        }catch(e){failed+=info.count;reason=e.message}
        meter.value++;
      }
      note.textContent=`已添加 ${added} 张 · 去重 ${duplicates} 张`+(failed?` · ${failed} 张未导入，可重试。${reason}`:'');
      choices=choices.filter(c=>!c.info.saved);
      if(pick)active=pick;dirty=true;tab(true);await load();
    }finally{
      for(const c of choices)c.box.disabled=false;
      meter.hidden=true;busy=false;update();
    }
  }
  update();tab(false);
  return {picture,open(){if(!library.hidden)load()},close(){if(dialog.open)dialog.close()},
    sync(value){if(value!=null&&value!==revision){revision=value;dirty=true;if(!tray.hidden&&!library.hidden)load()}}};
}
