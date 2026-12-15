// Orthographic shop diorama. Coordinates are (east, south, height); the
// visible vertical faces are selected again for every angle of the camera.
function shopModel(plot,initial,full=false){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=full?760:400;
  canvas.className='m-sculpture';canvas.tabIndex=0;canvas.role='img';
  canvas.setAttribute('aria-label',`${plot.name}立体模型，左右拖动或用方向键旋转`);
  const ctx=canvas.getContext('2d'),tau=Math.PI*2;
  let angle=.59,level=Math.max(1,initial),night=false,down=null;
  const palette=Market.colors[plot.d];
  function tone(hex,amount){
    const rgb=parseInt(hex.slice(1),16);
    return `rgb(${[16,8,0].map(n=>Math.round(Math.min(255,((rgb>>n)&255)*amount))).join(',')})`;
  }
  function render(){
    const c=Math.cos(angle),s=Math.sin(angle),unit=canvas.width/(level>=4?245:213);
    const proj=([x,y,z])=>[x*c-y*s,(x*s+y*c)*.46-z*.89];
    ctx.resetTransform();ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.translate(canvas.width/2,canvas.height*(level===5?.755:level===4?.7:.68));ctx.scale(unit,unit);
    ctx.lineCap=ctx.lineJoin='round';ctx.strokeStyle=night?'#493c49':'#72513c';
    function face(vertices,color,width=1.7){
      ctx.beginPath();for(const v of vertices)ctx.lineTo(...proj(v));ctx.closePath();
      ctx.fillStyle=color;ctx.fill();if(width){ctx.lineWidth=width;ctx.stroke();}
    }
    function ball(v,r,color,aspect=1){
      ctx.beginPath();ctx.ellipse(...proj(v),r,r*aspect,0,0,tau);ctx.fillStyle=color;ctx.fill();ctx.lineWidth=1.5;ctx.stroke();
    }
    function block(x,y,z,w,d,h,color,bays){
      const a=x-w/2,b=x+w/2,f=y+d/2,r=y-d/2,top=z+h;
      for(const side of [0,1]){
        const sign=Math.sign(side?c:s)||1;
        if(Math.abs(side?c:s)<.002)continue;
        const length=side?w:d;
        const wall=(u,v)=>side?[x+u,y+sign*d/2,z+v]:[x+sign*w/2,y+u,z+v];
        function inset(l,low,right,high,fill,stroke=1){
          face([wall(l,low),wall(right,low),wall(right,high),wall(l,high)],fill,stroke);
        }
        inset(-length/2,0,length/2,h,tone(color,(side?.99:.84)*(night?.7:1)),1.9);
        if(!bays)continue;
        const k=side?3:2,space=length/k;
        for(let j=0;j<k;j++){
          const u=-length/2+space*(j+.5),door=j===1&&side&&sign>0&&z<10;
          const l=u-space*.34,right=u+space*.34,base=door?0:h*.25;
          inset(l-1.6,base-1,right+1.6,h*.86,'#fff4cd');
          inset(l,base,right,h*.79,door?'#a07655':night?'#ffcf69':'#86c0c6');
          inset(l+1,base+2,l+3,h*.70,night?'#fff2b3':'#cbf1e8',0);
          if(door)ball(wall(right-2,7),1.6,'#f5cb74');
          else {inset(u-.65,base,u+.65,h*.79,'#fff2d3',.4);inset(l-2,base-2,right+2,base,'#d08b62',.8);}
        }
      }
      face([[a,r,top],[b,r,top],[b,f,top],[a,f,top]],tone(color,night?.91:1.08));
    }
    function shrub(x,y,z,big){
      block(x,y,z,12,12,10,'#c88259');block(x,y,z+9,15,15,4,'#e69c77');
      if(big)block(x,y,z+12,4,4,15,'#a86c45');
      const height=z+(big?32:18),size=big?14:9;
      ball([x,y,height],size,night?'#568877':'#78ae63',1.12);
      ball([x-2,y,height+size*.68],size*.73,night?'#649881':'#a6c96e');
      ball([x+size*.45,y+size*.45,height+2],2.7,'#ffd580');
    }
    block(0,0,-10,129,111,9,'#c28859');block(0,0,-2,132,114,4,night?'#7c906d':'#aed588');
    block(0,0,2,104,101,3,'#edc995');
    const plants=[[-54,32,true],[54,-31,true],[51,34,false],[-53,-37,false]];
    for(const [x,y,big] of plants)if(x*s+y*c<0)shrub(x,y,3,big);
    const cream='#ffe8bd';
    if(level===1){
      block(0,0,5,82,62,25,cream,true);
      for(const x of [-36,36])for(const y of [-27,27])block(x,y,30,4,4,18,'#c08f66');
      block(0,0,46,98,76,8,palette);
      for(let j=0;j<9;j++){
        const x=-49+j*98/9,cloth=j%2?'#fff3cb':palette;
        for(const sign of [-1,1]){
          if(c*sign<-.55)continue;
          face([[x,0,73],[x+98/9,0,73],[x+98/9,sign*39,54],[x,sign*39,54]],cloth,1.1);
          face([[x,sign*39,54],[x+98/9,sign*39,54],[x+98/9,sign*39,42],[x,sign*39,42]],cloth,1.1);
        }
      }
      const edge=s>0?49:-49;face([[edge,-39,54],[edge,39,54],[edge,0,73]],palette);
    }else{
      block(0,0,5,84,69,32,cream,true);block(0,0,37,92,77,6,palette);
      const floors=level-2;
      for(let k=0;k<floors;k++){
        const z=43+27*k;
        block(0,0,z,80,66,24,k%2?'#f9d6a2':cream,true);block(0,0,z+24,86,72,3,palette);
      }
      const base=43+27*floors;
      block(0,0,base,94,80,5,'#bd8158');
      const roof=base+5,peak=roof+(level>3?12:29);
      for(const side of [-1,1]){
        if(side*c>-.65)face([[-47,40*side,roof],[47,40*side,roof],[32,0,peak],[-32,0,peak]],tone(palette,side===1?1:1.06));
        if(side*s>-.45)face([[47*side,-40,roof],[47*side,40,roof],[32*side,0,peak]],tone(palette,.86));
      }
      block(0,0,peak,68,5,4,palette);
      if(level===3)block(-23,0,peak,12,12,15,'#d9936c');
      if(level===4){block(0,0,peak,43,26,13,cream,true);block(0,0,peak+13,49,31,4,palette);}
      if(level===5){
        block(0,0,peak,8,8,19,'#956747');
        const star=Array.from({length:10},(_,i)=>{
          const a=i*tau/10,r=i%2?8:16;
          return [r*Math.sin(a)*c,-r*Math.sin(a)*s,peak+25+r*Math.cos(a)];
        });face(star,'#ffda67');
      }
    }
    for(const [x,y,big] of plants)if(x*s+y*c>=0)shrub(x,y,3,big);
  }
  canvas.onpointerdown=e=>{down={id:e.pointerId,x:e.clientX,a:angle};canvas.setPointerCapture(e.pointerId);};
  canvas.onpointermove=e=>{if(down?.id===e.pointerId){angle=down.a+(e.clientX-down.x)*tau/canvas.clientWidth;render();}};
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>{down=null;};
  canvas.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();angle+=e.key==='ArrowRight'?.25:-.25;render();}};
  render();
  return {canvas,setLevel(n){level=n;render();},lights(toggle){night=toggle;render();}};
}
