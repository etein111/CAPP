// Keep the original 4/5/6 save IDs; 7 is a six-column, eight-row tray.
const PastryRules=(()=>{
  'use strict';
  function dimensions(mode){return mode===5?[5,6]:mode===7?[6,8]:[mode,mode];}
  function stock(g){
    // Older tea-party rounds only stored each player's remaining tastings.
    if(g.tray)return g.tray;
    const count=g.board.length>=48?2:1;
    return [0,1].map(p=>({taste:g.tea?.[p]??count,scent:count+(g.mode===8?1:0),retry:count,sugar:g.plus?count:0}));
  }
  function available(g,p,key){
    if(g.result||p!==g.turn||g.used||g.peek||!stock(g)[p][key])return false;
    const n=g.open.length;
    switch(key){
      case 'sugar':return !!g.plus&&!n;
      case 'taste':return !n&&g.board.filter(v=>v===-1).length>2;
      case 'scent':return n===1&&g.board.filter(v=>v===-1).length>2;
      case 'retry':return n===2;
      default:return false;
    }
  }
  function install({games,plus,range,check,shuffle,empty,index,next,compare,pick}){
    function init(g){
      const [w,h]=dimensions(g.mode),pairs=range(w*h/2);
      g.tiles=shuffle([...pairs,...pairs]);g.board=empty(w*h);g.open=[];
      g.tray=stock(g);g.combo=0;g.bonus=0;
      if(g.plus)g.target=pick(pairs);
    }
    function move(g,p,v){
      if(g.peek){check(v==='close','请先盖回试吃的牌。');delete g.peek;return;}
      if(['taste','scent','retry','sugar'].includes(v)){
        check(available(g,p,v),'现在用不了这件道具。');
        g.tray=stock(g);delete g.tea;
        g.tray[p][v]--;g.used=v;
        if(v==='retry')g.open.pop();
        if(v==='taste'||v==='scent'){
          const pool=shuffle(range(g.board.length).filter(i=>g.board[i]===-1&&!g.open.includes(i)));
          if(v==='taste')g.peek=pool.slice(0,3);
          else {
            const twin=pool.find(i=>g.tiles[i]===g.tiles[g.open[0]]);
            const decoys=pool.filter(i=>i!==twin).slice(0,pool.length>3?2:1);
            g.hints=shuffle([twin,...decoys]);
          }
        }
        return;
      }
      if(g.open.length===2){
        check(v==='cover','盖回两张牌，或用续杯再试一次。');
        g.open=[];g.combo=0;g.bonus=0;delete g.used;next(g);return;
      }
      check(index(v,g.board.length)&&g.board[v]===-1&&!g.open.includes(v));
      if(g.hints)check(g.hints.includes(v),'另一半就在亮起的牌里。');
      delete g.hints;
      g.open.push(v);g.last=v;
      if(g.open.length===1)return;
      const sugar=g.used==='sugar';
      if(g.tiles[g.open[0]]!==g.tiles[v]){
        if(sugar)g.score[1-p]++;
        return;
      }
      const order=g.plus&&g.tiles[v]===g.target;
      g.combo=(g.combo||0)+1;
      g.bestCombo=Math.max(g.bestCombo||0,g.combo);
      g.bonus=g.plus?Math.min(g.combo-1,2)+(order?2:0)+(sugar?2:0):0;
      g.score[p]+=1+g.bonus;
      for(const i of g.open)g.board[i]=p;
      g.open=[];delete g.used;
      if(order)g.target=pick(g.tiles.filter((_,i)=>g.board[i]===-1))??null;
      if(!g.board.includes(-1))compare(g,g.plus?'甜度':'配对');
    }
    function hide(g,p){
      if(p!==g.turn){delete g.peek;delete g.hints;}
      g.tiles=g.tiles.map((v,i)=>g.open.includes(i)||g.board[i]!==-1||g.peek?.includes(i)?v:null);
    }
    games.memory=plus.memory={init,move,hide};
  }
  return {dimensions,stock,available,install};
})();
