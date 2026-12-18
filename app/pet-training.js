// The daily pattern is checked by the paired rules engine. Touch coordinates are
// percentages of the field, so the same throw works on a narrow phone and tablet.
function petTraining(ui,ctx){
  const {el,box,button,art,act,sound,now,select,sheet}=ui,{id,pet,content}=ctx;
  const {skills,drill,talents}=PetLife;
  const courseTools=[0,1,2,5,6,7,null,14,15,null];
  const instructions=['按住飞盘，朝脚印圈拖出再松手','拖动羽毛棒，带它追逐绒球','拿起工具，在毛毛上来回擦','拖动梳子，顺着亮点梳毛','记住鱼干在哪，跟住移动的杯子','跨栏接近脚印时点一下跳起','记住动作，再依次敲响图案','照着食谱，把食材拖进碗里','按住绳结，顺着箭头往两边拉','仔细看，点开它藏身的地方'];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function toy(n){const img=el('i','cp-toy');img.style.backgroundPosition=`${n%4*100/3}% ${Math.floor(n/4)*100/3}%`;img.dataset.toy=n;return img}
  const avatar=()=>CompanionArt.animal(id,true,pet,now());
  const list=box('courses'),arena=box('workshop'),today=Living.day(now());
  const completed=pet.practice?.day===today?pet.practice.done:[];
  const header=box('practice',avatar(),box('intro',el('b','',pet.name+'的训练场'),el('small','',`今日完成 ${completed.length} / 10 · 学会 ${pet.skills.filter(Boolean).length} 项`)));
  arena.append(header);content.append(arena,list);
  skills.forEach(([name,trick,attr,anim],k)=>{
    const b=button(name,()=>start(k));b.prepend(courseTools[k]==null?art(CompanionArt.icon(anim)):toy(courseTools[k]));
    b.append(el('small','',`${completed.includes(k)?'今日 ✓':talents[attr]+' +2'} · ${pet.skills[k]?'Lv.'+pet.skills[k]:'未学会'}`));
    const card=box('course',b);if(pet.skills[k])card.append(button('表演 · '+trick,()=>act('perform',id,k),'link'));
    list.append(card);
  });
  function start(k){
    const [name,,attr,anim]=skills[k],pattern=drill(pet,k,now()),done=[];
    const field=box('playfield'),hint=el('strong','cp-coach',instructions[k]),progress=el('progress'),line=el('div','cp-sequence');
    const landscape=box('playground'),hero=box('player',avatar()),layer=box('targets');
    const set=(n,x,y)=>{n.style.left=x+'%';n.style.top=y+'%';return n};
    const place=(name,x,y,w,child)=>{
      const n=box(name);if(child)n.append(child);n.style.width=w+'%';layer.append(n);return set(n,x,y);
    };
    const animate=(node,frames,time,opts={})=>node.animate(frames,{duration:time,easing:'ease-in-out',...opts});
    function jump(){animate(hero,[{translate:'0 0'},{translate:'0 -45%',rotate:'-6deg'},{translate:'0 0'}],460)}
    const bounce=()=>animate(hero,[{scale:1},{scale:1.12},{scale:1}],280);
    const motion=fn=>{if(!reduced)fn()};
    progress.max=pattern.length;progress.value=0;
    field.append(landscape,hero,layer);field.dataset.sport=k;field.setAttribute('aria-label',name);
    field.tabIndex=0;hint.setAttribute('aria-live','polite');
    list.remove();arena.classList.add('cp-session');arena.dataset.game=k;
    arena.replaceChildren(box('row',button('‹ 课程',()=>select(id,3),'link'),el('b','',name),el('small','',talents[attr]+' +2')),progress,hint,field,line);
    sheet.scrollTop=0;requestAnimationFrame(()=>arena.scrollIntoView({block:'nearest'}));
    let target,active=false,pointer,tool,move,end,phase=0,deadline,dragging=false;
    const current=()=>field.isConnected&&sheet.open;
    function later(ms,fn){const stamp=phase;return setTimeout(()=>{if(current()&&phase===stamp)fn()},ms)}
    function say(text){line.replaceChildren(el('span','',text))}
    function sparkle(x,y){motion(()=>{
      for(let i=0;i<6;i++){
        const item=place('burst',x,y,5,i%2?'✦':'♥'),a=i*Math.PI/3;
        animate(item,[{translate:'0 0',opacity:1},{translate:`${Math.cos(a)*46}px ${Math.sin(a)*44-16}px`,opacity:0}],580).onfinish=()=>item.remove();
      }
    })}
    function miss(text){
      if(!active)return;active=false;phase++;clearTimeout(deadline);sound('miss');navigator.vibrate?.(30);
      animate(hero,[{translate:'-6% 0'},{translate:'6% 0'},{translate:'0 0'}],240);
      hint.textContent=text;say('再试这一步 · 已完成的进度保留');later(1050,turn);
    }
    function win(x=50,y=45,delay=540){
      if(!active)return;active=false;phase++;clearTimeout(deadline);done.push(target);sound('coin');progress.value=done.length;
      field.dataset.action=anim;sparkle(x,y);motion(bounce);
      if(done.length<pattern.length){later(delay,turn);return}
      hint.textContent='太棒啦！'+pet.name+'完成了'+name;say('正在收好爪印…');
      const save=async()=>{
        if(!await act('train',id,k,done)&&current()){hint.textContent=ui.note.textContent||'暂时没有同步';line.replaceChildren(button('重新提交成绩',save,'primary'))}
      };
      later(760,save);
    }
    function point(e){const r=field.getBoundingClientRect();return [Math.min(100,Math.max(0,(e.clientX-r.left)*100/r.width)),Math.min(100,Math.max(0,(e.clientY-r.top)*100/r.height))]}
    function within(node,e,pad=9){const r=node.getBoundingClientRect();return e.clientX>=r.left-pad&&e.clientX<=r.right+pad&&e.clientY>=r.top-pad&&e.clientY<=r.bottom+pad}
    function begin(e){
      if(!active||!e.isPrimary||e.button!==0||pointer!=null||!move)return;
      if(tool&&!within(tool,e))return;
      e.preventDefault();pointer=e.pointerId;field.setPointerCapture(pointer);dragging=true;
      field.classList.add('cp-dragging');move(...point(e),true);
    }
    field.onpointerdown=begin;
    field.onpointermove=e=>{if(active&&dragging&&pointer===e.pointerId)move(...point(e),false)};
    field.onpointerup=e=>{
      if(pointer!==e.pointerId)return;
      pointer=null;dragging=false;field.classList.remove('cp-dragging');if(active)end?.(...point(e));
    };
    field.onpointercancel=()=>{if(dragging&&active)turn()};
    field.oncontextmenu=e=>e.preventDefault();
    function choice(label,x,y,w,child,onTap,cls='piece'){
      const b=button('',()=>{if(active)onTap(b)},cls);b.setAttribute('aria-label',label);b.style.width=w+'%';b.append(child);layer.append(b);return set(b,x,y);
    }
    function disc(){
      const x=[21,50,79][target],y=40;set(hero,x,y-6);hero.style.width='29%';
      place('landing',x,y+6,28);tool=place('grip',50,84,25,toy(0));
      const guide=Array.from({length:6},()=>place('bead',50,80,2));
      function aim(u,v){
        const rise=84-v,land=rise>7?Math.max(3,Math.min(97,50+(u-50)*44/rise)):50;
        guide.forEach((dot,i)=>{const t=(i+1)/7;set(dot,50+(land-50)*t,84-44*t-13*Math.sin(Math.PI*t))});
        return land;
      }
      aim(x,y);say('瞄准 · 虚线是飞盘轨迹');
      move=(u,v)=>{set(tool,u,v);aim(u,v)};
      end=(u,v)=>{
        if(v>70){set(tool,50,84);aim(x,y);say('向前拖远一点再松手');return}
        const land=aim(u,v),ok=Math.abs(land-x)<16;active=false;guide.forEach(n=>n.remove());
        animate(tool,[{left:u+'%',top:v+'%',rotate:'0deg'},{left:(u+land)/2+'%',top:Math.min(v,y)-15+'%',rotate:'150deg'},{left:land+'%',top:y+'%',rotate:'360deg',scale:.68}],490,{fill:'forwards'});
        later(240,()=>{if(ok)jump()});later(500,()=>{active=true;if(ok)win(x,y);else miss('飞偏啦，试着对准脚印圈')});
      };
    }
    function chase(){
      const x=20+target%3*30,y=target<3?24:53;
      const ball=place('ball',x,y,18,art(CompanionArt.icon('play')));
      tool=place('grip',50,83,23,toy(1));set(hero,18,73);say('把羽毛棒拖到跳动的绒球上');
      move=(u,v)=>{set(tool,u,v);set(hero,Math.min(79,Math.max(18,u-13)),Math.min(79,v+10));field.dataset.action='play';
        if(Math.hypot(u-x,v-y)<12){ball.remove();jump();win(x,y)}};
    }
    function groom(){
      const bath=k===2,step=done.length,brush=bath?[2,3,4,5][step]:5;
      const [x,y]=bath?[50,48]:(hero.firstChild.dataset.age==='0'?
        [[39,40],[61,40],[38,57],[62,57],[50,48]]:[[37,31],[64,31],[35,57],[63,59],[50,48]])[step];
      const messages=['海绵 · 擦出泡泡','花洒 · 冲洗泡沫','吹风机 · 吹干毛毛','梳子 · 整理绒毛'];
      hero.style.width='61%';set(hero,50,39);
      tool=place('grip',50,85,22,toy(brush));
      const spot=place('groom-spot',x,y,bath?44:21),fill=el('progress');fill.max=1;fill.value=0;line.replaceChildren(fill);
      hint.textContent=bath?messages[step]+'，来回拖动':'拿起梳子，在亮圈里来回梳';
      const foam=()=>place('soap',30+Math.random()*38,26+Math.random()*29,6+Math.random()*5);
      if(brush===3)for(let i=0;i<12;i++)foam();
      let previous,sum=0;
      move=(u,v,start)=>{
        set(tool,u,v);
        if(!start&&previous&&Math.hypot(u-x,v-y)<(bath?24:14)){
          sum+=Math.min(8,Math.hypot(u-previous[0],v-previous[1]));fill.value=sum/(bath?50:24);
          field.dataset.action=bath?'bath':'brush';
          if(brush===2&&layer.querySelectorAll('.cp-soap').length<16)foam();
          else if(brush===3)layer.querySelector('.cp-soap')?.remove();
          else if(brush>=4)motion(()=>{const puff=place('puff',u,v,6,brush===4?'≈':'✦');later(340,()=>puff.remove())});
          if(fill.value>=1){spot.remove();win(x,y)}
        }
        previous=[u,v];
      };
    }
    function seek(){
      const cups=k===4,count=cups?6:5,offset=cups?1+done.length%2:0;
      const point=i=>i<3?[20+i*30,48]:[cups?20+30*(i-3):32+36*(i-3),78];
      const start=(target+count-offset)%count,[x,y]=point(start);
      active=false;hero.style.width='23%';set(hero,50,19);
      if(!cups){set(hero,x,y-11);hero.style.width='25%'}
      const fish=cups?place('snack',x,y,16,toy(11)):null;
      const pieces=Array.from({length:count},(_,i)=>{
        const index=(i+offset)%count,[u,v]=point(i);
        const cover=cups?toy(6):el('i','cp-bush','✿');
        const b=choice((cups?'掀开杯子':'拨开花丛')+(i+1),u,v,cups?20:26,cover,()=>{
          b.classList.add('cp-lift');if(!cups)hero.style.opacity=1;else fish.style.opacity=1;
          if(index===target)win(...point(index));else miss('藏在另一边啦，再跟一次');
        });
        if(i===start&&cups)b.classList.add('cp-lift');return b;
      });
      say(cups?'看好鱼干的位置':'嘘，耳朵露出来了');
      later(1100,()=>{
        pieces[start].classList.remove('cp-lift');if(!cups)hero.style.opacity=0;
        later(270,()=>{
          if(cups){fish.style.opacity=0;set(fish,...point(target));pieces.forEach((b,i)=>set(b,...point((i+offset)%count)))}
          later(cups?770:70,()=>{active=true;say(cups?'鱼干在哪只杯子下？':'拨开花丛找找看')});
        });
      });
    }
    function hurdle(){
      set(hero,24,57);hero.style.width='31%';field.dataset.idle='walk';
      const gate=place('gate',95,67,21,toy(7));place('landing',43,73,29);
      const speed=2550-target*190;
      const race=animate(gate,[{left:'96%'},{left:'-5%'}],speed,{easing:'linear',fill:'forwards'});
      const leap=()=>{
        if(!active)return;
        const pos=96-101*race.currentTime/speed;jump();
        if(pos>58||pos<26){race.pause();return miss(pos>58?'跳早了，等横杆靠近':'差一点，早点起跳')}
        win(35,45,740);
      };
      const tap=choice('跳过横杆',50,50,100,el('span','','轻点跳跃'),leap,'jumpzone');
      say('看准地上的金色圈');later(speed*.4,()=>{tap.classList.add('cp-go');say('现在跳！')});deadline=later(speed*.74,()=>miss('横杆过去啦，再来一次'));
    }
    function commands(){
      const words=['坐好','抬爪','趴下','转圈'];set(hero,50,31);hero.style.width='44%';
      function mime(i){
        const poses=[{scale:'1 .78',translate:'0 8%'},{rotate:'-18deg',translate:'0 -9%'},{scale:'1.14 .62',translate:'0 18%'},{rotate:'360deg'}];
        animate(hero,i===3?[{rotate:'0deg'},poses[3]]:[{},poses[i],{}],460);
      }
      const keys=words.map((word,i)=>{
        const img=art(CompanionArt.icon(['nap','pet','snuggle','play'][i]));
        const b=choice(word,15+i*23.4,77,21,img,()=>{mime(i);if(i===target)win(50,42,320);else miss('记错啦，再看一次')},'key');
        b.append(el('small','',word));return b;
      });
      if(done.length){say(`继续第 ${done.length+1} 个动作`);return}
      active=false;let j=0;
      function cue(){
        if(j===pattern.length){active=true;say('轮到你啦，按照刚才的顺序点');return}
        const i=pattern[j++];keys[i].classList.add('cp-lit');mime(i);sound('coin');say(`${j} · ${words[i]}`);
        later(530,()=>{keys[i].classList.remove('cp-lit');later(170,cue)});
      }
      later(300,cue);
    }
    function kitchen(){
      set(hero,50,21);hero.style.width='29%';
      const names=['鸡腿','南瓜','胡萝卜','鱼','燕麦','牛奶'];
      const bowl=place('bowl',50,45,36,toy(14));
      line.replaceChildren(...pattern.map((n,i)=>{const img=toy(n+8);img.classList.add(i<done.length?'cp-used':i===done.length?'cp-lit':'cp-next');return img}));
      hint.textContent=`把${names[target]}拖进碗里 · 按下方食谱配餐`;
      const food=names.map((text,i)=>{
        const n=place('ingredient',18+32*(i%3),i<3?68:88,18,toy(i+8));n.setAttribute('aria-label',text);return n;
      });
      let held=-1;
      move=(x,y,start)=>{
        if(start)held=food.findIndex(n=>Math.hypot(parseFloat(n.style.left)-x,parseFloat(n.style.top)-y)<11);
        if(held<0)return;set(food[held],x,y);food[held].style.zIndex=4;
      };
      end=(x,y)=>{
        if(held<0)return;
        if(Math.hypot(x-50,y-45)>18){turn();return}
        if(held!==target)return miss('食材不对，看看下方食谱');
        animate(food[held],[{scale:1},{scale:.2,opacity:0}],320,{fill:'forwards'});
        animate(bowl,[{rotate:'-6deg'},{rotate:'6deg'},{rotate:'0deg'}],400);win(50,43);
      };
    }
    function tug(){
      const side=target?1:-1;set(hero,50,37);hero.style.width='43%';
      tool=place('rope',50,63,57,toy(15));place('arrow',50+side*34,64,19,target?'➜':'⬅');
      let origin;say('抓住绳子，向箭头方向拉');
      move=(x,y,start)=>{
        if(start)origin=x;
        const dx=x-origin;set(tool,50+dx*.54,63);set(hero,50+dx*.21,37);hero.style.rotate=dx*.3+'deg';
        if(dx*side>19){win(50,58,250)}else if(dx*side< -16)miss('方向反啦，跟着箭头拉');
      };
      end=()=>{set(tool,50,63);set(hero,50,37);hero.style.rotate='0deg'};
      deadline=later(3700,()=>miss('绳子滑走了，重新抓紧'));
    }
    function turn(){
      phase++;clearTimeout(deadline);pointer=null;dragging=false;tool=move=end=null;active=true;
      field.classList.remove('cp-dragging');delete field.dataset.action;delete field.dataset.idle;
      hero.style.cssText='';hero.getAnimations().forEach(a=>a.cancel());
      target=pattern[done.length];layer.replaceChildren();hint.textContent=instructions[k];
      [disc,chase,groom,groom,seek,hurdle,commands,kitchen,tug,seek][k]();
    }
    turn();
  }
}
