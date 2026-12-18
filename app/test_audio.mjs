// Run with node --test app/test_audio.mjs. Load classic scripts like index.html;
// module-only tests can miss function shadowing in non-strict scripts.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {setImmediate as settle} from 'node:timers/promises';

function setup(fetchTrack) {
  const events={},effects=new Set(),music=new Set();
  const param={setTargetAtTime(){},setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}};
  const node=()=>({gain:{...param},frequency:{...param},connect(){},
    start(){(this.loop?music:effects).add(this);},
    stop(at){if(!at)effects.delete(this);music.delete(this);}
  });
  class AudioContext {
    constructor(){events.context=this;}
    async resume(){this.state='running';}
    state='running';sampleRate=48000;currentTime=1;
    createGain=node;createOscillator=node;createBiquadFilter=node;createBufferSource=node;
    createBuffer(){return {getChannelData:()=>new Float32Array(8)};}
    async decodeAudioData(data){return data;}
  }
  const element={classList:{toggle(){}},setAttribute(){},querySelector:()=>({value:45,setAttribute(){}}),
    addEventListener:(key,fn)=>{events[key]=fn;}};
  const rows=['music','effects'].map(channel=>({...element,dataset:{channel}}));
  const document={...element,getElementById:()=>({...element,querySelectorAll:()=>rows})};
  const context=vm.createContext({document,window:{...element,AudioContext},location:{protocol:'http:'},
    AbortController,setTimeout,clearTimeout,fetch:fetchTrack|| (async url=>({ok:true,arrayBuffer:()=>url})),matchMedia:()=>({matches:false})});
  for(const name of ['market-worlds','market','mine','extensions','living','station','companions','pastry-rules','cafe-rules','truth-rules','rules','tables','market-view','arcade-audio']) {
    vm.runInContext(readFileSync(new URL(`./${name}.js`,import.meta.url),'utf8'),context,{filename:name+'.js'});
  }
  const [sound,rules]=vm.runInContext('[mountArcadeAudio(document),Arcade]',context);
  return {sound,rules,effects,music,events,document};
}

test('the first confirmed move makes sound in every game',()=>{
  const {sound,rules,effects}=setup();
  for(const kind of Object.keys(rules.modes)) {
    sound.select(kind);
    const state=rules.change(rules.fresh(),0,{rev:0,op:'start',v:kind});
    const before=rules.view(state,0).game;
    const moves={truth:['answer',before.ticket,'今天想你啦'],mine:[0,-1],market:'roll',sketch:[[0,0,20,20]],cafe:[[[0,4,5]],0,0],auction:1,code:'012',snacks:1,
      reversi:before.legal?.[0],puzzle:()=>rules.neighbors(before.board.indexOf(8),3)[0]};
    const v=kind==='puzzle'?moves.puzzle():moves[kind]??0;
    rules.change(state,0,{rev:state.rev,id:before.id,op:'move',v});
    assert.equal(effects.size,0,`stale sound on entry: ${kind}`);
    sound.change(before,rules.view(state,0).game,0);
    assert.ok(effects.size>0,kind);
  }
});

test('only the current music plays, including after backgrounding during a roll',async()=>{
  const {sound,music,effects,events,document}=setup();
  for(const scene of ['lobby','gomoku','market'])sound.select(scene);
  await settle();
  assert.deepEqual([...music].map(src=>src.buffer),['music/market.m4a']);
  sound.effect('dice');
  document.hidden=true;events.visibilitychange();
  assert.equal(music.size+effects.size,0);
  document.hidden=false;events.visibilitychange();await settle();
  assert.equal(music.size,1);
  sound.select('gomoku');sound.select(null);await settle();
  assert.equal(music.size,0);
});


test('music recovers after a failed download and iOS interruption without duplicate loops',async()=>{
  let requests=0;
  const {sound,music,events}=setup(async url=>({ok:++requests>1,arrayBuffer:()=>url}));
  sound.select('market');await settle();
  assert.equal(music.size,0);
  events.online();await settle();
  assert.equal(music.size,1);
  events.context.state='interrupted';events.context.onstatechange();
  assert.equal(events.context.state,'running');
  events.context.state='suspended';events.click();await settle();
  assert.equal(events.context.state,'running');
  assert.equal(music.size,1);
  sound.select(null);events.focus();await settle();assert.equal(music.size,0);
});
