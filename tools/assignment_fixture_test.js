#!/usr/bin/env node
"use strict";
const assert=require('assert');
const fs=require('fs');
const path=require('path');
const {obfuscate}=require('../src/Core/obfuscate');
const luau=require('../src/Toolchain/luaucli');
const source=fs.readFileSync(path.join(__dirname,'../tools/fixtures/cases/assignment_order.lua'),'utf8');
const reference=luau.run(source,{timeout:30000});
assert.strictEqual(reference.status,0,reference.stderr);
let n=0;
for(const seed of [0,5,17,91]) for(const compression of [true,false]) {
  const out=obfuscate(source,{seed,compression});
  assert(!/loadstring|load\(/.test(out),'forbidden dynamic loader in output');
  const got=luau.run(out,{timeout:60000});
  assert.strictEqual(got.status,0,`${seed}/${compression}: ${got.stderr}`);
  assert.strictEqual(got.stdout,reference.stdout,`${seed}/${compression}: result differs`);
  n++;
}
console.log(`assignment fixture: ${n} seed/compression combinations matched plain Luau`);
