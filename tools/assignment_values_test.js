#!/usr/bin/env node
"use strict";
const assert = require("assert");
const { obfuscate } = require("../src/Core/obfuscate");
const luau = require("../src/Toolchain/luaucli");
const source = `
local log = ""
local function f(x) log=log..x return x, x+1, x+2 end
local a,b,c,d=9,f(2)
print("local",a,b,c,d,log)
a,b,c,d=8,f(3)
print("assign",a,b,c,d,log)
local x,y=1,(f(4))
print("parenthesized",x,y,log)
local z=7,f(5),f(6)
print("discard",z,log)
a=11,f(7),f(8)
print("discard2",a,log)
local function v(...) local x,y,z=42,... print("vararg",x,y,z) end
v("a","b")
local m,n,q=1,2
print("nil",m,n,q)
local function state() return {hello=9}, nil end
for k,value in next,state() do print("iterator",k,value) end
for k,value in next,{world=8},nil,f(9) do print("extra iterator",k,value,log) end
local data={} local i=1
 i,data[i]=2,7
print("old index",i,data[1],data[2])
local original={a=1} local old=original
original,original.a={},9
print("old object",old.a,original.a)
local function key() log=log.."k" return 3 end
local function rhs() log=log.."r" return 5 end
data[key()]=rhs()
print("order",data[3],log)
`;
const expected = luau.run(source);
assert.strictEqual(expected.status, 0, expected.stderr);
for (const seed of [0, 5, 17, 91]) {
  const out = obfuscate(source, { seed, compression: false });
  const result = luau.run(out);
  assert.strictEqual(result.status, 0, result.stderr);
  assert.strictEqual(result.stdout, expected.stdout, `seed ${seed}`);
}
console.log("assignment values: 4 seeds matched reference");
