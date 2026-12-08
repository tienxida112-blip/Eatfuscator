"use strict";

// Independent structural validation of compiler output before forge/encryption.
// This detects malformed intermediate code; it is not runtime authentication.
const {fieldOf, NAMES} = require('../Image/opcodes');
const {CONST_IN_D, CONST_IN_C} = require('../Image/pool');
function verify(root, ops, tables) {
  const inverse=new Map();
  for(const name of NAMES) {
    const op=ops[name];
    if(!Number.isInteger(op)||op<1||op>255||inverse.has(op)) throw new Error('VM verifier: invalid opcode map');
    inverse.set(op,name);
  }
  const dconst=new Set(CONST_IN_D), cconst=new Set(CONST_IN_C);
  const branches=new Set(['JMP','FORPREP','FORLOOP','TFORPREP','TFORLOOP']);
  const skips=new Set(['TEST','TESTSET','EQ','NE','LT','LE','GT','GE']);
  const terminal=new Set(['RETURN','TAILCALL']);
  const tableCount = Array.isArray(tables) ? tables.length : 0;
  let protos=0, words=0;
  function fail(path,pc,why) { throw new Error(`VM verifier: ${path} instruction ${pc+1}: ${why}`); }
  function walk(p,parent,path) {
    if(!p||!Array.isArray(p.code)||!Array.isArray(p.k)||!Array.isArray(p.child)||!Array.isArray(p.uv)) throw new Error(`VM verifier: malformed ${path}`);
    if(!p.code.length) throw new Error(`VM verifier: empty ${path}`);
    if(!Number.isInteger(p.numParams)||p.numParams<0||p.numParams>255||p.uv.length>255) throw new Error(`VM verifier: invalid ${path} metadata`);
    for(const uv of p.uv) {
      if(!parent || !uv || !Number.isInteger(uv.idx) || uv.idx<0 || uv.idx>255 || ![1,2,3,4].includes(uv.kind)) throw new Error(`VM verifier: invalid ${path} upvalue`);
      if((uv.kind===1||uv.kind===3) && uv.idx<1) throw new Error(`VM verifier: invalid ${path} captured register`);
      if((uv.kind===2||uv.kind===4) && uv.idx>=parent.uv.length) throw new Error(`VM verifier: invalid ${path} parent upvalue`);
    }
    if(tableCount) {
      const t=p.opTable;
      if(!Number.isInteger(t)||t<0||t>=tableCount) throw new Error(`VM verifier: ${path} has no opcode table`);
      if(!tables[t].includes(inverse.get(fieldOf(p.code[p.code.length-1],'op')))) throw new Error(`VM verifier: ${path} ends with an opcode its table lacks`);
    }
    protos++; words+=p.code.length;
    for(let i=0;i<p.code.length;i++) {
      const w=p.code[i];
      if(!Number.isInteger(w)||w<0||w>0xffffffff) fail(path,i,'invalid word');
      const name=inverse.get(fieldOf(w,'op'));
      if(tableCount && name && !tables[p.opTable].includes(name)) fail(path,i,`opcode ${name} missing from table ${p.opTable}`);
      if(!name) fail(path,i,'unknown opcode');
      const b=fieldOf(w,'b'), c=fieldOf(w,'c'), d=b+c*256-32768;
      if(dconst.has(name) && (d<0||d>=p.k.length)) fail(path,i,'constant index out of range');
      if(cconst.has(name) && c>=p.k.length) fail(path,i,'constant index out of range');
      if(name==='CLOSURE' && (d<0||d>=p.child.length)) fail(path,i,'child index out of range');
      if(name==='SETLISTX' && d<0) fail(path,i,'negative table offset');
      if((name==='GETUPVAL'||name==='GETUPVALV'||name==='SETUPVAL') && b>=p.uv.length) fail(path,i,'upvalue index out of range');
      if(branches.has(name) && (i+1+d<0||i+1+d>=p.code.length)) fail(path,i,'branch target out of range');
      if((skips.has(name)||(name==='LOADBOOL'&&c!==0)) && i+2>=p.code.length) fail(path,i,'skip target out of range');
      if(i===p.code.length-1 && !terminal.has(name) && name!=='JMP' && name!=='TFORPREP') fail(path,i,'falls off end');
    }
    p.child.forEach((child,i)=>walk(child,p,`${path}.${i}`));
  }
  walk(root,null,'root');
  return {protos,words};
}
module.exports={verify};
