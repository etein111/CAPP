// Theme IDs are stable save-file values. Draw once in the 288px rig, then warp
// with the underlying pose. Full-length portraits use the pet's own idle face.
const ThemeSkins=(()=>{
  const ink='#593935',milk='#fff6e3',gold='#ffcf5d',navy='#264260',red='#e85251',
    moss='#61bf91',pine='#278976',lime='#ccfa68',black='#38394b',purple='#514782',lilac='#ad92ed';
  const colors={5:[milk,navy,red],6:[black,'#8786a6',lime],7:[moss,pine,'#fff0ab'],8:[purple,lilac,gold]};
  const details={
    5:['棒球小子','弧檐队帽','条纹球衣','旋转棒球','双线球裤 · 红底钉鞋 · 小熊捕手套'],
    6:['高街套装','耳机冷帽','工装卫衣','电光节拍','斜挎小包 · 多袋工装裤 · 厚底球鞋'],
    7:['恐龙睡衣','小龙兜帽','恐龙连体服','破壳彩蛋','奶黄肚皮 · 软爪脚套 · 锯齿尾巴'],
    8:['星月魔法师','星月尖帽','夜空斗篷','星屑微光','星纹披风 · 系带短靴 · 月牙法杖']
  };
  // source pivot, scale, chin contour. The upper mask follows the original ears.
  const heads={
    cat:[136,152,.94,'M56 152 Q57 194 133 198 Q220 200 219 146 L217 120 L205 43 H63Z'],
    samoyed:[138,106,.94,'M59 126Q67 161 131 158Q198 158 219 120L228 8H52Z'],
    tusong:[161,122,.94,'M78 129Q79 174 139 174Q211 181 247 135V32H78Z'],
    pig:[145,109,.96,'M61 123Q72 167 144 165Q219 166 229 119V22H61Z']
  };
  // Elevated crowns leave space for the eyes and handheld props. Low poses
  // squash the crown vertically instead of pushing the brim down the face.
  const crowns={
    'samoyed-school':[136,44,-.23,.56], 'tusong-school':[163,51,-.1,1],
    'samoyed-idle':[125,41,-.16,1], 'tusong-idle':[159,63,-.13,1],
    'cat-toilet':[110,44,0,.85], 'samoyed-toilet':[107,43,0,.87],
    'pig-toilet':[112,41,0,.87], 'tusong-toilet':[119,50,0,.95],
    'pig-eat':[141,40,0,.94], 'samoyed-eat':[138,48,0,.98],
    'pig-school':[151,46,-.05,.97], 'tusong-work':[153,95,-.1,.99],
    'cat-sleep':[108,72,-.22,.94], 'samoyed-sleep':[101,66,-.16,.99]
  };
  // Additional joints for props that can project beyond the torso. For dinner
  // the bowl hides the chest; the shoes and sleeves are still fully visible.
  const feet={
    'cat-eat':[[102,209],[171,209]],'samoyed-eat':[[102,210],[165,211]],
    'tusong-eat':[[127,212],[194,210]],'pig-eat':[[110,220],[175,221]],
    'samoyed-school':[[76,211],[161,218]],'tusong-school':[[91,210],[161,213]],'pig-school':[[119,215],[182,214]],
    'cat-game':[[110,216],[195,214]],'tusong-game':[[138,214],[206,213]],'pig-game':[[114,223],[176,222]],
    'cat-toilet':[[68,181],[126,181]],'samoyed-toilet':[[75,183],[129,182]],
    'tusong-toilet':[[95,192],[146,192]],'pig-toilet':[[79,188],[125,188]]
  };
  function studio(c){
    c.lineJoin=c.lineCap='round';
    function shape(d,fill,width=3.5,line=ink){
      const path=typeof d==='string'?new Path2D(d):d;
      if(fill){c.fillStyle=fill;c.fill(path)}
      if(width){c.lineWidth=width;c.strokeStyle=line;c.stroke(path)}
    }
    function dot(x,y,w,h,color,line=0){const p=new Path2D();p.ellipse(x,y,w,h,0,0,7);shape(p,color,line)}
    function at(x,y,s,r,fn){c.save();c.translate(x,y);c.rotate(r);c.scale(s,s);fn();c.restore()}
    function mirror(fn){for(const side of [-1,1]){c.save();c.scale(side,1);fn(side);c.restore()}}
    function stroke(d,color,width=2.5){shape(d,null,width,color)}
    function star(x,y,k){at(x,y,k,0,()=>shape('M0 -13L4 -5L13 -4L7 3L8 12L0 8L-9 12L-7 3L-13 -4L-4 -5Z',gold,2))}
    function logo(i){
      if(i===5){dot(0,0,12,12,milk,2);stroke('M-8 -8Q1 0 -8 9M8 -8Q-1 0 8 9M-8 -4l5 -2M-8 3l5 2M8 -4l-5 -2M8 3l-5 2',red,1.8)}
      if(i===6)shape('M2 -15L-12 2H-3L-7 15L12 -4H3L9 -15Z',lime,2.4);
      if(i===7){dot(0,1,10,13,'#fff4bf',2.5);dot(-4,-4,3,4,moss);dot(4,3,4,4,moss);dot(-4,8,2,2,moss)}
      if(i===8)star(0,0,1);
    }
    function hat(i){
      if(i===5){
        shape('M-68 5C-74 -59 48 -68 60 -4L41 14Q-6 1 -68 18Z',navy,4.5);
        shape('M-20 5Q-21 -37 1 -40Q44 -39 49 1Z',milk,3);
        dot(-2,-42,8,4,red,3);dot(-39,-17,3,3,milk);
        shape('M-16 6Q61 -13 83 12Q90 24 55 23Q16 11 -16 15Q-31 11 -16 6Z',red,4);
        stroke('M22 8Q62 5 75 15','#ffab8c',3);
        stroke('M5 -8L5 -30L17 -30Q30 -28 23 -20Q20 -16 6 -17',red,6);
        dot(-48,1,10,10,red,2);stroke('M-52 1h8M-48 -3v8',milk,2);
      }else if(i===6){
        shape('M-66 6Q-75 -50 3 -46Q74 -42 65 10Z',black,4);
        for(let j=-3;j<=3;j++)stroke(`M${j*16} -3l${-j*4} -28`,'#62637c',3);
        shape('M-70 -10Q0 -24 71 -9L69 16Q0 5 -69 17Z','#64627d',4);
        shape('M-18 -13L20 -13L19 8H-18Z',black,2);at(1,-3,.62,0,()=>logo(6));
        mirror(()=>{
          shape('M47 -22Q85 -16 84 41L75 42Q75 1 49 -10Z',lime,3);
          shape('M69 19Q95 11 94 44Q94 74 71 68Q55 58 69 19Z',black,4);
          stroke('M81 29Q91 39 81 57',lime,5);
        });
      }else if(i===7){
        shape('M-64 -18L-51 -46L-31 -34L-6 -59L15 -35L42 -43L54 -11Z','#ffab67',4);
        shape('M-80 63Q-108 -19 -24 -36Q61 -54 79 9Q91 40 77 69L66 60Q78 14 31 14L-32 14Q-71 14 -66 64Z',moss,4.5);
        mirror(()=>{dot(38,-18,15,16,milk,3.2);dot(37,-17,6,8,ink);dot(35,-20,2,2,milk)});
        shape('M-49 6L-34 27L-23 10L-9 23L4 8L21 25L31 10L45 26L54 2Z',milk,3);
        shape('M-55 10Q-55 -18 -4 -14Q54 -20 56 9Q56 18 31 16Q0 11 -32 16Q-52 19 -55 10Z','#94deb0',3.5);
        dot(-16,-2,3,4,pine);dot(15,-2,3,4,pine);dot(-40,4,6,3,'#ffac9d');dot(40,4,6,3,'#ffac9d');
      }else{
        shape('M-57 6Q-17 -23 -32 -51Q6 -61 29 -28L58 4Z',purple,4);
        shape('M-45 -7Q-9 -23 45 -10L51 5H-56Z',lilac,3);
        shape('M-87 14Q-80 -3 -18 -3Q80 -4 86 19Q80 30 50 22Q-6 10 -49 21Q-92 33 -87 14Z',purple,4);
        stroke('M-75 15Q3 -8 76 16',gold,3);
        star(-32,-48,.78);star(15,1,1.16);star(-55,8,.45);
        stroke('M65 21v20',gold,3);star(65,42,.69);
        shape('M-9 -39Q-15 -24 4 -28Q-14 -12 -9 -39Z',gold,1);
      }
    }
    function shoe(i){
      const [base,trim,accent]=colors[i];
      if(i===7){
        shape('M-19 -9Q0 -17 18 -9Q24 8 16 13Q-4 19 -22 11Q-29 7 -19 -9Z',moss);
        for(let j=-1;j<2;j++)shape(`M${j*12-7} 13q4 -16 11 0z`,milk,2);
      }else{
        shape('M-17 -14L16 -14L19 9Q1 16 -24 11Q-30 3 -18 -4Z',i===5?red:base);
        shape('M-25 5Q-1 9 19 5L19 13Q-4 18 -25 13Z',i===8?gold:milk,2.7);
        stroke('M-13 -7l11 3M-16 -2l11 3',i===5?milk:accent,3);
        if(i===6)stroke('M6 -7l8 7',lime,4);
        if(i===8)star(7,-6,.56);
      }
    }
    function back(i){
      if(i===7){
        shape('M34 -9L57 -22L67 -8L87 -23L91 -9L110 -12L106 16L38 20Z','#ffad65');
        shape('M12 21Q75 19 106 -11Q122 -27 116 0Q104 45 25 47Z',moss,4);
        stroke('M47 36Q92 30 105 8','#e7f49f',6);dot(75,15,6,5,pine);dot(87,8,4,4,pine);
      }else if(i===8){
        shape('M-42 -39Q-71 19 -104 35Q-72 70 -36 54L42 54Q92 64 102 30Q72 29 45 -38Z',lilac,4);
        stroke('M-91 35Q-65 57 -21 42M40 44Q69 55 91 35',gold,4);star(-65,24,.74);star(63,27,.89);
      }else if(i===5){
        at(-57,-18,.94,.48,()=>{
          shape('M-6 47L-13 -44Q-13 -62 1 -62Q15 -62 14 -44L6 47Z','#cc8146',4);
          stroke('M-6 -49L-4 -7','#ffcf83',4);stroke('M-7 21L7 21M-7 12L7 12',red,4);
        });
      }else{
        shape('M-43 32Q-105 27 -91 -21L-78 -55Q-73 -70 -55 -63Q-41 -61 -44 -43Z','#77758f',4);
        stroke('M-73 -48L-82 -8',lime,5);dot(-83,-19,7,7,black,3);dot(-69,-55,7,7,black,3);
      }
    }
    function suit(i,pet){
      const [base,trim,accent]=colors[i];
      const fur={cat:'#fff8ed',samoyed:'#fff5ec',tusong:'#ffc480',pig:'#ffd0bd'}[pet];
      at(144,180,1,0,()=>{
        back(i);
        mirror(()=>{
          shape('M2 11L44 8L44 44L5 44Z',i===5?milk:i===6?'#73768c':base);
          if(i===5)stroke('M33 12V44M39 14V44',red,2.6);
          if(i===6){shape('M21 16h27v20H21Z','#474b60',2.6);stroke('M23 22h23',lime,3)}
          at(25,48,1,0,()=>{c.scale(-1,1);shoe(i)});
        });
        mirror(()=>{
          shape('M29 -32Q58 -32 70 3L48 14L25 -13Z',i===5?navy:base);
          shape('M45 3L66 -7L72 6L51 16Z',accent,3);
          dot(65,14,15,14,i===7?moss:fur,3.5);
          if(i!==7){
            stroke('M61 26l1 -5M69 26l1 -5',ink,2.1);
            dot(67,9,5,2.5,'#ffffff75');
          }
          if(i===7){for(let k=0;k<3;k++)dot(58+k*7,22-k*2,3.4,4,milk,1.6)}
        });
        const coat='M-36 -40Q-53 -17 -48 14Q-34 27 0 24Q30 28 49 15Q53 -20 34 -40Z';
        shape(coat,base,4);
        if(i===5){
          for(let j=-3;j<=3;j++)stroke(`M${j*12} -21v36`,'#efada0',1.6);
          stroke('M-26 -27L0 -8L26 -27M0 -8V22',navy,4);stroke('M-44 12Q0 23 44 12',navy,5);
          dot(0,1,2,2,milk);dot(0,10,2,2,milk);at(22,-2,.89,0,()=>logo(i));
          at(-67,8,1,-.26,()=>{
            shape('M-13 19C-35 1 -26 -18 -18 -14Q-18 -31 -7 -22Q-1 -35 6 -22Q18 -26 15 -4Q35 -18 22 10Q12 30 -13 19Z','#bf673b');
            stroke('M-15 -11L-11 -2M-6 -17L-5 -7M5 -17V-7','#f4ad63',3);at(3,3,.95,0,()=>logo(5));
          });
        }else if(i===6){
          shape('M-48 11Q0 23 48 11V23Q0 35 -48 23Z',trim,3);
          stroke('M-30 -31L33 12',lime,10);
          at(15,3,1,-.23,()=>{shape('M-25 -11Q0 -16 25 -10V12Q0 20 -25 11Z','#7367b3');stroke('M-20 -5H19',milk,2);at(3,3,.63,0,()=>logo(6))});
          stroke('M-26 -17V-1M-18 -16V-5',milk,3);
        }else if(i===7){
          dot(0,-4,30,29,accent,3);stroke('M-24 0Q0 6 24 0M-22 12Q0 17 22 12','#e6b762',3);
          dot(-38,2,5,6,pine);dot(37,10,4,4,pine);dot(32,-3,3,3,pine);
        }else{
          shape('M-37 -33L0 -12L37 -33L51 21L0 30L-52 21Z',purple);
          stroke('M-47 16L0 24L45 16M0 -9V20',gold,3);star(0,-7,1);star(-26,6,.61);star(24,9,.42);
          at(72,-11,1,.21,()=>{
            stroke('M0 -33V55',ink,10);stroke('M0 -33V55','#fab958',5);
            shape('M2 -66Q-14 -44 21 -42Q11 -18 -13 -36Q-29 -57 2 -66Z',gold);star(11,-57,.77);
            dot(1,24,9,7,fur,2.5);
          });
        }
      });
    }
    function actionCloth(id,i,[,,,,x,y,path]){
      const [base,trim,accent]=colors[i];
      const shapePath=new Path2D(path);
      if(!/-(sleep|toilet|bath|cook)$/.test(id)){
        // Composite the complete accessory behind the pet, not each stroke in reverse.
        const accessory=document.createElement('canvas');accessory.width=accessory.height=288;
        const rear=studio(accessory.getContext('2d'));
        rear.at(id.endsWith('school')?154:142,174,.96,0,()=>rear.back(i));
        c.save();c.globalCompositeOperation='destination-over';c.drawImage(accessory,0,0);c.restore();
      }
      shape(shapePath,base);
      c.save();c.clip(shapePath);
      if(i===5){
        for(let j=50;j<255;j+=10)stroke(`M${j} 100v143`,'#eca192',1.8);
        stroke(`M${x-38} ${y-21}L${x} ${y}l38 -21`,navy,6);
      }else if(i===6){
        for(let j=-40;j<260;j+=30)stroke(`M${j} 240l132 -140`,trim,6);
        stroke(`M0 ${y-50}l285 100`,lime,6);
      }else if(i===7){
        dot(x,y,27,33,accent,2);stroke(`M${x-22} ${y+9}q22 8 44 0`,'#ebbb67',3);
        for(let j=0;j<240;j+=23)dot(j,y-12,4,5,pine);
      }else{
        for(let j=63;j<250;j+=29)star(j,y+(j%3-1)*13,.44);
        stroke(`M${x-70} ${y+18}q70 -33 139 0`,gold,2);
      }
      shape(shapePath,null,8,'#512f3a32');c.restore();
      at(x,y,id.endsWith('sleep')?1.12:.79,0,()=>logo(i));
      const small=id.startsWith('pig-')||id.endsWith('-game');
      feet[id]?.forEach(([u,v],index)=>at(u,v,small ? .63 : .85,0,()=>{if(index)c.scale(-1,1);shoe(i)}));
    }
    return {at,hat,back,suit,logo,actionCloth,shape};
  }
  function full(id,body){return body>=5&&id.endsWith('-idle')}
  function base(c,art,id,body){
    if(!full(id,body)){c.drawImage(art,0,0,288,288);return}
    const pet=id.split('-')[0],[x,y,s,mask]=heads[pet];
    const {suit,shape}=studio(c);suit(body,pet);
    c.save();c.translate(144,115);c.scale(s,s);c.translate(-x,-y);
    const path=new Path2D(mask);c.save();c.clip(path);c.drawImage(art,0,0,288,288);c.restore();
    // Close the bottom of the face where the original chin meets the body.
    shape(mask.split('L')[0].split('V')[0],null,4);c.restore();
  }
  function layers(c,id,[head,body,fx],rig,t,onlyFx){
    if(onlyFx&&fx<5)return;
    const {at,hat,logo,actionCloth}=studio(c);
    if(onlyFx){
      if(fx>=5)for(let i=0;i<3;i++)at([28,253,48][i], [119,76,49][i]+9*Math.sin(t+2*i),.58+.19*Math.cos(t+i),fx===5?t:.24*Math.sin(t),()=>logo(fx));
      return;
    }
    if(body>=5&&!full(id,body))actionCloth(id,body,rig);
    if(head>=5){
      const [x,y,r,s]=rig;
      const daily=/-(bath|cook)$/.test(id);
      const fallback=daily?[id.startsWith('cat')?133:141,53,0,.93]:[x,y,r*.012,Math.min(1,s+.1)];
      const [u,v,angle,k]=full(id,body)?[144,63,-.045,1]:(crowns[id]||fallback);
      const height=head===8||head===7?64:50;
      const safeHeight=v-(id.endsWith('school')?11:5)-Math.abs(angle)*32;
      at(u,v,k,angle,()=>{c.scale(1,Math.min(1,Math.max(.32,safeHeight/(height*k))));hat(head)});
    }
  }
  function eye(id,body,x,y){
    if(!full(id,body))return [x,y];
    const [a,b,s]=heads[id.split('-')[0]];return [144+(x-a)*s,115+(y-b)*s];
  }
  return {details,base,layers,eye,full};
})();
