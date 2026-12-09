'use strict';
const assert=require('assert'),{obfuscate}=require('../src/Core/obfuscate'),l=require('../src/Toolchain/luaucli');
const cases=[
'local a={} local b={} local t=a local function f() t=b return 7 end t.x=f() print(a.x,b.x)',
'local a={} local b={} local t=a local function f() t=b return 7 end t.x,t.y=f(),8 print(a.x,a.y,b.x,b.y)',
'local x=2 local t={} local function f() x=3 return 7 end t[x]=f() print(t[2],t[3])',
'local x=2 local t={} local function f() x=3 return 7 end t[x],x=f(),5 print(t[2],t[3],x)',
'local a={} local b={} local t=a local function f() t=b return 7 end t.x,t=f(),a print(a.x,b.x,t==a)',
'local a={} local b={} local t=a local function f() t=b return 7 end (t).x=f() print(a.x,b.x)',
'local a={} local b={} local t=a local function pick() return t end local function f() t=b return 7 end pick().x=f() print(a.x,b.x)',
];
let n=0;for(const seed of [0,5,17,91])for(const source of cases){const ref=l.run(source),got=l.run(obfuscate(source,{seed}),{timeout:30000});assert.strictEqual(ref.status,0,ref.stderr);assert.strictEqual(got.status,0,got.stderr);assert.strictEqual(got.stdout,ref.stdout,`seed ${seed} ${source}`);n++}console.log(`indexed lvalue: ${n} cases matched Luau`);
