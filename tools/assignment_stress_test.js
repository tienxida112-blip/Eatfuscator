'use strict';
const assert=require('assert'),{obfuscate}=require('../src/Core/obfuscate'),l=require('../src/Toolchain/luaucli');
const prefix='local x=2 local y=3 local function f() return x end local function g() x=x+10 return y end local t=setmetatable({}, {__newindex=function(_,k,v) print("META",x,y,k,v) end}) ';
const targets=['x,y','y,x','x,t.a','t.a,x','x,x','x,y,t.a'];
const values=['5,f()','g(),f()','5,x','5,y','5,f(),x','5,g(),f()','x,f()','g(),x','5'];
let count=0;
for(const seed of [0,5,17,91]) for(const lhs of targets) for(const rhs of values){
 const source=prefix+lhs+'='+rhs+' print("END",x,y)';
 const reference=l.run(source),result=l.run(obfuscate(source,{seed}),{timeout:30000});
 assert.strictEqual(reference.status,0,reference.stderr);
 assert.strictEqual(result.status,0,`${lhs}=${rhs}: ${result.stderr}`);
 assert.strictEqual(result.stdout,reference.stdout,`${lhs}=${rhs}, seed ${seed}`);
 count++;
}
console.log(`assignment stress: ${count} seed/assignment combinations match Luau`);
