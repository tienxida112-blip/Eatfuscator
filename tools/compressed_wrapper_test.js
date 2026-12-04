"use strict";
const assert=require('assert');
const {obfuscate}=require('../src/Core/obfuscate');
const luau=require('../src/Toolchain/luaucli');
const source='print("WRAPPER_OK") return 17,nil,29';
for(const seed of [0,1,5,13,99,303]) {
 const artifact=obfuscate(source,{seed,bulk:false});
 assert(artifact.includes('return(setmetatable({Var=function('),`seed ${seed}: wrapper missing`);
 assert(artifact.trimEnd().endsWith('})):Var(...)'),`seed ${seed}: wrapper ending missing`);
 assert(!/loadstring|load\(/.test(artifact),`seed ${seed}: forbidden loader literal`);
 const test=luau.robloxShim()+'\nlocal function run(...)\n'+artifact+'\nend\nlocal a,b,c=run(17,nil,29) assert(a==17 and b==nil and c==29) print("RETURNS_OK")';
 const result=luau.runFile(test,{timeout:30000});
 assert.strictEqual(result.status,0,`seed ${seed}: ${result.stderr}`);
 assert(result.stdout.includes('WRAPPER_OK') && result.stdout.includes('RETURNS_OK'),`seed ${seed}: ${result.stdout}`);
}
console.log('compressed wrapper: six seeds, multiple returns, Roblox model and forbidden literals passed');
