// Shared by the phone and QuickJS. A cast supplies an angle and a tool, never a target.
const Mine=(()=>{
  'use strict';
  const ores=[
    ['金粒',80,16,'轻巧好拉'],['巨金',200,26,'重物，卷扬机加分'],['顽石',10,23,'挡路，穿岩钩可穿过'],
    ['蓝钻',260,14,'小而珍贵'],['心晶',130,18,'搭档下一钩得分翻倍，竞赛时给自己'],
    ['星袋',60,20,'随机额外获得分数、矿币或磁铁'],['宝箱',420,25,'捞钥匙或用开锁器'],
    ['钥匙',100,19,'解锁本层宝箱，两人共用'],['紫晶',150,21,'收集越多越值钱，每颗递增 40'],
    ['星灵',90,18,'额外出钩一次'],
    ['鼹鼠',130,18,'额外获得 2 矿币'],['金翼虫',175,15,'送一件磁力钩，满仓改送 2 币'],
    ['小丑鱼',140,17,'连续抓鱼 +120'],['河豚',180,19,'连续抓鱼 +120'],['蓝鳍鱼',220,16,'连续抓鱼 +120'],
    ['蜜桃星',145,17,'中央星轨 +150'],['星环星',220,19,'中央星轨 +150'],['薄荷星',175,16,'中央星轨 +150'],
    ['闪电汽水',40,19,'加速回收，也可以解冻'],['冰雪汽水',40,19,'冻结对方回收 1.8 秒'],
    ['萤火虫',135,15,'集齐三种伙伴 +360'],['松鼠',190,18,'集齐三种伙伴 +360'],['白兔',165,17,'集齐三种伙伴 +360'],
    ['草莓糖',135,16,'换口味可叠加分数'],['薄荷卷',165,18,'换口味可叠加分数'],['焦糖圈',195,19,'换口味可叠加分数']
  ];
  const layers=[
    ['风车谷',900,0,50],['紫晶廊',1150,8,80],['蜜糖河',1300,1,90],['星愿井',1450,9,160],
    ['蓝冰窟',1600,3,120],['蔷薇岩',1750,4,150],['秘宝湾',1900,6,260],['月光深渊',2100,8,130]
  ];
  const traits=['金粒闪光，优先捞取','紫晶共鸣 · 每颗让下颗再涨 80 分','点石成金 · 第 4 钩后两块顽石变巨金',
    '星灵结伴 · 两只星灵都能补一钩','冰封蓝钻 · 第 4 钩后两块顽石变蓝钻','心有灵犀 · 心晶下钩三倍',
    '秘宝双生 · 一把钥匙开两箱','月光连击 · 连击奖金翻倍'];
  // [title, sprite, price, max stock/level, effect]
  const shop=[['磁力钩',11,4,3,'多吸一件近邻珍宝'],['穿岩钩',10,3,3,'穿过沿途所有顽石'],
    ['卷扬机',12,6,2,'每级巨金、顽石、宝箱 +80 分，回收加速'],['瞄准镜',14,7,1,'持续显示整条路径与落点'],
    ['加班券',9,8,1,'本层立即多 1 钩，每层限一次'],
    ['点金钩',1,3,2,'击中顽石就变成巨金，享受重物加成'],
    ['开锁器',7,4,1,'撞上锁箱时自动开锁，直接带回宝箱'],
    ['弹力绳','rope',2,2,'空钩或撞锁自动补回一钩，保留连击与倍率'],
    ['宝石图鉴',3,6,1,'本局蓝钻、心晶、紫晶每件多 70 分']];
  const hooks=[0,1,5];
  // Two different finds per layer. Team members can each supply one.
  const orders=layers.map((layer,i)=>[layer[2],[1,3,5,0,8,1,7,4][i]]);
  function stock(g,p,id){
    if(id===4 && g.phase==='dig')return Number(!!g.extended?.[p]);
    return g.gear[p][id]??0;
  }
  const limit=72,origin=[200,80];
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const heavy=k=>[1,2,6].includes(k);
  const rand=n=>Math.floor(Math.random()*n);
  function shuffle(a){
    for(let i=a.length-1;i>0;i--){const j=rand(i+1);[a[i],a[j]]=[a[j],a[i]];}
    return a;
  }
  const worlds=[
    {id:'valley',name:'风车矿谷',targets:[10,11],hint:'抓鼹鼠赚矿币，金翼虫送你一件磁力钩。'},
    {id:'sea',name:'珊瑚浅海',targets:[12,13,14],hint:'同一人连钓两条鱼，第二条起每条多 120 分。'},
    {id:'space',name:'星环航道',targets:[15,16,17],hint:'趁星球经过中央星轨时捕获，额外得 150 分。'},
    {id:'forest',name:'萤火森林',targets:[20,21,22],hint:'各自集齐萤火虫、松鼠、白兔，奖励 360 分，可重复收集。'},
    {id:'candy',name:'糖果云城',targets:[23,24,25],hint:'每换一种甜点，额外加分从 70 涨到 210，重复口味重置。'}
  ];
  const variants={sea:['珍珠','巨贝','海胆',,,'漂流瓶',,,'珊瑚'],space:['星屑','金月','陨石',,,'飞碟',,,'卫星'],
    forest:['橡果','蜜罐','树桩',,,'蘑菇',,,'四叶草'],candy:['软糖','布丁','饼干',,,'甜筒',,,'棒棒糖']};
  const label=(g,k)=>variants[g.world&&world(g).id]?.[k]||ores[k][0];
  const describe=(g,text)=>text.replace(/金粒|巨金|顽石|星袋|紫晶/g,word=>label(g,ores.findIndex(([name])=>name===word)));
  function targets(g){
    const order=orders[g.round-1];
    if(!g.world||world(g).id==='valley')return order;
    return [order[0],world(g).targets[Math.floor((g.round-1)/worlds.length)]];
  }
  const names=[['风车矿谷','紫晶矿井','落日金窟'],['珊瑚浅海','夜光水湾','深海秘境'],['星环航道','极光星河'],['萤火森林','月夜树屋'],['糖果云城','晚霞糖岛']];
  const world=(g,round=g.round)=>worlds[(Math.max(0,worlds.findIndex(w=>w.id===g.world))+round-1)%worlds.length];
  const title=(g,round=g.round)=>g.world?names[worlds.indexOf(world(g,round))][Math.floor((round-1)/worlds.length)]:layers[round-1][0];
  const goal=(g)=>g.world?[1500,1750,2000,2250,2450,2650,2900,3200][g.round-1]:layers[g.round-1][1];
  const inGate=r=>Math.abs(r.x-200)<=42;
  // The paired server and both renderers use one clock. Pause it during the
  // confirmed cast so a moving catch stays exactly where it was when tapped.
  function elapsed(g,now){return (g.motionAt||0)+Math.max(0,now-(g.resumeAt||0));}
  function swing(g,t){return Math.round(limit*Math.sin(t/(760-22*g.round)));}
  function position(r,t){
    if(!r.fly)return r;
    const {speed,phase,rx,ry,orbit}=r.fly,a=phase+t*speed;
    return {...r,x:r.x+rx*Math.sin(a),y:r.y+ry*(orbit?Math.cos(a):Math.cos(a)*.92+Math.sin(3*a)*.12),left:Math.cos(a)*speed<0};
  }
  function field(g){
    const level=g.round,zone=world(g),orbit=zone.id==='space';
    // Two open channels between the fixed seams. Keep even the widest
    // roaming targets clear of the key, the chest and the controls.
    const slots=[];
    for(const y of [147,257,327,438])for(let x=0;x<6;x++){
      slots.push({x:43+62*x+rand(9)-4,y:y+rand(7)-3});
    }
    const key=slots.splice(rand(2)?5:0,1)[0],chest=slots.splice(slots.length-4+rand(3),1)[0];
    const kinds=[0,0,0,1,1,1,2,2,3,3,4,5,5,8,8,9,layers[level-1][2]];
    for(let i=2;i<=level;i+=2)kinds.push(2);
    shuffle(slots);
    const rocks=[7,6,...kinds].map((k,id)=>({id,k,...(id===0?key:id===1?chest:slots.pop())}));
    const count=zone.id==='valley'?2:3;
    for(let lane=0;lane<2;lane++){
      const phase=Math.random()*Math.PI*2,dir=lane?-1:1;
      for(let i=0;i<count;i++){
        const k=zone.targets[(i+lane)%zone.targets.length];
        const fly={speed:dir*(.00062+level*.000036+lane*.00012),phase:phase+i*2*Math.PI/count,
          rx:orbit?146:150,ry:orbit?21:18,orbit};
        rocks.push({id:rocks.length,k,x:200,y:lane?382:202,fly});
      }
    }
    return rocks;
  }
  function descend(g){
    g.round++;g.phase='dig';g.turn=(g.first+g.round-1)%2;
    g.world??='valley';g.motionAt=0;g.resumeAt=Date.now();g.fishing=[0,0];g.friends=[0,0];g.sweets=[0,0];g.flavor=[null,null];
    g.rocks=field(g);g.left=g.gear.map(b=>10+b[4]);
    g.extended=g.gear.map(b=>!!b[4]);g.orders=[0,0];
    for(const bag of g.gear)bag[4]=0;
    g.step=0;g.key=false;g.double=[false,false];g.chain=[0,0];g.crystals=[0,0];g.gain=[0,0];g.last=null;
  }
  function trace(rocks,angle,tool,from=origin){
    const a=angle*Math.PI/180,dx=Math.sin(a),dy=Math.cos(a);
    const [ox,oy]=from;
    let length=Math.min((dx>0?392-ox:ox-8)/Math.abs(dx),(492-oy)/dy),hit=null;
    for(const r of rocks){
      if(tool===1 && r.k===2)continue;
      const x=r.x-ox,y=r.y-oy,along=x*dx+y*dy,across=x*dy-y*dx;
      const d=(ores[r.k][2]+3)**2-across**2;
      if(d<0)continue;
      const first=along-Math.sqrt(d);
      if(first>=0 && first<length){length=first;hit=r;}
    }
    return {hit,x:ox+dx*length,y:oy+dy*length,length};
  }
  function timing(last){
    const down=Math.round(210+last.length*.8);
    const up=Math.round((260+last.length*(last.heavy?2.5:1.05))/(1+.24*last.motor));
    return {down,up,total:down+120+up};
  }
  function closeLayer(g){
    const total=g.gain[0]+g.gain[1],target=goal(g);
    g.log.push({gain:g.gain,total,goal:target,title:title(g)});
    const failed=!g.race && total<target;
    if(failed || g.round===g.depth){
      const [a,b]=g.score;
      const winner=g.race?(a===b?'tie':a>b?0:1):failed?'miss':'team';
      const why=g.race?`${g.depth} 层淘金赛 · ${a} : ${b}`:failed?`第 ${g.round} 层还差 ${target-total} 分 · 共采得 ${a+b} 分`:`携手挖通 ${g.depth} 层 · 共 ${a+b} 分`;
      g.result={winner,why};g.phase='done';return;
    }
    g.phase='camp';g.turn=(g.first+g.round)%2;g.readyCamp=[false,false];
    for(const p of [0,1])g.coins[p]+=2;
  }
  function buy(g,p,id,check){
    check(Number.isInteger(id)&&id>=0&&id<shop.length);
    const [,,price,max]=shop[id];
    check(stock(g,p,id)<max && g.coins[p]>=price,'库存已满或矿币不足。');
    g.coins[p]-=price;
    if(id===4 && g.phase==='dig'){
      g.extended??=[false,false];g.extended[p]=true;g.left[p]++;
    }else{
      // Saves from before the field shop only have five slots.
      const bag=g.gear[p];while(bag.length<=id)bag.push(0);
      bag[id]++;
    }
  }
  function deliver(g,p,taken,events){
    g.orders??=[0,0];
    const owner=g.race?p:0,order=targets(g);
    if(g.orders[owner]===3)return;
    for(const rock of taken){
      const slot=order.indexOf(rock.k);
      if(slot!==-1)g.orders[owner]|=1<<slot;
    }
    if(g.orders[owner]===3){
      if(g.race)g.coins[p]+=3;
      else for(const i of [0,1])g.coins[i]+=2;
      events.push(g.race?'委托完成 +3 币':'双人委托完成 · 各 +2 币');
    }
  }
  function worldBonus(g,p,taken,events){
    let points=0;
    const fish=taken.some(r=>r.k>=12&&r.k<=14);
    if(g.fishing){
      g.fishing[p]=fish?g.fishing[p]+1:0;
      if(g.fishing[p]>1){points+=120;events.push('连钓 +120');}
    }
    for(const r of taken){
      const k=r.k;
      if(k>=15&&k<=17&&inGate(r)){points+=150;events.push('星轨捕获 +150');}
      if(k>=20&&k<=22){
        g.friends??=[0,0];g.friends[p]|=1<<(k-20);
        if(g.friends[p]===7){g.friends[p]=0;points+=360;events.push('森林全家福 +360');}
      }
      if(k>=23){
        g.sweets??=[0,0];g.flavor??=[null,null];
        g.sweets[p]=g.flavor[p]&&g.flavor[p]!==k?Math.min(3,g.sweets[p]+1):0;
        g.flavor[p]=k;
        const extra=g.sweets[p]*70;
        if(extra){points+=extra;events.push(`换口味 +${extra}`);}
      }
    }
    return points;
  }
  function cast(g,p,angle,tool,at){
    const tick=elapsed(g,at),rocks=g.rocks.map(r=>position(r,tick));
    const {hit,x,y,length}=trace(rocks,angle,tool),bag=g.gear[p];
    if(tool!==-1)bag[tool]--;
    g.left[p]--;
    const events=[];
    if(hit?.k===6&&!g.key&&bag[6]){
      bag[6]--;g.key=true;events.push('开锁器生效');
    }
    const locked=hit?.k===6&&!g.key;
    const taken=hit&&!locked?[hit]:[];
    if(tool===5&&hit?.k===2){hit.k=1;events.push('点石成金');}
    const rescued=!taken.length&&bag[7]>0;
    if(rescued){bag[7]--;g.left[p]++;events.push('弹力绳 · 返还 1 钩');}
    if(taken.length && tool===0){
      const near=rocks.filter(r=>r!==hit && r.k!==2 && (r.k!==6||g.key||hit.k===7) && dist(r,hit)<=105);
      near.sort((a,b)=>dist(a,hit)-dist(b,hit));
      if(near.length)taken.push(near[0]);
    }
    let points=0,coins=0;
    const twice=g.double[p];if(!rescued)g.double[p]=false;
    const [,,featured,extra]=layers[g.round-1];
    for(const r of taken){
      const k=r.k;
      points+=ores[k][1]+(heavy(k)?bag[2]*80:0)+(k===featured?extra:0);
      if(bag[8]&&[3,4,8].includes(k)){points+=70;events.push('鉴定 +70');}
      if(k!==2)coins++;
      if(k===10){coins+=2;events.push('鼹鼠藏金 +2 币');}
      if(k===11){
        if(bag[0]<shop[0][3]){bag[0]++;events.push('金翼虫 · 磁力钩 +1');}
        else{coins+=2;events.push('金翼虫 +2 币');}
      }
      if(k===7){g.key=true;events.push('宝箱已开锁');}
      if(k===9){g.left[p]++;events.push('多一钩');}
      if(k===8)points+=(g.round===2?80:40)*g.crystals[p]++;
      if(k===5){
        const reward=rand(3);
        if(reward===0){coins+=5;events.push('矿币 +5');}
        else if(reward===1 && bag[0]<shop[0][3]){bag[0]++;events.push('磁力钩 +1');}
        else{points+=240;events.push('幸运 +240');}
      }
    }
    if(!rescued)points+=worldBonus(g,p,taken,events);
    deliver(g,p,taken,events);
    if(taken.some(r=>r.k!==2))g.chain[p]++;else if(!rescued)g.chain[p]=0;
    const bonus=rescued?0:Math.min(3,Math.max(0,g.chain[p]-1))*(g.round===8?40:20);
    if(bonus){points+=bonus;events.push(`连击 +${bonus}`);}
    if(twice && points){points*=g.round===6?3:2;events.push(g.round===6?'三倍':'双倍');}
    if(taken.some(r=>r.k===4)){
      const to=g.race?p:1-p;
      if(g.left[to]){g.double[to]=true;events.push((g.race?'下钩':'搭档')+(g.round===6?'三倍':'双倍'));}
      else{points+=100;events.push('余晖 +100');}
    }
    g.rocks=g.rocks.filter(r=>!taken.some(item=>item.id===r.id));g.gain[p]+=points;g.score[p]+=points;g.coins[p]+=coins;
    g.step++;
    const changed=[];
    if(g.step===4 && [3,5].includes(g.round)){
      const kind=g.round===3?1:3;
      for(const rock of shuffle(g.rocks.filter(r=>r.k===2)).slice(0,2)){
        changed.push(rock.id);rock.k=kind;
      }
      if(changed.length)events.push(label(g,2)+'变'+label(g,kind));
    }
    g.last={changed,id:++g.casts,p,angle,tool,x,y,length,taken,locked,points,coins,events,heavy:taken.some(r=>heavy(r.k)),motor:bag[2]};
    if(g.world){g.motionAt=tick;g.resumeAt=Date.now()+timing(g.last).total;}
    if(!g.rocks.length || !g.left.some(Boolean))closeLayer(g);
    else if(g.left[1-p])g.turn=1-p;
  }
  // The two reels share the server clock, but neither waits for the other.
  const port=p=>[p?270:130,80];
  const speeds=[1.5,6.5,8,1,2,2,7,1,3,1,2.6,1.2,1.4,3.6,2.2,2.7,5,2,1,1,1,3,2.3,1.1,2,3.4];
  const reelTime=(k,length)=>Math.round(k==null?320+length*.7:480+speeds[k]*(150+length));
  const progress=(h,t)=>h.base+(1-h.base)*Math.min(1,Math.max(0,(t-h.resume)/(h.end-h.resume)));
  function sprintInit(g){
    g.round=1;g.turn=null;g.phase='ready';g.ready=[false,false];g.sprint=true;
    g.hooks=[null,null];g.packs=[[1,1],[1,1]];g.seq=[0,0];g.fishing=[0,0];g.friends=[0,0];g.sweets=[0,0];g.flavor=[null,null];
    g.rocks=field(g);
    // Replace keys, extra casts and random bags with two of each power-up.
    let bottle=0;
    for(const r of g.rocks){
      if(r.k===7)r.k=18;
      else if(r.k===9)r.k=19;
      else if(r.k===5)r.k=18+bottle++;
    }
  }
  // Calculate the visible balance without needing polling writes on every landing.
  function balance(g,p,now){
    const h=g.hooks[p],pack=g.packs[p].slice();let score=g.score[p];
    if(h?.rock&&!h.banked&&h.end<=Math.min(now,g.endsAt)){
      score+=h.points;
      if([18,19].includes(h.rock.k))pack[h.rock.k-18]++;
    }
    return {score,pack};
  }
  // The phone can project the trajectory, never the reservation or the award.
  function shot(g,p,angle,at,start){
    const tick=elapsed(g,at);
    const rocks=g.rocks.filter(r=>!r.until||r.until<=at||r.claimed>=at).map(r=>position(r,tick));
    const {hit,x,y,length}=trace(rocks,angle,-1,port(p));
    const lost=hit?.until>start,rock=lost?null:hit;
    const contact=start+Math.round(215+length*.85),resume=contact+90;
    return {angle,length,rock,x,y,lost,start,contact,resume,base:0,end:resume+reelTime(rock?.k,length)};
  }
  function withTool(h,ice,now){
    const remaining=h.end-Math.max(now,h.resume),resume=now+(ice?1800:0);
    return {...h,base:progress(h,now),resume,end:resume+(ice?remaining:Math.ceil(remaining*.35)),
      [ice?'iced':'boosted']:true};
  }
  function sprintMove(g,p,v,check){
    const now=Date.now();
    if(g.phase==='ready'){
      check(v==='ready'&&!g.ready[p]);g.ready[p]=true;
      if(g.ready.every(Boolean)){
        g.phase='rush';g.ready=[false,false];g.resumeAt=now+3000;g.endsAt=g.resumeAt+g.depth*1000;
      }
      return;
    }
    for(const i of [0,1]){
      const h=g.hooks[i];
      if(h&&!h.banked&&h.end<=Math.min(now,g.endsAt)){
        const {score,pack}=balance(g,i,now);g.score[i]=score;g.packs[i]=pack;h.banked=true;
      }
    }
    if(now>=g.endsAt){
      g.phase='done';
      const [a,b]=g.score;
      g.result={winner:a===b?'tie':a>b?0:1,why:`${world(g).name} · ${g.depth} 秒抢挖 · ${a} : ${b}`};
      g.hooks=[null,null];return;
    }
    check(now>=g.resumeAt,'倒数结束再出钩。');
    check(Array.isArray(v)&&v[1]===g.seq[p],'请按最新的钩爪状态操作。');
    const [action,,value,stamp]=v,own=g.hooks[p];
    if(action==='cast'){
      const angle=value;
      check(!own||own.end<=now,'钩爪还在回收。');
      check(Number.isInteger(angle)&&Math.abs(angle)<=limit&&Number.isSafeInteger(stamp)&&stamp>=now-1500&&stamp<=now+200,'请重新瞄准。');
      const hook=shot(g,p,angle,Math.max(g.resumeAt,Math.min(stamp,now)),now);
      const {rock}=hook,k=rock?.k;
      // A target is reserved exactly once; a crossing cast cannot pierce it.
      if(rock){
        const source=g.rocks.find(r=>r.id===rock.id);
        source.claimed=now;source.until=now+(k>=18?14000:9000);
      }
      const events=[],points=(rock?ores[k][1]:0)+worldBonus(g,p,rock?[rock]:[],events);
      g.hooks[p]={...hook,id:++g.casts,points,events};
    }else{
      const ice=action==='ice',i=Number(ice),h=g.hooks[ice?1-p:p];
      check(ice||action==='boost');
      check(h?.rock&&h.id===value&&now>=h.contact&&now<h.end,'这件宝物已经不在回收途中。');
      check(g.packs[p][i]>0,'先抓取场景中的道具。');
      check(ice?!h.iced:!h.boosted,'每钩同一道具只能使用一次。');
      // Keep the in-flight position continuous across both freeze and thaw.
      g.hooks[ice?1-p:p]=withTool(h,ice,now);
      g.packs[p][i]--;
    }
    g.seq[p]++;
  }
  function game(check){return {
    init(g){
      g.depth=g.mode%100;g.race=g.mode>100;g.round=0;g.casts=0;g.log=[];
      if(g.mode>200)return sprintInit(g);
      g.coins=[5,5];
      g.gear=[[1,1,0,0,0],[1,1,0,0,0]];descend(g);
    },
    move(g,p,v){
      if(g.sprint)return sprintMove(g,p,v,check);
      if(g.phase==='camp'){
        if(v!=='ready')return buy(g,p,v,check);
        g.readyCamp[p]=true;
        if(g.readyCamp[1-p])descend(g);else g.turn=1-p;
        return;
      }
      check(g.phase==='dig' && g.left[p]>0 && Array.isArray(v) && (v.length===2||v.length===3));
      if(v.length===2&&v[0]==='buy')return buy(g,p,v[1],check);
      const now=Date.now(),[angle,tool,at=now]=v;
      check(Number.isSafeInteger(at)&&at>=now-5000&&at<=now+500,'画面已过期，请重新瞄准。');
      check(Number.isInteger(angle) && Math.abs(angle)<=limit && (tool===-1||hooks.includes(tool)));
      check(tool===-1||g.gear[p][tool]>0,'这件道具已用完。');
      cast(g,p,angle,tool,at);
    }
  };}
  return {game,port,progress,balance,reelTime,shot,withTool,ores,layers,traits,worlds,world,label,describe,targets,title,goal,inGate,position,elapsed,swing,shop,hooks,orders,stock,trace,timing,limit,origin};
})();
