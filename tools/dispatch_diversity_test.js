"use strict";
const assert=require('assert');
const {tree}=require('../src/Vm/Image/dispatch');
const {createRNG}=require('../src/Core/rng');
const luau=require('../src/Toolchain/luaucli');
// Sparse distributions deliberately include empty residue buckets. Check all
// 256 opcodes, not only valid ones, to catch unreachable handlers and bad misses.
const sets=[Array.from({length:30},(_,i)=>i*8),Array.from({length:80},(_,i)=>(i*37)%256)];
for(const strategy of ['bst','bucket','affine']) for(const seed of [0,1,5,13,31,99]) for(const values of sets){
 const valid=new Set(values);
 // An earlier non-dispatch check must survive tree rewriting, including all
 // operand setup between it and the real numeric chain.
 let source='local function dispatch(o)\n    if o == nil then return -2 end\n    local setup = 1\n';
 values.forEach((v,i)=>{source+=`    ${i?'elseif':'if'} o == ${v} then\n      return ${v+999}+setup\n`;});
 source+='    else\n      return -1\n    end\nend\n';
 const rng=createRNG(seed);
 const built=tree(source,{strategy,onMiss:'return -1',rng:()=>rng.word()/4294967296});
 assert(built.applied);assert.strictEqual(built.stats.strategy,strategy);
 let test=built.code+'\nassert(dispatch(nil)==-2,"setup check")\n';
 for(let v=0;v<256;v++)test+=`assert(dispatch(${v})==${valid.has(v)?v+1000:-1},"opcode ${v}")\n`;
 const r=luau.runFile(test,{timeout:30000});
 assert.strictEqual(r.status,0,`${strategy} seed ${seed}: ${r.stderr}`);
}
// Malformed or duplicate keys must not be partially rewritten into a tree.
let invalid = 'local function dispatch(o)\n';
for (let i=0;i<20;i++) invalid+=`    ${i?'elseif':'if'} o == ${i} then\n      return ${i}\n`;
invalid+='    elseif o == dynamic then\n      return -2\n    else\n      return -1\n    end\nend\n';
assert.strictEqual(tree(invalid).applied,false,'non-numeric key must not be dropped');
const duplicate=invalid.replace('elseif o == dynamic','elseif o == 1');
assert.strictEqual(tree(duplicate).applied,false,'duplicate key must not be rewritten');
console.log('dispatch diversity: three strategies, six seeds, two sparse sets, all 256 opcodes checked; setup preserved and malformed chains rejected');
