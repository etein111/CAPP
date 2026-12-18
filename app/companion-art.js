const CompanionArt=(()=>{
  const ink='#583a2e',cream='#fff8ec',rose='#ffb4aa';
  const tag=(d,fill=cream,w=3.6)=>`<path d="${d}" fill="${fill}" stroke-width="${w}"/>`;
  const oval=(x,y,a,b,c,w=0)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${c}" stroke-width="${w}"/>`;
  const line=(d,w=3)=>tag(d,'none',w);
  const svg=(body,box='0 0 180 132')=>`<svg viewBox="${box}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" fill="none" stroke="${ink}" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  // x, y, width, height, left/right pupil x, eye y, radius and collar y in source pixels.
  // The final corgi has its own front-facing sprite with both paws tucked under the ruff.
  const frames=[
    [30,97,245,173,144,205,194,13,233],[308,48,215,220,408,458,142,13,190],
    [554,8,250,269,676,729,112,14,164],[809,3,261,267,939,994,105,13,162],[1077,33,307,240,1238,1300,144,14,206],
    [39,383,212,157,117,175,466,13,505],[291,328,227,212,358,412,406,12,459],
    [541,299,246,241,611,666,380,13,433],[804,285,267,251,880,938,370,13,433],[1072,318,319,218,1157,1217,411,14,467],
    [32,661,226,161,122,178,761,13,793],[285,578,210,242,385,433,682,11,732],
    [529,549,231,274,644,695,662,12,720],[790,541,228,283,891,944,656,13,717],[46,17,326,378,165,253,184,19,279],
    [12,914,254,177,117,170,1010,13,1055],[272,869,227,225,366,414,951,11,1007],
    [505,843,254,258,603,653,929,12,987],[763,827,277,271,870,924,921,13,980],[1041,857,358,237,1152,1210,970,13,1030]
  ];
  const sheets=['light/paw-ages.webp','light/paw-corgi.webp'].map(src=>({image:new Image(),src}));
  const cache=[],playing=new Map(),reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let timer;
  function prepare(key,sheet,moving){
    if(cache[key]&&(!moving||cache[key].open))return cache[key];
    const [x,y,w,h,leftEye,rightEye,eyeY,radius,neck]=frames[key],tail=key<5||key>=10&&key<15?-1:1;
    const k=[214,228,237,248,248][key%5]/Math.max(w,h);
    const left=(288-w*k)/2,top=268-h*k;
    const base=document.createElement('canvas');base.width=base.height=288;
    const ctx=base.getContext('2d',{willReadFrequently:true});ctx.imageSmoothingQuality='high';
    ctx.drawImage(sheet,x,y,w,h,left,top,w*k,h*k);
    const rig=cache[key]={base,tail,neck:top+(neck-y)*k,mid:left+((leftEye+rightEye)/2-x)*k};
    if(!moving)return rig;
    // A file:// preview may display the atlas without allowing pixel reads.
    try{rig.open=new Uint32Array(ctx.getImageData(0,0,288,288).data.buffer)}catch{return rig}
    const blink=document.createElement('canvas');blink.width=blink.height=288;
    const pen=blink.getContext('2d',{willReadFrequently:true});pen.drawImage(base,0,0);
    for(const ex of [leftEye,rightEye]){
      const u=left+(ex-x)*k,v=top+(eyeY-y)*k,r=radius*k;
      // Carry the adjacent fur colours across the lid, including the ragdoll's mask.
      pen.save();pen.beginPath();pen.ellipse(u,v,r,r*1.1,0,0,Math.PI*2);pen.clip();
      pen.drawImage(base,u-r,v-r*1.35,2*r,3, u-r,v-r*1.2,2*r,2.4*r);pen.restore();
      pen.beginPath();pen.moveTo(u-r*.77,v);pen.quadraticCurveTo(u,v+r*.62,u+r*.77,v);
      pen.strokeStyle=key<5?'#443943':'#56392f';pen.lineWidth=4;pen.lineCap='round';pen.stroke();
    }
    rig.closed=new Uint32Array(pen.getImageData(0,0,288,288).data.buffer);
    return rig;
  }
  const ramp=t=>Math.min(1,Math.max(0,t));
  function pose(grid,rig,i,t,action,turn){
    const {mid,neck,tail}=rig,run=['walk','play','fetch'].includes(action),nap=action==='nap';
    const pet=['pet','brush','snuggle','bath'].includes(action),sniff=Math.sin(t*.77+i*2);
    const nod=action==='feed'?12*(1+Math.sin(t*8)):nap?23:pet?-4:10*Math.max(0,-sniff)**8;
    const tilt=turn??(pet?-.10+.064*Math.sin(t*5):run ? .047*Math.sin(t*14):.065*Math.sin(t*1.7+i)*Math.max(0,sniff));
    const wag=Math.sin(t*(i<2?2.6:7)+i)*(nap?1:i===2?9:6);
    const breath=2*Math.sin(t*2.5+i),ears=5*Math.max(0,Math.cos(t*1.58+i))**24;
    for(let y=0,j=6;y<=288;y+=12){
      const head=ramp((neck+42-y)/65),lift=run?Math.sin(t*17)*ramp((y-212)/42):0;
      for(let x=0;x<=288;x+=12){
        const dx=x-mid,tip=ramp((dx*tail-78)/33)*ramp((y-neck+37)/34)*ramp((266-y)/40);
        const ear=Math.sign(dx)*ramp((Math.abs(dx)-30)/44)*ramp((88-y)/60);
        const face=head*(1-tip);
        const mx=face*(tilt*(neck-y)+ears*ear)+tip*wag+lift*4;
        const my=face*(nod+dx*tilt)+breath*ramp((244-y)/90)+tip*wag*.75+lift*Math.sign(dx)*9;
        grid[j++]=mx*8;grid[j++]=my*8;
      }
    }
  }
  function tick(){
    const t=performance.now()/1000;
    for(const [node,draw] of playing){
      if(!node.isConnected)playing.delete(node);
      else if(Wardrobe.visible(node))draw(t);
    }
    if(!playing.size){clearInterval(timer);timer=null}
  }
  function animal(i,moving=false,pet,at=Date.now()){
    const stage=typeof pet==='number'?pet:pet?PetLife.stage(pet,at):0,key=i*5+stage;
    const {image:sheet,src}=sheets[Number(key===14)];
    const node=document.createElement('i'),canvas=document.createElement('canvas');
    node.dataset.age=stage;
    node.className='cp-animal cp-breed'+i;node.setAttribute('aria-hidden','true');
    canvas.width=canvas.height=288;canvas.className='cp-rig';node.append(canvas);
    function draw(){
      const c=canvas.getContext('2d'),rig=prepare(key,sheet,moving);
      node.style.setProperty('--collar-x',rig.mid/2.88+'%');node.style.setProperty('--collar-y',rig.neck/2.88+'%');
      c.drawImage(rig.base,0,0);
      if(!moving||!rig.open)return;
      const out=c.createImageData(288,288),pixels=new Uint32Array(out.data.buffer),grid=new Int16Array(1256);
      let lastStill;
      playing.set(node,t=>{
        const holder=node.closest('.cp-follower,.cp-scene,.cp-practice,.cp-playfield,.cp-postcard,.cp-portrait');if(!holder)return;
        const still=reduced.matches||!!holder.closest('.is-still');
        const drag=node.closest('.cp-stroking');
        const act=drag?'pet':holder.dataset.action||(holder.classList.contains('cp-moving')?'walk':holder.dataset.idle||(holder.classList.contains('cp-drowsy')?'nap':''));
        const closed=['nap','pet','bath','brush','snuggle'].includes(act);
        if(still&&lastStill===closed)return;
        lastStill=still?closed:null;
        const src=closed||(!still&&(t+i*1.3)%4.3<.17)?rig.closed:rig.open;
        if(still)pixels.set(src);
        else{
          pose(grid,rig,i,t,act,drag?parseFloat(drag.style.getPropertyValue('--turn'))*.013:null);
          Wardrobe.warp(src,pixels,grid,0);
        }
        c.putImageData(out,0,0);
      });
      timer??=setInterval(tick,66);
    }
    if(sheet.complete&&sheet.naturalWidth)draw();
    else{
      sheet.addEventListener('load',draw,{once:true});
      if(!sheet.src||sheet.complete)sheet.src=src;
    }
    return dress(node,pet);
  }
  function icon(name){
    const peach='#ec9074',yellow='#ffd17b',mint='#a4d2bc';
    const fish=tag('M9 31Q22 9 44 26L56 17V46L44 37Q27 52 9 31Z',yellow)+oval(20,30,2,2,ink);
    const ball=oval(32,32,22,22,peach,3)+line('M14 21Q35 18 44 50M12 38Q29 46 52 23')+tag('M32 10Q42 20 54 30Q47 11 32 10',yellow,0);
    const food=tag('M11 31Q8 20 20 19Q24 7 35 18Q50 11 51 31',yellow)+tag('M10 29H54L60 49Q32 55 4 49Z',peach)+oval(32,40,6,4,cream);
    const brush=tag('M22 32L34 43L16 59Q6 60 6 51Z',yellow)+tag('M19 24Q42 -7 56 15Q67 31 38 47Q21 46 19 24Z',mint)+line('M29 25l3 4m4 -11l3 4m6 4l3 4m-12 2l3 4',2.4);
    const nap=tag('M5 23Q3 7 18 14Q32 8 47 14Q63 8 59 25Q56 30 59 41Q62 58 47 51Q29 56 16 51Q1 56 6 37Z','#c6b5dc')+tag('M30 21Q23 36 42 35C36 52 13 33 30 21',cream,2);
    const pet=tag('M15 42Q14 34 27 28Q34 22 41 32Q56 47 43 50Q22 47 17 49Z',rose)+[ [11,27],[24,16],[40,16],[53,27] ].map(([x,y])=>oval(x,y,5,7,rose,3)).join('');
    const shapes={pet,play:ball,feed:food,brush,nap,fetch:oval(32,32,28,10,yellow,3)+oval(32,29,20,6,peach,2),snuggle:tag('M32 53C-22 23 19 -5 32 19C44 -5 86 23 32 53Z',rose),
      can:tag('M12 17V48Q32 59 52 48V17',mint)+oval(32,17,20,7,cream,3)+oval(32,16,6,2,peach,2)+`<g transform="translate(14 17) scale(.55)">${fish}</g>`,
      bath:oval(28,39,18,18,'#a0dbe6',3)+oval(48,24,10,10,'#d9f2fa',3)+oval(21,11,6,6,cream,3)+oval(21,34,4,5,cream),fish};
    return svg(shapes[name],'0 0 64 64');
  }
  function dress(node,pet){
    node.querySelector('.cp-scarf')?.remove();
    if(pet?.style>=0){
      const scarf=document.createElement('span');scarf.className='cp-scarf';
      scarf.style.setProperty('--ribbon',PetLife.ribbons[pet.style]);scarf.textContent=['♥','★','✿','◆','❄','✦'][pet.style];node.append(scarf);
    }
    return node;
  }
  return {animal,icon,dress,supplies:['can','play','bath','nap','fish']};
})();
