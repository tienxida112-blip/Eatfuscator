#!/usr/bin/env node
"use strict";
const assert = require("assert");
const { obfuscate } = require("../src/Core/obfuscate");
const luau = require("../src/Toolchain/luaucli");
const source = `
if not EAT_OBFUSCATED then
  function EAT_STRING(x) return x end
  function EAT_NUMBER(x) return x end
  function EAT_FUNCTION(x) return x end
end
local s=EAT_STRING("layered-ok")
local n=EAT_NUMBER(42)
local f=EAT_FUNCTION(function(x) return x+1 end)
print(s,n,f(9))
`;
const seed=5;
const start=Date.now();
for(const compression of [true,false]) {
  const a=obfuscate(source,{seed,compression,experimentalNested:true});
  const b=obfuscate(source,{seed,compression,experimentalNested:true});
  assert.strictEqual(a,b,'deterministic seed');
  assert(!/loadstring|load\(/.test(a));
  const t=Date.now();
  const r=luau.run(a,{timeout:120000});
  assert.strictEqual(r.status,0,r.stderr);
  assert.strictEqual(r.stdout,'layered-ok\t42\t10\n');
  console.log(JSON.stringify({compression,bytes:Buffer.byteLength(a),runtimeMs:Date.now()-t}));
  const bare=luau.run(a,{host:'bare',timeout:30000});
  assert(!bare.stdout.includes('layered-ok'),'host gate did not block bare Luau');
}
assert.throws(()=>obfuscate('print("source-ok")',{seed,virtualization:false,compression:false}),/removed|virtualization/i);
console.log('layered integration passed; total ms',Date.now()-start);
