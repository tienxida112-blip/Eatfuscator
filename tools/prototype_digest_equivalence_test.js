'use strict';
const assert=require('assert');
const f=require('../src/Vm/Image/feistel');
let state=1;
function next(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state}
for(let seed=0;seed<24;seed++){
 const schedule=f.scheduleFor(next(),next(),next(),29,seed+1,0);
 for(const n of [0,1,2,11,12,13,127,256]){
  const words=Array.from({length:n},()=>next());
  const enc=words.map((word,i)=>f.encryptWord((word+(i+1)*40503+(seed+1)*65521)%4294967296,schedule));
  const previous=Array(12).fill(0),improved=Array(12).fill(0);
  for(let q=0;q<12;q++)for(let i=q;i<n;i+=12)previous[q]=(previous[q]*3+f.decryptWord(enc[i],schedule))%16777216;
  for(let i=0;i<n;i++){const plain=(words[i]+(i+1)*40503+(seed+1)*65521)%4294967296;const q=i%12;improved[q]=(improved[q]*3+plain)%16777216;}
  assert.deepStrictEqual(improved,previous,`seed ${seed}, length ${n}`);
 }
}
console.log('prototype stripe digests: 192 cases match pre-optimization computation');
