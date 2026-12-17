// Shared by the room, the offline preview and the server's status transaction.
// Distances use the painted floor (1024 × 1536), not screen pixels or GPS.
const Together=(()=>{
  const actions=[['work','game','calligraphy','lesson','chores','workout'],['sleep','drowsy','miss','cold'],
    ['cook','eat','hotpot'],['school','outing','shopping','subway'],['bath','toilet']];
  const titles=[['贴贴抱','击个掌','双人舞'],['枕头战','盖好被子','接住星星'],
    ['尝一口','果汁碰杯','翻松饼'],['迎接回家','送一束花','同撑一把伞'],['吹泡泡','小鸭接力','擦香香']];
  const floors=[[476,1080,536,443],[23,284,449,134],[24,1068,443,126],[15,1414,427,117],[24,666,452,80]];
  function address(pair,p){
    const {pose,position}=p?pair.dog:pair.cat,act=pose.split('-')[1];
    if(act==='idle'&&position&&floors[position[0]])return position;
    if(act==='sleep')return [1,p?64:36,56];
    return [act==='idle'?0:actions.findIndex(list=>list.includes(act)),p?69:31,act==='idle'?81:77];
  }
  function world([r,u,v,facing]){
    const [x,y,w,h]=floors[r];
    if(r===1&&v===56)return [u<50?242:348,255];
    const a=x+w*u/100,b=y+h*(.16+.69*(v-62)/32);
    if(facing!==undefined)return [a,b]; // furniture has a fourth field
    // Positions are foot anchors, not the outer edges of the dressed sprite.
    return [Math.max(96,Math.min(918,a)),Math.min(1494,b)];
  }
  function close(a,b){
    if(a[0]!==b[0])return false;
    const [x,y]=world(a),[u,v]=world(b);
    return Math.hypot(u-x,v-y)<=(a[0]===0?182:160);
  }
  function room(pair){
    const a=address(pair,0),b=address(pair,1);
    if([pair.cat,pair.dog].some(p=>p.pose.endsWith('-toilet')))return -1;
    return close(a,b)?a[0]:-1;
  }
  // One encounter on entry, then explicit choices until someone walks away.
  // Both screens consume the same event; simultaneous taps cannot overwrite it.
  function next(pair,previous,by,choice,now){
    const r=room(pair),turns=previous?.turns?.slice()||[0,0,0,0,0];
    if(choice){
      if(r<0||r!==choice.room||choice.after!==(previous?.at||0))return null;
    }else if(r===(previous?.room??-1))return previous;
    const at=Math.max(now,(previous?.at||0)+1);
    if(r<0)return {room:r,at,turns};
    const index=choice?choice.duet:turns[r];
    turns[r]=(index+1)%3;
    return {room:r,at,turns,index,by};
  }
  return {actions,titles,floors,address,world,close,room,next};
})();
