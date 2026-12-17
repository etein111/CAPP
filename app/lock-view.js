// Only the public guesses and scans inform the workbench. The private draft
// lives in the arcade's per-turn scope, never in the shared match or storage.
const LockView=(()=>{
  'use strict';
  const clueText=c=>c.op==='odd'?`第 ${c.i+1} 位是${c.answer?'奇':'偶'}数`:`${c.answer?'包含':'没有'}数字 ${c.i}`;
  function conflict(value,tries,clues){
    const clue=clues.find(c=>(c.op==='odd'?Number(value[c.i])%2===1:value.includes(String(c.i)))!==c.answer);
    if(clue)return `扫描提示：${clueText(clue)}`;
    for(const [i,t] of tries.entries()){
      const a=[...value].filter((d,k)=>d===t.value[k]).length;
      const b=[...value].filter(d=>t.value.includes(d)).length-a;
      if(a!==t.a||b!==t.b)return `与第 ${i+1} 猜不符，会是 ${a}A ${b}B`;
    }
    return '';
  }
  function render({g,previous,pad,move,playable,me,names,draft={},sound}){
    const {el,button}=Tables;
    const {mode:n,tries,limit,scans,clues=[]}=g;
    const last=tries.at(-1),won=last?.a===n,remaining=limit-tries.length;
    const scanned=previous && clues.length>(previous.clues?.length||0);
    const guessed=previous && tries.length>previous.tries.length;
    const digitHint=new Map();
    for(const t of tries)if(!t.a&&!t.b||t.a+t.b===n){
      for(const d of t.value)digitHint.set(d,!!(t.a+t.b));
    }
    for(const c of clues)if(c.op==='digit')digitHint.set(String(c.i),c.answer);
    const parity=Array.from({length:n},(_,i)=>clues.find(c=>c.op==='odd'&&c.i===i));
    const d=draft.lock??={digits:Array(n).fill(''),at:0,op:'',scan:null};
    const fx=kind=>sound?.effect(kind);
    const node=(tag,cls,text)=>el(tag,'lk-'+cls,text);
    const btn=(text,action,cls,off=false)=>button(text,action,'lk-'+cls,off);
    const label=(item,msg)=>item.setAttribute('aria-label',msg);
    const press=(item,on)=>item.setAttribute('aria-pressed',String(on));
    const wrap=node('section','wrap');pad.append(wrap);
    label(wrap,'密码小锁');
    const stage=node('div','stage');wrap.append(stage);
    stage.classList.toggle('lk-open',won);
    stage.classList.toggle('lk-reject',!!guessed&&!won);
    stage.classList.toggle('lk-pulse',!!scanned);
    // The hasp slides clear of its socket before pivoting on the left pin.
    stage.innerHTML=`<svg class="lk-illustration" viewBox="0 0 320 154" aria-hidden="true" fill="none" stroke-linejoin="round" stroke-linecap="round">
      <path d="M20 48Q50 62 92 48M226 48Q257 61 303 35" stroke="#fff6e1" stroke-width="2" stroke-dasharray="2 6"/>
      <g transform="translate(0 14)" fill="#ffdb80" stroke="#8d5941" stroke-width="2"><path d="M77 20Q79 30 86 31Q78 33 77 42Q75 33 68 31Q76 29 77 20Z"/><path d="M245 27Q246 35 252 36Q246 37 245 45Q243 37 238 36Q243 35 245 27Z"/></g>
      <g class="lk-bow" stroke="#65473c" stroke-width="21"><path d="M115 78V60a45 45 0 0 1 90 0v12"/><path d="M115 78V60a45 45 0 0 1 90 0v12" stroke="#79aa9d" stroke-width="16"/><path d="M113 70V60a47 47 0 0 1 94 0v6" stroke="#b0e0cc" stroke-width="10"/><path d="M112 57Q115 32 138 21M147 18l3 -1" stroke="#fff9d9" stroke-width="5"/></g>
      <g fill="#eea254" stroke="#794534" stroke-width="2.5"><rect x="101" y="54" width="28" height="12" rx="4"/><rect x="191" y="54" width="28" height="12" rx="4"/></g>
      <g class="lk-heart"><path d="M160 59C120 36 151 22 160 36C171 23 199 38 160 59Z" fill="#ff8e80" stroke="#914f3d" stroke-width="2.3"/><path d="M148 41q1 -4 5 -3" stroke="#ffe6d2" stroke-width="3.5"/></g>
    </svg>`;
    const left=node('span','limit',g.result?`用了 ${tries.length} 次`:`还剩 ${remaining} 次`);stage.append(left,node('span','size',`${n} 位锁`));
    const body=node('div','case'),wheels=node('div','wheels');body.append(wheels);stage.append(body);
    const marks=node('div','meter');marks.setAttribute('aria-hidden','true');stage.append(marks);
    for(let i=0;i<limit;i++)marks.append(node('i',i<tries.length?'spent':'left'));
    if(won)for(let i=0;i<14;i++){
      const confetti=node('i','confetti');confetti.style.cssText=`left:${4+i*7}%;--i:${i%5};--drift:${i%2?1:-1}`;stage.append(confetti);
    }
    const message=node('div','message');message.setAttribute('role','status');wrap.append(message);
    const recent=scanned||(!last&&clues.length)?clues.at(-1):null;
    if(recent)message.append(node('strong','readout',`扫描 · ${clueText(recent)}`));
    else if(last)message.append(node('span','player',names[last.p]),node('b','sample',last.value),node('b','hit',`${last.a} A`),node('b','near',`${last.b} B`));
    else message.textContent=`${n} 位不重复数字 · 第一位可以是 0`;
    if(guessed||scanned)message.classList.add('lk-show');
    const reels=[];
    for(let i=0;i<n;i++){
      const reel=btn('',()=>{
        if(d.op==='odd'){if(!parity[i])chooseScan(i);return;}
        d.at=i;fx('tick');paint();
      },'wheel',!playable);
      const num=node('b','num');reel.append(num);
      if(parity[i])reel.append(node('span','parity',parity[i].answer?'奇':'偶'));
      wheels.append(reel);reels.push({reel,num});
      if(!playable)continue;
      // Swiping a dial only edits it; a separate confirmation sends the code.
      let startY;
      reel.onpointerdown=e=>{
        if(!e.isPrimary||e.button!==0||d.op)return;
        startY=e.clientY;reel.setPointerCapture(e.pointerId);
      };
      reel.onpointermove=e=>{
        if(startY==null||!reel.hasPointerCapture(e.pointerId))return;
        if(Math.abs(e.clientY-startY)<20)return;
        spin(i,startY>e.clientY?1:-1);startY=e.clientY;
      };
      reel.onpointercancel=reel.onpointerup=()=>{startY=null;};
    }
    const keys=[],actions=node('div','actions'),controls=node('div','controls'),keypad=node('div','keys');
    const tip=node('div','tip');tip.setAttribute('aria-live','polite');
    const checkScan=(op,i)=>clues.some(c=>c.op===op&&c.i===i);
    function chooseScan(i){if(!checkScan(d.op,i)){d.scan=i;fx('tick');paint();}}
    function spin(i,step){
      let v=d.digits[i]===''?(step>0?-1:0):Number(d.digits[i]);
      do{v=(v+step+10)%10;}while(d.digits.includes(String(v)));
      d.digits[i]=String(v);d.at=i;fx('dial');paint();
    }
    function insert(i){
      if(d.op){chooseScan(i);return;}
      const digit=String(i),old=d.digits.indexOf(digit);
      if(old!==-1)d.digits[old]=d.digits[d.at];
      d.digits[d.at]=digit;
      const blank=d.digits.indexOf('');if(blank!==-1)d.at=blank;
      fx('dial');paint();
    }
    function erase(all=false){
      if(all){d.digits.fill('');d.at=0;}
      else{
        if(!d.digits[d.at]){
          for(let j=1;j<=n;j++)if(d.digits[(d.at-j+n)%n]){d.at=(d.at-j+n)%n;break;}
        }
        d.digits[d.at]='';
      }
      fx('tick');paint();
    }
    const undo=btn('退格',()=>erase(),'undo'),clear=btn('清空',()=>erase(true),'clear');
    const submit=btn('',()=>{
      if(!submit.disabled)move(d.op?[d.op,d.scan]:d.digits.join(''));
    },'submit');
    const modes=[];
    if(playable){
      if(scans){
        const modebar=node('div','modes');wrap.append(modebar);
        for(const [op,text] of [['','猜密码'],['odd','扫奇偶'],['digit','扫数字']]){
          const b=btn(text,()=>{stage.classList.remove('lk-pulse');d.op=op;d.scan=null;fx(op?'magic':'tick');paint();},'mode',!!op&&(!scans[me]||clues.filter(c=>c.op===op).length===(op==='odd'?n:10)));
          modebar.append(b);modes.push([op,b]);
        }
      }
      wrap.append(controls);controls.append(keypad,tip,actions);actions.append(clear,undo,submit);
      for(let i=0;i<10;i++){
        const b=btn('',()=>insert(i),'key');keypad.append(b);keys.push(b);
      }
      wrap.onkeydown=e=>{
        if(e.ctrlKey||e.altKey||e.metaKey||submit.closest('[aria-busy=true]'))return;
        if(/^\d$/.test(e.key)){
          const i=Number(e.key)-(d.op==='odd'?1:0);
          if(i>=0&&!keys[i].hidden&&!keys[i].disabled)insert(i);
        }else if(!d.op&&e.key==='Backspace')erase();
        else if(!d.op&&e.target.classList.contains('lk-wheel')&&e.key.startsWith('Arrow')){
          const i=reels.findIndex(r=>r.reel===e.target);
          if(e.key==='ArrowUp'||e.key==='ArrowDown')spin(i,e.key==='ArrowUp'?1:-1);
          else{d.at=(i+(e.key==='ArrowLeft'?-1:1)+n)%n;reels[d.at].reel.focus();paint();}
        }else return;
        e.preventDefault();
      };
    }
    function paint(){
      const display=g.result?g.secret:playable?d.digits:last?.value;
      for(const [i,{reel,num}] of reels.entries()){
        const digit=display?.[i]||'·';
        if(num.textContent!==digit){
          num.textContent=digit;
          num.classList.remove('lk-roll');void num.offsetWidth;num.classList.add('lk-roll');
        }
        press(reel,playable&&(d.op?d.op==='odd'&&d.scan===i:d.at===i));
        reel.disabled=!playable||d.op==='digit'||d.op==='odd'&&!!parity[i];
        label(reel,`第 ${i+1} 位，${digit==='·'?'未填':digit}${parity[i]?'，'+clueText(parity[i]):''}`);
      }
      if(!playable)return;
      stage.classList.toggle('lk-scan',!!d.op);
      for(const [op,b] of modes)press(b,op===d.op);
      for(const [i,key] of keys.entries()){
        const digit=String(i),position=d.op==='odd';
        key.hidden=position&&i>=n;
        key.disabled=!!d.op&&checkScan(d.op,i);
        key.textContent=position?`第${i+1}位`:digit;
        key.classList.toggle('lk-used',!d.op&&d.digits.includes(digit));
        press(key,!!d.op&&d.scan===i);
        const hint=position?undefined:digitHint.get(digit),mark=hint==null?'':hint?'含有':'排除';
        if(mark)key.append(node('span',hint?'yes':'no',hint?'✓':'×'));
        label(key,`${key.firstChild.data}${mark?'，'+mark:''}${key.disabled?'，已扫描':''}`);
      }
      clear.hidden=undo.hidden=!!d.op;
      if(d.op){
        keypad.style.setProperty('--cols',d.op==='odd'?n:5);
        tip.textContent=`余 ${scans[me]} 次 · 结果公开，扫描后换手，不扣猜数`;
        submit.disabled=d.scan===null;
        submit.textContent=d.scan===null?`请选择要扫描的${d.op==='odd'?'位置':'数字'}`:d.op==='odd'?`扫描第 ${d.scan+1} 位的奇偶`:`扫描密码中有没有 ${d.scan}`;
      }else{
        keypad.style.setProperty('--cols',5);
        const value=d.digits.join(''),tried=tries.some(t=>t.value===value),filled=value.length===n;
        const warning=filled&&!tried?conflict(value,tries,clues):'';
        clear.disabled=undo.disabled=!value.length;
        submit.disabled=!filled||tried;submit.textContent=warning?'仍要试探':'试开小锁';
        tip.textContent=tried?'这组试过了，点选一位再按已有数字换位':warning||(!value?'点数字输入，或上下滑动拨轮':filled?'点选一位，再按已有数字可交换位置':`正在填第 ${d.at+1} 位 · 已选数字可换位`);
      }
    }
    paint();
    if(scans){
      const report=node('div','report');wrap.append(report);
      report.append(node('b','ledger',`扫描余量 · ${names[0]} ${scans[0]} / ${names[1]} ${scans[1]}`));
      for(const c of clues)report.append(node('span','reading',`${names[c.p]} · ${clueText(c)}`));
    }
    const history=node('div','history');wrap.append(history);
    history.append(node('div','legend','A 数字和位置都对　 B 数字对位置错'));
    if(digitHint.size&&playable)history.append(node('div','hint','根据公开线索：✓ 一定有　× 一定没有'));
    for(const [i,t] of [...tries.entries()].reverse()){
      const row=node('div','row');
      row.append(node('span','index',`${i+1}`),node('span','player',names[t.p]),node('b','sample',t.value),node('b','hit',`${t.a}A`),node('b','near',`${t.b}B`));
      if(playable){
        const retry=btn('调入',()=>{
          d.op='';d.scan=null;d.digits=[...t.value];d.at=0;paint();fx('dial');
          reels[0].reel.focus({preventScroll:true});stage.scrollIntoView({block:'center'});
        },'retry');label(retry,`调入 ${t.value} 修改`);row.append(retry);
      }
      history.append(row);
    }
  }
  return {render};
})();
