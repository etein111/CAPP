const petNames = {cat:'三花',samoyed:'萨摩耶',tusong:'土松',pig:'猪猪'};
const petLooks = {cat:['cat','tusong','pig'],dog:['samoyed','tusong','pig']};
const petActivities = [
  ['work','工作','正在工作'], ['game','玩游戏','正在玩游戏'],
  ['calligraphy','写字','正在写字'], ['school','上学','上学路上'],
  ['idle','空闲','空闲中'], ['sleep','睡觉','睡得正香'], ['eat','吃饭','正在吃饭'],
  ['bath','洗澡','正在洗澡'], ['toilet','上厕所','在上厕所'], ['cook','做饭','正在做饭'],
  ['outing','朋友出游','和朋友出去玩'], ['hotpot','吃火锅','正在吃火锅'], ['lesson','上课','正在上课'],
  ['chores','做家务','正在做家务'], ['miss','想念对方','好想你呀'], ['shopping','购物','正在购物'],
  ['drowsy','犯困','有点犯困'], ['subway','挤地铁','正在挤地铁'], ['cold','发冷','冷得发抖'],
  ['workout','撸铁','正在撸铁']
];
const petProfiles = Object.fromEntries(Object.keys(petNames).map(look=>{
  const actions=petActivities.filter(([act])=>{
    if(look==='cat')return !['calligraphy','school'].includes(act);
    if(look==='samoyed')return !['work','game'].includes(act);
    return true;
  });
  return [look,actions.map(([act,...labels])=>[`${look}-${act}`,...labels])];
}));
function validPetPose(role, pose) {
  return petLooks[role].some(look=>petProfiles[look].some(([id])=>id===pose));
}

// Keep already mounted chat, memory and game portraits in sync without rebuilding their views.
const petAvatars = {};
function updatePetAvatars(pair) {
  for (const role of ['cat','dog']) {
    const look=pair[role].pose.split('-')[0];
    const url=`light/${look}-idle.webp`;
    if(petAvatars[role]===url)continue;
    petAvatars[role]=url;
    document.querySelectorAll(`img[data-avatar="${role}"]`).forEach(img=>{img.src=url;});
  }
}
function petAvatar(role) {
  const img=new Image();
  img.alt='';img.dataset.avatar=role;img.src=petAvatars[role];
  return img;
}

// Show the pose immediately. Both copies (portrait and room) share a request.
const petLoops = new Map();
function showPet(img, url, preview) {
  if (img.dataset.requested === url) return;
  img.dataset.requested = url;
  img.src = preview;
  if (url === preview) return;
  if (!petLoops.has(url)) {
    const loop = new Image();
    loop.fetchPriority = 'low';
    const ready = new Promise(resolve => {
      loop.onload = () => resolve(true);
      loop.onerror = () => resolve(false);
    });
    petLoops.set(url, ready);
    ready.then(() => petLoops.delete(url));
    loop.src = url;
  }
  petLoops.get(url).then(loaded => {
    if (img.dataset.requested !== url) return;
    if (loaded) img.src = url;
    else delete img.dataset.requested;
  });
}

function mountStatus(root, store, source) {
  const q = selector => root.querySelector(selector);
  const editor = q('.editor'), open = q('.edit-now'), switcher = q('[data-switch]');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const players = ['cat','dog'];
  let state, draft, activity, suggestedName, paused = motion.matches, saving = false;
  function notify(text) { q('.notice').textContent = text; }
  function applyImage(img,id,still=paused) {
    const key = id + (still ? '-still' : '-loop');
    if (img.dataset.motion === key && img.dataset.requested) return;
    img.dataset.motion = key;
    if(typeof Wardrobe!=='undefined')queueMicrotask(Wardrobe.refresh);
    showPet(img,source(id,still),source(id,true));
  }
  function render() {
    players.forEach(p => {
      const card = q(`[data-person="${p}"]`), item = state[p];
      const [id,,label] = petProfiles[item.pose.split('-')[0]].find(v => v[0] === item.pose);
      const own = p === state.me;
      card.querySelector('[data-name]').textContent = item.name;
      card.querySelector('.mine').hidden = !own;
      card.querySelector('.caption').textContent = label;
      card.setAttribute('aria-label',`${item.name}，${label}，${own?'修改我的形象':'对方的形象'}`);
      card.setAttribute('aria-disabled',String(!own));
      applyImage(card.querySelector('img'),id);
    });
    q('[data-play]').textContent = paused ? '播放动画' : '暂停动画';
    switcher.hidden = !store.canSwitch || !editor.hidden;
    q('[data-sync]').hidden = store.canSwitch || !editor.hidden;
    q('[data-sync]').textContent = store.connection || '双人小窝';
    if (editor.hidden) return;
    for (const b of q('.looks').children) {
      b.setAttribute('aria-pressed',String(b.dataset.look===draft.split('-')[0]));
    }
    for (const b of q('.choices').children) {
      b.setAttribute('aria-pressed',String(b.dataset.pose === draft));
      applyImage(b.querySelector('img'),b.dataset.pose,paused || b.dataset.pose!==draft);
    }
  }
  function closeEditor() {
    editor.hidden = true; open.hidden = false; open.setAttribute('aria-expanded','false');
    q('.looks').replaceChildren();q('.choices').replaceChildren();draft = null;
  }
  function chooseLook(look) {
    // Remember the desired activity while previewing a pet that can't do it.
    const poses=petProfiles[look];
    draft=poses.find(([id])=>id===`${look}-${activity}`)?.[0] || `${look}-idle`;
    if (suggestedName) q('input').value=petNames[look];
    q('.choices').replaceChildren();
    q('.choices').classList.toggle('wide-set',look==='pig'||look==='tusong');
    for (const [pose,label] of poses) {
      const b=document.createElement('button'), img=new Image(), span=document.createElement('span');
      b.type='button';b.dataset.pose=pose;img.alt='';span.textContent=label;
      if(['outing','hotpot','lesson','chores','miss','shopping','drowsy','subway','cold','workout'].includes(pose.split('-')[1]))b.className='shared-activity';
      b.append(img,span);
      b.onclick=()=>{if(!saving){draft=pose;activity=pose.split('-')[1];render();}};
      q('.choices').append(b);
    }
    render();
  }
  function showEditor() {
    if (!editor.hidden || saving) return;
    const me = state.me;
    const [current,act]=state[me].pose.split('-');
    activity=act;editor.hidden = false; open.hidden = true;
    open.setAttribute('aria-expanded','true');notify('');
    q('[data-editor-title]').textContent = '今天的我';
    q('input').value = state[me].name;
    suggestedName=state[me].name===petNames[current];
    q('input').oninput=()=>{suggestedName=false;};
    editor.dataset.role = me;
    for(const look of petLooks[me]) {
      const b=document.createElement('button'),img=new Image();
      b.type='button';b.dataset.look=look;img.alt='';img.src=source(`${look}-idle`,true);
      b.append(img,petNames[look]);
      b.onclick=()=>{if(!saving)chooseLook(look);};
      q('.looks').append(b);
    }
    chooseLook(current);
    q('.looks [aria-pressed=true]').focus({preventScroll:true});
  }
  open.onclick = showEditor;
  players.forEach(p => { q(`[data-person="${p}"]`).onclick = () => {
    if (state.me === p) showEditor();
    else notify(store.canSwitch ? '这是对方的形象。切换视角后可以体验另一边。' : '这是对方设置的形象。');
  }; });
  q('[data-cancel]').onclick = () => { if (saving) return; closeEditor();render();notify('');open.focus({preventScroll:true}); };
  editor.onkeydown = e => { if(e.key==='Escape') q('[data-cancel]').click(); };
  editor.onsubmit = async e => {
    e.preventDefault(); if (saving || editor.hidden) return;
    const name = q('input').value.trim(); if (!name) {notify('给宠物起个名字吧。');q('input').focus();return;}
    saving = true; q('.save-now').disabled = true;
    try {
      const current=state[state.me];
      const data={name,pose:draft};
      if(draft.endsWith('-idle')&&current.position)data.position=current.position;
      const next = await store.save(state.me,data);
      state = next; closeEditor();render();notify('形象已更新');open.focus({preventScroll:true});
    } catch { notify('这次没能保存。请检查连接后再试。'); }
    finally { saving=false; q('.save-now').disabled=false; }
  };
  switcher.onclick = () => {
    if (!store.canSwitch || saving || !editor.hidden) return;
    state = store.switchTo(state.me==='cat'?'dog':'cat');render();notify('现在是'+state[state.me].name+'的视角');
  };
  q('[data-play]').onclick = () => { paused=!paused;render();root.dispatchEvent(new CustomEvent('motionchange',{detail:paused})); };
  motion.addEventListener('change', e => { paused=e.matches;render();root.dispatchEvent(new CustomEvent('motionchange',{detail:paused})); });
  store.listen((next,redraw=true) => {
    if (state && state.me !== next.me) closeEditor();
    state=next;if(redraw)render();
  });
}
