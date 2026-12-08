"use strict";
const assert=require('assert');
const op=require('../src/Vm/Image/opcodes');
const {branchMask,transform,sealBranches,NAMES}=require('../src/Vm/Image/branch');
const {buildBox}=require('../src/Vm/Image/cipher');
const {obfuscate}=require('../src/Core/obfuscate');
const luau=require('../src/Toolchain/luaucli');
function perms(xs){return xs.length?xs.flatMap((x,i)=>perms(xs.filter((_,j)=>i!==j)).map(t=>[x,...t])):[[]]}
let checked=0,changed=0;
for(const layout of perms([0,1,2,3])){
 op.setLayout(layout);
 for(const key of [1,7,1234]){
  const box=buildBox({k1:87123+key,k2:93456+key,salt:7531+key});
  for(const pi of [1,2,257])for(const pc of [1,2,255,256,32768])for(const a of [0,1,127,255])for(const d of [-32768,-123,0,31,32767]){
   const original=op.iAD(op.BASE.JMP,a,d)>>>0;
   const sealed=transform(original,box,pi,pc,1),opened=transform(sealed,box,pi,pc,-1);
   assert.strictEqual(opened,original);assert.strictEqual(op.fieldOf(sealed,'op'),op.BASE.JMP);assert.strictEqual(op.fieldOf(sealed,'a'),a);
   if(sealed!==original)changed++;checked++;
  }
  const child={code:[op.iAD(op.BASE.JMP,3,-3)],child:[]},root={code:[op.iAD(op.BASE.JMP,3,5),op.iABC(op.BASE.MOVE,2,3,4)],child:[child]};
  const untouched=root.code[1];const r=sealBranches(root,op.BASE,box);assert.deepStrictEqual(r,{protos:2,branches:2});assert.strictEqual(root.code[1],untouched);
  assert.strictEqual(transform(root.code[0],box,1,1,-1),op.iAD(op.BASE.JMP,3,5)>>>0);
  assert.strictEqual(transform(child.code[0],box,2,1,-1),op.iAD(op.BASE.JMP,3,-3)>>>0);
 }
}
op.setLayout([0,1,2,3]);
assert(changed>checked*0.99);
const source='local sum=0 for i=1,20 do if i%3==0 then sum=sum+i else sum=sum-i end end local t={1,2,3} for _,v in ipairs(t) do sum=sum+v end local function f(n) if n==0 then return sum end return f(n-1) end print("BRANCH_SEAL_OK",f(4))';
const original=luau.run(source,{timeout:30000});assert.strictEqual(original.status,0,original.stderr);
for(const seed of [0,1,5,7,13,31,99,303])for(const compression of [true,false]){
 const out=obfuscate(source,{seed,compression});
 const result=luau.run(out,{timeout:30000});
 assert.strictEqual(result.status,0,`seed ${seed}, compression ${compression}: ${result.stderr}`);
 assert.strictEqual(result.stdout,original.stdout);
 assert(!/loadstring|load\(/.test(out));
}
console.log(`branch sealing: ${checked} round trips across 24 layouts, 3 keys, prototype/PC/register domains, signed bounds; ${changed} altered; 16 VM runtime builds matched`);
