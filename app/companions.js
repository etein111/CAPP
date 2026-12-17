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
  function get(s){return s.companions??={pets:breeds.map(()=>null),follow:[null,null],bag:[2,2,2,2,1],log:[]};}
  function stats(pet,now){
    const hours=Math.max(0,now-pet.at)/3600000;
    return pet.values.map((v,i)=>clamp(v-hours*[2,1.6,1,1.2][i]));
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
    c.bag[item]++;record(c,{source,item});return item;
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
        if(Number.isInteger(v[3])&&v[3]>=0&&v[3]<5)pet.arrival=v[3];
        if(!c.walk?.[p])c.follow[p]=id;
      }else{check(pet);pet.name=arg.trim();}
      record(c,{p,id,op});return;
    }
    check(pet,'先给它取名，接它回家吧。');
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
    record(c,event);
  }
  return {breeds,levels,steps,level,goods,needs,moves,get,stats,wander,leader,today,drop,action};
})();
