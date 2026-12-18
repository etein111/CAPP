
    (() => {
      if(window.cappMissingFile)return;
      const root = document.getElementById('pet-couple-world');
      const q = selector => root.querySelector(selector);
      const qa = selector => root.querySelectorAll(selector);
      const release=q('#release');
      release.dataset.version=releaseNotes[0].version;
      release.textContent='v'+release.dataset.version+' · 更新公告';
      let arcade,life,pair,petToken;
      const station=mountStation((op,v,talk)=>arcade.act(op,v,Number(pair.me==='dog'),talk),{
        sound:(...args)=>arcade.sound.effect(...args),
        book:()=>arcade.book(),
        closet:suit=>life.open('衣柜',suit),
        growth:()=>life.open('成长'),
        decorate:i=>home.decorate(i)
      });
      const companions=mountCompanions(v=>arcade.act('companion',v,Number(pair.me==='dog')),()=>petToken,kind=>arcade.sound.effect(kind));
      q('#pw-feed').disabled=true;
      function render(state) {
        life.paint(state,pair);
        window.dispatchEvent(new CustomEvent('life-journal',{detail:state.life.wishes.filter(w=>w.done)}));
        qa('[data-stars]').forEach(el => { el.textContent = state.stars; });
        q('#pw-room').classList.toggle('pw-fed',state.fed);
        q('#pw-feed').textContent = state.fed ? '小点心准备好啦 ♡' : '给它们准备小点心';
        q('#pw-feed').disabled = state.fed;
        q('#pw-feed-status').textContent = state.fed ? '两只贴贴，一起收下 5 颗小窝星星。' : '一人一口，刚刚好。';
        station.paint(state,pair);companions.paint(state,pair);
        window.dispatchEvent(new CustomEvent('pet-journal',{detail:state.companions}));
      }
      q('#pw-feed').onclick=()=>arcade?.act('feed');
      qa('[data-page]').forEach(b => b.onclick=()=>{
        for(const article of qa('article')) article.hidden=article.id!=='pw-'+b.dataset.page;
        for(const link of qa('[data-page]')) link.setAttribute('aria-pressed',String(link===b));
        arcade?.page();station.page();
      });
      const home=mountApartment(q('#pw-room'),{companions,prop:key=>key+'.webp',resident:(id,still)=>still?`light/${id}.webp`:`motion/${id}.webp`});
      q('#both-now').addEventListener('motionchange',e=>home.animate(e.detail));
      phoneSession(device=>launchPresence((next,token,store)=>{
        pair=next;petToken=token;
        home.setPair(pair,store);
        life ||= mountLife(home,Station.prizes.slice(0,6),v=>arcade.act('life',v,Number(pair.me==='dog')),store.markReleases);
        life.pairChanged(pair);
        arcade ||= mountArcade(token,render);
        arcade.setPair(pair);station.pairChanged(pair);companions.pairChanged(pair);
      },device));
    })();
