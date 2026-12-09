"use strict";

// Relocated branch offsets are sealed separately from the ordinary operand
// mask. Their position, prototype, register operand and image key all affect the
// 16-bit representation. The runtime must decode the offset before branching;
// this frustrates simple static jump stitching, not a VM trace or a key-aware
// devirtualizer. Only real control-transfer instructions are modified.
const { fieldOf, setField } = require('./opcodes');
const NAMES = ['JMP','FORPREP','FORLOOP','TFORPREP','TFORLOOP'];
function branchMask(box, protoIndex, pc, a) {
  const page=Math.floor(pc/256), region=Math.floor(protoIndex/256);
  const first=box[(protoIndex*17+pc*43+a*7+page*23+region*37)%256];
  const second=box[(protoIndex*19+pc*31+a*11+first+page*31+region*13)%256];
  return (first*257+second+protoIndex*509+pc*151+a*67+page*913+region*1597)%65536;
}
function transform(word, box, protoIndex, pc, sign) {
  const a=fieldOf(word,'a'), value=fieldOf(word,'b')+256*fieldOf(word,'c');
  const next=((value+sign*branchMask(box,protoIndex,pc,a))%65536+65536)%65536;
  return setField(setField(word,'b',next%256),'c',Math.floor(next/256))>>>0;
}
function sealBranches(root, ops, box) {
  const opcodes=new Set(NAMES.map(name=>ops[name]));
  const seen=new Set();let pi=0,branches=0;
  function visit(proto){
    if(seen.has(proto)) return;
    seen.add(proto);pi++;const index=pi;
    for(let i=0;i<proto.code.length;i++){
      const w=proto.code[i];
      if(opcodes.has(fieldOf(w,'op'))){proto.code[i]=transform(w,box,index,i+1,1);branches++;}
    }
    for(const child of proto.child) visit(child);
  }
  visit(root);
  return {protos:pi,branches};
}
module.exports={NAMES,branchMask,transform,sealBranches};
