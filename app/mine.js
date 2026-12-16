// Shared by the phone and QuickJS. A cast supplies an angle and a tool, never a target.
const Mine=(()=>{
  'use strict';
  const ores=[
    ['金粒',80,16,'轻巧好拉'],['巨金',200,26,'重物，卷扬机加分'],['顽石',10,23,'挡路，穿岩钩可穿过'],
    ['蓝钻',260,14,'小而珍贵'],['心晶',130,18,'搭档下一钩得分翻倍，竞赛时给自己'],
    ['星袋',60,20,'随机额外获得分数、矿币或磁铁'],['宝箱',420,25,'先捞钥匙，否则弹开'],
    ['钥匙',100,19,'解锁本层宝箱，两人共用'],['紫晶',150,21,'收集越多越值钱，每颗递增 40'],
    ['星灵',90,18,'额外出钩一次']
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
    ['加班券',9,8,1,'下一层多出一钩']];
  const limit=72,origin=[200,80];
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const heavy=k=>[1,2,6].includes(k);
  const rand=n=>Math.floor(Math.random()*n);
  function shuffle(a){
    for(let i=a.length-1;i>0;i--){const j=rand(i+1);[a[i],a[j]]=[a[j],a[i]];}
    return a;
  }
  function field(level){
    // Staggered rows leave clearance even for two adjacent giant nuggets.
    const slots=[];
    for(let y=0;y<5;y++)for(let x=0;x<6-y%2;x++){
      slots.push({x:44+62*x+31*(y%2)+rand(9)-4,y:164+70*y+rand(17)-8});
    }
    const key=slots.splice(rand(2)?5:0,1)[0],chest=slots.splice(slots.length-4+rand(3),1)[0];
    const featured=layers[level-1][2];
    const kinds=[0,0,0,0,1,1,1,2,2,3,3,4,5,5,8,8,9];
    kinds.push(featured);
    for(let i=2;i<=level;i+=2)kinds.push(2);
    shuffle(slots);
    return [7,6,...kinds].map((k,id)=>({id,k,...(id===0?key:id===1?chest:slots.pop())}));
  }
  function descend(g){
    g.round++;g.phase='dig';g.turn=(g.first+g.round-1)%2;
    g.rocks=field(g.round);g.left=g.gear.map(b=>5+b[4]);
    for(const bag of g.gear)bag[4]=0;
    g.step=0;g.key=false;g.double=[false,false];g.chain=[0,0];g.crystals=[0,0];g.gain=[0,0];g.last=null;
  }
  function trace(rocks,angle,tool){
    const a=angle*Math.PI/180,dx=Math.sin(a),dy=Math.cos(a);
    const [ox,oy]=origin;
    let length=Math.min((ox-8)/Math.abs(dx),(492-oy)/dy),hit=null;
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
    const total=g.gain[0]+g.gain[1],goal=layers[g.round-1][1];
    g.log.push({gain:g.gain,total,goal});
    const failed=!g.race && total<goal;
    if(failed || g.round===g.depth){
      const [a,b]=g.score;
      const winner=g.race?(a===b?'tie':a>b?0:1):failed?'miss':'team';
      const why=g.race?`${g.depth} 层淘金赛 · ${a} : ${b}`:failed?`第 ${g.round} 层还差 ${goal-total} 分 · 共采得 ${a+b} 分`:`携手挖通 ${g.depth} 层 · 共 ${a+b} 分`;
      g.result={winner,why};g.phase='done';return;
    }
    g.phase='camp';g.turn=(g.first+g.round)%2;g.readyCamp=[false,false];
    for(const p of [0,1])g.coins[p]+=2;
  }
  function camp(g,p,v,check){
    if(v==='ready'){
      g.readyCamp[p]=true;
      if(g.readyCamp[1-p])descend(g);else g.turn=1-p;
      return;
    }
    check(Number.isInteger(v)&&v>=0&&v<shop.length);
    const [,,price,max]=shop[v];
    check(g.gear[p][v]<max && g.coins[p]>=price,'库存已满或矿币不足。');
    g.coins[p]-=price;g.gear[p][v]++;
  }
  function cast(g,p,angle,tool){
    const {hit,x,y,length}=trace(g.rocks,angle,tool),bag=g.gear[p];
    if(tool!==-1)bag[tool]--;
    g.left[p]--;
    const locked=hit?.k===6&&!g.key;
    const taken=hit&&!locked?[hit]:[],events=[];
    if(taken.length && tool===0){
      const near=g.rocks.filter(r=>r!==hit && r.k!==2 && (r.k!==6||g.key||hit.k===7) && dist(r,hit)<=105);
      near.sort((a,b)=>dist(a,hit)-dist(b,hit));
      if(near.length)taken.push(near[0]);
    }
    let points=0,coins=0;
    const twice=g.double[p];g.double[p]=false;
    const [,,featured,extra]=layers[g.round-1];
    for(const r of taken){
      const k=r.k;
      points+=ores[k][1]+(heavy(k)?bag[2]*80:0)+(k===featured?extra:0);
      if(k!==2)coins++;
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
    if(taken.some(r=>r.k!==2))g.chain[p]++;else g.chain[p]=0;
    const bonus=Math.min(3,Math.max(0,g.chain[p]-1))*(g.round===8?40:20);
    if(bonus){points+=bonus;events.push(`连击 +${bonus}`);}
    if(twice && points){points*=g.round===6?3:2;events.push(g.round===6?'三倍':'双倍');}
    if(taken.some(r=>r.k===4)){
      const to=g.race?p:1-p;
      if(g.left[to]){g.double[to]=true;events.push((g.race?'下钩':'搭档')+(g.round===6?'三倍':'双倍'));}
      else{points+=100;events.push('余晖 +100');}
    }
    g.rocks=g.rocks.filter(r=>!taken.includes(r));g.gain[p]+=points;g.score[p]+=points;g.coins[p]+=coins;
    g.step++;
    const changed=[];
    if(g.step===4 && [3,5].includes(g.round)){
      const kind=g.round===3?1:3;
      for(const rock of shuffle(g.rocks.filter(r=>r.k===2)).slice(0,2)){
        changed.push(rock.id);rock.k=kind;
      }
      if(changed.length)events.push('顽石变'+ores[kind][0]);
    }
    g.last={changed,id:++g.casts,p,angle,tool,x,y,length,taken,locked,points,coins,events,heavy:taken.some(r=>heavy(r.k)),motor:bag[2]};
    if(!g.rocks.length || !g.left.some(Boolean))closeLayer(g);
    else if(g.left[1-p])g.turn=1-p;
  }
  function game(check){return {
    init(g){
      g.depth=g.mode%100;g.race=g.mode>100;g.round=0;g.casts=0;g.log=[];g.coins=[2,2];
      g.gear=[[1,1,0,0,0],[1,1,0,0,0]];descend(g);
    },
    move(g,p,v){
      if(g.phase==='camp')return camp(g,p,v,check);
      check(g.phase==='dig' && g.left[p]>0 && Array.isArray(v) && v.length===2);
      const [angle,tool]=v;
      check(Number.isInteger(angle) && Math.abs(angle)<=limit && [-1,0,1].includes(tool));
      check(tool===-1||g.gear[p][tool]>0,'这件道具已用完。');
      cast(g,p,angle,tool);
    }
  };}
  return {game,ores,layers,traits,shop,trace,timing,limit,origin};
})();
