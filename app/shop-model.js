// A 2.5D turntable: the camera orbits a planted, tiered base. The painted
// shop and visitors are camera-facing cutouts, sorted by their ground depth.
const shopModel=(()=>{
  'use strict';
  const cache=new Map(),tau=Math.PI*2;
  function texture(sheet){
    if(!cache.has(sheet)){
      const image=new Image();image.src=`market-art/${sheet}.webp`;
      cache.set(sheet,image);
    }
    return cache.get(sheet);
  }
  const themes={food:['#f89066','#ffdfa7'],garden:['#90b963','#eff4af'],craft:['#c18bce','#f3d3ea'],
    voyage:['#59b9cb','#b6ecf1'],resort:['#65ac85','#e0eca0'],arts:['#e6889b','#f6c4b5']};
  return function shopModel(plot,initial){
    const canvas=document.createElement('canvas');canvas.width=936;canvas.height=720;
    canvas.className='m-sculpture';canvas.tabIndex=0;canvas.role='img';
    const ctx=canvas.getContext('2d'),[accent,ground]=themes[plot.industry];
    let angle=.18,level,night=false,down=null,shop;
    const visitors=['cat','dog'].map(petAvatar);
    function watch(image){
      if(!image.complete)image.addEventListener('load',render,{once:true});
    }
    function render(){
      ctx.resetTransform();ctx.clearRect(0,0,936,720);ctx.translate(468,467);ctx.scale(2,2);
      ctx.lineJoin='round';ctx.strokeStyle=night?'#493146':'#935941';ctx.lineWidth=1.25;
      function oval(x,y,w,h,fill,stroke=true){
        ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,tau);ctx.fillStyle=fill;ctx.fill();if(stroke)ctx.stroke();
      }
      function location(a,r=1){return [Math.cos(a+angle)*143*r,Math.sin(a+angle)*55*r];}
      function paint(image,index,cols,x,y,size,shear=0){
        if(image instanceof HTMLCanvasElement){
          ctx.save();ctx.translate(x,y);ctx.transform(1,0,shear,1,0,0);ctx.drawImage(image,-size/2,-size,size,size);ctx.restore();return;
        }
        if(!image.naturalWidth)return;
        const tile=image.naturalWidth/cols;
        ctx.save();ctx.translate(x,y);ctx.transform(1,0,shear,1,0,0);
        ctx.drawImage(image,index%cols*tile,Math.floor(index/cols)*tile,tile,tile,-size/2,-size,size,size);
        ctx.restore();
      }
      // The edge of the display has a rotating pattern of brass inlays.
      oval(0,24,170,67,'#5a37252b',false);
      oval(0,17,171,66,'#996046');oval(0,12,171,66,accent);
      for(let j=0;j<30;j++){
        const [x,y]=location(j*tau/30,1.18);
        if(y>0)oval(x,y+9,2.4,2.4,'#ffe5a4',false);
      }
      oval(0,0,172,67,'#ffeac0');oval(0,0,164,62,night?'#588078':ground);
      oval(0,0,143,53,night?'#4e5763':'#f7d7a6');
      oval(0,0,130,47,night?'#857078':'#fff1d2',false);
      const items=[];
      function add(a,r,draw){const [x,y]=location(a,r);items.push({x,y,draw});}
      function flower(x,y){
        oval(x,y,11,4,'#3d443a31',false);
        oval(x,y-7,10,9,night?'#407065':'#70ae6d');oval(x-4,y-11,8,7,night?'#628569':'#a1ce69');
        oval(x-6,y-13,3,3,'#fff3c0',false);oval(x+2,y-9,3,3,accent,false);
      }
      function lamp(x,y){
        oval(x,y,8,3,'#58372844',false);ctx.fillStyle='#87553b';ctx.fillRect(x-2,y-31,4,30);
        ctx.save();if(night){ctx.shadowColor='#ffb633';ctx.shadowBlur=24;}
        oval(x,y-33,8,10,night?'#fff591':'#fff1c2');ctx.restore();
        oval(x,y-41,9,3,accent);oval(x,y-44,2,2,'#ffcf55');
      }
      for(let j=0;j<12;j++){
        if(j===3||j===9)continue;
        add(j*tau/12,1.02,j%3===0?lamp:flower);
      }
      for(const p of [0,1])add((p?.25:.75)*Math.PI,.86,(x,y)=>{
        oval(x,y,26,7,'#5b392537',false);paint(visitors[p],0,1,x,y+16,80);
      });
      items.push({x:0,y:0,draw:()=>{
        const size=155+level*10;
        oval(0,14,size*.47,20,'#6037423b',false);
        ctx.save();
        if(night){ctx.shadowBlur=32;ctx.shadowColor='#ffdb79';}
        paint(shop,plot.art,5,0,20,size,Math.sin(angle)*.075);
        ctx.restore();
      }});
      for(const item of items.sort((a,b)=>a.y-b.y))item.draw(item.x,item.y);
    }
    function setLevel(n){
      level=Math.max(n,1);shop=plot.building!=null?worldBuilding(plot,level):texture(level===2?'shops':`rank${level}`);watch(shop);
      canvas.setAttribute('aria-label',`${Market.title(plot,level)}，左右拖动或用方向键旋转展台`);render();
    }
    canvas.onpointerdown=e=>{down={id:e.pointerId,x:e.clientX,a:angle};canvas.setPointerCapture(e.pointerId);};
    canvas.onpointermove=e=>{if(down?.id===e.pointerId){angle=down.a+(e.clientX-down.x)*tau/canvas.clientWidth;render();}};
    canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>{down=null;};
    canvas.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();angle+=e.key==='ArrowRight'?.25:-.25;render();}};
    visitors.forEach(watch);setLevel(initial);
    return {canvas,setLevel,lights(enabled){night=enabled;render();}};
  };
})();
