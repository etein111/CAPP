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
    node.append(animal(i,true,c.pets[i],Date.now()+clockOffset),props(),el('span','cp-heart','♥'),el('span','cp-z','z Z'),node.hint);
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
    const awayTrips=c.pets.flatMap((x,i)=>x?.trip?[[i,PetLife.scenic(c,i,room.me,Date.now()+clockOffset)]]:[]);
    const key=JSON.stringify([awayTrips,selected?.pet,near.map(n=>n.pet),away.map(n=>n.pet),nodes.map(n=>n&&[n.point[0],n.label,c.pets[n.pet].style,c.pets[n.pet].name,level(c.pets[n.pet])])]);
    if(key===layoutKey)return;layoutKey=key;
    strip.replaceChildren();tray.replaceChildren();
    for(const n of away){
      const i=n.pet,place=Living.places[n.point[0]],b=button('',()=>approach(i),'where');
      b.setAttribute('aria-label',`去${place}找${c.pets[i].name}，${n.label}`);
      b.append(animal(i,false,c.pets[i]),box('where-text',el('b','',place),el('small','',n.label)));strip.append(b);
    }
    for(const [i,text] of awayTrips){
      const b=button('',()=>visit(i,4),'where');b.append(animal(i,false,c.pets[i]),box('where-text',el('b','',c.pets[i].name),el('small','',text.split(' · ')[0])));strip.append(b);
    }
    if(!selected)return;
    const i=selected.pet,pet=c.pets[i],lv=level(pet),row=box('near-head'),choices=box('near-actions');
    for(const n of near){
      const b=button('',()=>approach(n.pet),'choose');b.append(animal(n.pet,false,c.pets[n.pet]));
      b.setAttribute('aria-pressed',String(n===selected));b.setAttribute('aria-label',c.pets[n.pet].name);row.append(b);
    }
    row.append(el('strong','',pet.name+' · '+selected.label),button('背包 ›',()=>visit(i,1),'pack'));
    for(const [op,[title]] of Object.entries(moves)){
      if(op==='fetch'&&lv<2||op==='snuggle'&&lv<3)continue;
      const b=button(title,()=>{focus=i;act(op,i,selected.point.slice(0,3))});
      b.dataset.move=op;b.prepend(art(icon(op)));if(op===selected.want)b.classList.add('cp-recommended');choices.append(b);
    }
    for(const [page,label,key] of [[0,'接力','snuggle'],[3,'训练','fetch'],[5,'传信','pet']]){
      const b=button(label,()=>visit(i,page));b.prepend(art(icon(key)));choices.append(b);
    }
    tray.append(row,choices);
  }
  const furniture=[],anchors=[[24,75],[78,72],[48,70],[63,88],[18,88],[83,86]];
  function furnishing(){
    for(const [k,r] of Object.entries(c.decor)){
      const [x,y]=world([r,...anchors[k],0]);
      if(!furniture[k]){
        const item=furniture[k]=art(icon(PetLife.gear[k][3]));item.className='cp-furnishing';
        item.title=PetLife.gear[k][0];room.stage.append(item);
      }
      Object.assign(furniture[k].style,{left:x/10.24+'%',top:y/15.36+'%',zIndex:Math.floor(y)*2});
      furniture[k].hidden=r!==Number(room.stage.dataset.room);
    }
  }
  const company={work:'陪加班',game:'看屏幕',calligraphy:'守砚台',school:'等放学',idle:'蹭裤脚',sleep:'陪睡',eat:'闻饭香',bath:'等门开',toilet:'等门开',cook:'等开饭',outing:'守门口',hotpot:'闻香味',lesson:'陪听课',chores:'追拖把',miss:'来安慰',shopping:'闻袋子',drowsy:'陪打盹',subway:'等回家',cold:'暖被窝',workout:'陪运动'};
  function routine(pet,info,now){
    const i=info.i,mail=c.post.find(m=>!m.open&&m.id===i),slot=Math.floor(now/34000),traits=PetLife.traits(pet,i);
    const play=c.playdate,roll=(slot+i*11+Math.floor(pet.born/1000))%12;
    if(info.owner>=0||info.waiting)return;
    const household=(p,label)=>{
      const pose=room.actors[p].dataset.pose?.split('-')[1]||'idle';
      info.point=room.points[p][0]===4?[3,77,74]:room.points[p];info.label=label||company[pose];
      info.idle=label?'snuggle':['sleep','drowsy','cold'].includes(pose)?'nap':['chores','workout'].includes(pose)?'play':'pet';
    };
    if(mail)return household(1-mail.from,'✉ 待拆信');
    if(play&&play.ids.includes(i)&&now-play.at<30000){
      info.point=[0,play.ids[0]===i?40:60,82];info.label=['追球','理毛','一起睡'][play.k];info.idle=['play','brush','nap'][play.k];return;
    }
    if(now-pet.born<30000)return;
    const gear={nap:1,feed:0,play:2,brush:3}[info.want];
    if(c.decor[gear]!=null){info.point=[c.decor[gear],...anchors[gear]];info.idle=info.want;return}
    if(Math.min(...Companions.stats(pet,now))<28)return;
    const mate=c.pets.findIndex((x,j)=>x&&!x.trip&&j!==i&&PetLife.love(c,i,j)>=5);
    if(slot%5===0&&mate>=0){info.point=[1,i*16+22,79];info.label='窝一起';info.idle='nap';return}
    const hour=Math.floor(now/3600000+8)%24;
    if((hour<7||traits.includes(6))&&roll<5){info.point=items[1]||[1,57,81];info.label='睡香香';info.idle='nap';return}
    if(traits.includes(2)&&roll<4){info.point=[2,48,75];info.label='找零食';info.idle='feed';return}
    if(roll<3+Number(traits.includes(0))*3+Math.floor(pet.talents[3]/50)){
      const p=roll===1||pet.bonds[0]===pet.bonds[1]?slot%2:Number(pet.bonds[1]>pet.bonds[0]);return household(p);
    }
    if(roll<8){
      const trait=traits[slot%3];info.label=['找主人','躲一躲','嗅一嗅','追尾巴','晒太阳','撒欢','打哈欠','寻宝'][trait];
      info.idle=['snuggle','nap','feed','play','brush','fetch','nap','walk'][trait];
      if(trait===7){const spots=items.filter(Boolean);if(spots.length)info.point=spots[slot%spots.length]}
    }
  }
  function update(){
    if(!room||!c)return;
    const now=Date.now()+clockOffset,taken=room.points.slice(),plan=[];
    furnishing();
    c.pets.forEach((pet,i)=>{
      if(!pet||pet.trip){nodes[i]?.remove();nodes[i]=null;return}
      const info=wander(pet,i,now);info.owner=leader(c,i);info.i=i;
      routine(pet,info,now);info.size=PetLife.stage(pet,now);info.style=pet.style;plan.push(info);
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
      node.dataset.idle=info.idle||'';node.style.setProperty('--size',.86+info.size*.05);
      const body=node.querySelector('.cp-animal');
      if(+body.dataset.age!==info.size)body.replaceWith(animal(i,true,c.pets[i],now));
      else CompanionArt.dress(body,c.pets[i]);
      node.hint.textContent=want||info.idle?label:'';node.setAttribute('aria-label',c.pets[i].name+' · '+label);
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
