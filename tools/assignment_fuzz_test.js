'use strict';
const assert=require('assert');
const {obfuscate}=require('../src/Core/obfuscate');
const l=require('../src/Toolchain/luaucli');
const prefix=`
local x,y=2,3
local log=""
local function f() log=log.."f"; return x end
local function g() log=log.."g"; x=x+1; return y end
local t=setmetatable({}, {__newindex=function(_,k,v) log=log.."["..tostring(k)..":"..tostring(v)..":"..tostring(x)..":"..tostring(y).."]" end})
`;
const targets=['x,y','y,x','x,x','x,t.a','t.a,x','t[x],x','y,t[x]','t.a,t.b'];
const values=['5,f()','g(),f()','5,x','5,y','x,f()','g(),x','5','f(),g(),x'];
let count=0;
for(const seed of [0,5,17,91]) for(const lhs of targets) for(const rhs of values){
 const src=prefix+lhs+'='+rhs+'\nprint(x,y,log)';
 const reference=l.run(src),result=l.run(obfuscate(src,{seed}),{timeout:30000});
 assert.strictEqual(reference.status,0,reference.stderr);
 assert.strictEqual(result.status,0,`${lhs}=${rhs}, seed ${seed}: ${result.stderr}`);
 assert.strictEqual(result.stdout,reference.stdout,`${lhs}=${rhs}, seed ${seed}`);
 count++;
}
console.log(`assignment fuzz: ${count} seed/target/value combinations matched Luau`);
