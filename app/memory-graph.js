// The stage is a 360 x 348 world. Physics runs only while positioning a new
// neighborhood; manual adjustments stay put and an idle graph uses no frames.
function memoryGraph(model,focus,choose,avatar) {
  const size=Math.max(1,Math.sqrt(model.nodes.length/14));
  const W=360*size,H=348*size,stage=document.createElement('div'),world=document.createElement('div');
  world.style.width=world.style.height=size*100+'%';
  stage.className='mem-sky';world.className='mem-world';stage.append(world);
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.setAttribute('aria-hidden','true');
  world.append(svg);
  const nodes=model.nodes.map((node,i)=>{
    const pet=node.kind==='cat'||node.kind==='dog',event=node.kind==='event';
    const el=document.createElement('button'),dot=document.createElement('i'),label=document.createElement('span');
    const radius=pet?23:event?15:Math.min(18,8+Math.log2(node.count+1)*2.3);
    const text=node.label.trim();
    const owners=new Set(model.sources.get(node.id).map(r=>r.sender));
    const lane=owners.size===2?0:owners.has('cat')?-1:1;
    el.className=`mem-node ${node.kind} color-${lane+1}`;
    if(node.recurring)el.classList.add('recurring');
    if(node.shared)el.classList.add('shared');
    el.dataset.key=node.id;el.setAttribute('aria-pressed',String(node.id===focus));
    el.setAttribute('aria-label',`${text}，${node.count} 条消息`);
    dot.style.setProperty('--radius',radius+'px');
    if(pet){const img=avatar(node.id);img.draggable=false;dot.append(img);}
    else if(event)dot.textContent=node.kept?'★':'✦';
    else if(node.count>1)dot.textContent=node.count>99?'99+':String(node.count);
    const short=Array.from(node.short||text);
    label.textContent=short.length>6?short.slice(0,5).join('')+'…':short.join('');
    el.append(dot,label);world.append(el);
    const angle=i*2.4-.85,r=Math.sqrt((i+.5)/model.nodes.length)*155*size;
    const x=W/2+Math.cos(angle)*r,y=H/2+Math.sin(angle)*r;
    return {...node,el,x,y,lane,pet,rx:Math.max(radius+5,Math.min(42,label.textContent.length*6+6)),ry:radius+14};
  });
  const byId=new Map(nodes.map(n=>[n.id,n]));
  const edges=model.links.map(({a,b,weight,kind})=>{
    const path=document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('stroke-width',Math.min(3,.7+Math.log2(weight)*.55));
    if(a===focus||b===focus)path.classList.add('selected');
    path.classList.add(kind);
    svg.append(path);return {a:byId.get(a),b:byId.get(b),path,weight};
  });
  const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
  function layout() {
    for(let k=0;k<130;k++) {
      const cool=(130-k)/130;
      for(const {a,b,weight} of edges) {
        const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1;
        const pull=(d-92*size)/d*.022*cool*Math.min(2,Math.sqrt(weight))/size;
        a.x+=dx*pull;a.y+=dy*pull;b.x-=dx*pull;b.y-=dy*pull;
      }
      for(const a of nodes){
        const gravity=a.id===focus ? .2 : (a.kind==='cat'||a.kind==='dog' ? .045 : .009);
        const anchor=focus?W/2:W*(.5+a.lane*(a.pet ? .21 : .29));
        a.x+=(anchor-a.x)*(focus?gravity:a.pet ? .16 : .042)*cool;a.y+=(H/2-a.y)*gravity*cool;
        for(const b of nodes){
          if(a===b)continue;
          const dx=a.x-b.x||.01,dy=a.y-b.y||.01,d=Math.hypot(dx,dy);
          const ax=a.rx+b.rx+8-Math.abs(dx),ay=a.ry+b.ry+6-Math.abs(dy);
          if(ax>0&&ay>0) {
            if(ax<ay)a.x+=Math.sign(dx)*ax*.58;else a.y+=Math.sign(dy)*ay*.58;
          }
          a.x+=dx/d*3300*cool/(d*d+150);a.y+=dy/d*3300*cool/(d*d+150);
        }
        a.x=clamp(a.x,a.rx+4,W-a.rx-4);a.y=clamp(a.y,a.ry+2,H-a.ry-8);
      }
    }
  }
  function draw(){
    for(const n of nodes){n.el.style.left=n.x/W*100+'%';n.el.style.top=n.y/H*100+'%';}
    for(const {a,b,path} of edges){
      const x=(a.x+b.x)/2+(a.y-b.y)*.08,y=(a.y+b.y)/2+(b.x-a.x)*.08;
      path.setAttribute('d',`M${a.x},${a.y-8} Q${x},${y-8} ${b.x},${b.y-8}`);
    }
  }
  let scale=1/size,tx=0,ty=0,gesture,dragged=false;
  world.style.transform=`scale(${scale})`;
  function transform() {
    const w=stage.clientWidth,h=stage.clientHeight;
    tx=clamp(tx,w*(.66-scale*size),w*.34);ty=clamp(ty,h*(.66-scale*size),h*.34);
    world.style.transform=`translate(${tx}px,${ty}px) scale(${scale})`;
  }
  function zoom(z,x=stage.clientWidth/2,y=stage.clientHeight/2){
    z=clamp(z,.85/size,3.2);tx=x-(x-tx)*z/scale;ty=y-(y-ty)*z/scale;scale=z;transform();
  }
  const pointers=new Map();
  const distance=()=>{const [p,q]=pointers.values();return Math.hypot(q.x-p.x,q.y-p.y)||1;};
  const point=e=>{const r=stage.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};};
  stage.onpointerdown=e=>{
    const p=point(e),btn=e.target.closest('.mem-node');
    pointers.set(e.pointerId,p);
    (btn||stage).setPointerCapture(e.pointerId);
    if(pointers.size===1){dragged=false;gesture={p,tx,ty,node:byId.get(btn?.dataset.key)};}
    if(pointers.size===2){dragged=true;gesture={distance:distance(),scale};}
  };
  stage.onpointermove=e=>{
    if(!pointers.has(e.pointerId))return;
    const p=point(e);pointers.set(e.pointerId,p);
    if(pointers.size===2){
      const [a,b]=pointers.values();zoom(gesture.scale*distance()/gesture.distance,(a.x+b.x)/2,(a.y+b.y)/2);return;
    }
    if(!gesture.p||pointers.size!==1)return;
    const dx=p.x-gesture.p.x,dy=p.y-gesture.p.y;
    if(!dragged&&Math.hypot(dx,dy)<5)return;
    dragged=true;const n=gesture.node;
    if(n){n.x=clamp((p.x-tx)/scale*W/world.clientWidth,n.rx,W-n.rx);n.y=clamp((p.y-ty)/scale*H/world.clientHeight,n.ry,H-n.ry);draw();}
    else {tx=gesture.tx+dx;ty=gesture.ty+dy;transform();}
  };
  stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=e=>pointers.delete(e.pointerId);
  stage.onclick=e=>{
    const id=e.target.closest('.mem-node')?.dataset.key;
    if(id&&(!dragged||!e.detail))choose(id);
  };
  stage.onwheel=e=>{e.preventDefault();const p=point(e);zoom(scale*Math.exp(-e.deltaY*.002),p.x,p.y);};
  layout();draw();
  const home=nodes.map(n=>[n.x,n.y]);
  return {stage,zoom:step=>zoom(scale*step),reset(){
    nodes.forEach((n,i)=>[n.x,n.y]=home[i]);scale=1/size;tx=ty=0;transform();draw();
  }};
}
