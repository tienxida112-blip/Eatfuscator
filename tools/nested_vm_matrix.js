#!/usr/bin/env node
"use strict";
const assert = require("assert");
const { obfuscate } = require("../src/Core/obfuscate");
const luau = require("../src/Toolchain/luaucli");
const cases = [
  'print("nested", 210)',
  'local s=0 for i=1,25 do s+=i end print("loop",s)',
  'local function f(...) return select("#",...),... end local a,b,c=f("x","y") print("multi",a,b,c)',
  'local x=1 local function f() x+=1 return x end print("closure",f(),f())',
  'local t={a=4,b=7} local s=0 for _,v in pairs(t) do s+=v end print("table",s)',
];
let failures = 0;
for (const seed of [0,5,17,91]) for (let index=0;index<cases.length;index++) {
  const src=cases[index];
  const compressed=(index%2===0);
  const start=Date.now();
  try {
    const outer=obfuscate(src,{seed,compression:compressed,experimentalNested:true});
    const buildMs=Date.now()-start;
    const ref=luau.run(src);
    const runStart=Date.now();
    const got=luau.run(outer,{timeout:120000});
    const runMs=Date.now()-runStart;
    const ok=ref.status===0 && got.status===0 && got.stdout===ref.stdout;
    const record={seed,index,compressed,bytes:Buffer.byteLength(outer),buildMs,runMs,ok,status:got.status,actual:got.stdout,expected:ref.stdout,error:got.stderr.slice(0,180)};
    console.log(JSON.stringify(record));
    if(!ok) failures++;
    assert(!/loadstring|load\(/.test(outer));
  }catch(e){failures++;console.log(JSON.stringify({seed,index,error:e.message}));}
}
console.log(JSON.stringify({failures}));
if(failures) process.exitCode=1;
