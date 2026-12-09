"use strict";
const assert=require('assert').strict,{obfuscate}=require('../src/Core/obfuscate'),luau=require('../src/Toolchain/luaucli');
const src='local f=EAT_FUNCTION(function(x) x += 3 return x end) print("MACRO_LUAU",f(4))';
for(const seed of [0,5,17,91])for(const compression of [false,true]){
 const out=obfuscate(src,{seed,compression}),r=luau.run(out,{timeout:30000});
 assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/MACRO_LUAU\s+7/);
}
assert.throws(()=>obfuscate('print(EAT_FUNCTION(123))',{seed:5}),/expects a function literal/);
assert.throws(()=>obfuscate('print(EAT_FUNCTION(function() local x = end))',{seed:5}),/cannot read the argument/);
console.log('EAT_FUNCTION: Luau compound assignment works in eight VM builds; non-function and malformed arguments rejected (compressed host simulated)');
