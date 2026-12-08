#!/usr/bin/env node
'use strict';
const assert=require('assert'),{obfuscate}=require('../src/Core/obfuscate'),l=require('../src/Toolchain/luaucli');
const cases=[
'local x=2 local function f() return x end local y x,y=5,f() print(x,y)',
'local x=2 local function f() x=7 return 3 end local y x,y=5,f() print(x,y)',
'local x=2 local function f() return x end local y x,y=5,x+f() print(x,y)',
'local x=2 local function f() return x end local y x,y=5,f(),f() print(x,y)',
'local x=2 local function f() return x end local y x,y=f(),f() print(x,y)',
'local x=2 local function f() return x end local y x,y=5,(function() return x end)() print(x,y)',
'local x=2 local function f() return x end x,x=5,f() print(x)',
'local x=2 local function f() return x end x,x=5,x print(x)',
'local x=2 local function f() x=x+10 return 3 end x,x=f(),x print(x)',
'local x=2 local function f() return x end local y,z x,y,z=5,f(),f() print(x,y,z)',
'local x=2 local function f() return x end local t={} x,t[x]=5,f() print(x,t[2],t[5])',
'local x=2 local function f() return x end local y x,y=5,(f()) print(x,y)',
'local x=2 local function f() return x end local y x,y=5,false and f() or f() print(x,y)',
'local x=2 local function f() return x end local y x,y=5,({x})[1] print(x,y)',
'local x=2 local t={x=function() return x end} local y x,y=5,t.x() print(x,y)',
'local x=2 local f=function() return x end local y x,y=5,{x=f()} print(x,y.x)',
'local x=2 local function f() return x end local y x,y=5,(function(x) return f() end)(0) print(x,y)',
'local x=2 local function f() return x end local y x,y=5,(function() local x=9 return f() end)() print(x,y)',
'local x=2 local function f() return x end local y x,y=5,(function() local x=f() return x end)() print(x,y)',
'local x=2 local t=setmetatable({}, {__newindex=function(_,k,v) print("meta",x,v) end}) x,t.a=5,x print("after",x)',
'local x=2 local function f() return x end local y x,y=5,(function() repeat local x=9 until true return f() end)() print(x,y)',
];
for(const seed of [0,5,17,91]) for(let i=0;i<cases.length;i++){
 const ref=l.run(cases[i]); assert.strictEqual(ref.status,0,ref.stderr);
 const got=l.run(obfuscate(cases[i],{seed}),{timeout:30000});
 assert.strictEqual(got.status,0,got.stderr);
 assert.strictEqual(got.stdout,ref.stdout,`seed ${seed}, case ${i}: ${cases[i]}`);
}
console.log(`captured assignments: ${cases.length*4} cases match Luau`);
