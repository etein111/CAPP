// One small four-legged rig per breed. All paths are local and share the same paw baseline.
const CompanionArt=(()=>{
  const ink='#583a2e',cream='#fff8ec',rose='#ffb4aa';
  const tag=(d,fill=cream,w=3.6)=>`<path d="${d}" fill="${fill}" stroke-width="${w}"/>`;
  const oval=(x,y,a,b,c,w=0)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${c}" stroke-width="${w}"/>`;
  const line=(d,w=3)=>tag(d,'none',w);
  const group=(name,body)=>`<g class="cp-${name}">${body}</g>`;
  const svg=(body,box='0 0 180 132')=>`<svg viewBox="${box}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" fill="none" stroke="${ink}" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  function animal(i){
    const cat=i<2,puff=i===3,gold=i===1;
    const fur=['#f4e5d8','#f8bb69','#f5ae58',cream][i],mark=['#987569','#ce7e39','#db813e','#f1d5b9'][i];
    const ear=i===0?mark:fur;
    const tail=[tag('M129 83 Q158 77 149 49 C132 24 171 18 174 49 Q180 95 139 102Z',mark)+tag('M150 50C135 28 165 21 170 42Q163 36 160 46L156 42Z','#bb9a86',0),
      tag('M133 85Q160 72 151 51C140 26 164 23 169 42Q184 89 138 101Z',fur)+tag('M152 55C139 23 166 24 169 45L162 43L161 49Z',mark,0)+tag('M152 62L171 55L170 63L150 71Z',mark,0),
      tag('M131 85Q145 75 143 61Q156 49 165 63Q173 77 150 91Z',cream),
      tag('M131 81Q122 65 140 56Q144 38 159 48Q176 48 171 65Q181 81 159 86L140 94Z')][i];
    const back=puff?'M54 95Q43 73 65 64Q72 48 93 55Q103 43 119 53Q140 49 143 65Q162 71 156 89Q165 108 141 110L83 112Z':
      'M52 87C62 44 138 42 151 77Q166 110 131 111H76Q52 111 52 87Z';
    function paw(x,y,cls){return group(cls,`<g transform="translate(${x} ${y})">`+tag('M-10 -5 Q-16 15 -4 16 Q15 19 11 -4',cream)+line('M-3 15L-3 11',1.6)+'</g>');}
    const body=group('body',tag(back,fur)+tag('M71 82Q92 106 126 93Q144 84 150 93Q148 110 124 109H81Z',cream,0)+
      (gold?tag('M101 56Q107 85 111 55M119 56Q122 82 131 61M135 66Q131 87 145 75',mark,0):'')+
      (i===0?tag('M104 58Q127 83 143 70Q133 51 104 58','#cfb5a5',0):'')+
      (i===2?tag('M90 57Q114 73 101 105L69 99Z',cream,0):''));
    const ears=[0,1].map(right=>`<g transform="${right?'translate(125 0) scale(-1 1)':''}">`+group('ear',
      puff?tag('M25 44Q4 46 12 68Q4 82 22 89L39 74Z','#f2d9c2'):
      tag(i===2?'M19 59Q1 13 21 8Q39 6 50 40Z':gold?'M18 51Q15 12 32 19Q43 21 51 36Z':'M18 57Q10 5 26 14Q39 17 53 38Z',ear)+
      tag(i===2?'M24 47Q11 10 27 18Q35 23 39 38Z':'M24 44Q20 16 30 25L42 39Z',rose,0))+'</g>').join('');
    const face=puff?'M18 69Q4 57 18 45Q13 28 33 28Q36 12 52 18Q66 2 79 18Q99 12 101 32Q119 31 113 52Q128 65 115 77Q121 98 101 97Q94 111 78 104Q62 115 46 105Q26 110 25 96Q5 92 18 69Z':
      'M19 45Q32 26 59 28Q90 25 108 46C133 86 108 103 64 104C17 105 -3 86 19 45Z';
    const bib=[tag('M14 74Q11 39 48 36L60 76Q29 94 14 74M67 70L77 35Q111 36 114 73Q101 86 67 70','#ac8a7d',0)+tag('M39 84Q54 70 61 41Q66 67 85 84L76 98H49Z',cream,0),
      tag('M40 32Q50 55 51 30M56 30Q63 63 68 30M74 30Q72 55 85 34M14 57L31 64L11 65M109 55L92 61L113 64',mark,0),
      tag('M13 76Q38 67 48 64L61 31L71 61Q82 72 113 76Q109 101 64 102Q18 102 13 76',cream,0)+oval(40,51,7,3.7,cream)+oval(82,51,7,3.7,cream),
      tag('M37 40Q47 45 49 37M80 32Q87 38 94 34','#efddc7',0)][i];
    const eyes=[40,82].map(x=>oval(x,66,4.9,7,i===0?'#476579':'#3e291f',i===0?1.6:0)+oval(x-1.4,63,1.45,1.8,'white')).join('');
    const muzzle=oval(31,79,8,5,rose)+oval(91,79,8,5,rose)+oval(61,82,21,13,cream)+
      (cat?line('M13 74l8 2M13 86l9 -3M102 76l8 -2M101 83l9 3',2.3):tag('M55 81Q55 97 62 95Q69 95 67 81',rose,2.8))+
      tag('M56 73Q60 70 66 73Q68 75 61 79Q54 76 56 73',cat?'#e99385':ink,cat?0:2.5)+line('M51 80Q55 86 61 79Q67 86 72 80');
    const head=group('head',ears+tag(face,puff||i===0?cream:fur)+bib+group('eyes',eyes)+group('closed',line('M34 66q6 6 12 0M76 66q6 6 12 0'))+muzzle);
    return svg(oval(91,116,70,7,'#85461d27')+group('rig',group('tail',tail)+paw(99,99,'far')+paw(40,99,'far')+body+paw(131,103,'near')+paw(73,104,'near')+head));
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
  return {animal,icon,supplies:['can','play','bath','nap','fish']};
})();
