"use strict";
const assert=require('assert');
const {obfuscate}=require('../src/Core/obfuscate');
const luau=require('../src/Toolchain/luaucli');
const source=`local saved=type
print(type(42))
type=nil
print(type == nil)
type=false
print(type == false)
type=saved
print(type(42))`;
for(const seed of [0,5,13,99]) {
 const result=luau.run(obfuscate(source,{seed,bulk:false}),{timeout:30000});
 assert.strictEqual(result.status,0,`seed ${seed}: ${result.stderr}`);
 assert.strictEqual(result.stdout.trim(),'number\ntrue\ntrue\nnumber');
}
console.log('global shadow: nil, false and restored values behave correctly across four seeds');
