// Work entirely on-device until the user approves individual square previews.
function screenshotCells(canvas){
  const {width:w,height:h}=canvas,scale=w/1320,side=Math.round(239*scale),step=358.5*scale;
  const pixels=canvas.getContext('2d').getImageData(0,0,w,h).data;
  const stride=Math.max(1,Math.round(3*scale));
  const ink=(x,y)=>{
    const i=4*(w*y+x);
    return Math.min(pixels[i],pixels[i+1],pixels[i+2])<226;
  };
  // The four-column WeChat shop has blank gutters. Exclude banners, captions and controls.
  const bands=[];
  for(let y=0;y<h;y++){
    let count=0,gutter=0;
    for(let x=0;x<w;x+=stride){
      if(!ink(x,y))continue;
      count++;
      if((x/scale)%312<68||x/scale>1260)gutter++;
    }
    if(count<=w/stride*.016||gutter>=w/stride*.019)continue;
    const last=bands.at(-1);
    if(!last||y-last.end>side*.09)bands.push({start:y,end:y});else last.end=y;
  }
  const centers=bands.filter(b=>b.end-b.start>side*.44&&b.end-b.start<side*1.22).map(b=>(b.start+b.end)/2);
  let best=[];
  for(const center of centers){
    const run=[center];
    for(const y of centers)if(Math.abs(y-run.at(-1)-step)<side*.22)run.push(y);
    if(run.length>best.length)best=run;
  }
  if(best.length<2)return [];
  const offsets=best.map((center,i)=>center-step*i).sort((a,b)=>a-b);
  const middle=Math.floor(offsets.length/2);
  const center=(offsets[middle]+offsets[Math.floor((offsets.length-1)/2)])/2;
  const top=Math.round(center-(side-1)/2);
  const cells=[];
  for(let row=0;row<best.length;row++){
    const y=Math.round(top+row*step);
    if(y<0||y+side>h)continue;
    for(let col=0;col<4;col++){
      const x=Math.round((72+312*col)*scale);
      let count=0;
      for(let a=x;a<x+side;a+=stride)for(let b=y;b<y+side;b+=stride)if(ink(a,b))count++;
      if(count>side*side/(stride*stride)*.015)cells.push([x,y,side,side]);
    }
  }
  return cells;
}

function screenshotPanel({el,button,request,refresh,dialog}){
  const panel=el('section','sshot'),picker=el('input'),choose=button('选择截图','st-primary',()=>picker.click());
  picker.type='file';picker.multiple=true;picker.accept='image/png,image/jpeg,image/webp';picker.hidden=true;
  const message=el('p','st-note'),pages=el('div','sshot-pages'),preview=el('div','sshot-grid');
  message.setAttribute('role','status');
  const fields=el('div','sshot-fields');
  function field(label,placeholder){
    const input=el('input');input.placeholder=placeholder;input.maxLength=40;input.setAttribute('aria-label',label);
    fields.append(input);return input;
  }
  const series=field('系列名','系列名 · 截图收藏'),author=field('作者','作者 · 我们'),number=field('期数','期数');
  number.inputMode='numeric';number.maxLength=5;
  const controls=el('div','st-footer'),all=button('全选','st-all',()=>{
    const value=tiles.some(t=>!t.selected);for(const t of tiles)t.selected=value;update();
  }),save=button('加入共享库','st-primary',upload);
  controls.append(all,save);
  const toolbar=el('div','sshot-tools'),clear=button('清空','st-all',()=>reset());
  toolbar.append(choose,picker,clear);
  panel.append(el('p','st-info','选微信表情专辑截图，自动拆成静态表情。点掉不需要的图，只上传勾选的裁片。'),toolbar,fields,pages,preview,message,controls);
  let sheets=[],tiles=[],busy=false;
  function update(){
    const n=tiles.filter(t=>t.selected).length;
    choose.disabled=clear.disabled=busy;clear.hidden=fields.hidden=!sheets.length;
    choose.textContent=sheets.length?'继续添加':'选择截图';
    for(const t of tiles)t.btn.setAttribute('aria-pressed',String(t.selected));
    all.textContent=n===tiles.length?'取消全选':'全选';controls.hidden=!tiles.length;
    save.textContent=`加入共享库 · ${n} 张`;save.disabled=busy||!n;all.disabled=busy;
    for(const field of fields.children)field.disabled=busy;
    pages.inert=preview.inert=busy;
  }
  function reset(){
    for(const sheet of sheets)URL.revokeObjectURL(sheet.url);
    sheets=[];tiles=[];pages.replaceChildren();preview.replaceChildren();message.textContent='';update();
  }
  function render(){
    tiles=sheets.flatMap(s=>s.tiles);preview.replaceChildren(...tiles.map(t=>t.btn));update();
  }
  function split(sheet,image,cells){
    const canvas=el('canvas'),ctx=canvas.getContext('2d');
    sheet.tiles=cells.map(([x,y,w,h],i)=>{
      const size=Math.max(80,Math.min(384,Math.round(Math.max(w,h)))),factor=size/Math.max(w,h);
      canvas.width=canvas.height=size;ctx.fillStyle='white';ctx.fillRect(0,0,size,size);
      ctx.drawImage(image,x,y,w,h,(size-w*factor)/2,(size-h*factor)/2,w*factor,h*factor);
      const img=el('img');img.src=canvas.toDataURL('image/png');img.alt=`第 ${sheets.indexOf(sheet)+1} 张截图 · ${i+1}`;
      const t={selected:true,img};t.btn=button('','st-send',()=>{if(!busy){t.selected=!t.selected;update()}});
      img.className='st-image';t.btn.append(img);return t;
    });
    canvas.width=canvas.height=0;
    sheet.label.textContent=`截图 ${sheets.indexOf(sheet)+1} · ${cells.length} 张`;render();
  }
  function manual(sheet){
    const box=el('dialog','st-import sshot-adjust'),image=el('img'),frame=el('div','sshot-frame'),rect=el('div','sshot-rect');
    image.src=sheet.url;image.alt='框选表情区域';image.draggable=false;frame.append(image,rect);
    let area=[0,0,1,1],start;
    function point(e){
      const b=frame.getBoundingClientRect(),limit=v=>Math.min(1,Math.max(0,v));
      return [limit((e.clientX-b.left)/b.width),limit((e.clientY-b.top)/b.height)];
    }
    frame.onpointerdown=e=>{start=point(e);frame.setPointerCapture(e.pointerId)};
    frame.onpointermove=e=>{
      if(!start)return;
      const [x,y]=point(e),[a,b]=start;
      area=[Math.min(x,a),Math.min(y,b),Math.abs(x-a),Math.abs(y-b)];draw();
    };
    frame.onpointerup=frame.onpointercancel=()=>{start=null};
    function draw(){
      const [x,y,w,h]=area;
      Object.assign(rect.style,{left:x*100+'%',top:y*100+'%',width:w*100+'%',height:h*100+'%',backgroundSize:`${100/cols.value}% ${100/rows.value}%`});
    }
    const settings=el('div','sshot-settings');
    function count(name){
      const select=el('select');select.setAttribute('aria-label',name);
      for(let i=1;i<=8;i++)select.append(new Option(i+name,i));
      select.onchange=draw;settings.append(select);return select;
    }
    const cols=count('列'),rows=count('行'),notice=el('small'),actions=el('div','st-footer');
    settings.append(button('重置','st-all',()=>{area=[0,0,1,1];draw()}));
    actions.append(button('取消','st-all',()=>box.close()),button('预览裁片','st-primary',()=>{
      const [x,y,w,h]=area,cw=w*image.naturalWidth/cols.value,ch=h*image.naturalHeight/rows.value;
      if(Math.min(cw,ch)<40){notice.textContent='框选的区域太小了，请重新拖动。';return}
      const cells=[];
      for(let j=0;j<rows.value;j++)for(let i=0;i<cols.value;i++)cells.push([x*image.naturalWidth+i*cw,y*image.naturalHeight+j*ch,cw,ch]);
      split(sheet,image,cells);message.textContent='请检查裁片，点掉不需要的图。';box.close();
    }));
    box.append(el('strong','','拖动框选区域，按行列拆分'),frame,settings,notice,actions);
    box.onclose=()=>box.remove();dialog.append(box);draw();box.showModal();
  }
  picker.onchange=async()=>{
    const files=[...picker.files];picker.value='';if(!files.length||busy)return;
    if(sheets.length+files.length>6){message.textContent='每次最多选 6 张截图，请分批导入。';return}
    busy=true;update();let failed=0;
    for(const file of files){
      message.textContent='正在本机拆分截图…';
      const img=el('img'),canvas=el('canvas'),url=URL.createObjectURL(file);
      try{
        img.src=url;await img.decode();
        const w=img.naturalWidth,h=img.naturalHeight;
        if(w*h>16000000||Math.min(w,h)<60||Math.max(w,h)>16384)throw Error();
        canvas.width=w;canvas.height=h;canvas.getContext('2d').drawImage(img,0,0);
        const cells=screenshotCells(canvas),sheet={url,tiles:[]};
        const label=button('','st-more',()=>manual(sheet));sheet.label=label;
        sheets.push(sheet);pages.append(label);
        if(cells.length&&cells.length<=64)split(sheet,canvas,cells);
        else if(Math.min(w,h)/Math.max(w,h)>.78)split(sheet,canvas,[[0,0,w,h]]);
        else label.textContent=`截图 ${sheets.length} · 请框选`;
      }catch{failed++;URL.revokeObjectURL(url)}
      finally{canvas.width=canvas.height=0}
    }
    busy=false;update();
    message.textContent=(failed?`${failed} 张无法读取，请选择常规 PNG 或 JPG 截图。`:'')+(sheets.length?'点「截图」可手动框选、调整行列。':'');
    if(!dialog.open)reset();
  };
  async function upload(){
    if(busy)return;
    if(!/^\d{0,5}$/.test(number.value)){message.textContent='期数请填数字，也可以留空。';return}
    const meta={series:series.value.trim()||'截图收藏',author:author.value.trim()||'我们',number:Number(number.value)};
    const chosen=tiles.filter(t=>t.selected);let added=0,duplicates=0,pack;
    busy=true;update();
    try{
      for(let i=0;i<chosen.length;i+=8){
        const part=chosen.slice(i,i+8);message.textContent=`正在保存 ${i+1}–${i+part.length} / ${chosen.length}`;
        const r=await request('/upload',{...meta,tiles:part.map(t=>t.img.src.split(',')[1])});
        added+=r.added;duplicates+=r.duplicates;if(r.added||!pack)pack=r.pack;
        for(const t of part)t.selected=false;
      }
      reset();message.textContent=`已加入 ${added} 张 · 跳过重复 ${duplicates} 张`;
    }catch(e){message.textContent=`已加入 ${added} 张。${e.message} 未完成的可以重试。`}
    finally{busy=false;if(pack)refresh(pack);if(!dialog.open)reset();update()}
  }
  dialog.addEventListener('close',()=>{if(!busy)reset()});update();return panel;
}
