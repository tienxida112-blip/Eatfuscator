"use strict";
const assert=require("assert");
const {encryptBytes,decryptBytes}=require("../src/Vm/Image/cipher");
const {obfuscate}=require("../src/Core/obfuscate");
const luau=require("../src/Toolchain/luaucli");
for(let n=0;n<300;n++) {
 const keys={k1:n*173+5,k2:n*31+7,salt:n*109+9};
 const input=Array.from({length:n},(_,i)=>(i*53+n*11)%256);
 const enc=encryptBytes(input,keys,1+n%9,1+n%13);
 assert.deepStrictEqual(decryptBytes(enc,keys,1+n%9,1+n%13),input);
 if(n>2){const changed=enc.slice();changed[0]=(changed[0]+1)%256;const p=decryptBytes(changed,keys,1+n%9,1+n%13);assert.notStrictEqual(p[1],input[1]);}
 if(n>=8){
  const early=enc.slice();early[0]=(early[0]+1)%256;
  const ep=decryptBytes(early,keys,1+n%9,1+n%13);
  assert.notDeepStrictEqual(ep.slice(4,8),input.slice(4,8),"earlier ciphertext feeds the next block");
  const changed=enc.slice();changed[3]=(changed[3]+1)%256;
  const p=decryptBytes(changed,keys,1+n%9,1+n%13);
  assert.notDeepStrictEqual(p.slice(4,8),input.slice(4,8),'block feedback must affect the next block');
 }
}
for(const seed of [0,5,13,99]) for(const compression of [false,true]) {
 const source='local x="hello\\000world\\255!" local y=123.75 print(#x,string.byte(x,6),string.byte(x,12),y,x:sub(1,5))';
 const a=obfuscate(source,{seed,compression,bulk:false});
 const r=luau.runFile(luau.robloxShim()+'\n'+a,{timeout:30000});
 assert.strictEqual(r.status,0,`${seed} ${r.stderr}`);
 assert(r.stdout.includes('13\t0\t255\t123.75\thello'),`${seed} ${r.stdout}`);
}
console.log('constant cipher: 300 byte-array round trips, cross-block feedback and 8 seeded/mode Luau runtime cases');
