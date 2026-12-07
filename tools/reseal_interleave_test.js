"use strict";
const assert=require('assert');
const {obfuscate}=require('../src/Core/obfuscate');
const luau=require('../src/Toolchain/luaucli');
const src=`
local function rec(n) if n==0 then return 1 end return n*rec(n-1) end
local function work(n)
  local x=0
  for i=1,n do x=x+i if i%7==0 then coroutine.yield(i) end end
  return x
end
local a,b=coroutine.create(work),coroutine.create(work)
local x,y
while coroutine.status(a)~='dead' or coroutine.status(b)~='dead' do
 if coroutine.status(a)~='dead' then local ok,v=coroutine.resume(a,120) assert(ok) if coroutine.status(a)=='dead' then x=v end end
 if coroutine.status(b)~='dead' then local ok,v=coroutine.resume(b,130) assert(ok) if coroutine.status(b)=='dead' then y=v end end
end
local sum=0 for i=1,3000 do sum=sum+i end
print('INTERLEAVE_OK',rec(8),x,y,sum)
`;
for(const seed of [0,5,13,99]){
 const result=luau.run(obfuscate(src,{seed,bulk:false}),{timeout:60000});
 assert.strictEqual(result.status,0,`${seed}: ${result.stderr}`);
 assert(result.stdout.includes('INTERLEAVE_OK\t40320\t7260\t8515\t4501500'),`${seed}: ${result.stdout}`);
}
console.log('resident reseal: recursion, interleaved coroutines and periodic guards passed four seeds');
