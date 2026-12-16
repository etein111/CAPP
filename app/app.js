
    (() => {
      if(window.cappMissingFile)return;
      const root = document.getElementById('pet-couple-world');
      const q = selector => root.querySelector(selector);
      const qa = selector => root.querySelectorAll(selector);
      const release=q('#release');
      release.dataset.version=releaseNotes[0].version;
      release.textContent='v'+release.dataset.version+' · 更新公告';
      const gifts = [
        { name:'草莓帽', icon:'🍓', desc:'一顶适合窗边晒太阳的小帽子。', type:'装扮' },
        { name:'猪猪的薄荷围巾', icon:'🧣', desc:'粉嫩的脸蛋，配一点薄荷色。', type:'装扮' },
        { name:'云朵地毯', icon:'☁️', desc:'放在小窝里，刚好躺下两只。', type:'家具' },
        { name:'双人拍立得相框', icon:'🖼️', desc:'留一个位置，装下你们的合照。', type:'家具' },
        { name:'电影挑选权', icon:'🎬', desc:'下次一起看的电影，由持卡人来选。', type:'约定' },
        { name:'夸夸兑换券', icon:'💌', desc:'可以兑换对方的一段认真夸夸。', type:'约定' }
      ];
      let arcade,life,pair;
      q('#pw-feed').disabled=q('#pw-draw').disabled=true;
      function render(state) {
        life.paint(state,pair);
        window.dispatchEvent(new CustomEvent('life-journal',{detail:state.life.wishes.filter(w=>w.done)}));
        qa('[data-stars]').forEach(el => { el.textContent = state.stars; });
        q('#pw-room').classList.toggle('pw-fed',state.fed);
        q('#pw-feed').textContent = state.fed ? '小点心准备好啦 ♡' : '给它们准备小点心';
        q('#pw-feed').disabled = state.fed;
        q('#pw-feed-status').textContent = state.fed ? '两只贴贴，一起收下 5 颗小窝星星。' : '一人一口，刚刚好。';
        q('#pw-collection-count').textContent = state.collection.length;
        q('#pw-collection').textContent = state.collection.length ? state.collection.map(i => gifts[i].name).join(' · ') : '土松的第一顶帽子，会是什么样？';
        q('#pw-draw').disabled = state.stars < 5;
        q('#pw-draw').textContent = state.stars < 5 ? '再玩一局，攒一点星星' : '拆一份惊喜 · 5 星星';
        q('#pw-box-result').hidden = state.lastGift < 0;
        if (state.lastGift >= 0) {
          const gift = gifts[state.lastGift];
          q('#pw-box-icon').textContent = gift.icon;
          q('#pw-box-name').textContent = gift.name;
          q('#pw-box-desc').textContent = gift.desc;
          q('#pw-box-rarity').textContent = gift.type + '惊喜';
        }
        q('#pw-box-status').textContent=state.boxNote;
      }
      q('#pw-feed').onclick=()=>arcade?.act('feed');
      q('#pw-draw').onclick=()=>arcade?.act('gift');
      qa('[data-page]').forEach(b => b.onclick=()=>{
        for(const article of qa('article')) article.hidden=article.id!=='pw-'+b.dataset.page;
        for(const link of qa('[data-page]')) link.setAttribute('aria-pressed',String(link===b));
        arcade?.page();
      });
      const home=mountApartment(q('#pw-room'),{prop:key=>key+'.webp',resident:(id,still)=>still?`../design/pet-states-v1/${id}.png`:`motion/${id}.webp`});
      q('#both-now').addEventListener('motionchange',e=>home.animate(e.detail));
      phoneSession(device=>launchPresence((next,token,store)=>{
        pair=next;
        home.setPair(pair,store);
        life ||= mountLife(home,gifts,v=>arcade.act('life',v,Number(pair.me==='dog')),store.markReleases);
        life.pairChanged(pair);
        arcade ||= mountArcade(token,render);
        arcade.setPair(pair);
      },device));
    })();
