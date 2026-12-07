#!/usr/bin/env node
"use strict";
const assert = require("assert");
const { obfuscate } = require("../src/Core/obfuscate");
const luau = require("../src/Toolchain/luaucli");
const source = `
local function pair(x) return x, "second" end
local function values(...) return select("#", ...), ... end
local object = { n = 7 }
function object:pair(x) return self.n, x end
local a,b = pair "hello"
local c,d = object:pair "method"
local n,x,y = values(pair "nested")
local t = {pair {key="table"}}
print(a,b,c,d,n,x,y,t[1].key,t[2])
`;
const expected = luau.run(source);
assert.strictEqual(expected.status, 0, expected.stderr);
for (const seed of [0, 5, 91, 722]) {
  const out = obfuscate(source, { seed, compression: false });
  const result = luau.run(out);
  assert.strictEqual(result.status, 0, result.stderr);
  assert.strictEqual(result.stdout, expected.stdout, `seed ${seed}`);
}
console.log("shorthand calls: 4 seeds matched reference");
