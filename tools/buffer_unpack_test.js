"use strict";
const assert=require('assert');
const {obfuscate}=require('../src/Core/obfuscate');
const luau=require('../src/Toolchain/luaucli');
const setups={
 native:`local native=buffer local calls=0 buffer={create=native.create,writeu8=function(...) calls+=1 return native.writeu8(...) end,tostring=native.tostring} local function checked() assert(calls>0,"buffer path not used") end`,
 absent:`buffer=nil local function checked() end`,
 partial:`buffer={create=function() error("unexpected allocation") end} local function checked() end`,
 allocation_failure:`buffer={create=function() error("allocation unavailable") end,writeu8=function() error("unexpected write") end,tostring=function() error("unexpected conversion") end} local function checked() end`,
};
for (const seed of [5,17,91]) {
 const artifact=obfuscate('print("BUFFER_PAYLOAD") return 37,nil,42',{seed,compression:true});
 for (const [name,setup] of Object.entries(setups)) {
  const code=luau.robloxShim()+'\n'+setup+'\nlocal function run(...)\n'+artifact+'\nend\nlocal a,b,c=run() assert(a==37 and b==nil and c==42) checked() print("BUFFER_TEST_OK")';
  const result=luau.runFile(code,{timeout:30000});
  assert.strictEqual(result.status,0,`${seed} ${name}: ${result.stderr}`);
  assert(result.stdout.includes('BUFFER_PAYLOAD') && result.stdout.includes('BUFFER_TEST_OK'),`${seed} ${name}: ${result.stdout}`);
 }
}
console.log('buffer unpack: native path, absent/partial APIs and failed allocation; three seeds passed');
