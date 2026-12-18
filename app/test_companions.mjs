import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const src=readFileSync(new URL('companions.js',import.meta.url),'utf8');
const client=()=>vm.runInNewContext(src+';Companions');
const born=1789254896000;
const pet={born,at:born,values:[68,72,75,75],arrival:3};

test('Two devices agree on the trail after reload, without ticking or writing the save',()=>{
  const a=client(),b=client();
  for(let i=0;i<4;i++){
    const rooms=new Set(),positions=new Set();
    for(let t=0;t<3600000;t+=10000){
      const next=a.wander(pet,i,born+t),[r,x,y]=next.point;
      if(!t)assert.equal(r,pet.arrival);
      if(t%70000===0)assert.equal(JSON.stringify(next),JSON.stringify(b.wander({...pet},i,born+t)));
      assert.ok(x>=12&&x<=88&&y>=62&&y<=92);rooms.add(r);positions.add(x+','+y);
    }
    assert.equal(rooms.size,5);assert.ok(positions.size>60);
  }
});

test('Hungry and exhausted pets ask for recovery before play; an expired meeting frees the pet',()=>{
  const {wander}=client(),stay={point:[1,46,72],until:born+35000};
  const need=values=>wander({...pet,stay,values},0,born+1).want;
  assert.equal(need([1,0,0,0]),'feed');assert.equal(need([60,0,60,1]),'nap');
  assert.equal(need([80,20,80,80]),'play');assert.equal(need([80,80,20,80]),'brush');
  assert.deepEqual(wander({...pet,stay},1,born+34999).point,stay.point);
  assert.deepEqual(wander({...pet,stay},1,stay.until),wander(pet,1,stay.until));
});

test('An old save gets independent growth records, and three rations are applied only once',()=>{
  const {PetLife:L,Companions:C}=vm.runInNewContext(src+';({PetLife,Companions})');
  const day=86400000,old={...pet,counts:[1,5],values:[50,55,60,65],feeder:born};
  const c=L.init({pets:[old,null,null,null]});L.init(c);
  assert.deepEqual(old.bonds,[2,10]);assert.equal(old.skills.length,10);
  assert.deepEqual([0,6,7,21,45,90,130].map(n=>L.stage(old,born+n*day)),[0,0,1,2,3,4,4]);
  assert.equal(C.stats(old,born+day)[0],42);
  old.values=C.stats(old,born+day);old.at=born+day;
  assert.equal(C.stats(old,born+3*day)[0],26);assert.equal(C.stats(old,born+4*day)[0],0);
  const photo=L.page(c,0,0,'photo','合照',{family:true});photo.pinned=true;old.style=4;
  for(let n=0;n<220;n++)L.page(c,0,0,'update');
  assert.equal(c.cards.length,180);assert.ok(c.cards.includes(photo));assert.equal(photo.styles[0],-1);
});
