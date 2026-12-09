"use strict";

// Allocate aliases from unused opcode values with an independent seeded stream.
// These are structural diversification, not secret keys: the runtime maps each
// alias back to its semantic opcode and an instrumented VM can observe that.
const {createRNG} = require('../../Core/rng');
const {fieldOf,setField} = require('./opcodes');
const CANDIDATES = [
  'MOVE','LOADK','GETGLOBAL','GETTABLE','SETTABLEC','BOXGET','GETUPVALV','ADD','SUB','MUL',
  'LOADNIL','BOXSET','GETUPVAL','SETUPVAL','SETGLOBAL','GETTABLEC','SETTABLE',
  'NEWTABLE','SELF','DIV','MOD','POW','UNM','NOT','LEN','CONCAT',
  'ADDK','SUBK','MULK','DIVK','MODK',
  'LOADBOOL','BOX','SETLIST','SETLISTX','EQ','NE','LT','LE','GT','GE',
  'TEST','TESTSET','CALL','TAILCALL','RETURN','CLOSURE','VARARG','TFORCALL',
];
function makeAliases(seed, ops) {
  const rng=createRNG(((Number(seed)>>>0)^0x93a50ef1)>>>0);
  const used=new Set(Object.values(ops));
  const free=[];
  for(let i=1;i<256;i++) if(!used.has(i)) free.push(i);
  for(let i=free.length-1;i>0;i--){const j=Math.floor(rng()*(i+1)); [free[i],free[j]]=[free[j],free[i]];}
  const aliases={};
  for(const name of CANDIDATES) if(Number.isInteger(ops[name]) && free.length) aliases[name]=free.pop();
  return aliases;
}
function applyAliases(root, ops, aliases, seed) {
  const rng=createRNG(((Number(seed)>>>0)^0x4b8cd781)>>>0);
  const reverse=new Map(Object.keys(aliases).map(name=>[ops[name],aliases[name]]));
  let rewritten=0, eligible=0;
  function walk(p){
    for(let i=0;i<p.code.length;i++){
      const w=p.code[i], a=reverse.get(fieldOf(w,'op'));
      if(a!==undefined){eligible++; if(rng()<0.5){p.code[i]=setField(w,'op',a)>>>0;rewritten++;}}
    }
    for(const child of p.child) walk(child);
  }
  walk(root);
  return {eligible,rewritten};
}
module.exports={makeAliases,applyAliases,CANDIDATES};
