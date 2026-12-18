// One shared garden. All harvests, catches and transfers run in the same
// transaction as existing home purchases. Outdoor movement has no ledger cost.
const Homestead=(()=>{
  // name, seconds to grow, yield, optional season (Beijing time)
  const crops=[['小麦',60,3],['胡萝卜',120,3],['草莓',180,3],['雏菊',150,3],['番茄',240,4],
    ['樱花',300,4,0],['西瓜',300,4,1],['南瓜',300,4,2],['雪梨',300,4,3]];
  const seasons=['春','夏','秋','冬'];
  const season=t=>Math.floor(((new Date(t+28800000).getUTCMonth()+10)%12)/3);
  const animals=[['小鸡','小麦','鸡蛋',90],['奶牛','小麦','牛奶',150],['白兔','胡萝卜','绒毛',120]];
  const fish=['银鲫','锦鲤','月光鱼'];
  const food=['草莓蛋糕','番茄烤鱼','田园浓汤','蜂蜜面包','星光鱼派','四季果茶'];
  const jobs=[['收获三块田',3],['钓到两条鱼',2],['给对方留一份礼物',1]];
  const buildings=['双人秋千','玻璃温室','风车磨坊','小蜂箱','星泉喷池','花篱'];
  // The hand mill stays available before the permanent mill is built.
  const recipes=[['面粉',{小麦:2}],['花束',{雏菊:2}],['肥料',{胡萝卜:1,小麦:1}],
    ['双人秋千',{木材:4,绒毛:1}],['玻璃温室',{木材:7,雏菊:4}],['风车磨坊',{木材:6,小麦:6}],
    ['小蜂箱',{木材:3,雏菊:3}],['星泉喷池',{木材:6,锦鲤:1,星露:1}],['花篱',{木材:2,花束:1}],
    ['草莓蛋糕',{草莓:2,面粉:1,鸡蛋:1}],['番茄烤鱼',{番茄:1,鱼:1}],['田园浓汤',{胡萝卜:2,番茄:1,牛奶:1}],
    ['蜂蜜面包',{蜂蜜:1,面粉:1,牛奶:1}],['星光鱼派',{月光鱼:1,鸡蛋:1,面粉:1}],['四季果茶',{时令:2,蜂蜜:1}],
    ['向日葵花篮',{花束:3,木材:4}],['海盐水族箱',{锦鲤:2,月光鱼:1,木材:6}]];
  const substitutes={鱼:fish,时令:crops.slice(5).map(c=>c[0])};
  const gifts=[...food,'花束'];
  const has=(w,n)=>w.built.includes(n);
  const count=(w,k)=>(substitutes[k]||[k]).reduce((a,n)=>a+(w.bag[n]||0),0);
  const outputs=(w,k)=>k==='面粉'&&has(w,'风车磨坊')?2:1;
  const valid=(i,a)=>Number.isInteger(i)&&i>=0&&i<a.length;
  const fresh=()=>({plots:Array(6).fill(null),pens:[0,0,0],bag:{小麦:6,胡萝卜:3,番茄:2,草莓:2,鸡蛋:1,木材:2,肥料:2},
    built:[],lines:[null,null],wood:[0,0],honey:0,tree:[0,0],serial:0,xp:0,post:[],log:[],caught:[0,0,0]});
  function daily(w,t){return w.daily?.date===Living.day(t)?w.daily:{date:Living.day(t),done:[0,0,0],water:[false,false]};}
  function bite(line,now){
    const t=now-line.at;
    return t<0?'wait':t<1400?'bite':t<2800?'wait':t<4200?'bite':'gone';
  }
  const towns=['closet','game','box','store','memory','chat','mail','florist','cafe'];
  const reactions=['抱抱你','真好吃','想你了','收到啦'],papers=['草莓红','薄荷绿','星空蓝'],moods=['想聊今天','想听你说','安静陪会儿'];
  const scents=['原野','雏菊','四季花'],chimes=['海风','青竹','星星'],desserts=['蜂蜜曲奇','奶糖布丁','莓果蛋糕','抹茶卷','冰淇淋','马卡龙'];
  const origin=k=>k==='木材'?'wood':k==='星露'?'tree':k==='蜂蜜'?'bee':animals.some(r=>r[2]===k)?'pen':k==='鱼'||fish.includes(k)?'fish':k==='面粉'?'craft':k==='花束'?'florist':'farm';
  const bench=k=>food.includes(k)?'kitchen':k==='花束'?'florist':'craft';
  function needs(w){
    if(!w.plan||w.plan.done)return [];
    return Object.entries(recipes[w.plan.i][1]).map(([k,n])=>({k,n,have:count(w,k),at:origin(k)}));
  }
  function next(w){
    if(!w.plan)return '';
    if(w.plan.done)return w.plan.parcel?'post':'';
    return needs(w).find(r=>r.have<r.n)?.at||bench(recipes[w.plan.i][0]);
  }
  function roomFits(items,i,pt){
    const [room,x,y]=pt;return (room===0||room===1)&&x>=13&&x<=87&&y>=48&&y<=87&&
      (Math.abs(x-50)>=12||y<64)&&Living.fits(items,i,pt);
  }
  function hide(s,p){
    const w=s.world;if(!w)return;
    for(const gift of w.post)if(gift.from!==p){delete gift.item;delete gift.scent;delete gift.plate;delete gift.note;delete gift.steps;delete gift.recipe;}
    for(const e of w.log)if(e.p!==p&&e.text.startsWith('给搭档留了'))e.text='给搭档留了一份礼物';
    if(w.taste&&w.taste.picks[p]===null&&w.taste.picks[1-p]!==null)w.taste.picks[1-p]=-1;
  }
  // Published actions use the same household revision as the kitchen and wardrobe.
  // Only a successful transaction records a receipt. Clients may retry its id.
  function change(s,p,v,check){
    check(Array.isArray(v));const w=s.world??=fresh(),[op,i,a,b]=v,l=Living.get(s),now=Date.now();
    const text=(str,n)=>{check(typeof str==='string'&&str.length<=n&&!/[\u0000-\u001f]/.test(str),'请检查文字长度');return str.trim();};
    const id=()=>++w.serial,ok=(x,n)=>Number.isInteger(x)&&x>=0&&x<n;
    const message=t=>{w.log.unshift({p,text:t,at:now});w.log.length=Math.min(w.log.length,30);};
    const pair=(k,value)=>{(w[k]??=[null,null])[p]=value;};
    function remember(kind,title,extra={}){
      const cards=w.memories??=[];
      const card={id:id(),kind,title,at:now,author:p,votes:[false,false],notes:['',''],...extra};
      cards.unshift(card);
      if(cards.length>48){const last=cards.slice(1).reverse().find(c=>!c.votes.some(Boolean)&&c.id!==w.exhibit);if(last)cards.splice(cards.indexOf(last),1);}
      return card;
    }
    const plan=w.plan;
    if(op==='plan'){
      check((plan?.id??0)===a,'木牌刚刚换过，请再看一眼');
      if(i===null){w.plan=null;message('收起了计划木牌');return;}
      check(valid(i,recipes));const k=recipes[i][0],f=Living.catalog.findIndex(r=>r[0]===k);
      check(!has(w,k)&&(f<0||!Living.own(s,f)),'已经有啦');
      w.plan={id:id(),i,by:p,at:now,steps:[],done:false};message('想一起做'+k);return;
    }
    if(op==='flag'){
      check(plan&&!plan.done&&plan.id===a&&valid(i,w.plots)&&w.plots[i],'这块田已经变啦');
      const f=w.plots[i],crop=crops[f.crop][0],step='种下'+crop;
      if(!plan.steps.some(e=>e.p===f.owner&&e.step===step))plan.steps.unshift({p:f.owner,at:f.at,step});
      plan.plot=i;plan.sown=f.at;message(`在 ${i+1} 号田插了一面小旗`);return;
    }
    if(op==='display'){
      check(valid(i,Living.catalog)&&Living.own(s,i));w.display=i;w.exhibit=null;message('门廊换上了'+Living.catalog[i][0]);return;
    }
    if(op==='imprint'){
      check(valid(i,fish)&&w.caught[i]&&!w.memories?.some(c=>c.kind==='fish'&&c.title===fish[i]));
      remember('fish',fish[i],{first:w.first?.[i]||null});message('拓印了'+fish[i]);return;
    }
    if(['react','source','keep','annotate','exhibit','removeCard'].includes(op)){
      if(op==='exhibit'&&i===null){w.exhibit=w.display=null;message('收起了门廊的展品');return;}
      const c=w.memories?.find(r=>r.id===i);check(c,'没找到这张卡');
      if(op==='source'){
        check(a===null||Number.isSafeInteger(a)&&a>0);c.source=a;message(a?'关联了一条聊天':'取消了聊天关联');
      }else if(op==='react'){
        check(c.kind==='post'&&p===c.author&&c.reply==null&&valid(a,reactions));c.reply=a;message('回了一枚「'+reactions[a]+'」贴纸');
      }else if(op==='keep'){
        check(!c.votes[p]);check(c.votes[1-p]||w.memories.filter(r=>r.votes.some(Boolean)).length<120,'相册已满，先整理一下旧卡吧');c.votes[p]=true;message(c.votes.every(Boolean)?'一起收藏了这张卡':'想和你一起收藏这张卡');
      }else if(op==='removeCard'){
        w.memories.splice(w.memories.indexOf(c),1);if(w.exhibit===i)w.exhibit=null;message('移除了这张卡');
      }else if(op==='annotate'){c.notes[p]=text(a,48);message('写下了一句图注');}
      else{check(c.votes.every(Boolean));w.exhibit=i;w.display=null;message('把「'+c.title+'」放在门廊');}return;
    }
    if(op==='bell'){check(has(w,'双人秋千')&&valid(i,chimes));w.bell={id:id(),from:p,tone:i};message('挂了一枚'+chimes[i]+'风铃');return;}
    if(op==='ring'){check(w.bell?.id===i&&w.bell.from!==p&&!w.bell.rung);w.bell.rung=true;remember('swing',chimes[w.bell.tone]+'风铃');message('听到了你留下的风铃');return;}
    if(op==='push'){
      check(has(w,'双人秋千'));const r=w.ride;
      if(!r||r.at+30000<now||r.n===3)w.ride={n:1,p,at:now};
      else{check(r.p!==p,'换搭档轻推啦');w.ride={n:r.n+1,p,at:now};}
      if(w.ride.n===3)remember('swing','树荫下的合拍时刻',{looks:[0,1].map(j=>Living.look(l,j))});
      message(w.ride.n===3?'三次合拍，留下了一张合影':'轻推了秋千');return;
    }
    if(op==='scent'){check(has(w,'小蜂箱')&&valid(i,scents));w.nextScent=i;message('下一轮酿'+scents[i]+'蜜');return;}
    if(op==='wishLight'){
      const wish=l.wishes.find(x=>x.id===i);check(has(w,'星泉喷池')&&wish&&!wish.done);
      if(w.pool?.id===i){check(w.pool.by!==p&&!w.pool.echo);w.pool.echo=true;message('回应了你的星星');}
      else{w.pool={id:i,by:p};message('把心愿映进星泉');}return;
    }
    if(op==='cardMail'){
      check(ok(i,4));const note=text(a,56);check(note,'写一句再寄吧');
      Living.action(s,p,['mail',3,`〔${['庭院','小镇','农场','湖畔'][i]}邮戳〕${note}`],check);
      l.mail[0].stamp=i;message('寄出了一张明信片');return;
    }
    if(op==='returnStamp'){
      const m=l.mail.find(x=>x.id===i);check(m&&m.stamp!=null&&!m.back&&m.from!==p);m.back=true;m.seen=true;
      remember('mail',['庭院','小镇','农场','湖畔'][m.stamp]+' · 往返邮票',{stamp:m.stamp});message('盖好了回程邮戳');return;
    }
    if(op==='mood'){check(valid(i,moods));pair('moods',i);message('摆上了「'+moods[i]+'」杯垫');return;}
    if(op==='hanger'){check(valid(i,Living.outfits)&&Living.outfits[i]);pair('hanger',i);message('挂好了一套'+Living.outfits[i]);return;}
    if(op==='blessing'){check(valid(i,reactions));pair('bless',i);message('贴上了一枚祝福');return;}
    if(op==='sampleRoom'){
      check(ok(i,2)&&Array.isArray(a)&&a.length===Living.catalog.length);
      const items=a.map(pt=>{if(pt===null)return null;check(Array.isArray(pt)&&pt.length===2&&ok(pt[0],75)&&ok(pt[1],40));return [i,pt[0]+13,pt[1]+48,0];});
      check(items.every((pt,j)=>!pt||Living.own(s,j)&&roomFits(items,j,pt)),'两个位置靠得太近啦');
      pair('rooms',{id:id(),room:i,items,vote:false});message('摆好了一间样板房');return;
    }
    if(op==='voteRoom'){const room=w.rooms?.[1-p];check(room&&room.id===i&&!room.vote);room.vote=true;message('喜欢这间小屋');return;}
    if(op==='taste'){
      check(valid(i,desserts));const day=Living.day(now);
      if(w.taste?.day!==day)w.taste={day,picks:[null,null]};check(w.taste.picks[p]===null,'已经选过啦');
      w.taste.picks[p]=i;const [x,y]=w.taste.picks;
      if(x!=null&&y!=null)remember('cafe',x===y?'同款甜蜜':'一人一口',{picks:[x,y]});
      message('投下了一票');return;
    }
    if(op==='ticket'){
      const g=s.history.find(x=>x.id===i);check(g&&!w.memories?.some(c=>c.match===i),'这场已有票根了');
      remember('game','游戏厅票根',{match:i,game:g.kind,winner:g.winner,at:g.at});message('印了一张票根');return;
    }
    if(op==='send'){check(a==null||valid(a,papers));if(b!=null)text(b,42);}
    const before=w.plots[i],pen=w.pens[i],gift=op==='receive'&&w.post.find(x=>x.id===i);
    const caught=op==='reel'&&w.caught.slice();
    apply(s,p,v,check);
    let key,step;
    if(op==='reel'){
      const n=w.caught.findIndex((x,j)=>x>caught[j]);if(n<0)return;
      if(w.caught[n]===1)(w.first??={})[n]={by:p,at:now,sky:['day','rain','night','dusk','snow'].includes(a)?a:'day'};
      key=fish[n];step='钓到'+key;
    }else if(op==='plant'||before&&['water','feedSoil','pick'].includes(op)){
      key=crops[(before||w.plots[i]).crop][0];step={plant:'种下',water:'浇了',feedSoil:'施肥',pick:'收获'}[op]+key;
      if(op==='pick'&&plan?.plot===i)delete plan.plot;
    }else if(op==='pen'){
      (w.fedBy??=[])[i]=pen?null:p;key=animals[i][2];step=pen?'收取'+key:'喂了'+animals[i][0];
    }else if(op==='wood'){key='木材';step='拾了木材';}
    else if(op==='tree'){key='星露';step='照料纪念树';}
    else if(op==='honey'){key='蜂蜜';step='采了蜂蜜';w.scentJar=w.scent||0;w.scent=w.nextScent||0;}
    else if(op==='make'){
      key=recipes[i][0];step='做好'+key;
      if(plan?.parcel&&!count(w,recipes[plan.i][0]))plan.parcel=false;
      if(food.includes(key)){
        check(b==null||ok(b,3));(w.plating??={})[key]={plate:b||0,scent:recipes[i][1].蜂蜜?w.scentJar||0:0};
      }
      if(key==='花束'){check(a==null||valid(a,papers));w.ribbon=a||0;}
    }else if(op==='send'){
      const g=w.post[0];Object.assign(g,w.plating?.[g.item]);g.paper=a??(g.item==='花束'?w.ribbon||0:0);g.note=b?.trim()||'';
      if(plan?.parcel&&recipes[plan.i][0]===g.item){g.steps=plan.steps;g.recipe=plan.id;plan.parcel=false;}
      return;
    }else if(op==='receive'){
      remember('post',gift.item,{from:gift.from,paper:gift.paper||0,plate:gift.plate,scent:gift.scent,note:gift.note||'',steps:gift.steps||[],parcel:gift.id});return;
    }
    if(!step||!plan||plan.done)return;
    const [goal,cost]=recipes[plan.i],done=op==='make'&&plan.i===i;
    if(!done&&!Object.keys(cost).some(k=>k===key||substitutes[k]?.includes(key)||k==='面粉'&&key==='小麦'||k==='花束'&&key==='雏菊'))return;
    if(!plan.steps.some(e=>e.p===p&&e.step===step))plan.steps.push({p,step,at:now});
    if(done){plan.done=true;plan.parcel=gifts.includes(goal);if(!plan.parcel)remember('craft',goal,{steps:plan.steps});}
  }
  function apply(s,p,v,check){
    check(Array.isArray(v));
    const [op,i,a]=v,w=s.world??=fresh(),now=Date.now(),d=w.daily=daily(w,now),l=Living.get(s);
    const add=(key,n=1)=>{w.bag[key]=(w.bag[key]||0)+n;};
    function take(k,n=1){
      check(count(w,k)>=n,`${k}不够啦。`);
      for(const name of substitutes[k]||[k]){const used=Math.min(n,w.bag[name]||0);if(used)add(name,-used);n-=used;}
    }
    function log(text,xp=1){
      w.log.unshift({p,text,at:now});w.log.length=Math.min(w.log.length,30);w.xp+=xp;
    }
    function task(id){
      if(d.done[id]>=jobs[id][1])return;
      if(++d.done[id]===jobs[id][1]){s.stars+=2;Living.progress(s,1);log('完成「'+jobs[id][0]+'」 · +2 星',3);}
    }
    if(['plant','water','feedSoil','pick'].includes(op)){
      check(valid(i,w.plots));const f=w.plots[i];
      if(op==='plant'){
        check(!f&&valid(a,crops));const [name,sec,,only]=crops[a];
        check(only==null||season(now)===only||has(w,'玻璃温室'),'建好温室就能四季播种。');
        const duration=sec*(has(w,'玻璃温室')?750:1000);
        w.plots[i]={crop:a,owner:p,at:now,ready:now+duration,water:null,fed:false};log(`在 ${i+1} 号田种下${name}`,0);return;
      }
      check(f,'地里还没有作物。');const [name,,yieldCount]=crops[f.crop];
      if(op==='pick'){
        check(now>=f.ready,'还没成熟哦。');const n=yieldCount+Number(f.fed)+Number(f.water!==null&&f.water!==f.owner);
        w.plots[i]=null;add(name,n);
        const rare=Math.random()<(f.fed ? .28 : .1);if(rare)add('星露');
        log(`收获${name} ×${n}`+(rare?'，发现稀有星露！':''),2);task(0);return;
      }
      check(now<f.ready,'已经成熟，直接收获吧。');
      if(op==='water'){
        check(f.water===null,'这块田已经浇过水啦。');f.water=p;
        f.ready=now+Math.ceil((f.ready-now)*.5);log((f.owner===p?'给':'帮搭档浇了')+`${i+1} 号田`+(f.owner===p?'浇水':' · 产量 +1'));
      }else{
        check(!f.fed);take('肥料');f.fed=true;f.ready=now+Math.ceil((f.ready-now)*.4);log(`给${name}施肥 · 产量 +1`);
      }
      return;
    }
    if(op==='pen'){
      check(valid(i,animals));const [name,feed,item,sec]=animals[i];
      if(w.pens[i]){check(now>=w.pens[i],'再等一会儿吧。');add(item,2);w.pens[i]=0;log(`收取${item} ×2`);}
      else{take(feed);w.pens[i]=now+sec*1000;log(`喂了${name}`);}return;
    }
    if(op==='wood'){check(w.wood[p]<=now,'树枝还没长好。');w.wood[p]=now+90000;add('木材',2);log('捡到木材 ×2');return;}
    if(op==='tree'){
      check(!d.water[p]);d.water[p]=true;w.tree[p]++;log('给纪念树浇了水');
      if(d.water[1-p]){add('星露');log('一起照料纪念树，收到了星露',2);}return;
    }
    if(op==='honey'){check(has(w,'小蜂箱')&&now>=w.honey);w.honey=now+300000;add('蜂蜜',2);log('收获蜂蜜 ×2');return;}
    if(op==='cast'){
      check(!w.lines[p]||bite(w.lines[p],now)==='gone','先收回鱼竿吧。');
      w.lines[p]={at:now+1400+Math.floor(Math.random()*2400),id:++w.serial};return;
    }
    if(op==='reel'){
      const line=w.lines[p];check(line&&line.id===i);w.lines[p]=null;
      if(bite(line,now)!=='bite'){log('鱼儿溜走了，再抛一次吧',0);return;}
      const chance=Math.random(),idx=chance<.12?2:chance<.44?1:0;
      add(fish[idx]);w.caught[idx]++;log(`钓到了${fish[idx]}！`,2);task(1);return;
    }
    if(op==='make'){
      check(valid(i,recipes));const [name,cost]=recipes[i],furniture=Living.catalog.findIndex(row=>row[0]===name);
      check(!has(w,name)&&(furniture<0||!Living.own(s,furniture)),'家里已经有啦。');
      for(const [k,n] of Object.entries(cost))take(k,n);
      if(buildings.includes(name)){w.built.push(name);if(name==='小蜂箱')w.honey=now+300000;Living.progress(s,2);}
      else if(furniture>=0)l.owned.push(furniture);
      else add(name,outputs(w,name));
      log((food.includes(name)?'做好了':buildings.includes(name)?'建好了':'制作了')+name,3);return;
    }
    if(op==='send'){
      check(valid(i,gifts)&&w.post.length<20,'先收一收家里的礼物吧。');take(gifts[i]);
      w.post.unshift({id:++w.serial,from:p,item:gifts[i],at:now});log('给搭档留了一份礼物');task(2);return;
    }
    if(op==='receive'){
      const item=w.post.find(g=>g.id===i);check(item&&item.from!==p,'这份礼物已经领过啦。');
      w.post.splice(w.post.indexOf(item),1);Living.progress(s,2);log(`收下了${item.item} · 两人各成长 +2`,2);return;
    }
    check(false);
  }
  return {fresh,change,hide,roomFits,towns,origin,needs,next,bench,reactions,papers,moods,scents,chimes,desserts,crops,animals,recipes,food,buildings,fish,gifts,jobs,seasons,season,has,count,outputs,bite,daily};
})();
