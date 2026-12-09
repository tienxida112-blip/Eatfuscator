"use strict";
const assert=require('assert');
const {obfuscate}=require('../src/Core/obfuscate');
const {verify}=require('../src/Vm/Compiler/verify');
const {BASE,iABC,iAD,setLayout}=require('../src/Vm/Image/opcodes');
const luau=require('../src/Toolchain/luaucli');
const simple=code=>({code,k:[],uv:[],child:[],numParams:0,isVararg:false});
for(const layout of [[0,1,2,3],[3,2,1,0],[1,3,0,2],[2,0,3,1]]){
 setLayout(layout);
 const ret=iABC(BASE.RETURN,1,1,0)>>>0;
 assert.deepStrictEqual(verify(simple([ret]),BASE),{protos:1,words:1});
 assert.throws(()=>verify(simple([iAD(BASE.JMP,0,100)>>>0]),BASE),/branch target/);
 assert.throws(()=>verify(simple([iAD(BASE.LOADK,1,0)>>>0,ret]),BASE),/constant index/);
 assert.throws(()=>verify(simple([iAD(BASE.CLOSURE,1,0)>>>0,ret]),BASE),/child index/);
 assert.throws(()=>verify(simple([iABC(BASE.GETUPVAL,1,0,0)>>>0,ret]),BASE),/upvalue index/);
 assert.throws(()=>verify(simple([iABC(BASE.TEST,1,0,0)>>>0,ret]),BASE),/skip target/);
 assert.throws(()=>verify(simple([iABC(255,0,0,0)>>>0,ret]),BASE),/unknown opcode/);
 assert.throws(()=>verify(simple([iABC(BASE.MOVE,1,1,0)>>>0]),BASE),/falls off end/);
}
setLayout([0,1,2,3]);
const fields=Array.from({length:300},(_,i)=>`key${i}=${i}`).join(',');
const src=`local t={${fields}} print('WIDE_TABLE',t.key0,t.key127,t.key257,t.key299)`;
for(const seed of [0,5,13,99]){
 const r=luau.run(obfuscate(src,{seed,bulk:false}),{timeout:60000});
 assert.strictEqual(r.status,0,`${seed} ${r.stderr}`);
 assert(r.stdout.includes('WIDE_TABLE\t0\t127\t257\t299'));
}
const names=Array.from({length:260},(_,i)=>`v${i}`).join(',');
assert.throws(()=>obfuscate(`local ${names}`,{seed:5,bulk:false}),/register out of range|operand.*out of range/);
for(const count of [255,256,300]) {
 const elems=Array.from({length:count},(_,i)=>String(i)).join(',');
 const code=`local function f() return 71,nil,73 end local t={${elems},f()} print('WIDE_LIST',t[${count}],t[${count+1}],t[${count+2}],t[${count+3}])`;
 for(const seed of [0,5,13,99]) {
  const r=luau.run(obfuscate(code,{seed,bulk:false}),{timeout:60000});
  assert.strictEqual(r.status,0,`${count}/${seed}: ${r.stderr}`);
  assert(r.stdout.includes(`WIDE_LIST\t${count-1}\t71\tnil\t73`),`${count}/${seed}: ${r.stdout}`);
 }
}
console.log('VM verifier: four layouts, malformed instruction cases; four 300-key builds; 255/256/300 list offsets across four seeds; register overflow rejected');
