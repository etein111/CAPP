// Isolated practice tables. The cat sees the same map and revealed information
// as human players. No deck inspection, simulated dice or API calls for moves.
const CalicoGames=(()=>{
  const check=ok=>{if(!ok)throw Error('这一步已过期，请刷新商街。')};
  function start(role,room,{world,days,level,rev}){
    check(Market.worlds.some(w=>w.id===world)&&Market.startDays.includes(days)&&['easy','smart'].includes(level));
    const players=room==='pair'?[role,role==='cat'?'dog':'cat','bot']:[role,'bot'];
    const g={id:`${room}:${rev}`,kind:'market',world,players,mode:days,difficulty:level,notes:[],turn:0,first:0,waiting:room==='pair'};
    Market.forGame(g).game.init(g);return g;
  }
  const best=(items,score)=>items.map(v=>[v,score(v)]).sort((a,b)=>b[1]-a[1])[0]?.[0];
  function choose(g){
    const board=Market.forGame(g),p=g.turn,i=g.pos[p],cash=g.cash[p],shops=board.open(g,p);
    const smart=g.difficulty==='smart',reserve=smart?180:85;
    const value=j=>j==null?0:board.value(g,j);
    const cluster=t=>shops.reduce((v,s)=>v+(s.d===t.d?48:s.industry===t.industry?15:0),0);
    function route(n){
      const t=board.map[(i+n+40)%40],j=t.i;
      let score=i+n>=40?board.homePay(g,p):0;
      if(t.kind==='shop'){
        if(g.owner[j]===-1)score+=cash>=(g.permit[p]?board.bargain(g,j):board.price(g,j))?70+cluster(t):0;
        else if(g.owner[j]!==p&&!g.lien[j])score-=g.shield[p]?25:board.payable(g,p,j,n);
      }else score+=({gift:95,fair:100+shops.length*15,tax:-80,train:45,card:55,home:0})[t.kind];
      return score;
    }
    switch(g.phase){
      case 'roll':{
        const aid=board.aid(g,p);
        if(aid.length)return ['aid',aid.find(([k])=>k===(g.compass[p]?'permit':'compass'))?.[0]||aid[0][0]];
        if(smart&&!g.shopped&&cash>reserve+320){
          const tool=board.stock(g).find(k=>!g[k][p]&&(k==='compass'||k==='permit'||(k==='express'&&i>24)||(k==='policy'&&shops.length>=3)));
          if(tool)return ['stock',tool];
        }
        const lien=board.owned(g,p).find(t=>g.lien[t.i]&&cash>=board.redeem(t.i)+reserve);
        if(lien)return ['redeem',lien.i];
        if(!g.built||(smart&&g.crane[p]&&!g.extraBuild)){
          const possible=shops.filter(t=>g.level[t.i]<5&&!board.locked(g,t.i)&&cash>=board.upgrade(g,p,t.i)+reserve);
          const target=best(possible,t=>smart?(board.rent(g,t.i,g.level[t.i]+1)-board.rent(g,t.i))/Math.max(1,board.upgrade(g,p,t.i)):Math.random());
          if(target)return [g.built?'extraBuild':'build',target.i];
        }
        return 'roll';
      }
      case 'walk':{
        const normal=g.dice[0]+g.dice[1];
        const steps=smart&&g.ticket[p]?best([normal,...g.dice],n=>route(n)-(n===normal?0:24)):normal;
        if(smart&&g.compass[p]){
          const n=best([1,2,3,4,5,6],route);
          if(route(n)>route(steps)+75)return ['compass',n];
        }
        if(g.reverse[p]&&route(-normal)>route(steps)+100)return 'reverse';
        return route(steps)<0&&g.reroll[p]?'reroll':steps;
      }
      case 'buy':if(g.permit[p]&&cash>=board.bargain(g,i))return 'discount';
        return cash>=board.price(g,i)+(smart&&shops.length?70:0)?'buy':'auction';
      case 'auction':{
        const t=board.map[g.pos[g.actor]],price=g.bid.price+10;
        const cap=Math.min(cash,smart?t.price+cluster(t):t.price*.78);
        return price>cap?'pass':['bid',price+(price+40<=cap?40:0)];
      }
      case 'offer':return value(g.trade.give)+g.trade.extra>=value(g.trade.take)?'yes':'no';
      case 'draw':return ['draw',Math.floor(Math.random()*g.fan)];
      case 'letter':{
        const options=board.options(g);
        const score=({op,n})=>{
          if(!smart)return Math.random();
          if(op==='fund')return cash>reserve+100?160:0;
          if(op==='tool')return 90;
          if(op==='travel')return route(n);
          if(op==='key')return board.redeem(n);
          if(op==='remodel')return board.map[n].build+60;
          if(op==='cash'||op==='pair')return n;
          return {shield:110,share:105,surge:90,reroll:55,coupon:n,photo:60,nectar:100}[op]||40;
        };
        return ['resolve',best(options.map((_,k)=>k),k=>score(options[k]))];
      }
      case 'station':{
        const special=board.station(g);
        if(special&&(special.n>40||special.steps&&route(special.steps)>40))return 'special';
        return !g.ticket[p]&&cash>reserve+60?'ticket':'cash';
      }
      case 'rest':return 'end';
      case 'debt':{
        if(cash>=g.debt.amount)return 'pay';
        if(board.liquid(g,p)<g.debt.amount)return 'bankrupt';
        const t=best(shops,t=>-board.rent(g,t.i));
        return [g.level[t.i]>1?'sell':'loan',t.i];
      }
      default:throw Error('未知商街阶段');
    }
  }
  function act(g,role,room,cmd){
    check(['cat','dog'].includes(role)&&(room===role||room==='pair'));
    if(cmd.op==='start'){check(!g||g.result);return start(role,room,cmd);}
    check(g&&g.players.includes(role));
    if(cmd.op==='leave')return null;
    if(cmd.op==='extend'){Market.forGame(g).extend(g,cmd.v);return g;}
    check(!g.result);
    if(cmd.op==='join'){check(g.waiting&&g.players[1]===role);g.waiting=false;return g;}
    const bot=g.players[g.turn]==='bot';
    check(!g.waiting&&(bot?cmd.op==='bot':cmd.op==='move'&&g.players[g.turn]===role));
    // One confirmed move per request keeps the original walking, rent and card animations.
    const v=bot?choose(view(g)):cmd.v;
    Market.forGame(g).game.move(g,g.turn,v);
    return g;
  }
  function view(g){
    if(!g)return null;
    const shown=JSON.parse(JSON.stringify(g));
    Market.forGame(g).game.hide(shown);return shown;
  }
  return {act,view};
})();
