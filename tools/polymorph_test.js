"use strict";
const assert=require('assert');
const {makeAliases,applyAliases,CANDIDATES}=require('../src/Vm/Image/polymorph');
const {BASE,fieldOf,iABC,setLayout}=require('../src/Vm/Image/opcodes');
const layouts=[[0,1,2,3],[3,2,1,0],[1,3,0,2],[2,0,3,1]];
const maps=new Set(); let total=0;
for(const seed of [0,1,5,13,31,99,303,1007]){
 const aliases=makeAliases(seed,BASE);
 assert.strictEqual(Object.keys(aliases).length,CANDIDATES.length);
 assert.strictEqual(new Set(Object.values(aliases)).size,CANDIDATES.length);
 for(const a of Object.values(aliases)) assert(!Object.values(BASE).includes(a));
 assert.deepStrictEqual(aliases,makeAliases(seed,BASE));
 maps.add(JSON.stringify(aliases));
 for(const layout of layouts){
  setLayout(layout);
  const code=Array.from({length:240},(_,i)=>iABC(BASE[CANDIDATES[i%CANDIDATES.length]],i%200,(i+1)%200,(i+2)%200)>>>0);
  const p={code:code.slice(),child:[]}, q={code:code.slice(),child:[]};
  const stats=applyAliases(p,BASE,aliases,seed); const again=applyAliases(q,BASE,aliases,seed);
  assert.deepStrictEqual(p,q); assert.deepStrictEqual(stats,again);
  assert(stats.rewritten>0 && stats.rewritten<stats.eligible);
  const inverse=new Map(Object.keys(aliases).map(k=>[aliases[k],BASE[k]]));
  for(let i=0;i<code.length;i++){
   const op=fieldOf(p.code[i],'op');
   assert.strictEqual(inverse.get(op)??op,fieldOf(code[i],'op'));
   for(const f of ['a','b','c']) assert.strictEqual(fieldOf(p.code[i],f),fieldOf(code[i],f));
  }
  total+=stats.rewritten;
 }
}
setLayout([0,1,2,3]);
assert(maps.size>1);
console.log(`polymorphic opcodes: eight seeds, four layouts, ${total} rewrites; operands preserved, deterministic maps and no opcode collisions`);
