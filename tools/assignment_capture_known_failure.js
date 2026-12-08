#!/usr/bin/env node
"use strict";
// Regression for a captured-local assignment mismatch against Luau.
const assert=require('assert');
const {obfuscate}=require('../src/Core/obfuscate');
const luau=require('../src/Toolchain/luaucli');
const source='local x=2 local function f() return x end local y x,y=5,f() print(x,y)';
const expected=luau.run(source);
assert.strictEqual(expected.status,0,expected.stderr);
for(const seed of [0,5,17,91]){
 const actual=luau.run(obfuscate(source,{seed}),{timeout:30000});
 assert.strictEqual(actual.status,0,actual.stderr);
 assert.strictEqual(actual.stdout,expected.stdout,`captured RHS mismatch, seed ${seed}`);
}
console.log('captured RHS assignment matches Luau');
