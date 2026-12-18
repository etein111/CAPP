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
  function change(s,p,v,check){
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
      w.post.unshift({id:++w.serial,from:p,item:gifts[i],at:now});log(`给搭档留了${gifts[i]}`);task(2);return;
    }
    if(op==='receive'){
      const item=w.post.find(g=>g.id===i);check(item&&item.from!==p,'这份礼物已经领过啦。');
      w.post.splice(w.post.indexOf(item),1);Living.progress(s,2);log(`收下了${item.item} · 两人各成长 +2`,2);return;
    }
    check(false);
  }
  return {fresh,change,crops,animals,recipes,food,buildings,fish,gifts,jobs,seasons,season,has,count,outputs,bite,daily};
})();
