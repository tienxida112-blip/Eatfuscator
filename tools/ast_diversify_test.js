"use strict";
const assert=require('assert');
const parser=require('../src/Vendor/luaparse');
const {createRNG}=require('../src/Core/rng');
const {diversify}=require('../src/Vm/Compiler/ast');
const {obfuscate}=require('../src/Core/obfuscate');
const luau=require('../src/Toolchain/luaucli');
const source=`
local count=0
local function choose(x) count=count+1 if x then return 12345 else return 23456 end end
local a=choose(true) local b=choose(false) local c=choose(0) local d=choose(nil)
local calls=0 local v=setmetatable({}, {__add=function() calls=calls+1 return 71 end})
local n=0 for i=1,40 do n=n+i end
local x={ [123]=9, one=32767, two=32768, frac=1.25, zero=-0.0 }
local function factory() local state=3 return function(v) if v then state=state+1 else state=state-1 end return state end end
local f=factory() local g=factory()
local bytes='A\\000BC\\255Z' local utf='Việt Nam' local t={[bytes]=utf}
print('AST_OK',a,b,c,d,count,n,v+4,calls,x[123],x.one,x.two,x.frac,1/x.zero,f(true),f(false),g(false),#bytes,string.byte(bytes,2),string.byte(bytes,5),t[bytes],#utf)
`;
const reference=luau.run(source,{timeout:30000});
assert.strictEqual(reference.status,0,reference.stderr);
let totals={numbers:0,strings:0,branches:0};
let seen=new Set();
for(const seed of [0,1,5,7,13,31,99,303]) {
 const ast=parser.parse(Buffer.from(source,'utf8').toString('latin1'),{luaVersion:'5.1',comments:false,encodingMode:'pseudo-latin1'});
 const stats=diversify(ast,createRNG((seed ^ 0x7c42b6e1)>>>0));
 totals.numbers+=stats.numbers; totals.strings+=stats.strings; totals.branches+=stats.branches;
 seen.add(JSON.stringify(ast));
 const opts={seed,bulk:false};
 const artifact=obfuscate(source,opts);
 const result=luau.run(artifact,{timeout:60000});
 assert.strictEqual(result.status,0,`seed ${seed}: ${result.stderr}`);
 assert.strictEqual(result.stdout,reference.stdout,`seed ${seed}: semantic mismatch`);
 assert.strictEqual(artifact,obfuscate(source,opts),`seed ${seed}: nondeterministic`);
}
assert(totals.numbers>0 && totals.strings>0 && totals.branches>0 && seen.size>1,JSON.stringify(totals));
console.log(`AST diversification: eight seeds, ${totals.numbers} number rewrites, ${totals.strings} string splits, ${totals.branches} branch swaps; output and deterministic replay matched`);
