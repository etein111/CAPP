// Room UI lives beside the duet controls; all care goes through the same shared game rules.
function mountCompanionRoom({button,box,el,art,props,act,visit}){
  const {animal,icon}=CompanionArt,{world,close}=Together;
  const {moves,level,leader,wander}=Companions;
  const root=document.querySelector('#pw-room'),strip=box('locations'),tray=box('nearby'),status=el('div','cp-feedback');
  root.querySelector('.home-viewport').after(strip,tray,status);
  tray.setAttribute('role','group');tray.setAttribute('aria-label','与宠物互动');status.setAttribute('role','status');
  const nodes=[],distance=(a,b)=>{const [x,y]=world(a),[u,v]=world(b);return Math.hypot(x-u,y-v)};
  let room,c,items,clockOffset=0,lastPlan,focus=-1,notice,layoutKey;
  function feedback(text){
    clearTimeout(notice);status.textContent=text;
    notice=setTimeout(()=>status.textContent='',3800);
  }
  // Find a clear foot anchor on the floor, favouring the wanderer's chosen direction.
  function destination(info,taken){
    const {owner,waiting}=info,goal=owner<0?info.point:room.points[owner],[r]=goal;
    if(waiting&&owner<0)return [...goal,0];
    const [x,y]=world(goal);let best=Infinity,point=goal;
    for(let u=14;u<=86;u+=4)for(let v=64;v<=92;v+=4){
      const pt=[r,u,v,0],[a,b]=world(pt);
      if(a>964||b>1500)continue;
      let score=owner<0?Math.hypot(a-x,b-y):Math.abs(Math.abs(a-x)-102)+Math.abs(b-y-30)+(owner===(a<x?0:1)?0:10);
      for(const [i,item] of items.entries())if(i!==8&&item?.[0]===r&&Math.abs(u-item[1])<14&&Math.abs(v-item[2])<10)score+=250;
      for(const other of taken)if(other[0]===r){
        const [ox,oy]=world(other);
        score+=Math.max(0,101-Math.hypot(a-ox,(b-oy)*1.25))*4;
      }
      if(score<best){best=score;point=pt}
    }
    return point;
  }
  async function approach(i){
    const node=nodes[i];if(!node)return;
    focus=i;
    const near=close(node.point,room.points[room.me]);
    if(node.owner<0&&!node.waiting&&!await act('meet',i,node.point.slice(0,3)))return;
    if(!near)room.approachAnimal(node.point);
    update();
  }
  function create(i){
    const node=button('',e=>{e.stopPropagation();approach(i)},'follower');
    node.pet=i;node.hint=el('span','cp-wish');
    node.append(animal(i,true),props(),el('span','cp-heart','♥'),el('span','cp-z','z Z'),node.hint);
    room.stage.append(node);return node;
  }
  function position(node,point){
    const {stage,stopped,route}=room,[r]=point,prior=node.point,current=Number(stage.dataset.room);
    const [x,y]=world(point),px=x=>x/10.24+'%',py=y=>y/15.36+'%';
    node.dataset.room=r;node.point=point;
    const frames=([u,v])=>({left:px(u),top:py(v),zIndex:Math.round(v)*2+2});
    Object.assign(node.style,frames([x,y]),{width:px(r===0?109:96)});
    if(stopped||!prior||distance(prior,point)>1){
      node.trip?.cancel();node.trip=null;node.classList.remove('cp-moving');
      if(prior&&!stopped&&(prior[0]===current||r===current)&&!document.hidden){
        const trip=route(prior,point);
        node.classList.toggle('cp-flip',x<world(prior)[0]);node.classList.add('cp-moving');
        node.trip=node.animate(trip.path.map((pt,i)=>({...frames(pt),offset:trip.offsets[i]})),
          {duration:trip.duration*1.4,easing:'ease-in-out'});
        node.trip.onfinish=()=>{node.trip=null;node.classList.remove('cp-moving');node.hidden=node.point[0]!==Number(stage.dataset.room)};
      }
    }
    node.hidden=r!==current&&!node.trip;
  }
  function controls(){
    const me=room.points[room.me],near=nodes.filter(n=>n&&close(n.point,me));
    const selected=near.find(n=>n.pet===focus)||near.sort((a,b)=>distance(a.point,me)-distance(b.point,me))[0];
    const away=nodes.filter(n=>n&&n.point[0]!==me[0]);
    const key=JSON.stringify([selected?.pet,near.map(n=>n.pet),away.map(n=>n.pet),nodes.map(n=>n&&[n.point[0],n.label,c.pets[n.pet].name,level(c.pets[n.pet])])]);
    if(key===layoutKey)return;layoutKey=key;
    strip.replaceChildren();tray.replaceChildren();
    for(const n of away){
      const i=n.pet,place=Living.places[n.point[0]],b=button('',()=>approach(i),'where');
      b.setAttribute('aria-label',`去${place}找${c.pets[i].name}，${n.label}`);
      b.append(animal(i),box('where-text',el('b','',place),el('small','',n.label)));strip.append(b);
    }
    if(!selected)return;
    const i=selected.pet,pet=c.pets[i],lv=level(pet),row=box('near-head'),choices=box('near-actions');
    for(const n of near){
      const b=button('',()=>approach(n.pet),'choose');b.append(animal(n.pet));
      b.setAttribute('aria-pressed',String(n===selected));b.setAttribute('aria-label',c.pets[n.pet].name);row.append(b);
    }
    row.append(el('strong','',pet.name+' · '+selected.label),button('背包 ›',()=>visit(i,1),'pack'));
    for(const [op,[title]] of Object.entries(moves)){
      if(op==='fetch'&&lv<2||op==='snuggle'&&lv<3)continue;
      const b=button(title,()=>{focus=i;act(op,i,selected.point.slice(0,3))});
      b.dataset.move=op;b.prepend(art(icon(op)));if(op===selected.want)b.classList.add('cp-recommended');choices.append(b);
    }
    tray.append(row,choices);
  }
  function update(){
    if(!room||!c)return;
    const now=Date.now()+clockOffset,taken=room.points.slice(),plan=[];
    c.pets.forEach((pet,i)=>{
      if(!pet){nodes[i]?.remove();nodes[i]=null;return}
      const info=wander(pet,i,now);info.owner=leader(c,i);info.i=i;
      plan.push(info);
    });
    const key=JSON.stringify([room.points,room.me,room.stopped,items,plan,c.pets.map(p=>p&&[p.name,p.xp])]);
    if(key===lastPlan){controls();return}
    lastPlan=key;
    // A pet waiting for a person keeps its place even as the person approaches.
    plan.sort((a,b)=>Number(b.waiting)-Number(a.waiting));
    for(const info of plan){
      const {i,label,want,owner,waiting}=info,node=nodes[i]??=create(i);
      const point=destination(info,taken);taken.push(point);
      Object.assign(node,{label,want,owner,waiting});
      node.hint.textContent=want?label:'';node.setAttribute('aria-label',c.pets[i].name+' · '+label);
      node.classList.toggle('cp-drowsy',want==='nap');position(node,point);
    }
    controls();
  }
  function respond(e){
    if(!room||room.stopped||!nodes[e.id]||!close(nodes[e.id].point,room.points[e.p]))return;
    const actor=room.actors[e.p],side=world(nodes[e.id].point)[0]>world(room.points[e.p])[0]?1:-1;
    if(!actor.getAnimations().some(a=>a.playState==='running'))actor.animate([{rotate:'0deg'},{rotate:side*7+'deg',translate:'0 4%'},{rotate:'0deg'}],{duration:740,iterations:2,easing:'ease-in-out'});
  }
  setInterval(()=>{if(!document.hidden&&root.getClientRects().length)update()},1000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)update()});
  return {nodes,feedback,respond,place(next){room=next;update()},paint(state){clockOffset=state.clockOffset||0;c=state.companions;items=Living.layout(state.life).items;update()}};
}
