#!/usr/bin/env node
"use strict";
const fs=require('fs'),assert=require('assert');
const f=require('../src/Vm/Image/feistel');
const luau=require('../src/Toolchain/luaucli');
const text=fs.readFileSync(require('path').join(__dirname,'../src/Envelope/Template/runtime.lua'),'utf8');
const start=text.indexOf('local __V1040__=function');
const end=text.indexOf('-- Feistel domain constants',start);
assert(start>=0&&end>start);
let lua=text.slice(start,end);
let count=0;
for(let seed=0;seed<12;seed++){
  const s=f.scheduleFor(17+seed*977,91+seed*137,13+seed*379,29,seed+1,0);
  lua+='\ndo local s={{'+s.S.join(',')+'},{'+s.A.slice(1).join(',')+'},{'+s.B.slice(1).join(',')+'},'+s.iv+'}\n';
  for(let j=0;j<24;j++){
    const word=(Math.imul(seed*24+j+1,2654435761)>>>0);
    const enc=f.encryptWord(word,s);
    lua+=`assert(__V1040__(s,${word})==${enc} and __V1050__(s,${enc})==${word})\n`;
    count++;
  }
  lua+='end\n';
}
lua+=`print("feistel equivalence",${count})`;
const r=luau.runFile(lua,{timeout:30000});
assert.strictEqual(r.status,0,r.stderr);
assert(r.stdout.includes('feistel equivalence\t'+count),r.stdout);
console.log(`Feistel six-round equivalence: ${count} JavaScript/Luau vectors`);
