"use strict";
// Models stale resident-word/tag replay after an instruction has executed.
// It does not model an attacker who can rewrite the epoch and all checks.
const assert = require('assert');
const {obfuscate} = require('../src/Core/obfuscate');
const luau = require('../src/Toolchain/luaucli');
const source = 'local n=0 for i=1,12 do n=n+i end print("RESEAL_OK",n)';
for (const seed of [0, 5, 13, 99]) {
  const opts={seed,bulk:false};
  const clean=luau.run(obfuscate(source,opts),{timeout:30000});
  assert.strictEqual(clean.status,0,`${seed} clean: ${clean.stderr}`);
  assert(clean.stdout.includes('RESEAL_OK\t78'),`${seed} clean result: ${clean.stdout}`);
  const replay=luau.run(obfuscate(source,{...opts,wordProbe:'replay'}),{timeout:30000});
  assert.notStrictEqual(replay.status,0,`${seed} stale replay accepted`);
  assert(!replay.stdout.includes('RESEAL_OK'),`${seed} payload continued after stale replay`);
}
console.log('resident reseal: four seeds, clean loops passed, stale word/tag replay rejected');
