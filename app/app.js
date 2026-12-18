
    (() => {
      if(window.cappMissingFile)return;
      const root = document.getElementById('pet-couple-world');
      const q = selector => root.querySelector(selector);
      const qa = selector => root.querySelectorAll(selector);
      const release=q('#release');
      release.dataset.version=releaseNotes[0].version;
      release.textContent='v'+release.dataset.version+' · 更新公告';
      let arcade,life,pair,petToken;
      const world=mountLittleWorld({music:k=>arcade.sound.select(k),game:k=>arcade.openGame(k),decorate:()=>home.decorate(),now:()=>arcade.now(),sound:k=>arcade.sound.effect(k),
        revision:()=>arcade.revision(),act:(v,rev)=>arcade.act('world',v,Number(pair.me==='dog'),null,rev),
        invite:(op,v)=>arcade.act(op,v,Number(pair.me==='dog')),life:(name,suit)=>life.open(name,suit),
        page:name=>q(`[data-page="${name}"]`).click(),chat:()=>q('#chat-open').click()});
      const station=mountStation((op,v,talk)=>arcade.act(op,v,Number(pair.me==='dog'),talk),{
        sound:(...args)=>arcade.sound.effect(...args),
        book:()=>arcade.book(),
        closet:suit=>life.open('衣柜',suit),
        growth:()=>life.open('成长'),
        decorate:i=>home.decorate(i)
      });
      const companions=mountCompanions(v=>arcade.act('companion',v,Number(pair.me==='dog')),()=>petToken,kind=>arcade.sound.effect(kind));
      q('#pw-feed').disabled=true;
      // A game turn increments the same revision as every other household
      // action. Compare only the slices used by these views, never the boards.
      let previous;
      function render(state) {
        const changed=k=>!previous||JSON.stringify(previous[k])!==JSON.stringify(state[k]);
        const homeChanged=changed('life')||changed('collection'),stars=previous?.stars!==state.stars;
        const pets=changed('companions'),shop=changed('station');
        const unlocked=shop&&JSON.stringify(previous?.station?.album)!==JSON.stringify(state.station.album);
        if(homeChanged||unlocked||stars||previous?.clockOffset!==state.clockOffset)life.paint(state,pair);
        const garden=changed('world');
        if(garden)home.exhibit(state.world);
        world.paint(state,homeChanged||garden||shop||changed('invite')||changed('history'));
        if(homeChanged)window.dispatchEvent(new CustomEvent('life-journal',{detail:state.life.wishes.filter(w=>w.done)}));
        if(stars)qa('[data-stars]').forEach(el => { el.textContent = state.stars; });
        if(!previous||previous.fed!==state.fed){
          q('#pw-room').classList.toggle('pw-fed',state.fed);
          q('#pw-feed').textContent = state.fed ? '小点心准备好啦 ♡' : '给它们准备小点心';
          q('#pw-feed').disabled = state.fed;
          q('#pw-feed-status').textContent = state.fed ? '两只贴贴，一起收下 5 颗小窝星星。' : '一人一口，刚刚好。';
        }
        if(shop)station.paint(state,pair);
        if(pets||homeChanged||stars||previous?.clockOffset!==state.clockOffset)companions.paint(state,pair);
        if(pets)window.dispatchEvent(new CustomEvent('pet-journal',{detail:state.companions}));
        previous=state;
      }
      q('#pw-feed').onclick=()=>arcade?.act('feed');
      qa('[data-page]').forEach(b => b.onclick=()=>{
        if(q('#wo').open)q('#wo').close();
        for(const article of qa('article')) article.hidden=article.id!=='pw-'+b.dataset.page;
        for(const link of qa('[data-page]')) link.setAttribute('aria-pressed',String(link===b));
        arcade?.page();station.page();if(b.dataset.page==='home')world.resume();
      });
      const home=mountApartment(q('#pw-room'),{companions,world,prop:key=>key+'.webp',resident:(id,still)=>still?`light/${id}.webp`:`motion/${id}.webp`});
      q('#both-now').addEventListener('motionchange',e=>home.animate(e.detail));
      phoneSession(device=>launchPresence((next,token,store,peopleChanged)=>{
        pair=next;petToken=token;
        home.setPair(pair,store);
        life ||= mountLife(home,Station.prizes.slice(0,6),v=>arcade.act('life',v,Number(pair.me==='dog')),store.markReleases);
        life.pairChanged(pair);
        arcade ||= mountArcade(token,render);
        world.pairChanged(pair,store);arcade.setPair(pair);
        if(peopleChanged){station.pairChanged(pair);companions.pairChanged(pair);}
      },device));
    })();
