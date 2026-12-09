#!/usr/bin/env node
// Investigation only. This does not enable nested virtualization in production.
"use strict";
const { obfuscate } = require("../src/Core/obfuscate");
const luau = require("../src/Toolchain/luaucli");
const cases = [
  'print("OK")',
  'local x=3 print("OK",x)',
  'print("OK",210)',
  'local x=0 for i=1,20 do x=x+i end print("OK",x)',
  'local x=1+2 print("OK",x)',
];
let failed = 0;
for (const source of cases) {
  const reference = luau.run(source);
  const outer = obfuscate(source, { seed: 17, compression: false, experimentalNested: true });
  const result = luau.run(outer, { timeout: 45000 });
  const ok = reference.status === 0 && result.status === 0 && reference.stdout === result.stdout;
  if (!ok) failed++;
  console.log(JSON.stringify({ source, bytes: Buffer.byteLength(outer), ok, status: result.status, error: result.stderr.slice(0, 200) }));
}
if (failed) process.exitCode = 1;
