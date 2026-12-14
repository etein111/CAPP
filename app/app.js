
    (() => {
      const root = document.getElementById('pet-couple-world');
      const q = selector => root.querySelector(selector);
      const qa = selector => root.querySelectorAll(selector);
      const moves = ['✊', '✋', '✌️'];
      const gifts = [
        { name:'三花猫的草莓帽', icon:'🍓', desc:'一顶适合窗边晒太阳的小帽子。', type:'装扮' },
        { name:'萨摩耶的薄荷围巾', icon:'🧣', desc:'白色毛茸茸，配一点薄荷色。', type:'装扮' },
        { name:'云朵地毯', icon:'☁️', desc:'放在小窝里，刚好躺下两只。', type:'家具' },
        { name:'双人拍立得相框', icon:'🖼️', desc:'留一个位置，装下你们的合照。', type:'家具' },
        { name:'电影挑选权', icon:'🎬', desc:'下次一起看的电影，由持卡人来选。', type:'约定' },
        { name:'夸夸兑换券', icon:'💌', desc:'可以兑换对方的一段认真夸夸。', type:'约定' }
      ];
      const rewards = ['下次的电影，由你来选。','获得一张「认真夸夸」兑换券。','给另一只宠物搭配一天的造型。','下次视频时，挑一首对方唱的歌。'];
      const tasks = ['用自家宠物的口吻，说一句晚安。','拍一张模仿自家宠物的表情照。','给对方编一个 20 秒的猫狗睡前故事。','用三个具体的小细节，夸夸对方。'];
      let state = { stars:15, fed:false, catName:'小猫', dogName:'小狗', collection:[], draws:0, lastGift:-1 };
      let picks = [], winner = -1, dealt = false;
      function restore(value) {
        if (!value || typeof value !== 'object') return;
        if (Number.isInteger(value.stars) && value.stars >= 0) state.stars = value.stars;
        state.fed = value.fed === true;
        ['catName','dogName'].forEach(key => { if (typeof value[key] === 'string' && value[key].trim()) state[key] = value[key].trim().slice(0,8); });
        if (Array.isArray(value.collection)) state.collection = [...new Set(value.collection.filter(i => Number.isInteger(i) && i >= 0 && i < gifts.length))];
        if (Number.isInteger(value.draws) && value.draws >= 0) state.draws = value.draws;
        if (Number.isInteger(value.lastGift) && value.lastGift >= -1 && value.lastGift < gifts.length) state.lastGift = value.lastGift;
      }
      try{restore(JSON.parse(localStorage.getItem('capp.play.v1')))}catch{}
      function save(){
        const {catName,dogName,...play}=state;
        try{localStorage.setItem('capp.play.v1',JSON.stringify(play))}catch{}
      }
      function render() {
        qa('[data-stars]').forEach(el => { el.textContent = state.stars; });
        qa('[data-cat-name]').forEach(el => { el.textContent = state.catName; });
        qa('[data-dog-name]').forEach(el => { el.textContent = state.dogName; });
        q('#pw-room').classList.toggle('pw-fed',state.fed);
        q('#pw-feed').textContent = state.fed ? '小点心准备好啦 ♡' : '给它们准备小点心';
        q('#pw-feed').disabled = state.fed;
        q('#pw-feed-status').textContent = state.fed ? '两只贴贴，一起收下 5 颗小窝星星。' : '一人一口，刚刚好。';
        q('#pw-collection-count').textContent = state.collection.length;
        q('#pw-collection').textContent = state.collection.length ? state.collection.map(i => gifts[i].name).join(' · ') : '小猫的第一顶帽子，会是什么样？';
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
        renderGame();
      }
      function renderGame() {
        q('#pw-turn').textContent = picks.length === 0 ? state.catName + '先选，选好后把手机交给另一位' : picks.length === 1 ? state.catName + '已选好，现在轮到' + state.dogName : '两只一起揭晓';
        q('#pw-cat-token').textContent = picks.length === 2 ? moves[picks[0]] : picks.length === 1 ? '✓' : '🐱';
        q('#pw-dog-token').textContent = picks.length === 2 ? moves[picks[1]] : '🐶';
        qa('[data-move]').forEach(button => { button.disabled = picks.length === 2; });
        q('#pw-deal').disabled = picks.length !== 2;
      }
      q('#pw-feed').addEventListener('click', () => { if (state.fed) return; state.fed = true; state.stars += 5; render(); save('猫狗小窝'); });
      qa('[data-move]').forEach(button => button.addEventListener('click', () => {
        if (picks.length >= 2) return;
        picks.push(Number(button.dataset.move));
        if (picks.length === 2) {
          const delta = (picks[0] - picks[1] + 3) % 3;
          winner = delta === 0 ? -1 : delta === 1 ? 0 : 1;
          state.stars += 6;
          q('#pw-game-result').textContent = (winner === -1 ? '平局！一起收下奖励。' : (winner === 0 ? state.catName : state.dogName) + '赢啦！') + ' 小窝 +6 星星。';
          q('#pw-deal').textContent = winner === -1 ? '抽一张共同任务卡' : '抽一组奖惩卡';
          q('#pw-reward').textContent = winner === -1 ? '两只一起获得一次惊喜抽签。' : '胜者的小奖励，等你们一起揭晓。';
          q('#pw-task').textContent = '准备好后，再抽你们的趣味任务。';
          render(); save('双人猜拳');
        } else renderGame();
      }));
      q('#pw-deal').addEventListener('click', () => {
        if (picks.length !== 2) return;
        q('#pw-reward').textContent = winner === -1 ? '一起选一张宠物照片，当作今天的小窝封面。' : rewards[Math.floor(Math.random() * rewards.length)];
        q('#pw-task').textContent = tasks[Math.floor(Math.random() * tasks.length)];
        dealt = true;
        q('#pw-deal').textContent = '换一组趣味卡'; save('趣味奖惩卡');
      });
      q('#pw-again').addEventListener('click', () => {
        picks = []; winner = -1; dealt = false;
        q('#pw-game-result').textContent = '猜拳之后，抽一组你们约好的奖惩卡。';
        q('#pw-deal').textContent = '抽一组奖惩卡';
        q('#pw-reward').textContent = '下次的电影，由你来选。';
        q('#pw-task').textContent = '用自家宠物的口吻，说一句晚安。'; renderGame();
      });
      q('#pw-draw').addEventListener('click', () => {
        if (state.stars < 5) return;
        state.stars -= 5; state.draws += 1;
        const unownedDecorations = [0,1,2,3].filter(i => !state.collection.includes(i));
        const guaranteed = state.draws % 5 === 0 && unownedDecorations.length > 0;
        const pool = guaranteed ? unownedDecorations : gifts.map((gift,i) => i);
        state.lastGift = pool[Math.floor(Math.random() * pool.length)];
        const duplicate = state.collection.includes(state.lastGift);
        if (!duplicate) state.collection.push(state.lastGift);
        else state.stars += 2;
        q('#pw-box-status').textContent = guaranteed ? '本次保底礼物：一件新的装饰。' : duplicate ? '重复的小礼物，换回 2 颗星星。' : '一件新收藏，留在我们的小世界里。';
        render(); save('惊喜盲盒');
      });
      qa('[data-page]').forEach(b => b.onclick=()=>{
        for(const article of qa('article')) article.hidden=article.id!=='pw-'+b.dataset.page;
        for(const link of qa('[data-page]')) link.setAttribute('aria-pressed',String(link===b));
      });
      render();
      const home=mountApartment(q('#pw-room'),{house:'apartment.webp',prop:key=>key+'.webp',resident:(id,still)=>still?`../design/pet-states-v1/${id}.png`:`motion/${id}.webp`},()=>{});
      q('#both-now').addEventListener('motionchange',e=>home.animate(e.detail));
      launchPresence(pair=>{
        home.setPair(pair);
        if(state.catName!==pair.cat.name || state.dogName!==pair.dog.name){
          state.catName=pair.cat.name;state.dogName=pair.dog.name;render();
        }
      });
    })();
