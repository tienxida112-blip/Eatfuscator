#!/usr/bin/env node
"use strict";
const assert = require("assert");
const { lowerLuau } = require("../src/Parser/Luau");
const { obfuscate } = require("../src/Core/obfuscate");
const luau = require("../src/Toolchain/luaucli");
const source = `
local a,b=1,7
print("cmp", a<3 or b>(255), a<0 or b>(5), a<2 and b>(5))
local function identity<T>(x: T): T return x end
print("generic",identity(123))
print("numeric",0x200B00,0xAB0B01,0x200B00-0xB00,0b10101)
`;
const lowered = lowerLuau(source);
const direct = luau.run(source);
const lower = luau.run(lowered);
assert.strictEqual(direct.status, 0, direct.stderr);
assert.strictEqual(lower.status, 0, lower.stderr);
assert.strictEqual(lower.stdout, direct.stdout);
for (const seed of [0,5,17,91]) {
  const built = obfuscate(source, { seed, compression: false });
  const result = luau.run(built);
  assert.strictEqual(result.status, 0, result.stderr);
  assert.strictEqual(result.stdout, direct.stdout, `seed ${seed}`);
}
console.log("comparison/generic parsing: 4 seeds matched reference");
