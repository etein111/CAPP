// Artwork source in 288-point stage coordinates. Drawn once at 2x by activities.py.
async function drawActivity(pet,act,source,head,eyes) {
  const canvas=document.createElement('canvas');canvas.width=canvas.height=576;
  const c=canvas.getContext('2d');c.scale(2,2);c.lineJoin=c.lineCap='round';
  const ink='#654434',white='#fff7eb',peach='#ffa399',gold='#ffce59',red='#ed6654',mint='#8ad5bb',blue='#8ecfe4';
  const fur=({cat:'#fff5e9',tusong:'#ffe6c6',samoyed:'#fff8ee',pig:'#ffd8cf'})[pet];
  function p(d,f,w=3.8,l=ink){const a=typeof d==='string'?new Path2D(d):d;
    if(f){c.fillStyle=f;c.fill(a)}if(w){c.strokeStyle=l;c.lineWidth=w;c.stroke(a)}}
  function o(x,y,w,h,f,b=0){let a=new Path2D();a.ellipse(x,y,w,h,0,0,Math.PI*2);p(a,f,b)}
  function box(x,y,w,h,r,f,b=3.5){let a=new Path2D();a.roundRect(x,y,w,h,r);p(a,f,b)}
  function line(d,f=ink,w=3){p(d,null,w,f)}
  function at(x,y,r,fn){c.save();c.translate(x,y);c.rotate(r);fn();c.restore()}
  function star(x,y,s){at(x,y,0,()=>{c.scale(s,s);p('M0 -14Q3 -3 11 0Q2 4 0 14Q-4 3 -11 0Q-2 -3 0 -14Z',gold,2.7)})}
  function paw(x,y,r=0,pads=false){at(x,y,r,()=>{
    o(0,0,14,17,fur,4);if(!pads)return;
    o(0,4,6,5,peach);for(let i=-1;i<=1;i++)o(i*6,-6+Math.abs(i)*2,2.4,3,peach);
  })}
  const art=new Image();art.src=source;await art.decode();
  const [hx,hy,,mask]=head;
  const [x,y,r]=({outing:[116,119,-.11],hotpot:[144,101,.075],lesson:[145,107,-.055]})[act];
  const tilt=r+({cat:0,samoyed:.23,tusong:.105,pig:0})[pet],k=pet==='cat'?.91:.89;
  let points;
  function face(){at(x,y,tilt,()=>{
    c.scale(k,k);c.translate(-hx,-hy);
    points=eyes.map(([u,v])=>{const m=c.getTransform().transformPoint({x:u/2,y:v/2});return [Math.round(m.x),Math.round(m.y)]});
    c.save();c.clip(new Path2D(mask));c.drawImage(art,0,0,288,288);c.restore();
    line(mask.split('L')[0].split('V')[0],ink,4.6);
  })}
  function bunny(){
    at(216,164,.12,()=>{
      o(16,52,10,10,white,3);o(-11,56,10,8,white,3);o(0,39,21,19,mint,3.5);
      line('M-14 41H13',white,5);
      p('M-31 -8Q-27 -18 -16 -19C-33 -62 -8 -69 -4 -22L6 -22C8 -65 34 -62 18 -17C47 -9 44 30 0 29Q-44 27 -31 -8Z',white,4);
      line('M-11 -26L-15 -41M14 -25L18 -40','#ffb7b1',5);
      for(const i of [-1,1]){o(i*11,2,3,4,ink);o(i*20,9,6,4,peach)}
      line('M-3 7L3 12M3 7L-3 12',ink,2.3);
      p('M-23 -16Q-9 -24 0 -17Q17 -25 22 -16L17 -7L0 -13L-17 -7Z',red,2.6);o(0,-15,5,5,gold,2);
      o(22,31,7,9,white,3);o(-23,33,7,9,white,3);
    });
  }
  function outing(){
    // Two travellers step in opposite phases. The camera hangs in front of the strap.
    box(61,142,55,67,15,'#e59848',4);box(56,163,27,34,9,gold,3);
    o(94,215,18,14,fur,4);at(148,207,-.58,()=>o(0,0,17,19,fur,4));
    p('M75 149Q122 121 155 146Q178 184 158 208Q110 223 74 201Q61 182 75 149Z',gold,4);
    line('M77 181Q110 196 162 181',white,6);
    line('M79 144L117 191L153 143',ink,9);line('M79 144L117 191L153 143',mint,4);
    face();bunny();
    paw(57,163,-.46,true);paw(166,180,.92);
    at(111,190,.13,()=>{
      box(-13,-19,24,13,4,'#655f72',3);box(-30,-14,60,34,8,'#73c5c4',4);
      box(-27,-10,54,10,4,white,0);box(15,-11,9,6,2,gold,2);
      o(-3,4,14,14,white,3);o(-3,4,9,9,'#51566c',2);o(-6,1,3,3,white);
    });
    star(221,78,.85);star(240,94,.45);
    line('M27 191L43 190M33 202L49 200',ink,3.5);
  }
  function hotpot(){
    o(144,178,59,49,red,4);face();
    // Enamel pot, split stock and a tiny gas burner.
    box(90,211,110,21,8,'#545771',4);o(145,224,7,5,gold,2.6);
    for(const i of [-1,1])box(133+i*79,184,23,15,6,gold,4);
    p('M66 182Q69 217 96 220Q147 229 197 218Q219 213 222 182Z','#e85847',4.4);
    line('M83 204Q111 220 184 213','#ff9b6a',4);
    o(144,183,78,22,white,4);o(144,183,71,16,'#ffcc68');
    p('M142 167C185 177 112 189 143 199C218 200 251 171 142 167Z',red,0);
    line('M142 167C185 177 112 189 143 199',white,4);
    p('M88 184C69 174 85 163 94 170C89 153 107 150 108 169C121 157 131 175 111 186Z','#a5dc79',3);
    line('M94 176L103 182L103 168','#63915e',2.4);
    for(const [u,v] of [[123,181],[114,190],[164,189]])o(u,v,7,6,'#fff0ce',2.2);
    o(182,176,14,10,'#be7953',2.8);line('M175 172L188 180M186 172L177 180',white,2.8);
    for(const [u,v] of [[193,185],[132,192],[155,177],[91,187]])o(u,v,3,2,white);
    paw(205,157,.8);
    // Chopsticks holding a marbled beef curl.
    line('M41 118L121 152M36 135L119 153',ink,6);line('M41 118L121 152M36 135L119 153',gold,2.3);
    paw(73,146,.68);
    at(116,152,.17,()=>{
      p('M-13 -3Q-1 -11 12 -4L11 11Q0 18 -14 11Z','#ff8981',3);
      line('M-6 -4L-7 10M3 -5L4 11',white,3);
    });
    line('M235 158C246 146 223 141 235 128M247 170Q256 162 248 154','#b48b73',3.7);
  }
  function lesson(){
    // The blackboard peeks past the raised paw, away from the hat.
    at(209,107,.06,()=>{
      box(-46,-50,96,107,8,'#f0ae66',4);box(-39,-43,82,88,3,'#4f907e',2.8);
      line('M15 -27L27 -33V-14M9 -3H35M13 12H32M22 3V21M12 31H33',white,3.5);
      box(16,39,21,6,2,white,2);
    });
    o(145,179,56,48,blue,4);face();
    line('M97 156L62 141',ink,27);line('M97 156L62 141',fur,19);paw(61,133,-.44,true);
    line('M39 117L29 108M48 109L44 95',ink,4);
    box(67,194,155,37,5,'#d68d54',4);
    box(80,204,129,19,4,'#ffbf80',2.5);line('M133 214H155',ink,3.5);
    p('M65 175H224L243 196Q246 204 236 205H52Q41 204 46 196Z','#ffd18c',4);
    p('M82 176H207L220 199H70Z','#679ce3',3);
    p('M85 172Q114 165 145 175Q171 166 203 171L216 194Q179 189 145 198Q115 189 74 194Z',white,3);
    line('M145 175V197');line('M95 179L129 180M90 185L124 186M159 180L186 177M159 186L193 183','#aaacbd',2.5);
    p('M114 190L114 205L120 200L126 205V191Z',red,1.7);
    at(198,159,.49,()=>{
      box(-5,-36,11,51,3,gold,3);box(-5,-36,11,10,2,peach,2);
      p('M-5 14L1 29L6 14Z',white,2.8);o(1,26,2,3,ink);
    });paw(203,166,.85);star(44,73,.62);
  }
  ({outing,hotpot,lesson})[act]();
  const pixels=c.getImageData(0,0,576,576),data=pixels.data;
  let l=576,t=576,right=0,b=0,seed=19;
  // Fine paper grain to match the crayon outlines on the idle sprites.
  for(let i=0;i<data.length;i+=4){
    if(!data[i+3])continue;
    const u=i/4%576,v=Math.floor(i/2304);
    l=Math.min(u,l);t=Math.min(v,t);right=Math.max(u,right);b=Math.max(v,b);
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    const noise=(seed/4294967296-.5)*13;
    for(let j=0;j<3;j++)data[i+j]+=noise;
  }
  c.putImageData(pixels,0,0);
  return {png:canvas.toDataURL(),points,bounds:{x:l,y:t,width:right-l+1,height:b-t+1}};
}
