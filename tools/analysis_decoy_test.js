"use strict";
const assert=require('assert');
const {compileToImage}=require('../src/Vm/backend');
const {decryptBytes}=require('../src/Vm/Image/cipher');
const {createRNG}=require('../src/Core/rng');
const {obfuscate}=require('../src/Core/obfuscate');
const luau=require('../src/Toolchain/luaucli');
const markers=new Set();
for(const seed of [0,5,13,99]) {
 const keys={k1:12345+seed,k2:98765+seed,salt:3579+seed};
 const {proto,image}=compileToImage('print("payload")',{seed,rng:createRNG(seed),poolRng:createRNG(seed+100),streamKey:keys});
 const order=[],seen=new Set();(function visit(p){if(seen.has(p))return;seen.add(p);order.push(p);p.child.forEach(visit)})(proto);
 const found=[];
 order.forEach((p,pi)=>p.k.forEach((entry,ci)=>{
  if(entry.t!=='string'||!p.decoy)return;
  const plain=Buffer.from(decryptBytes([...Buffer.from(entry.v,'latin1')],keys,pi+1,ci+1)).toString('latin1');
  if(plain.startsWith('EAT-DECOY-')||plain.startsWith('Analysis decoy:'))found.push(plain);
 }));
 const marker=found.find(x=>/^EAT-DECOY-[0-9a-f]{16}$/.test(x));
 assert(marker,`seed ${seed}: marker missing`);markers.add(marker);
 assert(found.some(x=>x.startsWith('Analysis decoy:')));
 assert(!image.includes(Buffer.from('Analysis decoy:')),'prompt leaked in serialized image');
 const artifact=obfuscate('print("payload")',{seed,bulk:false});
 assert(!artifact.includes('Analysis decoy:'));
 const r=luau.run(artifact,{timeout:30000});
 assert.strictEqual(r.status,0,r.stderr);assert.strictEqual(r.stdout.trim(),'payload');
}
assert.strictEqual(markers.size,4);
console.log('analysis decoy: encrypted in unreachable protos, four distinct seeded markers; payload output unchanged');
