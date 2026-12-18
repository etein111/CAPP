// Shared pets. Derive needs from elapsed time, never from a client-provided award or clock.
const Companions=(()=>{
  const breeds=[['布偶猫','糯米','喜欢被轻轻梳毛','brush'],['英短金渐层','栗子','闻到肉香就竖起耳朵','feed'],
    ['柯基','吐司','听见球响就想跑','play'],['比熊','棉花','最喜欢蹭手心','pet']];
  const levels=['初次见面','熟悉气味','贴心玩伴','形影不离','一生挚友'],steps=[0,12,36,78,140];
  const level=pet=>steps.filter(n=>pet.xp>=n).length;
  const goods=[['鲜肉罐头','饱腹 +48 · 心情 +12',3,'feed'],['绒球玩具','心情 +45 · 活力 −6',3,'play'],
    ['泡泡浴球','清洁 +55 · 心情 +10',3,'brush'],['晚安软垫','活力 +55 · 心情 +10',3,'nap'],['小鱼冻干','饱腹 +18 · 额外亲密 +4',5,'pet']];
  const needs=['饱腹','心情','清洁','活力'];
  const moves={pet:['摸摸头',0,10,0,0],feed:['喂饭',30,0,0,0],play:['陪玩',-4,26,-5,-10],brush:['梳毛',0,4,28,0],nap:['小睡',0,0,0,32],
    fetch:['接飞盘',-6,34,-6,-12],snuggle:['蹭一蹭',0,16,0,8]};
  const boosts=[[48,12,0,0],[0,45,0,-6],[0,10,55,0],[0,10,0,55],[18,0,0,0]];
  const idOK=(n,list)=>Number.isInteger(n)&&n>=0&&n<list.length;
  const clamp=x=>Math.min(100,Math.max(0,x));
  function get(s){return PetLife.init(s.companions??={pets:breeds.map(()=>null),follow:[null,null],bag:[2,2,2,2,1],log:[]});}
  function stats(pet,now){
    const hours=Math.max(0,now-pet.at)/3600000;
    return pet.values.map((v,i)=>clamp(v-hours*[2,1.6,1,1.2][i]+(i===0?40*PetLife.applied(pet,now):0)));
  }
  // A shared clock and birth seed keep wandering independent of refresh rates and logins.
  // Only deliberate meetings and care write a short pause to the shared save.
  function wander(pet,id,now){
    const seed=(pet.born|0)^Math.imul(id+1,0x9e3779b1);
    function hash(n){
      let x=seed^Math.imul(n,0x45d9f3b);
      x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);
      return (x^(x>>>16))>>>0;
    }
    const elapsed=Math.max(0,now-pet.born),step=Math.floor(elapsed/(8000+hash(0)%3000));
    const slot=Math.floor(step/4),values=stats(pet,now);
    const wants=['feed','play','brush','nap'],labels=['饿了','想玩','想梳毛','想睡觉'];
    const weight=values.map((n,i)=>n/[54,58,46,52][i]);
    let j=weight.indexOf(Math.min(...weight));
    if(values[0]<6)j=0;else if(values[3]<12)j=3;
    if(weight[j]>1){
      // A well-fed pet can still ask for company, but never immediately repeat a fulfilled wish.
      const wish=[1,3,-1,2,1,-1][hash(slot+67)%6];
      j=wish>=0&&values[wish]<85&&pet.last!==wants[wish]?wish:-1;
    }
    const favorite=[2,0,4,1][j],rooms=[0,1,2,3,4,0];
    const room=slot===0?(pet.arrival??0):favorite!=null&&hash(slot+95)%3===0?favorite:rooms[hash(slot+36)%rooms.length];
    const point=[room,17+hash(step+123)%67,68+hash(step+320)%24];
    const stay=pet.stay?.until>now?pet.stay.point:null;
    return {point:stay||point,waiting:!!stay,want:wants[j],label:labels[j]||['散步中','闻一闻','探险中'][hash(slot+70)%3]};
  }
  const leader=(c,id)=>c.follow.findIndex((n,p)=>n===id&&c.walk?.[p]);
  function pause(pet,point,now,check){
    check(Array.isArray(point)&&point.length===3&&point.every(Number.isInteger)&&point[0]>=0&&point[0]<5&&
      point[1]>=12&&point[1]<=88&&point[2]>=62&&point[2]<=92,'位置变啦，再找找它吧。');
    pet.stay={point,until:now+35000};
  }
  function today(pet,now){return pet.daily?.day===Living.day(now)?pet.daily:{day:Living.day(now),care:[[],[]],bond:0};}
  function record(c,entry){c.log.unshift({at:Date.now(),...entry});c.log.length=Math.min(32,c.log.length);}
  function drop(s,source,pick){
    const c=get(s),item=pick([0,0,1,1,2,2,3,3,4]);
    const remaining=PetLife.themes.map((_,i)=>i).filter(i=>!c.styles.includes(i));
    const ribbon=remaining.length&&pick([0,1,2,3,4,5,6,7])===0?pick(remaining):null;
    if(ribbon!=null)c.styles.push(ribbon);
    c.bag[item]++;record(c,{source,item,ribbon});return item;
  }
  function action(s,p,v,check,pick){
    check(Array.isArray(v));const [op,id,arg]=v,c=get(s),now=Date.now();
    if(op==='buy'){
      check(idOK(id,goods));const price=goods[id][2];check(s.stars>=price,'星星不够，玩一局再来吧。');
      s.stars-=price;c.bag[id]++;record(c,{p,item:id,source:'小铺'});return;
    }
    check(idOK(id,breeds));let pet=c.pets[id];const peer=1-p;
    if(op==='adopt'||op==='name'){
      check(typeof arg==='string'&&arg.trim()&&arg.length<=8&&!/[\u0000-\u001f<>]/.test(arg),'取一个 1–8 字的名字吧。');
      check(!c.pets.some((a,i)=>i!==id&&a?.name===arg.trim()),'家里已经有同名的小家伙了。');
      if(op==='adopt'){
        check(!pet,'它已经到家啦。');pet=c.pets[id]={name:arg.trim(),born:now,at:now,values:[68,72,75,75],xp:0,counts:[0,0],days:0};
        PetLife.init(c);PetLife.page(c,id,p,'第一次回到小窝','到家');
        if(Number.isInteger(v[3])&&v[3]>=0&&v[3]<5)pet.arrival=v[3];
        if(!c.walk?.[p])c.follow[p]=id;
      }else{check(pet);pet.name=arg.trim();}
      record(c,{p,id,op});return;
    }
    check(pet,'先给它取名，接它回家吧。');
    if(PetLife.actions.includes(op))return PetLife.action(s,p,v,check,pick,record);
    check(!pet.trip,'它正在旅行，等它回来吧。');
    if(op==='meet'){
      check(leader(c,id)<0,'它正在散步，跟着头像去找它吧。');
      pause(pet,arg,now,check);return;
    }
    if(op==='lead'||op==='follow'){
      // Old saves reserved a favourite at adoption. Only an explicit walk tethers a pet.
      c.walk??=[false,false];
      if(op==='lead'&&c.follow[peer]===id&&!c.walk[peer])c.follow[peer]=null;
      check(c.follow[peer]!==id,'它正跟着另一位散步，可以一起照顾它。');
      const release=c.follow[p]===id&&(op==='follow'||c.walk[p]);
      c.walk[p]=!release;c.follow[p]=release?null:id;
      if(release&&arg!=null)pause(pet,arg,now,check);else delete pet.stay;
      record(c,{p,id,op:c.follow[p]===id?'follow':'stay'});return;
    }
    const use=op==='use';check(!use||idOK(arg,goods));
    const act=use?goods[arg][3]:op;
    check(typeof act==='string'&&Object.hasOwn(moves,act));
    check(act!=='fetch'||level(pet)>=2,'亲密等级 2 解锁飞盘。');
    check(act!=='snuggle'||level(pet)>=3,'亲密等级 3 解锁蹭一蹭。');
    if(!use&&arg!=null&&leader(c,id)<0)pause(pet,arg,now,check);
    const values=stats(pet,now),delta=use?boosts[arg]:moves[act].slice(1);
    if(delta[3]<0)check(values[3]>=-delta[3]&&values[0]>=6,'先喂饭、睡一觉再玩吧。');
    const daily=today(pet,now),first=!daily.care[p].includes(act),before=level(pet);
    if(use){
      check(c.bag[arg]>0,'道具用完了，去小铺看看吧。');
      check(delta.some((n,i)=>n>0&&values[i]<99.5)||arg===4&&daily.bond<18,'已经很满足了，留着下次用吧。');
      c.bag[arg]--;
    }
    if(!pet.daily||pet.daily.day!==daily.day)pet.days++;
    if(first)daily.care[p].push(act);
    const xp=Math.min(18-daily.bond,(first?(act===breeds[id][3]?4:2):0)+(use&&arg===4?4:0));
    pet.xp+=xp;daily.bond+=xp;pet.daily=daily;pet.counts[p]++;
    pet.values=values.map((n,i)=>clamp(n+delta[i]));pet.at=now;pet.last=act==='fetch'?'play':act;
    const event={id,p,op:act,xp};if(use)event.used=arg;
    if(!daily.both&&daily.care.every(a=>a.length)){
      daily.both=true;event.bonus=pick([0,1,2,3,4]);c.bag[event.bonus]++;Living.progress(s,1);
    }
    if(before<level(pet)){event.level=level(pet);c.bag[4]++;}
    PetLife.care(c,id,p,act,now,first,event);
    record(c,event);
  }
  return {breeds,levels,steps,level,goods,needs,moves,get,stats,wander,leader,today,drop,action};
})();

// Shared by the browser and the paired home's trusted rules engine. IDs in saves are stable.
const PetLife=(()=>{
  const day=86400000,clamp=n=>Math.max(0,Math.min(100,n));
  const ages=['幼崽期','幼年期','少年期','成年期','成熟期'],limits=[1,8,22,46,91];
  const nature=['黏人','胆小','贪吃','调皮','慢热','活泼','爱睡','好奇'];
  const talents=['聪明','体质','勇气','社交','默契','幸运'];
  const places=[['门口花园',1,'四叶草','在花盆下找到一枚亮晶晶的露珠'],['小区花园',15,'花瓣书签','追着一只蝴蝶绕了三圈'],['城市公园',60,'枫叶风车','和草坪上的小狗赛跑'],['海边小镇',180,'彩虹贝壳','在海浪里捡到一只漂流瓶'],['森林营地',360,'松果灯','在松树洞里发现一窝小松鼠'],['雪山温泉',720,'雪花铃铛','在新雪上踩下两行小爪印'],['星空海岛',1440,'星星碎片','在海边等到一场流星雨'],['去另一半的城市',120,'两地车票','替你去对方的城市送了一个拥抱']];
  const stops=[['忽然下起太阳雨','躲进花店','沿着屋檐跑'],['遇到迷路的小鸟','陪它等妈妈','带它找树巢'],['草丛里沙沙作响','绕到小桥','凑近闻闻'],['收到一张藏宝图','跟着脚印走','去灯塔看看']];
  const gear=[['自动喂食器','补充 3 份口粮，每 24 小时吃一份，每份饱腹 +40',10,'feed'],['藤编吊床','小睡时额外恢复 18 活力',7,'nap'],['爬爬架','陪玩时额外增加 12 心情',8,'play'],['泡泡浴盆','梳毛额外恢复 15 清洁',7,'bath'],['寻宝行囊','出行时间缩短 20%',12,'fish'],['星光相机','解锁家庭合照，每只每天一次',6,'snuggle']];
  const themes=['草莓奶油','晚安星空','夏日田园','小恐龙','圣诞雪花','海底世界'];
  const ribbons=['#e58490','#877bc6','#f2bb45','#60ae87','#c95445','#529fca'];
  const rituals=[['一起洗澡','打好泡泡','冲净吹干','bath'],['接力抛球','抛出绒球','呼唤它接球','play'],['烤小饼干','揉好面团','送进烤箱','feed'],['沙发电影夜','抱来毯子','一起窝进沙发','snuggle'],['家庭合照','摆好相机','按下快门','pet']];
  const skills=[['抛接飞盘','飞盘高手',1,'fetch'],['逗猫棒','追逐',2,'play'],['洗香香','甩水',3,'bath'],['梳毛护理','翻肚皮',4,'brush'],['寻找零食','寻宝',5,'feed'],['障碍训练','跳跃',1,'fetch'],['指令训练','握手',4,'pet'],['宠物厨房','等饭',0,'feed'],['拔河赛','衔绳',2,'play'],['捉迷藏','探头',0,'snuggle']];
  const friends=['初识','熟悉','玩伴','好朋友','最佳搭档'];
  const meetings=[['叼来半卷纸巾','一起收拾','叠个纸球'],['沙发下面亮晶晶的','伸爪子掏','叫它带路'],['阳台飞来一只蝴蝶','陪它看一会','追到窗边'],['偷偷藏起了袜子','用玩具换','跟着去找'],['在玄关等你回家','摸摸小脑袋','给个大拥抱'],['带回来一朵小花','夹进相册','别在耳边'],['在纸箱里睡着了','盖条毯子','轻轻挠下巴'],['发现了一颗幸运星','收进背包','许一个愿']];
  const valid=(n,a)=>Number.isInteger(n)&&n>=0&&n<a.length;
  const index=(a,b)=>Math.min(a,b)+'-'+Math.max(a,b);
  const age=(pet,now)=>Math.max(1,Math.floor((now-pet.born)/day)+1);
  const stage=(pet,now)=>limits.filter(a=>age(pet,now)>=a).length-1;
  const love=(c,i,j)=>c.links[index(i,j)]||0;
  const rank=n=>[0,2,5,10,18].filter(t=>n>=t).length-1;
  const portions=(pet,now)=>pet.feeder?Math.min(3,Math.max(0,Math.floor((now-pet.feeder)/day))):0;
  const applied=(pet,now)=>portions(pet,now)-portions(pet,pet.at);
  function traits(pet,id){
    const seed=Math.abs(Math.floor(pet.born/11)+id*19),a=seed%8,b=(a+1+Math.floor(seed/8)%7)%8;
    const order=pet.habits.map((n,i)=>[n,i]).filter(([,i])=>i!==a&&i!==b).sort((u,v)=>v[0]-u[0]);
    const t=order[0][0]?order[0][1]:order[seed%order.length][1];return [a,b,t];
  }
  function init(c){
    c.links??={};c.cards??=[];c.post??=[];c.decor??={};c.styles??=[];c.serial??=0;
    c.pets.forEach((pet,id)=>{
      if(!pet)return;
      pet.bonds??=pet.counts.map(n=>Math.min(60,n*2));pet.habits??=nature.map(()=>0);pet.talents??=talents.map(()=>0);
      pet.skills??=skills.map(()=>0);pet.destinations??=[];pet.careLog??=[];
      pet.recorded??=0;pet.journeys??=0;
    });return c;
  }
  function page(c,id,p,text,kind='成长',data={}){
    const item={serial:++c.serial,id,p,at:Date.now(),text,kind,...data};
    if(item.family||item.ids||item.dest!=null){
      item.styles=(item.ids||[id]).map(i=>c.pets[i].style??-1);
      item.names=(item.ids||[id]).map(i=>c.pets[i].name);
    }
    c.cards.unshift(item);if(c.cards.length>180)c.cards.splice(c.cards.map(m=>!m.pinned).lastIndexOf(true),1);
    return item;
  }
  function learn(pet,k,n=1){pet.talents[k]=clamp(pet.talents[k]+n);}
  function bond(pet,p,n=2){pet.bonds[p]=clamp(pet.bonds[p]+n);}
  function logCare(pet,p,text,now){
    pet.careLog.unshift({p,at:now,text});if(pet.careLog.length>40)pet.careLog.length=40;
  }
  function grow(c,pet,id,p,now){
    const n=stage(pet,now);
    if(n>pet.recorded){pet.recorded=n;page(c,id,p,`长到${ages[n]}，到家第 ${age(pet,now)} 天`);}
    if(age(pet,now)>=100&&!pet.hundred){pet.hundred=true;page(c,id,p,'到家一百天 · 我们的全家福','合照',{family:true});}
  }
  function care(c,id,p,act,now,first,event){
    const pet=c.pets[id];grow(c,pet,id,p,now);
    if(first){
      bond(pet,p,act===Companions.breeds[id][3]?4:2);
      const [trait,skill]=({feed:[2,1],play:[5,2],brush:[4,0],nap:[6,1],fetch:[3,5],snuggle:[0,3],pet:[0,4]})[act];
      pet.habits[trait]++;learn(pet,skill);logCare(pet,p,Companions.moves[act][0],now);
    }
    if(first&&stage(pet,now)>=1)bond(pet,p,1);
    if(first&&pet.talents[4]>=20)pet.values[1]=clamp(pet.values[1]+5);
    const boost={nap:[1,3,18],play:[2,1,12],brush:[3,2,15]}[act];
    if(boost&&c.decor[boost[0]]!=null)pet.values[boost[1]]=clamp(pet.values[boost[1]]+boost[2]);
    if(event.bonus!=null){pet.together=(pet.together||0)+1;learn(pet,3,2);if(pet.together===1)page(c,id,p,'第一次被你们一起照顾','合照',{family:true});}
    if(event.level)page(c,id,p,'亲密升级 · '+Companions.levels[event.level-1]);
  }
  function encounter(pet,id,now){
    const date=Living.day(now),slot=Math.floor((now+28800000)/(8*3600000));
    if(pet.seen===slot||pet.trip)return null;
    const seed=Math.abs(Math.imul((pet.born|0)+id*337+slot,2654435761)>>>0);
    return {slot,date,k:seed%100<5+Math.floor(pet.talents[5]/10)?7:seed%7};
  }
  function friend(c,id,j,amount){
    const key=index(id,j);c.links[key]=Math.min(100,love(c,id,j)+amount);
    for(const k of [id,j])learn(c.pets[k],3,amount);
  }
  function scenic(c,id,p,now){
    const pet=c.pets[id],trip=pet.trip;if(!trip)return '';
    return now>=trip.end?'到家啦':places[trip.dest][0]+' · 旅行中';
  }
  function diary(pet,now,names){
    const date=Living.day(now),entries=pet.careLog.filter(x=>Living.day(x.at)===date).reverse();
    if(!entries.length)return '';
    return `我是${pet.name}。`+entries.slice(-6).map(x=>`${names[x.p]}陪我${x.text}`).join('，')+'。'+(new Set(entries.map(e=>e.p)).size>1?'今天，你们俩都在我的小爪印里。':'今天的这一刻，我要好好藏起来。');
  }
  function drill(pet,k,now){
    const d=Math.floor((now+28800000)/day),size=[3,6,3,4,6,4,4,6,2,5][k];
    const count=[3,5,3,4,3,5,4,3,8,3][k]+(pet.skills[k]>=3?1:0);
    return Array.from({length:count},(_,i)=>{
      if(k===2||k===3||k===8)return i%size;
      const n=Math.imul((pet.born|0)+d+17*k+43*i,0x9e3779b1)>>>0;return (n>>>12)%size;
    });
  }
  const actions=['letter','openLetter','invitePet','joinPet','cancelPet','train','perform','explore','detour','collect','pairPets','discover','decorate','refill','surprise','wear','photo','pin','saveDay'];
  function action(s,p,v,check,pick,record){
    const [op,id,a,b,d]=v,c=Companions.get(s),pet=c.pets[id],now=Date.now(),date=Living.day(now),other=1-p;
    const finish=(text,animation='pet')=>{record(c,{id,p,op,text,animation,...(op==='perform'?{trick:a}:{})});};
    const money=n=>{check(s.stars>=n,'星星不够啦，先去游乐场玩一局。');s.stars-=n;};
    const home=()=>check(!pet.trip,'它在外面旅行，先等它回家吧。');
    const care=(text,anim)=>{grow(c,pet,id,p,now);logCare(pet,p,text,now);finish(text,anim);};
    const recover=(target,i,n)=>{target.values=Companions.stats(target,now);target.values[i]=clamp(target.values[i]+n);target.at=now;};
    if(op==='decorate'){
      check(valid(a,gear)&&valid(b,Living.places));if(c.decor[a]==null)money(gear[a][2]);
      c.decor[a]=b;return finish(`把${gear[a][0]}放在${Living.places[b]}`);
    }
    if(op==='surprise'){
      const remaining=themes.map((_,i)=>i).filter(i=>!c.styles.includes(i));check(remaining.length,'已收齐所有系列。');
      money(5);const style=pick(remaining);c.styles.push(style);pet.style=style;
      page(c,id,p,`拆到${themes[style]}小方巾`,'收藏',{style});return finish(`拆到${themes[style]}小方巾！`,'snuggle');
    }
    if(op==='wear'){check(a===-1||c.styles.includes(a));pet.style=a;return finish(a===-1?'收好小方巾':'戴上'+themes[a]+'小方巾');}
    if(op==='pin'){
      const card=c.cards.find(x=>x.serial===a&&x.id===id);check(card);
      check(card.pinned||c.cards.filter(m=>m.pinned).length<100,'图谱已连了 100 张，先摘下一张吧。');card.pinned=!card.pinned;return finish(card.pinned?'已连到聊天记忆图谱':'已从图谱摘下，相册里仍保留');
    }
    if(op==='saveDay'){
      check(pet.diaryDay!==date&&!c.cards.some(x=>x.id===id&&x.kind==='日记'&&Living.day(x.at)===date),'今天的日记已经写好啦。');
      const text=diary(pet,now,['小猫主人','小狗主人']);check(text,'先陪它玩一会儿吧。');
      pet.diaryDay=date;page(c,id,p,text,'日记');return finish('本地日记收好啦');
    }
    if(op==='openLetter'){
      const letter=c.post.find(x=>x.serial===a&&x.from===other&&x.id===id);check(letter&&!letter.open,'这封信已经拆过啦。');
      letter.open=now;if(letter.gift!=null){c.bag[letter.gift]++;recover(pet,1,8);}
      page(c,id,p,'替你们送达一封悄悄话','信使');return care('拆开爪印信封','snuggle');
    }
    if(op==='detour'||op==='collect'){
      const trip=pet.trip;check(trip&&trip.serial===a,'行程已经更新。');
      const ids=trip.ids;
      if(op==='detour'){
        check((b===0||b===1)&&trip.choice==null&&now<trip.end);ids.forEach(i=>c.pets[i].trip.choice=b);
        return finish(stops[trip.stop][1+b]);
      }
      check(now>=trip.end,'还在路上，等它到家再拆行李吧。');
      const [name,,souvenir,story]=places[trip.dest],choice=trip.choice??0,bonus=pick([0,1,2,3,4]);
      const lucky=pick(Array.from({length:100},(_,i)=>i))<10+(stage(pet,now)>=3?5:0)+Math.floor(pet.talents[5]/4)+Math.floor(pet.talents[choice?2:0]/8)+choice*10;
      const repeat=trip.dest===0&&ids.some(i=>c.pets[i].gardenDay===date);
      const count=Number(!repeat)+Number(trip.snack)+Number(lucky&&!repeat);c.bag[bonus]+=count;
      for(const i of ids){
        const mate=c.pets[i];delete mate.trip;mate.journeys++;
        if(!mate.destinations.includes(trip.dest))mate.destinations.push(trip.dest);
        if(trip.dest===0)mate.gardenDay=date;
        if(!repeat){learn(mate,choice?2:0,2);learn(mate,5);mate.habits[7]++;recover(mate,1,25);bond(mate,p);}
        mate.stay={point:[3,35+i*10,78],until:now+35000};logCare(mate,p,'从'+name+'回家',now);
      }
      if(ids.length===2&&!repeat)friend(c,...ids,ids.some(i=>stage(c.pets[i],now)===4)?3:2);
      page(c,ids[0],p,`${story}。${stops[trip.stop][0]}，${stops[trip.stop][choice+1]}。带回了${souvenir}。`,'旅行',{dest:trip.dest,ids,rare:lucky&&!repeat});
      return finish(!count?'今日短途奖励已领，明信片已收藏':`${souvenir}已收藏 · ${Companions.goods[bonus][0]} ×${count}${lucky?' · 幸运加倍':''}`,'play');
    }
    home();
    if(op==='letter'){
      check(typeof a==='string'&&a.length<=180&&(a.trim()||d)&&!/[\u0000-\u0008<>]/.test(a),'写一句不超过 180 字的悄悄话吧。');
      check(!c.post.some(x=>x.from===p&&!x.open),'上一封信还在路上。');
      check(d==null||typeof d==='string'&&(/^(photo|audio):\d+$/.test(d)||/^data:(image\/jpeg|audio\/(webm|mp4));base64,/.test(d)));
      if(b!=null){check(valid(b,Companions.goods)&&c.bag[b]>0,'这件礼物用完啦。');c.bag[b]--;}
      c.post.unshift({serial:++c.serial,id,from:p,text:a.trim(),gift:b,media:d,at:now});
      if(c.post.length>16)c.post.splice(c.post.map(x=>!!x.open).lastIndexOf(true),1);
      if(Companions.leader(c,id)===p)c.walk[p]=false;delete pet.stay;
      return care('送出一封爪印信','play');
    }
    if(op==='invitePet'){
      check(valid(a,rituals)&&(!pet.ritual||pet.ritual.day!==date)&&pet.duoDay!==date,'今天已经约过啦。');
      pet.ritual={day:date,from:p,k:a};return care(rituals[a][1]+'，等另一位接力',rituals[a][3]);
    }
    if(op==='cancelPet'){check(pet.ritual?.from===p);delete pet.ritual;return finish('收起邀请');}
    if(op==='joinPet'){
      const invite=pet.ritual;check(invite?.from===other&&invite.day===date&&invite.k===a,'接力已更新。');
      delete pet.ritual;pet.duoDay=date;pet.duos=(pet.duos||0)+1;
      const [title,,end,anim]=rituals[a];bond(pet,0);bond(pet,1);learn(pet,4,3);recover(pet,[2,1,0,3,1][a],40);
      const item=[2,1,0,3,4][a];c.bag[item]++;Living.progress(s,1);
      page(c,id,p,`一起完成「${title}」`,'合照',{family:true,ritual:a});return care(`${end} · ${Companions.goods[item][0]} +1`,anim);
    }
    if(op==='train'){
      check(valid(a,skills)&&Array.isArray(b)&&JSON.stringify(b)===JSON.stringify(drill(pet,a,now)),'训练目标变啦，再试一次。');
      if(pet.practice?.day!==date)pet.practice={day:date,done:[]};
      const [name,trick,k,anim]=skills[a];if(pet.practice.done.includes(a))return finish('复习完成 · '+trick,anim);
      pet.practice.done.push(a);pet.skills[a]++;learn(pet,k,2);bond(pet,p,1);pet.habits[[5,3,4,0,2,5,0,2,3,7][a]]++;
      if(stage(pet,now)>=2)bond(pet,p,1);
      if(pet.skills[a]===1)page(c,id,p,'第一次学会'+trick,'训练',{skill:a});
      return care(`${name} · ${trick}熟练度 ${pet.skills[a]}，${talents[k]} +2`,anim);
    }
    if(op==='perform'){check(valid(a,skills)&&pet.skills[a]>0);return finish('表演 · '+skills[a][1],skills[a][3]);}
    if(op==='explore'){
      check(valid(a,places)&&typeof d==='boolean');const ids=[id];
      if(b!=null){check(valid(b,c.pets)&&b!==id&&c.pets[b]&&love(c,id,b)>=2,'先一起玩到「熟悉」才能结伴。');ids.push(b);}
      for(const i of ids){const mate=c.pets[i];check(!mate.trip&&!c.post.some(x=>x.id===i&&!x.open)&&mate.ritual?.day!==date,'有旅程、信件或接力还没完成。');}
      if(d){check(c.bag[0]>0,'需要一份鲜肉罐头。');c.bag[0]--;}
      const speed=(1-stage(pet,now)*.02)*(c.decor[4]!=null ? .8 : 1)*(1-Math.min(.15,pet.talents[1]/600));
      const trip={serial:++c.serial,ids,dest:a,start:now,end:now+Math.round(places[a][1]*60000*speed),stop:pick([0,1,2,3]),snack:d};
      for(const i of ids){const mate=c.pets[i],owner=Companions.leader(c,i);if(owner>=0)c.walk[owner]=false;delete mate.stay;mate.trip=trip;}
      return care('出发 · '+places[a][0],'play');
    }
    if(op==='pairPets'){
      check(valid(a,c.pets)&&a!==id&&c.pets[a]&&!c.pets[a].trip&&[0,1,2].includes(b));
      const key=index(id,a);c.social??={};if(c.social[key]?.day!==date)c.social[key]={day:date,done:[]};
      const rounds=c.social[key].done;check(!rounds.includes(b),'今天已经一起玩过这个啦。');rounds.push(b);
      const before=rank(love(c,id,a)),text=['追绒球','互相理毛','挤在一起打盹'][b];friend(c,id,a,1);
      c.playdate={ids:[id,a],at:now,k:b};for(const i of [id,a]){recover(c.pets[i],1,12);delete c.pets[i].stay;const owner=Companions.leader(c,i);if(owner>=0)c.walk[owner]=false;}
      if(before!==rank(love(c,id,a)))page(c,id,p,'成为了'+friends[before+1],'伙伴',{ids:[id,a]});
      return care('和'+c.pets[a].name+'一起'+text,['play','brush','nap'][b]);
    }
    if(op==='discover'){
      const event=encounter(pet,id,now);check(event&&event.slot===a&&[0,1].includes(b),'这个小插曲已经结束啦。');
      pet.seen=a;const [title,left,right]=meetings[event.k],item=event.k===7?4:pick([0,1,2,3]);
      c.bag[item]++;learn(pet,b?2:5);recover(pet,1,10);page(c,id,p,title+' · '+[left,right][b],'奇遇');
      return care(`${[left,right][b]} · ${Companions.goods[item][0]} +1`,b?'play':'snuggle');
    }
    if(op==='refill'){
      check(c.decor[0]!=null&&(!pet.feeder||portions(pet,now)===3)&&c.bag[0]>0,'需要喂食器和一份罐头，吃完再补充。');
      recover(pet,0,0);c.bag[0]--;pet.feeder=now;return finish('装好三天口粮，明天开始自动吃饭','feed');
    }
    if(op==='photo'){
      check(c.decor[5]!=null&&pet.photoDay!==date,'每天每只可以拍一张合照。');pet.photoDay=date;
      page(c,id,p,'今天的全家福','合照',{family:true,ids:c.pets.flatMap((x,i)=>x&&!x.trip?[i]:[])});return care('拍了一张全家福','snuggle');
    }
    check(false);
  }
  return {init,actions,action,age,stage,ages,limits,traits,nature,talents,places,stops,gear,themes,ribbons,rituals,skills,drill,love,rank,friends,meetings,encounter,portions,applied,scenic,care,page,diary,index};
})();
