const petProfiles = {
  cat: [['cat-work','工作','正在工作'],['cat-game','玩游戏','正在玩游戏'],['cat-idle','空闲','空闲中']],
  dog: [['samoyed-calligraphy','写字','正在写字'],['samoyed-school','上学','上学路上'],['samoyed-idle','空闲','空闲中']]
};
for (const [role, prefix] of [['cat','cat'],['dog','samoyed']]) {
  for (const [pose, label, caption] of [
    ['sleep','睡觉','睡得正香'], ['eat','吃饭','正在吃饭'], ['bath','洗澡','正在洗澡'],
    ['toilet','上厕所','在上厕所'], ['cook','做饭','正在做饭']
  ]) petProfiles[role].push([`${prefix}-${pose}`, label, caption]);
}

function mountStatus(root, store, source) {
  const q = selector => root.querySelector(selector);
  const editor = q('.editor'), open = q('.edit-now'), switcher = q('[data-switch]');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const players = ['cat','dog'], names = {cat:'三花',dog:'萨摩耶'};
  let state, draft, paused = motion.matches, saving = false;
  function notify(text) { q('.notice').textContent = text; }
  function applyImage(img,id,still=paused) {
    const key = id + (still ? '-still' : '-loop');
    if (img.dataset.motion === key) return;
    img.dataset.motion = key;
    img.src = source(id,still);
    img.onerror = () => { img.onerror = null; img.src = source(id,true); };
  }
  function render() {
    players.forEach(p => {
      const card = q(`[data-person="${p}"]`), item = state[p];
      const [id,,label] = petProfiles[p].find(v => v[0] === item.pose) || petProfiles[p][2];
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
    if (!editor.hidden) for (const b of q('.choices').children) {
      b.setAttribute('aria-pressed',String(b.dataset.pose === draft));
      applyImage(b.querySelector('img'),b.dataset.pose,paused || b.dataset.pose!==draft);
    }
  }
  function closeEditor() {
    editor.hidden = true; open.hidden = false; open.setAttribute('aria-expanded','false');
    q('.choices').replaceChildren(); draft = null;
  }
  function showEditor() {
    if (!editor.hidden || saving) return;
    const me = state.me;
    draft = state[me].pose; editor.hidden = false; open.hidden = true;
    open.setAttribute('aria-expanded','true');notify('');
    q('[data-editor-title]').textContent = names[me]+' · 现在在做什么？';
    q('input').value = state[me].name;
    editor.dataset.role = me;
    for (const [pose,label] of petProfiles[me]) {
      const b = document.createElement('button'), img = document.createElement('img'), span = document.createElement('span');
      b.type = 'button'; b.dataset.pose = pose; img.alt = '';span.textContent = label;
      b.append(img,span); b.onclick = () => { if (!saving) {draft = pose; render();} };
      q('.choices').append(b);
    }
    render(); q('.choices [aria-pressed=true]').focus({preventScroll:true});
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
      const next = await store.save(state.me,{name,pose:draft});
      state = next; closeEditor();render();notify('形象已更新');open.focus({preventScroll:true});
    } catch { notify('这次没能保存。请检查连接后再试。'); }
    finally { saving=false; q('.save-now').disabled=false; }
  };
  switcher.onclick = () => {
    if (!store.canSwitch || saving || !editor.hidden) return;
    state = store.switchTo(state.me==='cat'?'dog':'cat');render();notify('现在是'+names[state.me]+'的视角');
  };
  q('[data-play]').onclick = () => { paused=!paused;render();root.dispatchEvent(new CustomEvent('motionchange',{detail:paused})); };
  motion.addEventListener('change', e => { paused=e.matches;render();root.dispatchEvent(new CustomEvent('motionchange',{detail:paused})); });
  store.listen(next => {
    if (state && state.me !== next.me) closeEditor();
    state=next;render();
  });
}
