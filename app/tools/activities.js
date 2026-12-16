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
  const [x,y,r]=({outing:[116,119,-.11],hotpot:[144,101,.075],lesson:[145,107,-.055],
    chores:[156,108,-.11],miss:[140,111,.14],shopping:[144,104,-.06],
    drowsy:[133,127,-.22],subway:[139,113,.07],cold:[144,107,-.05],workout:[144,104,-.06]})[act];
  const tilt=r+({cat:0,samoyed:.23,tusong:.105,pig:0})[pet],k=pet==='cat'?.91:.89;
  let points;
  function face(){at(x,y,tilt,()=>{
    c.scale(k,k);c.translate(-hx,-hy);
    points=eyes.map(([u,v])=>{const m=c.getTransform().transformPoint({x:u/2,y:v/2});return [Math.round(m.x),Math.round(m.y)]});
    c.save();c.clip(new Path2D(mask));c.drawImage(art,0,0,288,288);c.restore();
    line(mask.split('L')[0].split('V')[0],ink,4.6);
    if(act==='drowsy'){
      const angle=Math.atan2(eyes[1][1]-eyes[0][1],eyes[1][0]-eyes[0][0]);
      for(const [u,v] of eyes)at(u/2,v/2,angle,()=>{
        c.save();c.beginPath();c.ellipse(0,0,8,11,0,0,7);c.clip();
        c.drawImage(art,u+15,v-22,2,44,-9,-11,18,22);c.restore();
        line('M-7 0Q0 6 7 0',ink,3.8);
      });
    }
  })}
  function heart(x,y,k,r=0){
    at(x,y,r,()=>{
      c.scale(k,k);
      p('M0 26C-7 19 -35 3 -27 -14Q-18 -31 0 -14Q17 -31 27 -14C37 4 9 20 0 26Z','#ff7783',2.6);
      line('M-20 -9Q-18 -16 -12 -15','#ffe0d8',4);
    });
  }
  function suit(x,color,sitting=false){
    if(!sitting)for(const i of [-1,1])o(x+i*26,215,18,13,fur,4);
    p(`M${x-43} 141q-19 31 -5 65q48 14 96 0q14 -34 -5 -65Z`,color,4);
    line(`M${x-47} 197q47 14 94 0`,white,6);
    if(sitting)for(const i of [-1,1])at(x+i*42,211,-i*.6,()=>{
      o(0,0,18,20,fur,4);o(0,4,8,6,peach);
      for(const j of [-1,0,1])o(j*7,-6+Math.abs(j)*2,2.8,3,peach);
    });
  }
  function workout(){
    suit(144,'#64c6bc');
    line('M104 156L103 190M184 156L185 190',white,5);
    p('M146 160L129 181H142L139 195L159 173H146L151 160Z',gold,2.5);
    for(const side of [-1,1]){
      const arm=`M${144+side*44} 164q${side*24} 24 ${side*38} -12`;
      line(arm,ink,30);line(arm,fur,22);
    }
    face();
    for(const side of [-1,1])at(144+side*83,150,side*.11,()=>{
      box(-40,-5,80,11,5,'#ddd6ee',3);
      for(const d of [-1,1])at(d*26,0,0,()=>{
        box(d*9-5,-15,10,30,5,'#8986bb',3);
        box(-8,-23,16,46,7,'#a7a4e7',3.6);
        line('M-3 -14V-7','#eeeaff',3.3);
      });
      box(-11,9,22,14,5,red,3);line('M-8 16H8',white,3);
      paw(0,0,.1*side);line('M-5 -12V-7M4 -12V-7',ink,2.2);
    });
    star(43,90,.87);star(59,71,.53);
    p('M224 69Q228 49 238 53C253 61 232 67 224 69Z',blue,3);
    o(244,79,5,4,blue,2.6);
    line('M42 192L34 201M54 199L51 210M238 198L241 209M249 190L257 198',ink,3.5);
  }
  function chores(){
    suit(151,mint);face();
    // A little striped pail with a mountain of suds.
    p('M193 179L201 224Q224 232 248 224L255 179Z',blue,4);
    line('M201 210Q224 219 247 210',white,5);
    line('M195 182Q219 125 253 182',ink,4);
    for(const [u,v,s] of [[210,175,12],[226,168,15],[243,175,11]])o(u,v,s,s,'#fafcff',3);
    box(190,178,68,12,6,'#86badc',3.5);
    for(const [u,v,s] of [[238,139,7],[251,120,10],[50,150,9]]){
      o(u,v,s,s,'#c7eff5',2.5);o(u-2,v-2,2.5,2.5,white);
    }
    paw(195,160,.58);
    // Mop head, wooden shaft and the paw gripping it.
    line('M103 120L67 211',ink,12);line('M103 120L67 211','#ffc474',5);
    paw(95,164,.43);
    p('M57 202Q31 203 24 225Q30 234 42 229Q53 238 68 231Q84 238 94 231Q107 233 111 226Q107 205 77 202Z','#fff4da',4);
    line('M44 227L51 216M67 228V215M91 228L85 217','#d39d75',3);
    box(49,197,37,12,5,mint,3.4);star(47,112,.95);star(68,81,.6);
  }
  function miss(){
    suit(144,'#e89caf',true);face();
    heart(144,181,1.47,-.06);
    line('M140 205L145 209L151 204M161 198L167 192','#ffc6bb',2.8);
    paw(104,176,-.66);paw(185,180,.68);
    heart(221,65,.65,.22);heart(243,35,.35,.31);
    at(54,147,-.31,()=>{
      box(-23,-14,46,30,6,white,3);
      line('M-20 -10L0 4L20 -10');heart(0,4,.27);
    });
    line('M24 148L14 150M30 159L22 163',ink,2.4);
  }
  function shopping(){
    suit(144,'#ffb880');face();
    for(const i of [-1,1])at(144+i*80,190,-i*.13,()=>{
      if(i<0){
        at(-14,-25,-.32,()=>{
          box(-10,-28,20,55,10,'#ebb064',3.5);
          line('M-6 -17L2 -12M-6 -5L2 0M-6 7L2 12','#fff0b8',3.2);
        });
        o(10,-18,13,14,red,3);line('M9 -29L11 -36',ink,3);
        p('M10 -32Q12 -44 25 -41Q23 -31 10 -32Z',mint,2);
      }else{
        box(-24,-28,50,24,4,'#b793d9',3);box(-27,-33,56,10,3,'#dbbdf8',3);
        p('M0 -32C-30 -44 -10 -58 0 -36C13 -58 29 -44 0 -32Z',peach,3);
      }
      p('M-30 -15H29L35 34Q0 40 -35 34Z',i<0?'#ffcc72':'#85d4c0',4);
      line('M-24 27H22L20 -6',i<0?'#e79b54':'#4ead9e',3.5);
      line('M-14 -9Q-16 -55 15 -40Q20 -36 14 -9',ink,4);
      if(i>0)heart(-2,11,.48);else star(-2,11,.86);
    });
    paw(80,147,.78);paw(207,147,-.75);
    star(236,92,.85);star(253,67,.52);star(44,79,.7);
  }
  function drowsy(){
    suit(144,'#b7a5de',true);
    // Tucked behind one cheek, its pointed tips stick out like a crescent.
    p('M81 129C39 160 66 232 151 233C213 233 239 183 216 142C210 197 99 208 81 129Z',gold,4);
    line('M83 194Q113 232 173 216','#ffe99e',5);
    face();paw(109,188,-1.16);paw(170,183,1.22);
    line('M125 208q4 6 9 0M141 211q4 6 9 0',ink,2.2);
    for(const [u,v,s] of [[211,79,.72],[229,49,1.04]])at(u,v,-.17,()=>{
      c.scale(s,s);line('M-9 -9H9L-9 10H10',ink,8);line('M-9 -9H9L-9 10H10','#c5adf6',3.5);
    });
    star(244,125,.6);star(49,112,.75);
  }
  function subway(){
    // Rail and straps stay above the passengers. The right paw holds a strap.
    box(26,42,236,12,6,'#a9c3d2',3.6);
    for(const u of [48,232])at(u,53,0,()=>{
      box(-6,-9,12,32,5,'#b7dfe8',3);
      line('M0 23L-15 48H15Z',ink,11);line('M0 23L-15 48H15Z',gold,5);
    });
    suit(142,'#82a7cf');
    line('M176 170Q219 159 229 113',ink,25);line('M176 170Q219 159 229 113',fur,17);
    paw(228,107,.27);face();
    line('M84 122C68 148 58 109 78 93Q77 105 84 122Z','#508fb7',4);
    p('M76 94Q79 107 85 118C91 137 58 137 76 94Z','#99e5ff',2.5);o(74,120,2,4,white);
    // Fellow commuters turn inward from the two edges.
    for(const i of [-1,1])at(144+i*92,169,i*.11,()=>{
      c.scale(-i,1);
      box(-25,19,57,42,13,i===1?'#b9a1de':mint,3.7);
      if(i===1){
        o(-20,-25,13,13,'#deac7b',3);o(16,-25,13,13,'#deac7b',3);
        o(0,0,35,30,'#deac7b',4);o(13,9,13,10,white);
        o(14,4,5,3.5,ink);line('M14 6V11',ink,2);
      }else{
        p('M-28 -16Q-31 -22 -17 -25C-35 -73 -7 -72 -4 -28L6 -27C11 -67 35 -66 20 -20C53 7 24 34 -6 29Q-49 20 -28 -16Z',white,3.8);
        line('M-14 -33L-17 -46M16 -33L18 -44','#ffafa2',4);
        line('M10 5L16 11M16 5L10 11',ink,2.4);
      }
      for(const j of [1,22])o(j,-3,3,4,ink);
      o(-9,8,7,4,peach);
      line('M-5 35L18 55',ink,4);box(-28,35,22,23,6,'#ea9b69',3.3);
    });
    box(91,174,30,37,5,'#596788',3);box(96,179,20,19,2,'#dbeaf2',0);
    heart(106,188,.23);paw(98,191,-.28);
    line('M28 116L18 108M23 125L14 124',ink,3.5);
  }
  function cold(){
    suit(144,'#94acd9',true);face();
    // Knitted scarf and a little ceramic cup.
    p('M181 157L208 184L192 197L166 165Z',red,3.4);
    line('M190 196L194 202M199 190L204 196M206 185L211 190',ink,3);
    p('M88 139Q139 164 201 136Q218 145 202 161Q145 186 85 160Q74 151 88 139Z','#f17763',4);
    line('M103 149L100 160M125 155L123 165M151 155V166M178 151L181 162M196 144L199 154','#ffd995',6);
    o(167,197,17,12,'#ffcb6b',3.5);
    p('M116 185H172Q171 220 158 222H130Q117 220 116 185Z',gold,4);
    o(144,185,28,6,white,3);o(144,186,22,3,'#bc7654');heart(144,206,.38);
    paw(116,192,-.43);paw(172,192,.43);
    for(const u of [138,150])at(u,173,0,()=>line('M0 4C8 -3 -7 -6 1 -14',white,3.5));
    for(const [u,v,k] of [[46,78,1],[233,119,.82],[250,51,.72]])at(u,v,.22,()=>{
      c.scale(k,k);
      for(let i=0;i<6;i++){c.rotate(Math.PI/3);line('M0 0V-16M-4 -12L0 -8L4 -12','#548ec4',3.5)}
    });
    line('M62 160L54 170L63 177L56 188M230 168L237 178L230 186L237 197',ink,3.5);
  }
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
  ({outing,hotpot,lesson,chores,miss,shopping,drowsy,subway,cold,workout})[act]();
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
